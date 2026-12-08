import type {
  DetectedLine,
  HandSide,
  NormalizedPoint,
  PalmElement,
  PalmFeatures,
  PalmLineId,
} from '../types/palm';

export interface PixelBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface FrameQuality {
  brightness: number; // 0..1
  sharpness: number; // 0..1
  skinCoverage: number; // 0..1
  ready: boolean;
  status: 'good' | 'warn' | 'low';
  hint: string;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const LINE_META: Record<PalmLineId, { name: string; color: string }> = {
  heart: { name: 'Herzlinie', color: '#ff6b8b' },
  head: { name: 'Kopflinie', color: '#4cd7ff' },
  life: { name: 'Lebenslinie', color: '#3ef0b4' },
  fate: { name: 'Schicksalslinie', color: '#f4c95d' },
  bonus: { name: 'Mondberg-Falte', color: '#b78bfa' },
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Broad skin-tone detector in YCbCr + RGB space designed to work across
 * diverse skin tones and indoor lighting.
 */
function isSkinPixel(r: number, g: number, b: number): boolean {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

  const ycbcrMatch = y > 32 && cb >= 72 && cb <= 134 && cr >= 129 && cr <= 184;
  const rgbWarmMatch = r > 50 && g > 30 && b > 18 && r >= g && r > b && r - Math.min(g, b) > 10;
  return ycbcrMatch || rgbWarmMatch;
}

/**
 * Fast live camera quality evaluation inside the palm alignment zone.
 */
export function assessFrameQuality(buf: PixelBuffer): FrameQuality {
  const { data, width, height } = buf;
  if (width < 16 || height < 16) {
    return {
      brightness: 0,
      sharpness: 0,
      skinCoverage: 0,
      ready: false,
      status: 'low',
      hint: 'Kamera wird noch wach…',
    };
  }

  const x0 = Math.floor(width * 0.2);
  const x1 = Math.floor(width * 0.8);
  const y0 = Math.floor(height * 0.22);
  const y1 = Math.floor(height * 0.84);

  let lumSum = 0;
  let skinCount = 0;
  let total = 0;
  let edgeEnergy = 0;

  const stride = Math.max(1, Math.floor(Math.min(width, height) / 96));

  for (let y = y0 + stride; y < y1 - stride; y += stride) {
    for (let x = x0 + stride; x < x1 - stride; x += stride) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      lumSum += lum;
      if (isSkinPixel(r, g, b)) skinCount++;
      total++;

      const idxR = (y * width + (x + stride)) * 4;
      const idxD = ((y + stride) * width + x) * 4;
      const lumR = 0.299 * data[idxR] + 0.587 * data[idxR + 1] + 0.114 * data[idxR + 2];
      const lumD = 0.299 * data[idxD] + 0.587 * data[idxD + 1] + 0.114 * data[idxD + 2];
      edgeEnergy += Math.abs(lum - lumR) + Math.abs(lum - lumD);
    }
  }

  const brightness = total > 0 ? lumSum / (total * 255) : 0;
  const skinCoverage = total > 0 ? skinCount / total : 0;
  const sharpness = total > 0 ? clamp(edgeEnergy / (total * 22), 0, 1) : 0;

  let hint = 'Die Hand ist gut beleuchtet. Jetzt aufnehmen.';
  let status: FrameQuality['status'] = 'good';
  let ready = true;

  if (brightness < 0.17) {
    status = 'low';
    ready = false;
    hint = 'Zu dunkel – die Linien sind nicht zu lesen. Bitte mehr Licht.';
  } else if (brightness > 0.92) {
    status = 'warn';
    ready = false;
    hint = 'Zu grelles Licht – dreh die Hand etwas aus dem Licht.';
  } else if (skinCoverage < 0.16) {
    status = 'warn';
    ready = false;
    hint = 'Halte die offene Handfläche gerade in den Rahmen, Finger gespreizt.';
  } else if (sharpness < 0.12) {
    status = 'warn';
    ready = true;
    hint = 'Ruhig halten … die feinen Zeichen brauchen Schärfe.';
  }

  return { brightness, sharpness, skinCoverage, ready, status, hint };
}

/**
 * Estimate illumination over an area wider than a crease, subtract it and
 * amplify the remaining detail. Bound the gain in shadows and noisy photos.
 * A summed-area table keeps the cost independent of the window size.
 */
function normalizePalmLighting(
  smooth: Float32Array, width: number, height: number, palmSize: number, noise: number
): Float32Array {
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += smooth[y * width + x];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + rowSum;
    }
  }

  const radius = clamp(Math.round(palmSize * 0.09), 8, 40);
  const maxGain = clamp(3 - noise * 0.12, 1, 3);
  const detail = new Float32Array(smooth.length);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const sum = integral[bottom * stride + right] - integral[top * stride + right]
        - integral[bottom * stride + left] + integral[top * stride + left];
      const illumination = sum / ((right - left) * (bottom - top));
      const gain = clamp(220 / Math.max(illumination, 1), 1, maxGain);
      const i = y * width + x;
      detail[i] = (smooth[i] - illumination) * gain;
    }
  }
  return detail;
}

