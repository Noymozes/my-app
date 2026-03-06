/**
 * Canvas masking pipeline — two modes:
 *
 *   "direct"  — Clips style image directly onto text mask.
 *               Free, instant, deterministic.
 *
 *   "gemini"  — Uses analyzed style prompt to generate a new texture
 *               via Gemini image generation, then clips onto mask.
 *
 * Both modes guarantee pixel-perfect letter geometry.
 */

import { generateTexture } from './geminiApi.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload  = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Failed to load image')); };
    img.src = url;
  });
}

function imageToCanvas(img, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);
  return canvas;
}

// ── Binary mask ──────────────────────────────────────────────────────────────

function buildBinaryMask(textImg, threshold) {
  const w = textImg.naturalWidth;
  const h = textImg.naturalHeight;

  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  src.getContext('2d').drawImage(textImg, 0, 0);
  const srcData = src.getContext('2d').getImageData(0, 0, w, h);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const maskCtx = maskCanvas.getContext('2d');
  const mask = maskCtx.createImageData(w, h);

  for (let i = 0; i < srcData.data.length; i += 4) {
    const luma =
      0.2126 * srcData.data[i] +
      0.7152 * srcData.data[i + 1] +
      0.0722 * srcData.data[i + 2];

    mask.data[i]     = 0;
    mask.data[i + 1] = 0;
    mask.data[i + 2] = 0;
    mask.data[i + 3] = luma < threshold ? 255 : 0;
  }

  maskCtx.putImageData(mask, 0, 0);
  return maskCanvas;
}

// ── Composite ────────────────────────────────────────────────────────────────

function compositeOntoMask(textureCanvas, maskCanvas) {
  const w = maskCanvas.width;
  const h = maskCanvas.height;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');

  ctx.drawImage(textureCanvas, 0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskCanvas, 0, 0);
  ctx.globalCompositeOperation = 'source-over';

  return out.toDataURL('image/png');
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * @param {File}          textImageFile
 * @param {File}          styleImageFile
 * @param {object}        params       { styleStrength, textureScale, edgePreservation }
 * @param {function}      onStatus
 * @param {"direct"|"gemini"} mode
 * @param {object|null}   styleAttrs   Output from analyzeStyle() — passed to Gemini
 */
export async function generateStyledText(textImageFile, styleImageFile, params, onStatus = () => {}, mode = 'direct', styleAttrs = null) {
  onStatus('טוען תמונות...');
  const [textImg, styleImg] = await Promise.all([
    loadImage(textImageFile),
    loadImage(styleImageFile),
  ]);
  const w = textImg.naturalWidth;
  const h = textImg.naturalHeight;

  const threshold = Math.round(180 - (params.edgePreservation / 100) * 120);

  onStatus('בונה מסכה בינארית...');
  const maskCanvas = buildBinaryMask(textImg, threshold);

  let textureCanvas;

  if (mode === 'gemini') {
    textureCanvas = await generateTexture(styleImageFile, w, h, params, onStatus, styleAttrs);
  } else {
    onStatus('מחיל סגנון ישיר...');
    textureCanvas = imageToCanvas(styleImg, w, h);
  }

  onStatus('מרכיב תוצאה סופית...');
  const dataUrl = compositeOntoMask(textureCanvas, maskCanvas);

  console.info(`[maskComposite] Done (${mode}) — ${w}x${h}px`);
  onStatus(`הושלם — ${w}x${h}px`);
  return { dataUrl, geometry: { match: true, outputW: w, outputH: h } };
}
