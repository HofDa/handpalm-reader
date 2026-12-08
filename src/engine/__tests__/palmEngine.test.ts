import { describe, expect, it } from 'vitest';
import {
  analyzePalmPixels,
  analyzePalmWithOverlay,
  assessFrameQuality,
  handGeometry,
  handSideFromLandmarks,
  palmQuadFromLandmarks,
  type PixelBuffer,
} from '../palmVision';
import type { NormalizedPoint } from '../../types/palm';
import { generatePalmReading } from '../readingGenerator';

/**
 * Helper: synthesizes a 180x240 RGBA palm image with skin-colored palm region
 * and dark horizontal/diagonal/curved palm creases.
 */
function createSyntheticPalmBuffer(variant: 'a' | 'b'): PixelBuffer {
  const width = 180;
  const height = 240;
  const data = new Uint8ClampedArray(width * height * 4);

  // Dark background
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 18;
    data[i * 4 + 1] = 14;
    data[i * 4 + 2] = 36;
    data[i * 4 + 3] = 255;
  }

  // Skin-tone palm & fingers rectangle in the center
  for (let y = 40; y < 215; y++) {
    for (let x = 40; x < 140; x++) {
      const idx = (y * width + x) * 4;
      data[idx] = variant === 'a' ? 220 : 196;
      data[idx + 1] = variant === 'a' ? 168 : 144;
      data[idx + 2] = variant === 'a' ? 136 : 112;
      data[idx + 3] = 255;
    }
  }

  // Draw distinct dark creases across the palm
  const drawDarkLine = (x0: number, y0: number, x1: number, y1: number, thickness = 2) => {
    const steps = 120;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = Math.round(x0 + (x1 - x0) * t);
      const cy = Math.round(y0 + (y1 - y0) * t);
      for (let dy = -thickness; dy <= thickness; dy++) {
        for (let dx = -thickness; dx <= thickness; dx++) {
          const px = cx + dx;
          const py = cy + dy;
          if (px >= 0 && px < width && py >= 0 && py < height) {
            const idx = (py * width + px) * 4;
            data[idx] = Math.max(20, data[idx] - 95);
            data[idx + 1] = Math.max(15, data[idx + 1] - 85);
            data[idx + 2] = Math.max(10, data[idx + 2] - 75);
          }
        }
      }
    }
  };

  if (variant === 'a') {
    drawDarkLine(132, 124, 58, 114, 2); // Heart
    drawDarkLine(54, 140, 130, 158, 2); // Head
    drawDarkLine(54, 142, 76, 198, 2); // Life
    drawDarkLine(92, 196, 90, 122, 1); // Fate
  } else {
    drawDarkLine(130, 132, 60, 126, 2);
    drawDarkLine(56, 146, 128, 168, 2);
    drawDarkLine(56, 148, 86, 196, 2);
    drawDarkLine(98, 198, 86, 128, 2);
  }

  return { data, width, height };
}

describe('palmVision engine', () => {
  it('flags dark frames as low quality', () => {
    const buf: PixelBuffer = {
      width: 120,
      height: 160,
      data: new Uint8ClampedArray(120 * 160 * 4).fill(10),
    };
    const q = assessFrameQuality(buf);
    expect(q.status).toBe('low');
    expect(q.ready).toBe(false);
  });

  it('recognizes a well-lit palm with creases as ready', () => {
    const buf = createSyntheticPalmBuffer('a');
    const q = assessFrameQuality(buf);
    expect(q.skinCoverage).toBeGreaterThan(0.3);
    expect(q.brightness).toBeGreaterThan(0.2);
    expect(q.ready).toBe(true);
  });

  it('extracts reproducible creases and omits the undrawn outer fold', () => {
    const bufA = createSyntheticPalmBuffer('a');
    const f1 = analyzePalmPixels(bufA, 'left');
    const f2 = analyzePalmPixels(bufA, 'left');

    expect(f1.fingerprint).toBe(f2.fingerprint);
    expect(f1.lines).toEqual(f2.lines);
    expect(f1.lines.map((l) => l.id)).toContain('head');
    expect(f1.lines.map((l) => l.id)).not.toContain('bonus');
    for (const line of f1.lines) {
      expect(line.points.length).toBeGreaterThan(5);
      for (const p of line.points) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(1);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(1);
      }
    }
  });

  it('produces distinct fingerprints for different palm images', () => {
    const fA = analyzePalmPixels(createSyntheticPalmBuffer('a'), 'right');
    const fB = analyzePalmPixels(createSyntheticPalmBuffer('b'), 'right');
    expect(fA.fingerprint).not.toBe(fB.fingerprint);
  });
});