/**
 * Computes a local valley-response map (dark thin creases stand out strongly).
 */
function buildCreaseMap(
  gray: Float32Array,
  width: number,
  height: number,
  palmSize: number,
  box: Box
): Float32Array {
  const map = new Float32Array(width * height);
  const smooth = gray.slice();
  const residuals = new Uint32Array(256);
  let samples = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      smooth[i] = (4 * gray[i] + gray[i - 1] + gray[i + 1] + gray[i - width] + gray[i + width]) / 8;
      if (x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1) {
        residuals[Math.round(Math.abs(gray[i] - smooth[i]))]++;
        samples++;
      }
    }
  }
  // Both banks must be brighter than the fold. A one-sided shadow edge
  // therefore produces almost no response, regardless of its contrast.
  const radius = clamp(Math.round(palmSize / 48), 2, 6);
  const offsets = [radius, radius * width, radius * (width + 1), radius * (width - 1)];
  let medianResidual = 0;
  let count = residuals[0];
  while (count < samples / 2) count += residuals[++medianResidual];
  const detail = normalizePalmLighting(smooth, width, height, palmSize, medianResidual);
  const noiseFloor = Math.max(3, medianResidual * 3);
  const distances = offsets.concat(offsets.map(offset => offset * 2));
  const margin = 2 * radius + 1;
  for (let y = margin; y < height - margin; y++) {
    for (let x = margin; x < width - margin; x++) {
      const i = y * width + x;
      let ridge = 0;
      for (const d of distances) {
        // Require independent evidence in the denoised input. Local illumination
        // correction alone can create a halo along a hard shadow boundary.
        const contrast = Math.min(smooth[i - d], smooth[i + d]) - smooth[i];
        if (contrast <= noiseFloor) continue;
        const enhanced = Math.min(detail[i - d], detail[i + d]) - detail[i];
        ridge = Math.max(ridge, enhanced - noiseFloor, contrast - noiseFloor);
      }
      map[i] = clamp(ridge / 32, 0, 1);
    }
  }
  return map;
}

/**
 * Estimates the core palm bounding box from skin pixels (falling back to guide region).
 */
