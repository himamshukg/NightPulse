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
    const { title, description, locationLabel } = req.body || {};

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: `Classify this civic infrastructure/safety report for NightPulse moderation:\nTitle: ${title}\nLocation: ${locationLabel}\nDescription: ${description}`,
      config: {
        systemInstruction: 'Return concise objective classification metadata for civic moderation.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedCategory: { type: Type.STRING },
            severity: { type: Type.STRING },
            moderationPriority: { type: Type.STRING },
            aiSummary: { type: Type.STRING },
            recommendedDepartment: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ model: 'gemini-3.1-flash-lite', ...parsed });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Classification failed' });
  }
}