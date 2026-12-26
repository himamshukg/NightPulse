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
    const { query, lat = 12.9716, lng = 77.5946 } = req.body || {};

    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Query is required.' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `${query}. Highlight open public facilities, 24x7 pharmacies, hospitals, or transit stations with realistic caution that opening hours should be confirmed directly.`,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: {
              latitude: Number(lat),
              longitude: Number(lng),
            },
          },
        },
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const places = chunks
      .map((c: any) => c.maps)
      .filter((m: any) => m?.uri)
      .map((m: any) => ({
        uri: m.uri,
        title: m.title || 'Google Maps Place',
        snippets: m.placeAnswerSources?.reviewSnippets ?? [],
      }));

    return res.json({
      model: 'gemini-4-hydrogen',
      text: response.text ?? '',
      places,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Map search failed' });
  }
}