function findPalmBox(skinMask: Uint8Array, width: number, height: number): {
  box: Box;
  skinCoverage: number;
  aspectRatio: number;
} {
  const gx0 = Math.floor(width * 0.14);
  const gx1 = Math.floor(width * 0.86);
  const gy0 = Math.floor(height * 0.15);
  const gy1 = Math.floor(height * 0.9);

  let count = 0;
  let total = 0;
  const colCounts = new Int32Array(width);
  const rowCounts = new Int32Array(height);

  for (let y = gy0; y < gy1; y++) {
    for (let x = gx0; x < gx1; x++) {
      total++;
      if (skinMask[y * width + x]) {
        count++;
        colCounts[x]++;
        rowCounts[y]++;
      }
    }
  }

  const skinCoverage = total > 0 ? count / total : 0;

  if (skinCoverage < 0.12) {
    // Fallback to standard palm guide box so we still produce a sensible overlay
    const box: Box = {
      x0: Math.floor(width * 0.24),
      y0: Math.floor(height * 0.34),
      x1: Math.floor(width * 0.76),
      y1: Math.floor(height * 0.82),
    };
    return {
      box,
      skinCoverage,
      aspectRatio: (box.y1 - box.y0) / Math.max(1, box.x1 - box.x0),
    };
  }

  // Find dense horizontal and vertical percentiles (10%..90%) to ignore stray fingers/background
  let accum = 0;
  let x0 = gx0;
  let x1 = gx1;
  for (let x = gx0; x < gx1; x++) {
    accum += colCounts[x];
    if (accum >= count * 0.08) {
      x0 = x;
      break;
    }
  }
  accum = 0;
  for (let x = gx1 - 1; x >= gx0; x--) {
    accum += colCounts[x];
    if (accum >= count * 0.08) {
      x1 = x;
      break;
    }
  }

  accum = 0;
  let yTop = gy0;
  let yBot = gy1;
  for (let y = gy0; y < gy1; y++) {
    accum += rowCounts[y];
    if (accum >= count * 0.06) {
      yTop = y;
      break;
    }
  }
  accum = 0;
  for (let y = gy1 - 1; y >= gy0; y--) {
    accum += rowCounts[y];
    if (accum >= count * 0.05) {
      yBot = y;
      break;
    }
  }

  const fullHeight = Math.max(20, yBot - yTop);
  const fullWidth = Math.max(20, x1 - x0);
  const aspectRatio = fullHeight / fullWidth;

  // Palm core is typically the lower ~62% of the full hand silhouette (below the fingers)
  const palmY0 = Math.floor(yTop + fullHeight * 0.32);
  const palmY1 = Math.floor(yBot - fullHeight * 0.04);
  const palmX0 = Math.floor(x0 + fullWidth * 0.06);
  const palmX1 = Math.floor(x1 - fullWidth * 0.06);

  const box: Box = {
    x0: clamp(palmX0, 4, width - 20),
    y0: clamp(palmY0, 4, height - 20),
    x1: clamp(Math.max(palmX1, palmX0 + 24), 24, width - 4),
    y1: clamp(Math.max(palmY1, palmY0 + 24), 24, height - 4),
  };

  return { box, skinCoverage, aspectRatio };
}

/**
 * Traces the strongest crease curve across a parametric corridor using dynamic programming.
 * At each step t in [0..steps-1], the guide point is (cx(t), cy(t)) and we search along
 * normal offset d in [-band..+band] pixels.
 */
