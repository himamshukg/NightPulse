import { assesRouteIntelligence, DEFAULT_WEIGHTS } from '../../src/lib/scoring.ts';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '15mb',
    },
  },
};

export default function handler(req: any, res: any) {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY');
  const hasMaps = Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY);

  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    capabilities: {
      geminiConfigured: hasGemini,
      mapsConfigured: hasMaps,
    },
  });
}