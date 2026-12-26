import { assessRouteIntelligence, DEFAULT_WEIGHTS } from '../../../src/lib/scoring.ts';

export const config = {
  api: {
    bodyParser: { sizeLimit: '15mb' },
  },
};

export default function handler(req: any, res: any) {
  try {
    const { routes = [], departureWindow = 'evening', weights = DEFAULT_WEIGHTS, streetlights = [], reports = [], facilities = [], isFallbackDemo = false } = req.body || {};

    if (!Array.isArray(routes)) {
      return res.status(400).json({ error: 'routes array is required' });
    }

    const assessed = routes.map((r: any, idx: number) =>
      assessRouteIntelligence({
        id: String(r.id || `route-${idx}`),
        label: String(r.label || `Route ${String.fromCharCode(65 + idx)}`),
        summary: String(r.summary || 'Computed corridor'),
        distanceMeters: Number(r.distanceMeters || 3200),
        durationMillis: Number(r.durationMillis || 780000),
        path: Array.isArray(r.path) && r.path.length > 0 ? r.path : [{ lat: 12.9716, lng: 77.5946 }],
        departureWindow,
        weights,
        streetlights,
        reports,
        facilities,
        isFallbackDemo,
      })
    );

    return res.json({ assessedAt: new Date().toISOString(), routes: assessed });
  } catch (err: any) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Scoring failed' });
  }
}