function traceGuidedCrease(
  creaseMap: Float32Array,
  width: number,
  height: number,
  guidePoints: Array<{ x: number; y: number }>,
  bandPx: number,
  smoothPenalty: number
) {
  const steps = guidePoints.length;
  const states = bandPx * 2 + 1;

  // Compute perpendicular unit normals at each guide point
  const normals: Array<{ nx: number; ny: number }> = [];
  for (let i = 0; i < steps; i++) {
    const prev = guidePoints[Math.max(0, i - 1)];
    const next = guidePoints[Math.min(steps - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    normals.push({ nx: -dy / len, ny: dx / len });
  }

  const dp = new Float32Array(steps * states);
  const back = new Int16Array(steps * states);
  const sampleVal = new Float32Array(steps * states);

  for (let t = 0; t < steps; t++) {
    const g = guidePoints[t];
    const n = normals[t];
    for (let s = 0; s < states; s++) {
      const offset = s - bandPx;
      const px = clamp(Math.round(g.x + n.nx * offset), 0, width - 1);
      const py = clamp(Math.round(g.y + n.ny * offset), 0, height - 1);
      // Prefer ridges that also continue approximately along the guide tangent.
      const dx = Math.round(n.ny * 2);
      const dy = Math.round(-n.nx * 2);
      const along = (direction: number) => creaseMap[
        clamp(py + direction * dy, 0, height - 1) * width + clamp(px + direction * dx, 0, width - 1)
      ];
      const center = creaseMap[py * width + px];
      const v = Math.min(center, (center + along(-1) + along(1)) / 3);
      // Slight quadratic prior toward the anatomical guide center to avoid jumping to borders
      const centerPrior = 1 - 0.16 * (offset / Math.max(1, bandPx)) ** 2;
      sampleVal[t * states + s] = v;

      if (t === 0) {
        dp[s] = v * centerPrior;
        back[s] = s;
      } else {
        let bestPrev = -Infinity;
        let bestIdx = s;
        const maxJump = 3;
        const sMin = Math.max(0, s - maxJump);
        const sMax = Math.min(states - 1, s + maxJump);
        for (let ps = sMin; ps <= sMax; ps++) {
          const jump = Math.abs(s - ps);
          const score = dp[(t - 1) * states + ps] - jump * jump * smoothPenalty;
          if (score > bestPrev) {
            bestPrev = score;
            bestIdx = ps;
          }
        }
        dp[t * states + s] = bestPrev + v * centerPrior;
        back[t * states + s] = bestIdx;
      }
    }
  }

  // Backtrack best ending state
  let bestEnd = 0;
  let bestScore = -Infinity;
  for (let s = 0; s < states; s++) {
    const val = dp[(steps - 1) * states + s];
    if (val > bestScore) {
      bestScore = val;
      bestEnd = s;
    }
  }

  const rawPoints: Array<{ x: number; y: number; v: number }> = new Array(steps);
  let cur = bestEnd;
  for (let t = steps - 1; t >= 0; t--) {
    const offset = cur - bandPx;
    const g = guidePoints[t];
    const n = normals[t];
    rawPoints[t] = {
      x: clamp(g.x + n.nx * offset, 1, width - 2),
      y: clamp(g.y + n.ny * offset, 1, height - 2),
      v: sampleVal[t * states + cur],
    };
    cur = back[t * states + cur];
  }

  // Keep the longest supported stretch. Bridge at most two missing samples.
  let startIndex = 0;
  let lastHit = -4;
  let bestStart = 0;
  let bestLength = 0;
  for (let i = 0; i < steps; i++) {
    if (rawPoints[i].v < 0.19) continue;
    if (i - lastHit > 3) startIndex = i;
    lastHit = i;
    const length = i - startIndex + 1;
    if (length > bestLength) {
      bestLength = length;
      bestStart = startIndex;
    }
  }
  if (bestLength < Math.max(8, steps * 0.42)) return null;
  const segment = rawPoints.slice(bestStart, bestStart + bestLength);
  // Smooth the traced path with two passes of 5-tap Gaussian-like filter
  let pts = segment.map((p) => ({ x: p.x, y: p.y }));
  for (let pass = 0; pass < 2; pass++) {
    const next = pts.map((p, i) => {
      if (i === 0 || i === pts.length - 1) return p;
      const p0 = pts[Math.max(0, i - 2)];
      const p1 = pts[i - 1];
      const p2 = pts[i];
      const p3 = pts[i + 1];
      const p4 = pts[Math.min(pts.length - 1, i + 2)];
      return {
        x: (p0.x + 2 * p1.x + 4 * p2.x + 2 * p3.x + p4.x) / 10,
        y: (p0.y + 2 * p1.y + 4 * p2.y + 2 * p3.y + p4.y) / 10,
      };
    });
    pts = next;
  }

  let sumV = 0;
  let active = 0;
  for (const p of segment) {
    sumV += p.v;
    if (p.v >= 0.19) active++;
  }
  const meanStrength = sumV / segment.length;
  const activeRatio = active / segment.length;

  // Measure curvature via max perpendicular deviation from start-to-end chord
  const start = pts[0];
  const end = pts[pts.length - 1];
  const chordLen = Math.hypot(end.x - start.x, end.y - start.y) || 1;
  let maxDev = 0;
  for (const p of pts) {
    const dev =
      Math.abs((end.y - start.y) * p.x - (end.x - start.x) * p.y + end.x * start.y - end.y * start.x) /
      chordLen;
    if (dev > maxDev) maxDev = dev;
  }
  const curvature = clamp((maxDev / chordLen) * 2.4, 0, 1);

  return {
    points: pts.map((p) => ({ x: p.x / width, y: p.y / height })),
    meanStrength,
    activeRatio,
    curvature,
  };
}

/** Look for a short second arm that separates from the distal part of a fold.
 * Require visible ridge along the arm, a gap between the arms, and no
 * continuation on the opposite side (which would suggest a crossing).
 */
function findFork(points: NormalizedPoint[], map: Float32Array, width: number, height: number, palmSize: number) {
  const path = toPixels(points, width, height);
  const reach = Math.max(8, Math.round(palmSize * 0.1));
  const strength = (x: number, y: number) => {
    const px = Math.round(x);
    const py = Math.round(y);
    return px >= 0 && py >= 0 && px < width && py < height ? map[py * width + px] : 0;
  };
  for (let i = Math.ceil(path.length * 0.55); i < path.length - 3; i++) {
    const root = path[i];
    let j = i + 1;
    while (j < path.length && dist2(root, path[j]) < reach) j++;
    if (j === path.length) break;
    const tangent = Math.atan2(path[j].y - root.y, path[j].x - root.x);
    // A crossing has two incoming arms. Count separated runs of ridge
    // response on a semicircle behind the junction, allowing curved arms.
    let incoming = 0;
    let onRidge = false;
    const backRadius = reach * 0.7;
    for (let deg = 95; deg <= 265; deg += 3) {
      const a = tangent + deg * Math.PI / 180;
      const hit = strength(root.x + backRadius * Math.cos(a), root.y + backRadius * Math.sin(a)) >= 0.22;
      if (hit && !onRidge) incoming++;
      onRidge = hit;
    }
    if (incoming !== 1) continue;
    for (const degrees of [-55, -40, -28, 28, 40, 55]) {
      const angle = tangent + degrees * Math.PI / 180;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      let hits = 0;
      let reverse = 0;
      let separated = 0;
      for (let d = 1; d <= reach; d++) {
        const x = root.x + d * dx;
        const y = root.y + d * dy;
        if (strength(x, y) >= 0.25) hits++;
        if (d < reach / 2) continue;
        if (strength(root.x - d * dx, root.y - d * dy) >= 0.19) reverse++;
        const main = path[i + Math.round((j - i) * d / reach)];
        if (strength(main.x, main.y) >= 0.19 && strength((main.x + x) / 2, (main.y + y) / 2) < 0.14) separated++;
      }
      if (hits >= reach * 0.9 && reverse <= reach * 0.15 && separated >= reach * 0.32) {
        return { t: i / (path.length - 1), points: [points[i], {
          x: (root.x + reach * dx) / width, y: (root.y + reach * dy) / height,
        }] };
      }
    }
  }
}

/**
 * Generates an anatomical guide curve inside the detected palm box.
 * Mirroring automatically adapts for left vs. right palm orientation.
 */
function sampleQuadratic(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  steps: number
): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const mt = 1 - t;
    out.push({
      x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
      y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
    });
  }
  return out;
}

