import { describe, expect, it } from 'vitest';
import { analyzePalmPixels, assessFrameQuality, type PixelBuffer } from '../palmVision';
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

  it('extracts deterministic features and all 5 palm lines', () => {
    const bufA = createSyntheticPalmBuffer('a');
    const f1 = analyzePalmPixels(bufA, 'left');
    const f2 = analyzePalmPixels(bufA, 'left');

    expect(f1.fingerprint).toBe(f2.fingerprint);
    expect(f1.lines).toHaveLength(5);
    expect(f1.lines.map((l) => l.id)).toEqual(['heart', 'head', 'life', 'fate', 'bonus']);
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
      expect(r.lines).toHaveLength(5);
      expect(r.stats.length).toBeGreaterThanOrEqual(4);
      expect(r.forecast48h.length).toBeGreaterThan(20);
      expect(r.luckySnack.length).toBeGreaterThan(3);
      expect(r.luckyNumber).toBeGreaterThanOrEqual(1);
      expect(r.luckyNumber).toBeLessThanOrEqual(9);
      expect(r.yoga?.name.length).toBeGreaterThan(3);
    }

    // Distinct archetype titles across modes
    expect(new Set(readings.map((r) => r.archetypeTitle)).size).toBe(3);
  });
});
