/**
 * Gemini image generation API client.
 *
 * Uses the style prompt extracted by styleAnalyzer.js (free vision step)
 * to drive high-quality texture generation via Gemini image output.
 *
 * Proxy: /api/gemini → generativelanguage.googleapis.com (key injected server-side)
 */

const MODEL = 'gemini-2.5-flash-image';
const ENDPOINT = `/api/gemini/v1beta/models/${MODEL}:generateContent`;

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function base64ToImage(base64, mimeType = 'image/png') {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode Gemini output image'));
    img.src = `data:${mimeType};base64,${base64}`;
  });
}

function imageToCanvas(img, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);
  return canvas;
}

/**
 * Build the generation prompt from the analyzed style attributes.
 *
 * @param {object|null} styleAttrs  Output from analyzeStyle(), or null.
 * @param {object}      params      { styleStrength, textureScale }
 */
function buildPrompt(styleAttrs, params) {
  const strength = params.styleStrength / 100;
  const scale = params.textureScale / 100;
  const scaleWord = scale < 0.4 ? 'fine/small' : scale < 0.7 ? 'medium' : 'large/coarse';

  // If we have an AI-extracted generationPrompt, use it as the core
  if (styleAttrs?.generationPrompt) {
    return [
      'You are a texture generation engine. Generate a texture image following these instructions:',
      '',
      styleAttrs.generationPrompt,
      '',
      `Style fidelity: ${Math.round(strength * 100)}%.`,
      `Texture scale: ${scaleWord}.`,
      `Era/Aesthetic: ${styleAttrs.era || 'as detected'}.`,
      `Color palette: main=${styleAttrs.colorPalette?.main || 'auto'}, background=${styleAttrs.colorPalette?.background || 'auto'}, accents=${styleAttrs.colorPalette?.accents || 'auto'}.`,
      `Overall feel: ${styleAttrs.overallFeel || 'as detected'}.`,
      '',
      'Requirements:',
      '- Output ONLY the texture image, no text, no letters, no borders.',
      '- Fill the entire image with the pattern/texture.',
      '- High resolution, rich detail.',
    ].join('\n');
  }

  // Fallback: generic prompt
  return [
    'You are a texture generation engine.',
    'Analyze the reference image and generate a NEW texture that replicates its visual style, color palette, and patterns.',
    `Match the style with ${Math.round(strength * 100)}% fidelity.`,
    `Produce at ${scaleWord} scale.`,
    'Output ONLY the texture image. No text, no borders. High resolution, rich detail.',
  ].join('\n');
}

/**
 * Generate a texture image using Gemini.
 *
 * @param {File}        styleImageFile  Style reference image.
 * @param {number}      targetW         Output width.
 * @param {number}      targetH         Output height.
 * @param {object}      params          Slider values.
 * @param {function}    onStatus        Progress callback.
 * @param {object|null} styleAttrs      Output from analyzeStyle().
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function generateTexture(styleImageFile, targetW, targetH, params, onStatus, styleAttrs = null) {
  onStatus('מקודד תמונת סגנון...');
  const base64 = await fileToBase64(styleImageFile);
  const mimeType = styleImageFile.type || 'image/png';
  const prompt = buildPrompt(styleAttrs, params);

  onStatus('שולח ל-Gemini (יצירת טקסטורה)...');
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: prompt },
          { inlineData: { mimeType, data: base64 } },
        ],
      }],
      generationConfig: {
        responseModalities: ['IMAGE', 'TEXT'],
        temperature: 1.0,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini image generation (${res.status}): ${body}`);
  }

  onStatus('מפענח תוצאה...');
  const json = await res.json();
  const parts = json.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find((p) => p.inlineData);

  if (!imagePart) {
    const textPart = parts.find((p) => p.text);
    throw new Error(`Gemini did not return an image: ${textPart?.text || 'unknown error'}`);
  }

  const outputMime = imagePart.inlineData.mimeType || 'image/png';
  const img = await base64ToImage(imagePart.inlineData.data, outputMime);

  onStatus('מתאים גודל...');
  return imageToCanvas(img, targetW, targetH);
}
