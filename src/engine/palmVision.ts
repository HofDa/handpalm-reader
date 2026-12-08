import type {
  DetectedLine,
  HandSide,
  NormalizedPoint,
  PalmElement,
  PalmFeatures,
  PalmLineId,
} from '../types/palm';
import { preprocessPalmPatch, skinCreaseLuminance, type PreprocessedPalm } from './palmPreprocess';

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

interface Pt {
  x: number;
  y: number;
}

const LINE_META: Record<PalmLineId, { name: string; color: string }> = {
  heart: { name: 'Herzlinie', color: '#ff6b8b' },
  head: { name: 'Kopflinie', color: '#4cd7ff' },
  life: { name: 'Lebenslinie', color: '#3ef0b4' },
  fate: { name: 'Schicksalslinie', color: '#f4c95d' },
  bonus: { name: 'Mondberg-Falte', color: '#b78bfa' },
};

const CANON_SIZE = 200;
const CANON_PAD = 0.14;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

const sub2 = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add2 = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const mul2 = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const dist2 = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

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
 * Uses high-frequency Laplacian energy on the green-dominant crease channel
 * so sharpness reflects actual focus rather than broad illumination gradients.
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
  let detailEnergy = 0;

  const stride = Math.max(1, Math.floor(Math.min(width, height) / 96));

  const lumAt = (px: number, py: number) => {
    const o = (py * width + px) * 4;
    return skinCreaseLuminance(data[o], data[o + 1], data[o + 2]);
  };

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

      const c = skinCreaseLuminance(r, g, b);
      const lap = Math.abs(
        4 * c - lumAt(x - stride, y) - lumAt(x + stride, y) - lumAt(x, y - stride) - lumAt(x, y + stride)
      );
      detailEnergy += lap;
    }
  }

  const brightness = total > 0 ? lumSum / (total * 255) : 0;
  const skinCoverage = total > 0 ? skinCount / total : 0;
  const sharpness = total > 0 ? clamp(detailEnergy / (total * 28), 0, 1) : 0;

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
 * Warps the palm quad (or fallback palm box) into a canonical upright, scale-normalized,
 * thumb-on-left (u=0 -> u=1) 256x256 patch using bilinear interpolation.
 */
function warpCanonicalPalm(
  buf: PixelBuffer,
  palmToSource: (u: number, v: number) => Pt,
  hasHand: boolean
): { lum: Float32Array; mask: Uint8Array; size: number } {
  const { data, width, height } = buf;
  const size = CANON_SIZE;
  const lum = new Float32Array(size * size);
  const mask = new Uint8Array(size * size);
  const span = 1 + 2 * CANON_PAD;

  for (let cy = 0; cy < size; cy++) {
    const v = -CANON_PAD + (cy / (size - 1)) * span;
    const row = cy * size;
    const inCoreV = v >= 0.02 && v <= 0.98;

    for (let cx = 0; cx < size; cx++) {
      const u = -CANON_PAD + (cx / (size - 1)) * span;
      const src = palmToSource(u, v);
      const inBounds = src.x >= 0 && src.x <= width - 1 && src.y >= 0 && src.y <= height - 1;
      const sx = clamp(src.x, 0, width - 1.001);
      const sy = clamp(src.y, 0, height - 1.001);

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;

      const o00 = (y0 * width + x0) * 4;
      const o10 = o00 + 4;
      const o01 = o00 + width * 4;
      const o11 = o01 + 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const r = data[o00] * w00 + data[o10] * w10 + data[o01] * w01 + data[o11] * w11;
      const g = data[o00 + 1] * w00 + data[o10 + 1] * w10 + data[o01 + 1] * w01 + data[o11 + 1] * w11;
      const b = data[o00 + 2] * w00 + data[o10 + 2] * w10 + data[o01 + 2] * w01 + data[o11 + 2] * w11;

      lum[row + cx] = skinCreaseLuminance(r, g, b);
      const inCore = inCoreV && u >= 0.02 && u <= 0.98;
      if (inBounds && (isSkinPixel(r, g, b) || (hasHand && inCore))) {
        mask[row + cx] = 1;
      }
    }
  }

  return { lum, mask, size };
}

