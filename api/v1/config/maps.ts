export const config = {
  api: {
    bodyParser: { sizeLimit: '15mb' },
  },
};

export default function handler(req: any, res: any) {
  const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';

  res.json({
    apiKey: mapsKey,
    configured: Boolean(mapsKey),
  });
}