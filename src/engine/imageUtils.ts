import type { PixelBuffer } from './palmVision';

/**
 * Loads an image data URL or object URL and extracts a resized PixelBuffer for fast CV analysis,
 * plus a normalized portrait/square preview JPEG and compact thumbnail for localStorage history.
 */
export async function prepareImageForAnalysis(
  sourceUrl: string,
  analysisMaxDim = 900
): Promise<{
  buffer: PixelBuffer;
  /** Display-size canvas, also used for hand landmark detection */
  previewCanvas: HTMLCanvasElement;
  previewDataUrl: string;
  thumbnailDataUrl: string;
}> {
  const img = await loadImage(sourceUrl);

  // 1. Normalized display preview (max 1080px for crisp Retina display & landmark detection)
  const previewScale = Math.min(1, 1080 / Math.max(img.naturalWidth, img.naturalHeight));
  const pw = Math.max(1, Math.round(img.naturalWidth * previewScale));
  const ph = Math.max(1, Math.round(img.naturalHeight * previewScale));
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = pw;
  previewCanvas.height = ph;
  const pCtx = previewCanvas.getContext('2d');
  if (!pCtx) throw new Error('Canvas 2D context unavailable');
  pCtx.drawImage(img, 0, 0, pw, ph);
  const previewDataUrl = previewCanvas.toDataURL('image/jpeg', 0.88);

  // 2. Compact thumbnail for saved history (max 160px)
  const thumbScale = Math.min(1, 160 / Math.max(pw, ph));
  const tw = Math.max(1, Math.round(pw * thumbScale));
  const th = Math.max(1, Math.round(ph * thumbScale));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = tw;
  thumbCanvas.height = th;
  const tCtx = thumbCanvas.getContext('2d');
  tCtx?.drawImage(previewCanvas, 0, 0, tw, th);
  const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

  // 3. Analysis buffer (higher resolution for fine folds)
  const aScale = Math.min(1, analysisMaxDim / Math.max(pw, ph));
  const aw = Math.max(32, Math.round(pw * aScale));
  const ah = Math.max(32, Math.round(ph * aScale));
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aw;
  aCanvas.height = ah;
  const aCtx = aCanvas.getContext('2d', { willReadFrequently: true });
  if (!aCtx) throw new Error('Canvas 2D context unavailable');
  aCtx.drawImage(previewCanvas, 0, 0, aw, ah);
  const imageData = aCtx.getImageData(0, 0, aw, ah);

  return {
    buffer: {
      data: imageData.data,
      width: aw,
      height: ah,
    },
    previewCanvas,
    previewDataUrl,
    thumbnailDataUrl,
  };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden.'));
    img.src = src;
  });
}

export function rgbaToDataUrl(rgba: Uint8ClampedArray, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const imageData = ctx.createImageData(width, height);
  imageData.data.set(rgba);
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.86);
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Datei konnte nicht gelesen werden.'));
    };
    reader.onerror = () => reject(new Error('Fehler beim Lesen der Bilddatei.'));
    reader.readAsDataURL(file);
  });
}
