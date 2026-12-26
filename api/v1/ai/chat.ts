import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const NIGHTPULSE_SYSTEM_INSTRUCTION = `You are NightPulse AI — a transparent, privacy-first personal journey intelligence companion.
CRITICAL SAFETY RULES:
1. NEVER claim any route is 100% safe or guarantee personal safety.
2. NEVER fabricate real-time police, hospital, streetlight, or emergency availability.
3. Explicitly distinguish observed/mapped data from estimates, and highlight missing information or low confidence.
4. Keep guidance practical, calm, and structured. Support English, Hindi, or Kannada when requested.`;

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '15mb',
    },
  },
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({ apiKey });
}

export default async function handler(req: any, res: any) {
  try {
    const ai = getAiClient();
    const {
      messages = [],
      model = 'gemini-4-hydrogen',
      language = 'en',
      context = '',
    } = req.body || {};

    const allowedModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-4-neon', 'gemini-4-carbon'];
    const selectedModel = allowedModels.includes(model) ? model : 'gemini-4-hydrogen';

    const langLabel = language === 'hi' ? 'Hindi' : language === 'kn' ? 'Kannada' : 'English';
    const systemInstruction = `${NIGHTPULSE_SYSTEM_INSTRUCTION}\nRespond in ${langLabel}.\nActive workspace context:\n${String(context).slice(0, 3500)}`;

    const contents = (Array.isArray(messages) ? messages : [])
      .filter((m: any) => m && typeof m.text === 'string' && m.text.trim())
      .map((m: any) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: m.text }],
      }));

    if (contents.length === 0) {
      return res.status(400).json({ error: 'At least one message is required.' });
    }

    const config: Record<string, unknown> = { systemInstruction };
    if (selectedModel === 'gemini-4-carbon') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
    } else if (selectedModel === 'gemini-3.1-flash-lite') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
    }

    const response = await ai.models.generateContent({
      model: selectedModel,
      contents,
      config,
    });

    return res.json({
      model: selectedModel,
      text: response.text ?? '',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    const message = err?.message || String(err);
    const status =
      message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
        ? 429
        : message.includes('PERMISSION_DENIED') || message.includes('403')
        ? 403
        : message.includes('API_KEY')
        ? 400
        : 500;

    res.status(status).json({
      error: message,
      requiresPaidKey: status === 429 || status === 403,
    });
  }
}