export const config = {
  api: {
    bodyParser: { sizeLimit: '15mb' },
  },
};

export default function handler(req: any, res: any) {
  try {
    const { target, existingReports = [], radiusMeters = 350 } = req.body || {};

    if (!target || typeof target.lat !== 'number' || typeof target.lng !== 'number') {
      return res.status(400).json({ error: 'Valid target lat/lng required' });
    }

    const R = 6371000;
    const nearby = existingReports.filter((r: any) => {
      if (r.id === target.id) return false;
      const dLat = ((r.lat - target.lat) * Math.PI) / 180;
      const dLng = ((r.lng - target.lng) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((target.lat * Math.PI) / 180) *
          Math.cos((r.lat * Math.PI) / 180) *
          Math.sin(dLng / 2) ** 2;
      const dist = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return dist <= radiusMeters && r.category === target.category;
    });

    const count = 1 + nearby.length;
    const status = count >= 3 ? 'community_corroborated' : 'submitted';

    return res.json({
      corroborationCount: count,
      recommendedStatus: status,
      matchedIds: nearby.map((r: any) => r.id),
      note: count >= 3
        ? 'Meets 3-report spatial proximity threshold (community corroborated, pending official verification).'
        : 'Fewer than 3 independent reports in proximity.',
    });
  } catch (err: any) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Corroboration error' });
  }
}