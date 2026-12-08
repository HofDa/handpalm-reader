/**
 * Multi-stage palm image preprocessing & oriented multi-scale crease extraction.
 *
 * Pipeline (operates on a canonical, upright, scale-normalized palm patch):
 * 1. Green-dominant skin-crease luminance channel (maximizes hemoglobin/micro-shadow contrast)
 * 2. Soft specular highlight roll-off (suppresses oily glare on palm mounts)
 * 3. Noise estimation (MAD of Laplacian residuals) + fast LUT-accelerated 5x5 bilateral denoising
 * 4. Skin-masked multiplicative Retinex illumination normalization (handles shadows without edge halos)
 * 5. Noise-aware tile CLAHE (equalizes hollow-of-palm vs. bright mount contrast)
 * 6. Multi-scale oriented Hessian dark-valley (Frangi) filter + two-sided bank symmetry gate
 */

export interface PreprocessedPalm {
  width: number;
  height: number;
  /** Edge-preserving denoised crease luminance [0..255] */
  denoised: Float32Array;
  /** Illumination-normalized + CLAHE enhanced image [0..255] */
  enhanced: Float32Array;
  /** Multi-scale oriented dark-valley strength [0..1] */
  valleyMap: Float32Array;
  /** Continuous unit tangent vector along the dominant valley at each pixel */
  tangentX: Float32Array;
  tangentY: Float32Array;
  /** Estimated robust sensor noise (MAD-based sigma in 0..255 luminance units) */
  noiseSigma: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Green-dominant skin-crease luminance channel.
 * In human skin, red light penetrates deeper subcutaneously and washes out thin creases,
 * while green & blue channels retain stronger hemoglobin and micro-shadow contrast.
 */
export function skinCreaseLuminance(r: number, g: number, b: number): number {
  return 0.16 * r + 0.64 * g + 0.20 * b;
}

/**
 * Softly compresses specular glare spots above the 95th percentile inside the palm ROI
 * so bright reflections on palm mounts do not create dark ringing halos.
 */
function suppressSpecularGlare(lum: Float32Array, mask: Uint8Array): Float32Array {
  const hist = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < lum.length; i++) {
    if (mask[i]) {
      hist[clamp(Math.round(lum[i]), 0, 255)]++;
      count++;
    }
  }
  if (count < 64) return lum.slice();

  let accum = 0;
  let p95 = 255;
  const target = count * 0.95;
  for (let v = 0; v < 256; v++) {
    accum += hist[v];
    if (accum >= target) {
      p95 = v;
      break;
    }
  }

  if (p95 < 215) return lum.slice();

  const out = new Float32Array(lum.length);
  for (let i = 0; i < lum.length; i++) {
    const v = lum[i];
    out[i] = v > p95 ? p95 + (v - p95) * 0.28 : v;
  }
  return out;
}

/**
 * Estimates robust image noise sigma via Median Absolute Deviation (MAD)
 * of the 4-neighbor high-pass Laplacian inside the palm interior.
 */
function estimateNoiseSigma(lum: Float32Array, mask: Uint8Array, width: number, height: number): number {
  const hist = new Uint32Array(256);
  let samples = 0;
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      if (!mask[i]) continue;
      const lap = Math.abs(
        lum[i] - 0.25 * (lum[i - 1] + lum[i + 1] + lum[i - width] + lum[i + width])
      );
      hist[clamp(Math.round(lap * 2), 0, 255)]++;
      samples++;
    }
  }
  if (samples === 0) return 0;

  let accum = 0;
  let medHalf = 0;
  const half = samples * 0.5;
  while (medHalf < 255 && accum + hist[medHalf] < half) {
    accum += hist[medHalf++];
  }
  // Divide by sqrt(1.25) = 1.118 to normalize 4-neighbor Laplacian variance back to pixel sigma
  return ((medHalf * 0.5) * 1.4826) / 1.118;
}

/**
 * Fast LUT-accelerated 5x5 edge-preserving bilateral filter.
 * Smooths skin pores and camera sensor noise while keeping sharp crease walls intact.
 */