/**
 * Synthetic landmarks of a right palm facing the camera, fingers up (thumb on the right),
 * optionally rotated around the palm centre.
 */
function rightPalmLandmarks(rotationDeg = 0, mirror = false): NormalizedPoint[] {
  const base: Array<[number, number]> = Array.from({ length: 21 }, () => [0.5, 0.5]);
  base[0] = [0.5, 0.85]; // wrist
  base[1] = [0.65, 0.78];
  base[2] = [0.72, 0.68];
  base[3] = [0.78, 0.58];
  base[4] = [0.82, 0.5];
  base[5] = [0.62, 0.45]; // index MCP
  base[9] = [0.5, 0.43]; // middle MCP
  base[10] = [0.5, 0.32];
  base[11] = [0.5, 0.24];
  base[12] = [0.5, 0.17];
  base[13] = [0.4, 0.45];
  base[17] = [0.3, 0.48]; // pinky MCP
  const a = (rotationDeg * Math.PI) / 180;
  return base.map(([x, y]) => {
    const mx = mirror ? 1 - x : x;
    const dx = mx - 0.5;
    const dy = y - 0.5;
    return {
      x: 0.5 + dx * Math.cos(a) - dy * Math.sin(a),
      y: 0.5 + dx * Math.sin(a) + dy * Math.cos(a),
    };
  });
}

describe('hand landmark geometry', () => {
  it('detects right and left palms at any rotation', () => {
    for (const deg of [0, 35, 90, -60, 170]) {
      expect(handSideFromLandmarks(rightPalmLandmarks(deg))).toBe('right');
      expect(handSideFromLandmarks(rightPalmLandmarks(deg, true))).toBe('left');
    }
  });

  it('builds a palm quad with the thumb side at u = 0', () => {
    const q = palmQuadFromLandmarks(rightPalmLandmarks(), 100, 100);
    // Right palm: thumb on the right, so thumb-side corners have larger x.
    expect(q[0].x).toBeGreaterThan(q[1].x);
    expect(q[3].x).toBeGreaterThan(q[2].x);
    // Finger base above the wrist edge.
    expect(q[0].y).toBeLessThan(q[3].y);
  });

  it('measures palm and finger proportions', () => {
    const g = handGeometry(rightPalmLandmarks());
    expect(g.palmRatio).toBeGreaterThan(0.8);
    expect(g.fingerRatio).toBeGreaterThan(0.5);
  });

  it('uses landmarks for line placement and hand side', () => {
    const f = analyzePalmPixels(createSyntheticPalmBuffer('a'), 'left', rightPalmLandmarks(20));
    expect(f.detectedHandSide).toBe('right');
    expect(f.landmarks).toHaveLength(21);
    expect(f.geometry).toBeDefined();
    expect(f.lines.length).toBeGreaterThan(0);
  });
});