/** Converts palm-normalized (u, v) to canonical pixel coordinates. */
function uvToCanon(u: number, v: number): Pt {
  const span = 1 + 2 * CANON_PAD;
  return {
    x: ((u + CANON_PAD) / span) * (CANON_SIZE - 1),
    y: ((v + CANON_PAD) / span) * (CANON_SIZE - 1),
  };
}

/** Converts canonical pixel coordinates back to palm-normalized (u, v). */
function canonToUv(cx: number, cy: number): { u: number; v: number } {
  const span = 1 + 2 * CANON_PAD;
  return {
    u: -CANON_PAD + (cx / (CANON_SIZE - 1)) * span,
    v: -CANON_PAD + (cy / (CANON_SIZE - 1)) * span,
  };
}

/**
 * Orientation-aligned dynamic programming crease tracer in canonical palm space.
 * Combines multi-scale valley strength with directional tangent agreement so crossing
 * folds (e.g. Fate crossing Head) cannot hijack the path.
 */
function traceGuidedCrease(
  prep: PreprocessedPalm,
  guidePoints: Pt[],
  bandPx: number,
  smoothPenalty: number,
  claimedMask: Float32Array,
  allowSharedOrigin: boolean
) {
  const { valleyMap, tangentX, tangentY, width, height } = prep;
  const steps = guidePoints.length;
  const states = bandPx * 2 + 1;

  const normals: Array<{ nx: number; ny: number; tx: number; ty: number }> = [];
  for (let i = 0; i < steps; i++) {
    const prev = guidePoints[Math.max(0, i - 1)];
    const next = guidePoints[Math.min(steps - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    normals.push({ nx: -ty, ny: tx, tx, ty });
  }

  const dp = new Float32Array(steps * states);
  const back = new Int16Array(steps * states);
  const sampleVal = new Float32Array(steps * states);

  for (let t = 0; t < steps; t++) {
    const g = guidePoints[t];
    const n = normals[t];
    const uvG = canonToUv(g.x, g.y);
    const inSharedOrigin = allowSharedOrigin && uvG.u < 0.28 && uvG.v > 0.26 && uvG.v < 0.48;

    for (let s = 0; s < states; s++) {
      const offset = s - bandPx;
      const px = clamp(Math.round(g.x + n.nx * offset), 1, width - 2);
      const py = clamp(Math.round(g.y + n.ny * offset), 1, height - 2);
      const idx = py * width + px;

      const center = valleyMap[idx];
      // Check tangential continuity along the crease's OWN measured Hessian tangent
      // (so curved creases bending away from the nominal guide stay continuous!)
      const rx = tangentX[idx];
      const ry = tangentY[idx];
      const stepTx = Math.hypot(rx, ry) > 0.5 ? rx : n.tx;
      const stepTy = Math.hypot(rx, ry) > 0.5 ? ry : n.ty;
      const dx = Math.round(stepTx * 2);
      const dy = Math.round(stepTy * 2);
      const backVal = valleyMap[clamp(py - dy, 0, height - 1) * width + clamp(px - dx, 0, width - 1)];
      const fwdVal = valleyMap[clamp(py + dy, 0, height - 1) * width + clamp(px + dx, 0, width - 1)];
      const ridgeSupport = center > 0 ? Math.min(center, 0.5 * center + 0.25 * backVal + 0.25 * fwdVal) : 0;

      // Directional alignment between the measured Hessian tangent and the guide tangent
      // (soft enough to allow natural palm-line curvature up to ~45 deg, strict enough to block 90 deg crossings)
      const dot = Math.abs(rx * n.tx + ry * n.ty);
      const orientWeight = center > 0.02 ? 0.25 + 0.75 * Math.pow(dot, 1.35) : 0;

      // Strong exclusivity penalty so later lines cannot double-trace an already-claimed crease
      const claimFactor = inSharedOrigin ? 1 : Math.max(0, 1 - 0.96 * claimedMask[idx]);

      const v = ridgeSupport * orientWeight * claimFactor;
      const centerPrior = 1 - 0.14 * (offset / Math.max(1, bandPx)) ** 2;
      sampleVal[t * states + s] = v;

      if (t === 0) {
        dp[s] = v * centerPrior;
        back[s] = s;
      } else {
        let bestPrev = -Infinity;
        let bestIdx = s;
        const maxJump = 2;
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

  // Keep the longest supported stretch. Bridge brief crossing/island gaps (up to 4 samples).
  const hitThreshold = 0.16;
  let startIndex = 0;
  let lastHit = -6;
  let bestStart = 0;
  let bestLength = 0;
  for (let i = 0; i < steps; i++) {
    if (rawPoints[i].v < hitThreshold) continue;
    if (i - lastHit > 5) startIndex = i;
    lastHit = i;
    const length = i - startIndex + 1;
    if (length > bestLength) {
      bestLength = length;
      bestStart = startIndex;
    }
  }
  if (bestLength < Math.max(8, steps * 0.38)) return null;

  const segment = rawPoints.slice(bestStart, bestStart + bestLength);

  // Smooth the traced path with two passes of 5-tap Gaussian-like filter
  let pts = segment.map((p) => ({ x: p.x, y: p.y }));
  for (let pass = 0; pass < 2; pass++) {
    pts = pts.map((p, i) => {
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
  }

  let sumV = 0;
  let active = 0;
  for (const p of segment) {
    sumV += p.v;
    if (p.v >= hitThreshold) active++;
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
    canonPoints: pts,
    meanStrength,
    activeRatio,
    curvature,
  };
}

/** Marks a traced canonical line into the exclusivity mask so later lines avoid double-tracing it. */
function markClaimedLine(claimedMask: Float32Array, width: number, height: number, pts: Pt[], radius = 6) {
  const r2 = radius * radius;
  for (const p of pts) {
    const cx = Math.round(p.x);
    const cy = Math.round(p.y);
    for (let dy = -radius; dy <= radius; dy++) {
      const py = cy + dy;
      if (py < 0 || py >= height) continue;
      for (let dx = -radius; dx <= radius; dx++) {
        const px = cx + dx;
        if (px < 0 || px >= width) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) {
          const d = Math.sqrt(d2);
          const w = d <= 2 ? 1.0 : clamp(1 - (d - 2) / (radius - 1), 0, 1);
          const idx = py * width + px;
          if (w > claimedMask[idx]) claimedMask[idx] = w;
        }
      }
    }
  }
}

/**
 * Orientation-verified fork detector operating in canonical 256x256 palm space.
 * Looks for a short second arm separating from the distal part of a fold, verifying:
 * 1. Exactly one incoming ridge behind the split (rejects crossings!)
 * 2. Continuous ridge support AND tangent alignment along the candidate branch
 * 3. No continuation on the opposite side of the branch
 * 4. Clear gap between the main arm and the diverging branch
 */
function findForkCanonical(
  canonPath: Pt[],
  prep: PreprocessedPalm,
  canonToNormImg: (p: Pt) => NormalizedPoint
): { t: number; points: NormalizedPoint[] } | undefined {
  const { valleyMap, tangentX, tangentY, width, height } = prep;
  const reach = Math.max(12, Math.round(width * 0.08)); // ~10% of canonical palm core

  const sampleValley = (x: number, y: number) => {
    const px = Math.round(x);
    const py = Math.round(y);
    return px >= 0 && py >= 0 && px < width && py < height ? valleyMap[py * width + px] : 0;
  };
  const sampleAligned = (x: number, y: number, dx: number, dy: number) => {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= width || py >= height) return 0;
    const idx = py * width + px;
    const v = valleyMap[idx];
    if (v <= 0) return 0;
    const align = Math.abs(tangentX[idx] * dx + tangentY[idx] * dy);
    return v * (0.3 + 0.7 * align);
  };

  for (let i = Math.ceil(canonPath.length * 0.52); i < canonPath.length - 3; i++) {
    const root = canonPath[i];
    let j = i + 1;
    while (j < canonPath.length && dist2(root, canonPath[j]) < reach) j++;
    if (j === canonPath.length) break;

    const tangent = Math.atan2(canonPath[j].y - root.y, canonPath[j].x - root.x);

    // Count separated incoming ridge runs on a semicircle behind the junction
    let incoming = 0;
    let onRidge = false;
    const backRadius = reach * 0.7;
    for (let deg = 95; deg <= 265; deg += 3) {
      const a = tangent + (deg * Math.PI) / 180;
      const hit =
        sampleValley(root.x + backRadius * Math.cos(a), root.y + backRadius * Math.sin(a)) >= 0.2;
      if (hit && !onRidge) incoming++;
      onRidge = hit;
    }
    if (incoming !== 1) continue;

    for (const degrees of [-55, -42, -32, -24, 24, 32, 42, 55]) {
      const angle = tangent + (degrees * Math.PI) / 180;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      let hits = 0;
      let reverse = 0;
      let separated = 0;

      for (let d = 1; d <= reach; d++) {
        const x = root.x + d * dx;
        const y = root.y + d * dy;
        if (sampleAligned(x, y, dx, dy) >= 0.2) hits++;
        if (d < reach / 2) continue;
        if (sampleValley(root.x - d * dx, root.y - d * dy) >= 0.18) reverse++;
        const main = canonPath[i + Math.round(((j - i) * d) / reach)];
        if (
          sampleValley(main.x, main.y) >= 0.17 &&
          sampleValley((main.x + x) / 2, (main.y + y) / 2) < 0.14
        ) {
          separated++;
        }
      }

      if (hits >= reach * 0.82 && reverse <= reach * 0.15 && separated >= reach * 0.3) {
        const tip: Pt = { x: root.x + reach * dx, y: root.y + reach * dy };
        return {
          t: i / (canonPath.length - 1),
          points: [canonToNormImg(root), canonToNormImg(tip)],
        };
      }
    }
  }
  return undefined;
}

/**
 * Generates an anatomical guide curve in canonical palm coordinates.
 */
function sampleQuadratic(p0: Pt, p1: Pt, p2: Pt, steps: number): Pt[] {
  const out: Pt[] = [];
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
  const skinMask = new Uint8Array(n);

  let lumSum = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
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

  const bw = box.x1 - box.x0;
  const bh = box.y1 - box.y0;

  // Map palm-normalized (u: 0=thumb..1=pinky, v: 0=knuckles..1=wrist) -> source pixel coords
  const palmToSource = (uThumbFromZero: number, v: number): Pt => {
    if (quad) return bilinear(quad, uThumbFromZero, v);
    const u = handSide === 'left' ? uThumbFromZero : 1 - uThumbFromZero;
    return {
      x: box.x0 + u * bw,
      y: box.y0 + v * bh,
    };
  };

  const canonToNormImg = (p: Pt): NormalizedPoint => {
    const { u, v } = canonToUv(p.x, p.y);
    const src = palmToSource(u, v);
    return {
      x: clamp(src.x / width, 0, 1),
      y: clamp(src.y / height, 0, 1),
    };
  };

  // Stage 1: Warp palm ROI into canonical upright, scale-normalized 256x256 patch
  const canonical = warpCanonicalPalm(buf, palmToSource, hasHand);

  // Stage 2-5: Specular suppression -> Bilateral denoise -> Skin-masked Retinex -> CLAHE -> Multi-scale Hessian
  const prep = preprocessPalmPatch(canonical.lum, canonical.mask, canonical.size, canonical.size);

  // Compute crease density, sharpness & perceptual fingerprint inside the canonical palm core
  const coreStart = Math.floor((CANON_PAD / (1 + 2 * CANON_PAD)) * CANON_SIZE);
  const coreEnd = CANON_SIZE - coreStart;
  const coreSpan = Math.max(1, coreEnd - coreStart);
  const hashStep = Math.max(1, Math.floor(coreSpan / 16));

  let creaseSum = 0;
  let creaseStrong = 0;
  let edgeSum = 0;
  let corePixels = 0;
  let hash = 2166136261 >>> 0;

  for (let y = coreStart; y < coreEnd; y++) {
    const row = y * CANON_SIZE;
    for (let x = coreStart; x < coreEnd; x++) {
      const idx = row + x;
      const c = prep.valleyMap[idx];
      creaseSum += c;
      if (c > 0.22) creaseStrong++;
      edgeSum +=
        Math.abs(prep.denoised[idx] - prep.denoised[idx + 1]) +
        Math.abs(prep.denoised[idx] - prep.denoised[idx + CANON_SIZE]);
      corePixels++;

      if ((x - coreStart) % hashStep === 0 && (y - coreStart) % hashStep === 0) {
        const qLum = Math.floor(prep.denoised[idx] / 16);
        const qCrease = Math.floor(c * 15);
        hash ^= (qLum << 4) | qCrease;
        hash = Math.imul(hash, 16777619) >>> 0;
      }
    }
  }

  const sharpness = corePixels > 0 ? clamp(edgeSum / (corePixels * 24), 0, 1) : 0.3;
  const creaseDensity = corePixels > 0 ? Math.round(clamp((creaseStrong / corePixels) * 320, 18, 98)) : 50;
  const bgCreaseMean = corePixels > 0 ? creaseSum / corePixels : 0.08;

  // Stage 6: Orientation-aligned crease tracing in canonical space (primary lines first)
  const canonPalmCore = coreSpan; // ~156px in 200x200 space
  const band = clamp(Math.round(canonPalmCore * 0.135), 14, 24);
  const claimedMask = new Float32Array(CANON_SIZE * CANON_SIZE);

  const specs: Array<{
    id: PalmLineId;
    p0: [number, number];
    p1: [number, number];
    p2: [number, number];
    bandScale: number;
    allowSharedOrigin: boolean;
  }> = [
    {
      // Heart line: pinky side upper-third sweeping up toward index/middle finger
      id: 'heart',
      p0: [0.92, 0.24],
      p1: [0.58, 0.28],
      p2: [0.22, 0.17],
      bandScale: 1.0,
      allowSharedOrigin: false,
    },
    {
      // Head line: starts near index/thumb edge, runs across middle toward pinky side
      id: 'head',
      p0: [0.14, 0.35],
      p1: [0.50, 0.44],
      p2: [0.88, 0.56],
      bandScale: 1.15,
      allowSharedOrigin: true,
    },
    {
      // Life line: curves around the thumb mount down toward the wrist
      id: 'life',
      p0: [0.14, 0.36],
      p1: [0.40, 0.62],
      p2: [0.38, 0.92],
      bandScale: 1.3,
      allowSharedOrigin: true,
    },
    {
      // Fate line: rises vertically up the middle of the palm
      id: 'fate',
      p0: [0.52, 0.92],
      p1: [0.54, 0.58],
      p2: [0.50, 0.26],
      bandScale: 1.05,
      allowSharedOrigin: false,
    },
    {
      // Outer Luna mount crease
      id: 'bonus',
      p0: [0.89, 0.64],
      p1: [0.76, 0.74],
      p2: [0.64, 0.82],
      bandScale: 0.85,
      allowSharedOrigin: false,
    },
  ];

  const lines: DetectedLine[] = specs.flatMap((spec) => {
    if (palmSize < 32 || (!hasHand && skinCoverage < 0.16)) return [];
    const guide = sampleQuadratic(
      uvToCanon(spec.p0[0], spec.p0[1]),
      uvToCanon(spec.p1[0], spec.p1[1]),
      uvToCanon(spec.p2[0], spec.p2[1]),
      60
    );
    const traced = traceGuidedCrease(
      prep,
      guide,
      Math.max(8, Math.round(band * spec.bandScale)),
      0.028,
      claimedMask,
      spec.allowSharedOrigin
    );

    if (!traced || traced.activeRatio < 0.72 || traced.meanStrength < Math.max(0.20, bgCreaseMean * 2.1)) {
      return [];
    }

    // Reserve pixels of this line so later lines don't re-trace the exact same fold
    markClaimedLine(claimedMask, CANON_SIZE, CANON_SIZE, traced.canonPoints, 6);

    const normPoints = traced.canonPoints.map(canonToNormImg);
    let length = 0;
    for (let i = 1; i < normPoints.length; i++) {
      const a = normPoints[i - 1];
      const b = normPoints[i];
      length += Math.hypot((b.x - a.x) * width, (b.y - a.y) * height);
    }

    const confidence = clamp(traced.activeRatio * traced.meanStrength, 0, 1);
    const depthScore = Math.round(clamp(traced.meanStrength, 0, 1) * 100);
    const lengthScore = Math.round(clamp(length / palmSize, 0, 1) * 100);
    const curvatureScore = Math.round(clamp(traced.curvature, 0, 1) * 100);

    return {
      fork:
        hasHand && (spec.id === 'heart' || spec.id === 'head')
          ? findForkCanonical(traced.canonPoints, prep, canonToNormImg)
          : undefined,
      id: spec.id,
      name: LINE_META[spec.id].name,
      color: LINE_META[spec.id].color,
      points: normPoints,
      lengthScore,
      curvatureScore,
      depthScore,
      confidence,
    };
  });

  // Classical element: palm shape (long vs. square) and finger length.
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
