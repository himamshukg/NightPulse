import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const NIGHTPULSE_SYSTEM_INSTRUCTION = `You are NightPulse AI — a transparent, privacy-first personal journey intelligence companion.
CRITICAL SAFETY RULES:
1. NEVER claim any route is 100% safe or guarantee personal safety.
2. NEVER fabricate real-time police, hospital, streetlight, or emergency availability.
3. Explicitly distinguish observed/mapped data from estimates, and highlight missing information or low confidence.
4. Keep guidance practical, calm, and structured.`;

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
    const { route, deepThinking = false } = req.body || {};
    const model = deepThinking ? 'gemini-4-carbon' : 'gemini-4-hydrogen';

    const config: Record<string, unknown> = {
      systemInstruction: NIGHTPULSE_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          narrative: { type: Type.STRING },
          keyStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          keyRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
          dataLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    };

    if (deepThinking) {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
    }

    const response = await ai.models.generateContent({
      model,
      contents: `Explain this NightPulse route assessment transparently without claiming guaranteed safety:\n${JSON.stringify(route)}`,
      config,
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ model, ...parsed });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Explanation failed' });
  }
}