describe('image evidence', () => {
  function fixture(kind: 'dim-fold' | 'dim-plain' | 'plain' | 'noise' | 'shadow' | 'straight' | 'fork' | 'cross') {
    const width = 400;
    const data = new Uint8ClampedArray(width * width * 4);
    // Palm quad spans approximately (95, 140)..(300, 340), thumb on the left.
    const landmarks = rightPalmLandmarks().map(p => ({ x: 1-p.x, y: p.y }));
    landmarks[5] = { x: 0.30, y: 0.35 };
    landmarks[17] = { x: 0.71, y: 0.35 };
    let seed = 0;
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const main = x >= 140 && x <= 285 && Math.abs(y-183) <= 1;
        const arm = (kind === 'fork' || kind === 'cross') && x >= 141 &&
          x <= (kind === 'cross' ? 193 : 167) && Math.abs(y-183-(x-167)*0.7) <= 1;
        const dark = kind === 'shadow' ? y > 183 : kind !== 'plain' && (main || arm);
        if (kind === 'dim-fold' || kind === 'dim-plain') {
          // A weak fold under a smooth diagonal lighting gradient and sensor noise.
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const light = Math.round(30 + x * 0.13 + y * 0.07) + (seed >>> 30);
          const value = light - (kind === 'dim-fold' && main ? 8 : 0);
          data.set([value + 18, value, value - 11, 255], (y * width + x) * 4);
          continue;
        }
        if (kind === 'noise') {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const noise = (seed >>> 26) - 32;
          data.set([196 + noise, 146 + noise, 111 + noise, 255], (y * width + x) * 4);
          continue;
        }
        data.set(dark ? [103, 71, 52, 255] : [196, 146, 111, 255], (y*width+x)*4);
      }
    }
    return analyzePalmPixels({ width, height: width, data }, 'left', landmarks);
  }

  it('rejects flat palms and one-sided shadow edges', () => {
    expect(fixture('plain').lines).toEqual([]);
    expect(fixture('shadow').lines).toEqual([]);
    expect(fixture('noise').lines).toEqual([]);
  });

  it('recovers a low-contrast fold in uneven light without tracing the lighting gradient', () => {
    const lines = fixture('dim-fold').lines;
    expect(lines.map(line => line.id)).toEqual(['heart']);
    expect(lines[0].points.every(p => Math.abs(p.y * 400 - 183) <= 2)).toBe(true);
    expect(fixture('dim-plain').lines).toEqual([]);
  });

  it('tracks a visible fold without inventing other lines or branches', () => {
    const lines = fixture('straight').lines;
    expect(lines.map(line => line.id)).toEqual(['heart']);
    expect(lines[0].points.every(p => Math.abs(p.y*400-183) <= 2)).toBe(true);
    expect(lines[0].fork).toBeUndefined();
  });

  it('locates the drawn fork and rejects a crossing at the same position', () => {
    const features = fixture('fork');
    const fork = features.lines.find(line => line.id === 'heart')?.fork;
    expect(fork).toBeDefined();
    for (const humorMode of ['witzig', 'drama', 'roast'] as const) {
      const reading = generatePalmReading(features, {
        humorMode, handSide: 'left', imageDataUrl: '', thumbnailDataUrl: '',
      });
      expect(reading.yoga?.branchPoints).toEqual(fork?.points);
      expect(reading.yoga?.lineId).toBe('heart');
    }
    expect(Math.abs(fork!.points[0].x * 400 - 167)).toBeLessThan(6);
    expect(fixture('cross').lines.find(line => line.id === 'heart')?.fork).toBeUndefined();
  });

  it('traces creases accurately on a 32-degree rotated palm via canonical rectification', () => {
    const width = 400;
    const data = new Uint8ClampedArray(width * width * 4);
    const landmarks = rightPalmLandmarks(32, true); // rotated left palm
    const q = palmQuadFromLandmarks(landmarks, width, width);
    const lerp = (a: { x: number; y: number }, b: { x: number; y: number }, t: number) => ({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
    const uvPt = (u: number, v: number) => lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v);

    // Fill warm skin background
    for (let i = 0; i < width * width; i++) {
      data.set([198, 150, 116, 255], i * 4);
    }

    // Draw heart line along canonical v = 0.24, u = 0.22..0.90
    const a = uvPt(0.22, 0.24);
    const b = uvPt(0.90, 0.24);
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const t = ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (segLen * segLen);
        if (t < 0 || t > 1) continue;
        const projX = a.x + t * (b.x - a.x);
        const projY = a.y + t * (b.y - a.y);
        if (Math.hypot(x - projX, y - projY) <= 1.8) {
          data.set([110, 74, 54, 255], (y * width + x) * 4);
        }
      }
    }

    const res = analyzePalmPixels({ width, height: width, data }, 'left', landmarks);
    const heart = res.lines.find(line => line.id === 'heart');
    expect(heart).toBeDefined();
    // Every traced point must lie within ~4px of the rotated line segment
    for (const p of heart!.points) {
      const px = p.x * width;
      const py = p.y * width;
      const dist =
        Math.abs((b.y - a.y) * px - (b.x - a.x) * py + b.x * a.y - b.y * a.x) / segLen;
      expect(dist).toBeLessThan(4.5);
    }
  });

  it('recovers green-channel creases under warm red-saturated lighting and suppresses specular glare', () => {
    const width = 400;
    const data = new Uint8ClampedArray(width * width * 4);
    const landmarks = rightPalmLandmarks().map(p => ({ x: 1 - p.x, y: p.y }));
    landmarks[5] = { x: 0.30, y: 0.35 };
    landmarks[17] = { x: 0.71, y: 0.35 };

    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const main = x >= 140 && x <= 285 && Math.abs(y - 183) <= 1;
        // Bright specular hotspot on the lower palm mount
        const glare = Math.hypot(x - 210, y - 270) < 28;
        if (glare) {
          data.set([254, 248, 242, 255], (y * width + x) * 4);
        } else if (main) {
          // Red stays saturated at 248; crease contrast is primarily in green & blue
          data.set([248, 128, 102, 255], (y * width + x) * 4);
        } else {
          data.set([250, 174, 140, 255], (y * width + x) * 4);
        }
      }
    }

    const res = analyzePalmPixels({ width, height: width, data }, 'left', landmarks);
    expect(res.lines.map(l => l.id)).toEqual(['heart']);
    expect(res.lines[0].points.every(p => Math.abs(p.y * 400 - 183) <= 2.5)).toBe(true);
  });

  it('separates crossing horizontal and vertical creases without collapsing onto the same path', () => {
    const width = 400;
    const data = new Uint8ClampedArray(width * width * 4);
    const landmarks = rightPalmLandmarks().map(p => ({ x: 1 - p.x, y: p.y }));
    landmarks[5] = { x: 0.30, y: 0.35 };
    landmarks[17] = { x: 0.71, y: 0.35 };

    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const heart = x >= 135 && x <= 288 && Math.abs(y - 185) <= 1;
        const fate = y >= 180 && y <= 326 && Math.abs(x - 204) <= 1;
        data.set(heart || fate ? [104, 72, 54, 255] : [196, 146, 111, 255], (y * width + x) * 4);
      }
    }

    const res = analyzePalmPixels({ width, height: width, data }, 'left', landmarks);
    const ids = res.lines.map(l => l.id);
    expect(ids).toContain('heart');
    expect(ids).toContain('fate');
    const heart = res.lines.find(l => l.id === 'heart')!;
    const fate = res.lines.find(l => l.id === 'fate')!;
    expect(heart.points.every(p => Math.abs(p.y * 400 - 185) <= 3)).toBe(true);
    expect(fate.points.every(p => Math.abs(p.x * 400 - 204) <= 3)).toBe(true);
  });

  it('traces a curved multi-point fork branch and emits a valid Scan-Sicht overlay', () => {
    const width = 400;
    const data = new Uint8ClampedArray(width * width * 4);
    const landmarks = rightPalmLandmarks().map(p => ({ x: 1 - p.x, y: p.y }));
    landmarks[5] = { x: 0.30, y: 0.35 };
    landmarks[17] = { x: 0.71, y: 0.35 };

    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        // Strong striped pattern outside the palm quad (tests anatomical palm masking)
        const outsideStripe = (x < 75 || x > 330 || y > 350) && (x + y) % 8 < 3;
        const main = x >= 140 && x <= 285 && Math.abs(y - 183) <= 1;
        const arm = x >= 141 && x <= 167 && Math.abs(y - 183 - (x - 167) * 0.7) <= 1;
        const dark = outsideStripe || main || arm;
        // Heavy tungsten yellow color cast (low blue, boosted red/green)
        data.set(dark ? [132, 92, 40, 255] : [232, 184, 96, 255], (y * width + x) * 4);
      }
    }

    const { features, scanVision } = analyzePalmWithOverlay(
      { width, height: width, data },
      'left',
      landmarks,
      true
    );
    const heart = features.lines.find(l => l.id === 'heart');
    expect(heart?.fork).toBeDefined();
    expect(heart!.fork!.points.length).toBeGreaterThanOrEqual(4);
    expect(scanVision).toBeDefined();
    expect(scanVision!.rgba.length).toBe(scanVision!.width * scanVision!.height * 4);
  });
});

describe('readingGenerator', () => {
  it('generates complete German readings across all 3 humor modes', () => {
    const features = analyzePalmPixels(createSyntheticPalmBuffer('a'), 'right');
    const modes = ['witzig', 'drama', 'roast'] as const;

    const readings = modes.map((humorMode) =>
      generatePalmReading(features, {
        handSide: 'right',
        humorMode,
        imageDataUrl: 'data:image/jpeg;base64,AA==',
        thumbnailDataUrl: 'data:image/jpeg;base64,AA==',
      })
    );

    for (const r of readings) {
      expect(r.archetypeTitle.length).toBeGreaterThan(5);
      expect(r.lines.map(l => l.id)).toEqual(features.lines.map(l => l.id));
      expect(r.stats.length).toBeGreaterThanOrEqual(4);
      expect(r.forecast48h.length).toBeGreaterThan(20);
      expect(r.luckySnack.length).toBeGreaterThan(3);
      expect(r.luckyNumber).toBeGreaterThanOrEqual(1);
      expect(r.luckyNumber).toBeLessThanOrEqual(9);
      expect(r.yoga).toBeUndefined();
    }

    // Distinct archetype titles across modes
    expect(new Set(readings.map((r) => r.archetypeTitle)).size).toBe(3);
  });
});
