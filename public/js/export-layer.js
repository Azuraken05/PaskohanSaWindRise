import { drawSticker } from "./stickers.js";
import { TREE_LOGICAL_WIDTH, TREE_LOGICAL_HEIGHT } from "./tree-renderer.js";

export const EXPORT_WIDTH = 600;
export const EXPORT_HEIGHT = 800;
export const MAX_LAYER_DATA_URL_CHARS = 700000;

/**
 * Render ONLY the transparent user drawing layer (paint + placed stickers)
 * at 600x800 as WebP (falling back to PNG), keeping the data URL strictly
 * under 700,000 characters by adjusting quality or downscaling if needed.
 */
export function exportDrawingLayer(paintCanvas, stickers = []) {
  const composite = document.createElement("canvas");
  composite.width = TREE_LOGICAL_WIDTH;
  composite.height = TREE_LOGICAL_HEIGHT;
  const compCtx = composite.getContext("2d");
  compCtx.drawImage(paintCanvas, 0, 0);

  for (const sticker of stickers) {
    drawSticker(compCtx, sticker);
  }

  let targetW = EXPORT_WIDTH;
  let targetH = EXPORT_HEIGHT;

  const tryEncode = (w, h, mime, quality) => {
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(composite, 0, 0, w, h);
    return quality !== undefined ? out.toDataURL(mime, quality) : out.toDataURL(mime);
  };

  // Detect actual WebP encoding support (some browsers silently return PNG)
  const webpProbe = tryEncode(16, 16, "image/webp", 0.85);
  const supportsWebp = webpProbe.startsWith("data:image/webp;base64,");

  if (supportsWebp) {
    const qualities = [0.88, 0.72, 0.56, 0.4, 0.28];
    for (let scaleStep = 0; scaleStep < 5; scaleStep += 1) {
      const w = Math.max(240, Math.round(targetW * Math.pow(0.85, scaleStep)));
      const h = Math.max(320, Math.round(targetH * Math.pow(0.85, scaleStep)));
      for (const q of qualities) {
        const url = tryEncode(w, h, "image/webp", q);
        if (
          url.startsWith("data:image/webp;base64,") &&
          url.length < MAX_LAYER_DATA_URL_CHARS
        ) {
          return { dataUrl: url, width: w, height: h, mime: "image/webp" };
        }
      }
    }
  }

  // Fallback to PNG, downscaling if necessary to stay under 700,000 chars
  for (let scaleStep = 0; scaleStep < 8; scaleStep += 1) {
    const w = Math.max(180, Math.round(targetW * Math.pow(0.85, scaleStep)));
    const h = Math.max(240, Math.round(targetH * Math.pow(0.85, scaleStep)));
    const url = tryEncode(w, h, "image/png");
    if (
      url.startsWith("data:image/png;base64,") &&
      url.length < MAX_LAYER_DATA_URL_CHARS
    ) {
      return { dataUrl: url, width: w, height: h, mime: "image/png" };
    }
  }

  throw new Error(
    "Your drawing is too complex to fit within the size limit. Try clearing a few strokes and submitting again."
  );
}

/**
 * Quick check whether the paint canvas or sticker list actually has content.
 */
export function hasDrawingContent(paintCanvas, stickers = []) {
  if (stickers.length > 0) return true;
  const ctx = paintCanvas.getContext("2d", { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, paintCanvas.width, paintCanvas.height).data;
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] > 0) return true;
  }
  return false;
}