interface Pt {
  x: number;
  y: number;
}

const sub2 = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add2 = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const mul2 = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const dist2 = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

function toPixels(landmarks: NormalizedPoint[], width: number, height: number): Pt[] {
  return landmarks.map((p) => ({ x: p.x * width, y: p.y * height }));
}

/**
 * Left or right hand from landmark geometry, assuming the palm faces the camera.
 * Works for any rotation: compares the index→pinky direction with the knuckles→wrist direction.
 */
export function handSideFromLandmarks(
  landmarks: NormalizedPoint[],
  width = 1,
  height = 1
): HandSide {
  const p = toPixels(landmarks, width, height);
  const across = sub2(p[17], p[5]); // index knuckle → pinky knuckle
  const down = sub2(p[0], p[9]); // middle knuckle → wrist
  const cross = across.x * down.y - across.y * down.x;
  // Right palm facing the viewer: thumb on the right, so index→pinky points left → negative cross.
  return cross < 0 ? 'right' : 'left';
}

/** Measured hand proportions used for the classical element (hand shape) classification. */
export function handGeometry(
  landmarks: NormalizedPoint[],
  width = 1,
  height = 1
): { palmRatio: number; fingerRatio: number } {
  const p = toPixels(landmarks, width, height);
  const palmLength = dist2(p[0], p[9]);
  const palmWidth = Math.max(1e-6, dist2(p[5], p[17]));
  const fingerLength = dist2(p[9], p[10]) + dist2(p[10], p[11]) + dist2(p[11], p[12]);
  return {
    palmRatio: palmLength / palmWidth,
    fingerRatio: fingerLength / Math.max(1e-6, palmLength),
  };
}