function bilateralDenoise(
  src: Float32Array,
  width: number,
  height: number,
  noiseSigma: number
): Float32Array {
  const out = src.slice();
  const sigmaRange = clamp(Math.max(6.5, noiseSigma * 2.2), 6.5, 24);
  const invTwoRangeSq = 1 / (2 * sigmaRange * sigmaRange);

  // Precomputed range Gaussian LUT (avoids Math.exp in inner pixel loop)
  const rangeLut = new Float32Array(256);
  for (let d = 0; d < 256; d++) {
    rangeLut[d] = Math.exp(-(d * d) * invTwoRangeSq);
  }

  // Precomputed 5x5 spatial Gaussian weights (sigmaSpace = 1.2)
  const sp = new Float32Array(25);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      sp[(dy + 2) * 5 + (dx + 2)] = Math.exp(-(dx * dx + dy * dy) / (2 * 1.2 * 1.2));
    }
  }

  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const idx = row + x;
      const center = src[idx];
      let wSum = 0;
      let vSum = 0;
      let k = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const nRow = (y + dy) * width;
        for (let dx = -2; dx <= 2; dx++) {
          const val = src[nRow + x + dx];
          const adiff = Math.abs(val - center);
          const lutIdx = adiff >= 255 ? 255 : (adiff + 0.5) | 0;
          const w = sp[k++] * rangeLut[lutIdx];
          wSum += w;
          vSum += w * val;
        }
      }
      out[idx] = wSum > 1e-6 ? vSum / wSum : center;
    }
  }
  return out;
}

/**
 * Skin-masked multiplicative Retinex illumination normalization.
 * Uses normalized convolution (two summed-area tables) so dark background pixels
 * outside the palm never bleed into the illumination estimate near palm borders.
 */
function normalizeIlluminationRetinex(
  denoised: Float32Array,
  mask: Uint8Array,
  width: number,
  height: number,
  noiseSigma: number
): Float32Array {
  const stride = width + 1;
  const lumInt = new Float64Array(stride * (height + 1));
  const wInt = new Float64Array(stride * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowLum = 0;
    let rowW = 0;
    const rowOff = y * width;
    const cur = (y + 1) * stride;
    const prev = y * stride;
    for (let x = 0; x < width; x++) {
      const w = mask[rowOff + x] ? 1.0 : 0.04;
      rowLum += denoised[rowOff + x] * w;
      rowW += w;
      lumInt[cur + x + 1] = lumInt[prev + x + 1] + rowLum;
      wInt[cur + x + 1] = wInt[prev + x + 1] + rowW;
    }
  }

  const radius = clamp(Math.round(Math.min(width, height) * 0.11), 9, 30);
  const maxGain = clamp(3.3 - noiseSigma * 0.16, 1.0, 3.3);
  const out = new Float32Array(denoised.length);

  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    const topOff = top * stride;
    const botOff = bottom * stride;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const sumL = lumInt[botOff + right] - lumInt[topOff + right] - lumInt[botOff + left] + lumInt[topOff + left];
      const sumW = wInt[botOff + right] - wInt[topOff + right] - wInt[botOff + left] + wInt[topOff + left];
      const illum = sumW > 1e-4 ? sumL / sumW : denoised[row + x];

      const gain = clamp(185 / Math.max(illum, 12), 0.78, maxGain);
      const centered = 185 + (denoised[row + x] - illum) * gain;
      out[row + x] = clamp(centered, 0, 255);
    }
  }
  return out;
}

/**
 * Contrast-Limited Adaptive Histogram Equalization (CLAHE) on a tile grid with
 * bilinear CDF interpolation. Equalizes crease contrast between the darker palm hollow
 * and brighter palm mounts while strictly limiting noise amplification.
 */
