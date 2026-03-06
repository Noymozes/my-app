/**
 * Pipeline: Style analysis (free) → Gemini image generation → output.
 *
 * 1. Style image is analyzed on upload (handled in App.jsx).
 * 2. On generate: send B&W Hebrew text image + style prompt to Gemini.
 *    Gemini applies the style while preserving every letter exactly.
 * 3. Return the styled result.
 */

import { applyStyleToText } from './geminiApi.js';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload  = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Failed to load image')); };
    img.src = url;
  });
}

/**
 * @param {File}   textImageFile   B&W Hebrew text image.
 * @param {object} styleAttrs      From analyzeStyle().
 * @param {function} onStatus
 * @returns {Promise<{ dataUrl: string, geometry: object }>}
 */
export async function generateStyledText(textImageFile, styleAttrs, onStatus = () => {}) {
  onStatus('טוען תמונת טקסט...');
  const textImg = await loadImage(textImageFile);
  const w = textImg.naturalWidth;
  const h = textImg.naturalHeight;

  const resultCanvas = await applyStyleToText(textImageFile, w, h, styleAttrs, onStatus);

  onStatus(`הושלם — ${w}x${h}px`);
  return {
    dataUrl: resultCanvas.toDataURL('image/png'),
    geometry: { match: true, outputW: w, outputH: h },
  };
}