/**
 * Palm quad in pixels: [thumb-side top, pinky-side top, pinky-side bottom, thumb-side bottom].
 * u runs thumb (0) → pinky (1); v runs finger base (0) → wrist (1).
 */
export function palmQuadFromLandmarks(
  landmarks: NormalizedPoint[],
  width: number,
  height: number
): [Pt, Pt, Pt, Pt] {
  const p = toPixels(landmarks, width, height);
  const across = sub2(p[17], p[5]);
  const thumbTop = sub2(p[5], mul2(across, 0.12));
  const pinkyTop = add2(p[17], mul2(across, 0.14));
  const top = sub2(pinkyTop, thumbTop);
  // The wrist landmark sits roughly in the middle of the palm's lower edge.
  const pinkyBottom = add2(p[0], mul2(top, 0.5));
  const thumbBottom = sub2(p[0], mul2(top, 0.5));
  return [thumbTop, pinkyTop, pinkyBottom, thumbBottom];
}

function bilinear(q: [Pt, Pt, Pt, Pt], u: number, v: number): Pt {
  const top = add2(q[0], mul2(sub2(q[1], q[0]), u));
  const bottom = add2(q[3], mul2(sub2(q[2], q[3]), u));
  return add2(top, mul2(sub2(bottom, top), v));
}

/**
 * Main palm computer-vision analyzer.
 * Pure and deterministic for a given RGBA buffer and landmark set.
 */