function applyClahe(
  src: Float32Array,
  width: number,
  height: number,
  tilesX = 4,
  tilesY = 4,
  clipLimitFactor = 2.4
): Float32Array {
  const bins = 64;
  const cdfs = new Float32Array(tilesX * tilesY * bins);
  const tileW = width / tilesX;
  const tileH = height / tilesY;

  for (let ty = 0; ty < tilesY; ty++) {
    const y0 = Math.floor(ty * tileH);
    const y1 = Math.min(height, Math.ceil((ty + 1) * tileH));
    for (let tx = 0; tx < tilesX; tx++) {
      const x0 = Math.floor(tx * tileW);
      const x1 = Math.min(width, Math.ceil((tx + 1) * tileW));
      const hist = new Float32Array(bins);
      let count = 0;

      for (let y = y0; y < y1; y++) {
        const row = y * width;
        for (let x = x0; x < x1; x++) {
          const b = clamp(Math.floor((src[row + x] / 256) * bins), 0, bins - 1);
          hist[b]++;
          count++;
        }
      }

      if (count === 0) continue;

      const clipLimit = Math.max(1, (count / bins) * clipLimitFactor);
      let excess = 0;
      for (let b = 0; b < bins; b++) {
        if (hist[b] > clipLimit) {
          excess += hist[b] - clipLimit;
          hist[b] = clipLimit;
        }
      }
      const add = excess / bins;
      const offset = (ty * tilesX + tx) * bins;
      let cdf = 0;
      for (let b = 0; b < bins; b++) {
        cdf += hist[b] + add;
        cdfs[offset + b] = (cdf / count) * 255;
      }
    }
  }

  const out = new Float32Array(src.length);
  for (let y = 0; y < height; y++) {
    const fy = (y + 0.5) / tileH - 0.5;
    const ty0 = clamp(Math.floor(fy), 0, tilesY - 1);
    const ty1 = clamp(ty0 + 1, 0, tilesY - 1);
    const wy = clamp(fy - ty0, 0, 1);
    const row = y * width;

    for (let x = 0; x < width; x++) {
      const fx = (x + 0.5) / tileW - 0.5;
      const tx0 = clamp(Math.floor(fx), 0, tilesX - 1);
      const tx1 = clamp(tx0 + 1, 0, tilesX - 1);
      const wx = clamp(fx - tx0, 0, 1);

      const b = clamp(Math.floor((src[row + x] / 256) * bins), 0, bins - 1);
      const c00 = cdfs[(ty0 * tilesX + tx0) * bins + b];
      const c10 = cdfs[(ty0 * tilesX + tx1) * bins + b];
      const c01 = cdfs[(ty1 * tilesX + tx0) * bins + b];
      const c11 = cdfs[(ty1 * tilesX + tx1) * bins + b];

      const top = c00 + (c10 - c00) * wx;
      const bot = c01 + (c11 - c01) * wx;
      out[row + x] = top + (bot - top) * wy;
    }
  }
  return out;
}

/** Separable 1D Gaussian blur for scale-space Hessian derivatives. */
function gaussianBlur(src: Float32Array, width: number, height: number, sigma: number): Float32Array {
  const radius = Math.max(1, Math.ceil(sigma * 2.2));
  const kernel = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let k = -radius; k <= radius; k++) {
    const v = Math.exp(-(k * k) / (2 * sigma * sigma));
    kernel[k + radius] = v;
    sum += v;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;

  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const sx = clamp(x + k, 0, width - 1);
        acc += src[row + sx] * kernel[k + radius];
      }
      tmp[row + x] = acc;
    }
  }

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const sy = clamp(y + k, 0, height - 1);
        acc += tmp[sy * width + x] * kernel[k + radius];
      }
      out[row + x] = acc;
    }
  }
  return out;
}

/** Bilinear sample from a Float32Array image. */
function sampleBilinear(img: Float32Array, width: number, height: number, x: number, y: number): number {
  const cx = clamp(x, 0, width - 1.001);
  const cy = clamp(y, 0, height - 1.001);
  const x0 = cx | 0;
  const y0 = cy | 0;
  const fx = cx - x0;
  const fy = cy - y0;
  const i00 = y0 * width + x0;
  const top = img[i00] + (img[i00 + 1] - img[i00]) * fx;
  const bot = img[i00 + width] + (img[i00 + width + 1] - img[i00 + width]) * fx;
  return top + (bot - top) * fy;
}

/**
 * Multi-scale oriented Hessian dark-valley (Frangi-like) detector combined with a
 * two-sided denoised-bank symmetry gate along the exact Hessian normal.
 */
