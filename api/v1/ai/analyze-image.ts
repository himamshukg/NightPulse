import { GoogleGenAI, Type } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  return new GoogleGenAI({ apiKey });
}

export const config = {
  api: {
    bodyParser: { sizeLimit: '15mb' },
  },
};

export default async function handler(req: any, res: any) {
  try {
    const ai = getAiClient();
    const { imageBase64, mimeType = 'image/jpeg', mode = 'vehicle_plate' } = req.body || {};

    if (!imageBase64) {
      return res.status(400).json({ error: 'imageBase64 is required.' });
    }

    const prompt =
      mode === 'vehicle_plate'
        ? 'Extract any visible vehicle registration plate text, vehicle category/color, and visual condition. Note explicitly if text is blurry or unreadable. Never claim ownership verification.'
        : 'Analyze this urban street or civic infrastructure photo for lighting status, footpath obstruction, visibility, and maintenance severity.';

    const response = await ai.models.generateContent({
      model: 'gemini-4-neon',
      contents: {
        parts: [
          { inlineData: { data: imageBase64, mimeType } },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extractedPlateOrLabel: { type: Type.STRING },
            detectedCategory: { type: Type.STRING },
            confidenceNote: { type: Type.STRING },
            observations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ model: 'gemini-4-neon', ...parsed });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Image analysis failed' });
  }
}