export function analyzePalmPixels(
  buf: PixelBuffer,
  handSide: HandSide,
  landmarks?: NormalizedPoint[] | null
): PalmFeatures {
  const { data, width, height } = buf;
  const n = width * height;
  const gray = new Float32Array(n);
  const skinMask = new Uint8Array(n);

  let lumSum = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = lum;
    lumSum += lum;
    if (isSkinPixel(r, g, b)) skinMask[i] = 1;
  }

  const brightness = n > 0 ? lumSum / (n * 255) : 0.5;
  const skinBox = findPalmBox(skinMask, width, height);
  const skinCoverage = skinBox.skinCoverage;
  const hasHand = !!landmarks && landmarks.length >= 21;
  const quad = hasHand ? palmQuadFromLandmarks(landmarks!, width, height) : null;
  const geometry = hasHand ? handGeometry(landmarks!, width, height) : undefined;
  const detectedHandSide = hasHand ? handSideFromLandmarks(landmarks!, width, height) : undefined;
  const aspectRatio = geometry ? geometry.palmRatio : skinBox.aspectRatio;
  let box = skinBox.box;
  if (quad) {
    const xs = quad.map((q) => q.x);
    const ys = quad.map((q) => q.y);
    const x0 = clamp(Math.floor(Math.min(...xs)), 0, width - 24);
    const y0 = clamp(Math.floor(Math.min(...ys)), 0, height - 24);
    box = {
      x0,
      y0,
      x1: clamp(Math.ceil(Math.max(...xs)), x0 + 24, width),
      y1: clamp(Math.ceil(Math.max(...ys)), y0 + 24, height),
    };
  }
  const palmSize = quad
    ? Math.min(dist2(quad[0], quad[1]), dist2(quad[0], quad[3]))
    : Math.min(box.x1 - box.x0, box.y1 - box.y0);
  const creaseMap = buildCreaseMap(gray, width, height, palmSize, box);

  // Compute crease density & perceptual hash inside the palm box
  let creaseSum = 0;
  let creaseStrong = 0;
  let edgeSum = 0;
  let boxPixels = 0;
  let hash = 2166136261 >>> 0;

  const stepX = Math.max(1, Math.floor((box.x1 - box.x0) / 16));
  const stepY = Math.max(1, Math.floor((box.y1 - box.y0) / 16));

  for (let y = box.y0; y < box.y1; y++) {
    for (let x = box.x0; x < box.x1; x++) {
      const idx = y * width + x;
      const c = creaseMap[idx];
      creaseSum += c;
      if (c > 0.22) creaseStrong++;
      if (x + 1 < width && y + 1 < height) {
        edgeSum += Math.abs(gray[idx] - gray[idx + 1]) + Math.abs(gray[idx] - gray[idx + width]);
      }
      boxPixels++;

      if ((x - box.x0) % stepX === 0 && (y - box.y0) % stepY === 0) {
        const qLum = Math.floor(gray[idx] / 16);
        const qCrease = Math.floor(c * 15);
        hash ^= (qLum << 4) | qCrease;
        hash = Math.imul(hash, 16777619) >>> 0;
      }
    }
  }

  const sharpness = boxPixels > 0 ? clamp(edgeSum / (boxPixels * 24), 0, 1) : 0.3;
  const creaseDensity = boxPixels > 0 ? Math.round(clamp((creaseStrong / boxPixels) * 320, 18, 98)) : 50;
  const bgCreaseMean = boxPixels > 0 ? creaseSum / boxPixels : 0.1;

  // Map normalized palm-box coords (u, v) to pixel coords.
  // For a right palm facing the camera, thumb is on the RIGHT (u ~ 1);
  // for a left palm facing the camera, thumb is on the LEFT (u ~ 0).
  // With landmarks, the palm quad already knows where the thumb is, at any rotation.
  const bw = box.x1 - box.x0;
  const bh = box.y1 - box.y0;
  const mapPoint = (uThumbFromZero: number, v: number) => {
    if (quad) return bilinear(quad, uThumbFromZero, v);
    const u = handSide === 'left' ? uThumbFromZero : 1 - uThumbFromZero;
    return {
      x: box.x0 + u * bw,
      y: box.y0 + v * bh,
    };
  };

  const band = clamp(Math.round(palmSize * 0.11), 6, 22);

  // Define the 5 anatomical corridors (u=0 is thumb side, u=1 is pinky side)
  const specs: Array<{
    id: PalmLineId;
    p0: [number, number];
    p1: [number, number];
    p2: [number, number];
    bandScale: number;
  }> = [
    {
      // Heart line: pinky side upper-third sweeping up toward index/middle finger
      id: 'heart',
      p0: [0.92, 0.24],
      p1: [0.58, 0.28],
      p2: [0.22, 0.17],
      bandScale: 1.0,
    },
    {
      // Head line: starts near index/thumb edge, runs across middle toward pinky side
      id: 'head',
      p0: [0.16, 0.36],
      p1: [0.52, 0.44],
      p2: [0.88, 0.54],
      bandScale: 1.0,
    },
    {
      // Life line: curves around the thumb mount down toward the wrist
      id: 'life',
      p0: [0.16, 0.38],
      p1: [0.42, 0.62],
      p2: [0.34, 0.92],
      bandScale: 1.15,
    },
    {
      // Fate line: rises vertically up the middle of the palm
      id: 'fate',
      p0: [0.52, 0.92],
      p1: [0.54, 0.58],
      p2: [0.50, 0.26],
      bandScale: 1.05,
    },
    {
      // Bonus funny line: small crease on the outer Luna mount (pinky lower side)
      id: 'bonus',
      p0: [0.89, 0.64],
      p1: [0.76, 0.74],
      p2: [0.64, 0.82],
      bandScale: 0.85,
    },
  ];

  const lines: DetectedLine[] = specs.flatMap((spec) => {
    if (palmSize < 32 || (!hasHand && skinCoverage < 0.16)) return [];
    const guide = sampleQuadratic(
      mapPoint(spec.p0[0], spec.p0[1]),
      mapPoint(spec.p1[0], spec.p1[1]),
      mapPoint(spec.p2[0], spec.p2[1]),
      clamp(Math.round(palmSize * 0.38), 24, 96)
    );
    const traced = traceGuidedCrease(
      creaseMap,
      width,
      height,
      guide,
      Math.max(5, Math.round(band * spec.bandScale)),
      0.018
    );

    if (!traced || traced.activeRatio < 0.82 || traced.meanStrength < Math.max(0.25, bgCreaseMean * 2.5)) return [];
    let length = 0;
    for (let i = 1; i < traced.points.length; i++) {
      const a = traced.points[i - 1];
      const b = traced.points[i];
      length += Math.hypot((b.x - a.x) * width, (b.y - a.y) * height);
    }
    const confidence = traced.activeRatio * traced.meanStrength;
    const depthScore = Math.round(traced.meanStrength * 100);
    const lengthScore = Math.round(clamp(length / palmSize, 0, 1) * 100);
    const curvatureScore = Math.round(traced.curvature * 100);
    return {
      fork: hasHand && (spec.id === 'heart' || spec.id === 'head')
        ? findFork(traced.points, creaseMap, width, height, palmSize) : undefined,
      id: spec.id,
      name: LINE_META[spec.id].name,
      color: LINE_META[spec.id].color,
      points: traced.points,
      lengthScore,
      curvatureScore,
      depthScore,
      confidence,
    };
  });

  // Classical element: palm shape (long vs. square) and finger length.
  // Feuer = long palm + short fingers, Wasser = long palm + long fingers,
  // Erde = square palm + short fingers, Luft = square palm + long fingers.
  let element: PalmElement;
  if (geometry) {
    const longPalm = geometry.palmRatio >= 1.3;
    const longFingers = geometry.fingerRatio >= 0.95;
    element = longPalm ? (longFingers ? 'wasser' : 'feuer') : longFingers ? 'luft' : 'erde';
  } else if (aspectRatio >= 1.38) {
    element = creaseDensity >= 55 ? 'wasser' : 'feuer';
  } else {
    element = creaseDensity >= 55 ? 'luft' : 'erde';
  }

  return {
    measuredCreases: true,
    fingerprint: hash,
    skinCoverage,
    brightness,
    sharpness,
    aspectRatio,
    element,
    creaseDensity,
    lines,
    ...(hasHand ? { landmarks: landmarks!, detectedHandSide, geometry } : {}),
  };
}