export function preprocessPalmPatch(
  lum: Float32Array,
  mask: Uint8Array,
  width: number,
  height: number
): PreprocessedPalm {
  // 1. Soft specular roll-off
  const glareFree = suppressSpecularGlare(lum, mask);

  // 2. Robust noise estimate & fast bilateral edge-preserving denoising
  const rawNoiseSigma = estimateNoiseSigma(glareFree, mask, width, height);
  const denoised = bilateralDenoise(glareFree, width, height, rawNoiseSigma);

  // Measure post-denoising residual noise so floors match the denoised signal (not raw skin micro-texture)
  const postNoiseSigma = estimateNoiseSigma(denoised, mask, width, height);

  // 3. Skin-masked multiplicative Retinex illumination normalization
  const retinex = normalizeIlluminationRetinex(denoised, mask, width, height, rawNoiseSigma);

  // 4. Noise-aware CLAHE blending
  const claheRaw = applyClahe(retinex, width, height, 4, 4, 2.4);
  const claheBlend = clamp(0.48 - postNoiseSigma * 0.05, 0.08, 0.48);
  const enhanced = new Float32Array(lum.length);
  for (let i = 0; i < lum.length; i++) {
    enhanced[i] = retinex[i] * (1 - claheBlend) + claheRaw[i] * claheBlend;
  }

  // 5. Multi-scale oriented Hessian dark-valley extraction
  const valleyMap = new Float32Array(width * height);
  const tangentX = new Float32Array(width * height);
  const tangentY = new Float32Array(width * height);

  const scaleFactor = clamp(Math.min(width, height) / 200, 0.7, 1.5);
  const sigmas = [1.1 * scaleFactor, 1.9 * scaleFactor, 2.9 * scaleFactor];

  // Post-bilateral noise floor: rejects synthetic heavy noise (~10-16) and flat shadow edges
  // while preserving genuine subtle palm creases (depth ~3-8 in denoised input).
  const rawBankFloor = Math.max(2.1, postNoiseSigma * 2.4 + rawNoiseSigma * 0.28);

  // Single light pre-blur of denoised input for stable two-sided bank sampling
  const rawSmooth = gaussianBlur(denoised, width, height, 0.85 * scaleFactor);

  for (const sigma of sigmas) {
    const g = gaussianBlur(enhanced, width, height, sigma);
    const scaleNorm = sigma * sigma;
    const bankDist = clamp(sigma * 2.15, 2.2, 7.5);
    const margin = Math.ceil(bankDist) + 2;

    for (let y = margin; y < height - margin; y++) {
      const row = y * width;
      for (let x = margin; x < width - margin; x++) {
        const i = row + x;

        const hxx = (g[i - 1] - 2 * g[i] + g[i + 1]) * scaleNorm;
        const hyy = (g[i - width] - 2 * g[i] + g[i + width]) * scaleNorm;
        const hxy =
          0.25 * (g[i + width + 1] - g[i + width - 1] - g[i - width + 1] + g[i - width - 1]) * scaleNorm;

        const trace = hxx + hyy;
        const diff = hxx - hyy;
        const disc = Math.hypot(diff, 2 * hxy);
        const eigA = 0.5 * (trace + disc);
        const eigB = 0.5 * (trace - disc);

        if (eigA <= 1.0) continue;

        // Suppress weak isotropic blobs/pores while preserving strong crease junctions (where two folds cross)
        const blobRatio = Math.abs(eigB) / Math.max(eigA, 1e-4);
        const tubeness = Math.exp(-(blobRatio * blobRatio) / 1.15);

        let nx: number;
        let ny: number;
        if (Math.abs(hxy) > 1e-6) {
          nx = eigA - hyy;
          ny = hxy;
        } else if (hxx >= hyy) {
          nx = 1;
          ny = 0;
        } else {
          nx = 0;
          ny = 1;
        }
        const nLen = Math.hypot(nx, ny) || 1;
        nx /= nLen;
        ny /= nLen;

        // Independent two-sided bank confirmation in the denoised input (rejects hard one-sided shadow edges)
        const rawCenter = rawSmooth[i];
        const rawL = sampleBilinear(rawSmooth, width, height, x - nx * bankDist, y - ny * bankDist);
        const rawR = sampleBilinear(rawSmooth, width, height, x + nx * bankDist, y + ny * bankDist);
        const rawTwoSided = Math.min(rawL, rawR) - rawCenter;
        if (rawTwoSided <= rawBankFloor) continue;

        // Enhanced two-sided bank depth (captures dim folds boosted by Retinex + CLAHE)
        const enhCenter = g[i];
        const enhL = sampleBilinear(g, width, height, x - nx * bankDist, y - ny * bankDist);
        const enhR = sampleBilinear(g, width, height, x + nx * bankDist, y + ny * bankDist);
        const enhTwoSided = Math.min(enhL, enhR) - enhCenter;
        if (enhTwoSided <= rawBankFloor * 0.85) continue;

        const hessianScore = 1 - Math.exp(-(eigA * eigA) / (2 * 12 * 12));
        const depthScore = clamp((Math.max(enhTwoSided, rawTwoSided) - rawBankFloor * 0.8) / 25, 0, 1);
        const response = clamp(tubeness * (0.45 * hessianScore + 0.55 * depthScore), 0, 1);

        if (response > valleyMap[i]) {
          valleyMap[i] = response;
          tangentX[i] = -ny;
          tangentY[i] = nx;
        }
      }
    }
  }

  return {
    width,
    height,
    denoised,
    enhanced,
    valleyMap,
    tangentX,
    tangentY,
    noiseSigma: rawNoiseSigma,
  };
}
