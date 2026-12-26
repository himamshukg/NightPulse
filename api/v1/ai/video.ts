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
    const { prompt, aspectRatio = '16:9' } = req.body || {};

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Video prompt is required.' });
    }

    const validRatio = aspectRatio === '9:16' ? '9:16' : '16:9';
    const interaction = await ai.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input: prompt,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: validRatio,
          duration: '6s',
          resolution: '720p',
        },
      },
      { timeout: 300000 }
    );

    const videoPart = interaction.output_video;
    if (!videoPart?.data) {
      return res.status(502).json({ error: 'No video output returned by gemini-omni-1.2-flash.' });
    }

    const mime = videoPart.mime_type || 'video/mp4';
    return res.json({
      model: 'gemini-omni-1.2-flash',
      aspectRatio: validRatio,
      videoDataUrl: `data:${mime};base64,${videoPart.data}`,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Video generation failed' });
  }
}