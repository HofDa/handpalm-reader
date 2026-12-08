import type { NormalizedPoint } from '../types/palm';

/**
 * MediaPipe hand landmark indices used for palm geometry.
 * See https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker
 */
export const LM = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  INDEX_MCP: 5,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  PINKY_MCP: 17,
} as const;

type HandLandmarkerInstance = {
  detect: (image: HTMLCanvasElement | HTMLImageElement) => {
    landmarks: Array<Array<{ x: number; y: number; z: number }>>;
  };
};

let landmarkerPromise: Promise<HandLandmarkerInstance | null> | null = null;

function assetUrl(path: string): string {
  return new URL(path, document.baseURI).href;
}

async function createLandmarker(): Promise<HandLandmarkerInstance | null> {
  try {
    const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks(assetUrl('mediapipe'));
    const make = (delegate: 'GPU' | 'CPU') =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: assetUrl('models/hand_landmarker.task'), delegate },
        runningMode: 'IMAGE',
        numHands: 1,
        minHandDetectionConfidence: 0.4,
        minHandPresenceConfidence: 0.4,
      });
    try {
      return (await make('GPU')) as unknown as HandLandmarkerInstance;
    } catch {
      return (await make('CPU')) as unknown as HandLandmarkerInstance;
    }
  } catch (err) {
    console.warn('Hand landmarker unavailable, falling back to template corridors.', err);
    return null;
  }
}

/** Starts loading the model in the background (e.g. while the camera is open). */
export function preloadHandLandmarker(): void {
  if (!landmarkerPromise) landmarkerPromise = createLandmarker();
}

/**
 * Builds a lightly contrast-stretched & shadow-lifted copy of the image
 * used only as a fallback when MediaPipe misses a hand in dim or flat light.
 */
function buildNormalizedFallbackCanvas(
  source: HTMLCanvasElement | HTMLImageElement
): HTMLCanvasElement | null {
  const srcW = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
  const srcH = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;
  if (!srcW || !srcH) return null;

  const scale = Math.min(1, 640 / Math.max(srcW, srcH));
  const w = Math.max(32, Math.round(srcW * scale));
  const h = Math.max(32, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(source, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Compute P2..P98 luminance stretch and mean brightness
  const hist = new Uint32Array(256);
  let lumSum = 0;
  const pixels = w * h;
  for (let i = 0; i < data.length; i += 4) {
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    hist[lum < 0 ? 0 : lum > 255 ? 255 : lum]++;
    lumSum += lum;
  }

  let acc = 0;
  let lo = 0;
  let hi = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= pixels * 0.02) {
      lo = v;
      break;
    }
  }
  acc = 0;
  for (let v = 255; v >= 0; v--) {
    acc += hist[v];
    if (acc >= pixels * 0.02) {
      hi = v;
      break;
    }
  }

  const meanLum = lumSum / Math.max(1, pixels);
  const gamma = meanLum < 95 ? 0.72 : meanLum > 195 ? 1.25 : 1.0;
  const span = Math.max(16, hi - lo);

  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    const norm = Math.max(0, Math.min(1, (v - lo) / span));
    lut[v] = Math.round(Math.pow(norm, gamma) * 255);
  }

  for (let i = 0; i < data.length; i += 4) {
    data[i] = lut[data[i]];
    data[i + 1] = lut[data[i + 1]];
    data[i + 2] = lut[data[i + 2]];
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Detects the 21 hand landmarks in normalized image coordinates [0..1].
 * Automatically retries once on a contrast/gamma-normalized copy when the raw frame fails.
 * Returns null when no hand is found or the model cannot be loaded.
 */
export async function detectHandLandmarks(
  image: HTMLCanvasElement | HTMLImageElement
): Promise<NormalizedPoint[] | null> {
  preloadHandLandmarker();
  const landmarker = await landmarkerPromise;
  if (!landmarker) return null;
  try {
    const first = landmarker.detect(image);
    const hand = first.landmarks?.[0];
    if (hand && hand.length >= 21) {
      return hand.map((p) => ({ x: p.x, y: p.y }));
    }

    const normalized = buildNormalizedFallbackCanvas(image);
    if (!normalized) return null;
    const retry = landmarker.detect(normalized);
    const retryHand = retry.landmarks?.[0];
    if (!retryHand || retryHand.length < 21) return null;
    return retryHand.map((p) => ({ x: p.x, y: p.y }));
  } catch (err) {
    console.warn('Hand landmark detection failed.', err);
    return null;
  }
}
