/**
 * Gemini image generation — applies an extracted style prompt
 * to a black & white Hebrew text image.
 *
 * The text image is sent as the reference, and the style prompt
 * instructs Gemini to restyle it while preserving every letter exactly.
 */

const MODEL = 'gemini-2.0-flash-exp-image-generation';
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
    img.onerror = () => reject(new Error('Failed to decode Gemini output'));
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
 * Build the transformation prompt from analyzed style attributes.
 */
function buildTransformPrompt(styleAttrs) {
  const parts = [
    'Transform this black and white Hebrew text image by applying the following visual style.',
    'CRITICAL RULES:',
    '- Keep EVERY Hebrew letter in its EXACT original shape, size, and position.',
    '- Do NOT change, distort, replace, or rearrange any letter.',
    '- Do NOT add any new text or remove existing text.',
    '- Only change the VISUAL APPEARANCE of the letters and background.',
    '- The text must remain perfectly readable Hebrew.',
    '',
    'STYLE TO APPLY:',
  ];

  if (styleAttrs.applicationPrompt) {
    parts.push(styleAttrs.applicationPrompt);
  }

  parts.push('');
  parts.push('DETAILED STYLE PROPERTIES:');

  if (styleAttrs.material) parts.push(`Material: ${styleAttrs.material}`);
  if (styleAttrs.texture) parts.push(`Texture: ${styleAttrs.texture}`);
  if (styleAttrs.colorScheme) parts.push(`Colors: ${styleAttrs.colorScheme}`);
  if (styleAttrs.lighting) parts.push(`Lighting: ${styleAttrs.lighting}`);
  if (styleAttrs.depthAndDimension) parts.push(`3D/Depth: ${styleAttrs.depthAndDimension}`);
  if (styleAttrs.shadowAndGlow) parts.push(`Shadow/Glow: ${styleAttrs.shadowAndGlow}`);
  if (styleAttrs.decorativeElements) parts.push(`Decorations: ${styleAttrs.decorativeElements}`);
  if (styleAttrs.backgroundTreatment) parts.push(`Background: ${styleAttrs.backgroundTreatment}`);

  return parts.join('\n');
}

/**
 * Sends the Hebrew text image to Gemini with a style prompt,
 * and returns the styled result as a canvas.
 *
 * @param {File}     textImageFile   B&W Hebrew text image.
 * @param {number}   targetW         Original text width.
 * @param {number}   targetH         Original text height.
 * @param {object}   styleAttrs      From analyzeStyle().
 * @param {function} onStatus
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function applyStyleToText(textImageFile, targetW, targetH, styleAttrs, onStatus) {
  onStatus('מקודד תמונת טקסט...');
  const base64 = await fileToBase64(textImageFile);
  const mimeType = textImageFile.type || 'image/png';
  const prompt = buildTransformPrompt(styleAttrs);

  console.info('[geminiApi] Prompt:', prompt);

  onStatus('שולח ל-Gemini...');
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
