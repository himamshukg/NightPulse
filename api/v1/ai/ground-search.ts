import { GoogleGenAI } from '@google/genai';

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
    const { query } = req.body || {};

    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Search query is required.' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Provide concise, factual, up-to-date local transit, road disruption, weather, or civic safety advisory information for: ${query}. Clearly cite sources and avoid inventing unverified facts.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources = chunks
      .map((c: any) => c.web)
      .filter((w: any) => w?.uri)
      .map((w: any) => ({ uri: w.uri, title: w.title || w.uri }));

    return res.json({
      model: 'gemini-4-hydrogen',
      text: response.text ?? '',
      sources,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Search failed' });
  }
}