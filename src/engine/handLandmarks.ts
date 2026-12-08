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
 * Detects the 21 hand landmarks in normalized image coordinates [0..1].
 * Returns null when no hand is found or the model cannot be loaded.
 */
export async function detectHandLandmarks(
  image: HTMLCanvasElement | HTMLImageElement
): Promise<NormalizedPoint[] | null> {
  preloadHandLandmarker();
  const landmarker = await landmarkerPromise;
  if (!landmarker) return null;
  try {
    const result = landmarker.detect(image);
    const hand = result.landmarks?.[0];
    if (!hand || hand.length < 21) return null;
    return hand.map((p) => ({ x: p.x, y: p.y }));
  } catch (err) {
    console.warn('Hand landmark detection failed.', err);
    return null;
  }
}
