/**
 * Style Analyzer — uses free Gemini 2.5 Flash (text-only response) to extract
 * a detailed style description from any reference image.
 *
 * The output is a rich prompt that can be applied to Hebrew text images.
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

const ANALYSIS_PROMPT = `You are a visual style extraction engine. Analyze this image in extreme detail and describe EVERY visual property of the style applied to any text, shapes, or objects in it.

Return a JSON object with these exact keys:

- material: what the surface looks like (e.g., "glossy candy coating", "rough stone", "metallic chrome", "frosted glass")
- texture: surface details (e.g., "sprinkles and sugar crystals", "marble veins", "brushed metal scratches")
- colorScheme: exact colors used, be very specific (e.g., "pastel pink base with white cream drizzle, rainbow sprinkles in red/yellow/blue/green")
- lighting: how light interacts with the surface (e.g., "strong top-left highlight with soft ambient glow", "neon backlit glow")
- depthAndDimension: 3D effects (e.g., "thick extruded 3D letters with rounded edges", "flat 2D with drop shadow", "embossed with bevel")
- shadowAndGlow: shadow/glow details (e.g., "soft pink drop shadow, subtle inner glow", "hard black shadow at 45 degrees")
- decorativeElements: any extra decorations (e.g., "cream swirls on top, cherry on the letter corners, melting drips on edges")
- backgroundTreatment: what the background looks like relative to the text
- overallStyle: 2-4 word summary (e.g., "Sweet Candy Lettering", "Retro Chrome 3D")
- applicationPrompt: Write a DETAILED 80-120 word instruction for an AI image generator. The instruction must describe EXACTLY how to transform plain black Hebrew text on white background into this style. Describe every visual layer: base material, texture, colors, lighting, 3D effects, shadows, decorations. Be extremely specific. Do NOT mention specific letters or words — describe the style that applies to ANY Hebrew text.`;

/**
 * Analyzes a style reference image and returns structured style attributes.
 * Runs on free Gemini 2.5 Flash (text-only output).
 *
 * @param {File} styleImageFile
 * @param {function} onStatus
 * @returns {Promise<object>}
 */
export async function analyzeStyle(styleImageFile, onStatus = () => {}) {
  onStatus('מנתח סגנון...');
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
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Style analysis failed (${res.status}): ${body}`);
  }

  const json = await res.json();
  const text = json.candidates?.[0]?.content?.parts
    ?.filter((p) => p.text)
    .map((p) => p.text)
    .join('');

  if (!text) throw new Error('Gemini returned no analysis');

  try {
    const attrs = JSON.parse(text);
    onStatus('ניתוח הושלם');
    return attrs;
  } catch {
    console.warn('[styleAnalyzer] Raw:', text);
    throw new Error('Failed to parse style analysis');
  }
}
