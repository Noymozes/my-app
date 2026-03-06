/**
 * Style Analyzer — uses free Gemini vision (text-only response) to extract
 * structured style attributes from any reference image.
 *
 * Model: gemini-2.5-flash (free tier, text-only response)
 * Uses responseMimeType: application/json for reliable structured output.
 */

const ANALYSIS_MODEL = 'gemini-2.5-flash';
const ENDPOINT = `/api/gemini/v1beta/models/${ANALYSIS_MODEL}:generateContent`;

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const ANALYSIS_PROMPT = `Analyze this image and extract its Style Attributes. Return a JSON object with these exact keys:

- era: the era/decade and aesthetic movement
- typography: object with fontStyle, lineQuality, connection (if no text, describe texture equivalents)
- depthEffects: object with structure, coloring, tones
- shadow: object with type, vibe
- colorPalette: object with main, background, accents
- overallFeel: 2-4 word aesthetic summary
- generationPrompt: a detailed 50-80 word prompt instructing an AI to generate a TEXTURE/PATTERN embodying this exact style. Focus on colors, patterns, material feel, depth, mood. Do NOT mention text or letters.`;

/**
 * Analyzes a style reference image and extracts structured attributes.
 *
 * @param {File} styleImageFile
 * @param {function} onStatus
 * @returns {Promise<object>} Parsed style attributes object
 */
export async function analyzeStyle(styleImageFile, onStatus = () => {}) {
  onStatus('מנתח סגנון עם Gemini...');
  const base64 = await fileToBase64(styleImageFile);
  const mimeType = styleImageFile.type || 'image/png';

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: ANALYSIS_PROMPT },
          { inlineData: { mimeType, data: base64 } },
        ],
      }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Style analysis failed (${res.status}): ${body}`);
  }

  const json = await res.json();
  const candidates = json.candidates;
  if (!candidates?.length) {
    throw new Error('Gemini returned no analysis candidates');
  }

  const text = candidates[0].content?.parts
    ?.filter((p) => p.text)
    .map((p) => p.text)
    .join('');

  if (!text) {
    throw new Error('Gemini returned no text in analysis');
  }

  try {
    const attributes = JSON.parse(text);
    onStatus('ניתוח הושלם');
    return attributes;
  } catch (e) {
    console.warn('[styleAnalyzer] Raw response:', text);
    throw new Error('Failed to parse style analysis JSON');
  }
}
