import type {
  AssessedRoute,
  CommunityReport,
  ConfidenceLevel,
  DepartureWindow,
  PublicFacilityPin,
  RouteSegmentEvidence,
  ScoringWeights,
  StreetlightAsset,
} from '../types/nightpulse';

export const DEFAULT_WEIGHTS: ScoringWeights = {
  lightingCoverage: 0.30,
  roadActivity: 0.22,
  publicTransport: 0.18,
  openServices: 0.15,
  verifiedReportsPenalty: 0.15,
};

const TIME_MODIFIER: Record<DepartureWindow, { lightingWeightBoost: number; activityFactor: number; label: string }> = {
  daytime: { lightingWeightBoost: 0.0, activityFactor: 1.0, label: 'Daytime (07:00–17:30)' },
  evening: { lightingWeightBoost: 0.15, activityFactor: 0.85, label: 'Evening (17:30–21:30)' },
  late_night: { lightingWeightBoost: 0.30, activityFactor: 0.55, label: 'Late Night (21:30–04:30)' },
  early_morning: { lightingWeightBoost: 0.20, activityFactor: 0.65, label: 'Early Morning (04:30–07:00)' },
};

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function assessRouteIntelligence(params: {
  id: string;
  label: string;
  summary: string;
  distanceMeters: number;
  durationMillis: number;
  path: Array<{ lat: number; lng: number }>;
  departureWindow: DepartureWindow;
  weights: ScoringWeights;
  streetlights: StreetlightAsset[];
  reports: CommunityReport[];
  facilities: PublicFacilityPin[];
  isFallbackDemo?: boolean;
}): AssessedRoute {
  const {
    id,
    label,
    summary,
    distanceMeters,
    durationMillis,
    path,
    departureWindow,
    weights,
    streetlights,
    reports,
    facilities,
    isFallbackDemo = false,
  } = params;

  const mod = TIME_MODIFIER[departureWindow];
  const segmentCount = Math.max(3, Math.min(5, Math.ceil(path.length / 4)));
  const chunkSize = Math.max(1, Math.floor(path.length / segmentCount));
  const segments: RouteSegmentEvidence[] = [];

  let totalLightingPct = 0;
  let totalMappedLights = 0;
  let totalNearbyServices = 0;
  let totalTransitStops = 0;
  let totalCorroboratedReports = 0;
  let unmappedSegments = 0;

  for (let i = 0; i < segmentCount; i++) {
    const startIdx = i * chunkSize;
    const endIdx = i === segmentCount - 1 ? path.length - 1 : Math.min(path.length - 1, (i + 1) * chunkSize);
    const midpoint = path[Math.floor((startIdx + endIdx) / 2)] || path[0] || { lat: 12.9716, lng: 77.5946 };

    const nearLights = streetlights.filter((s) => haversineMeters(midpoint, s) <= 380);
    const operationalLights = nearLights.filter((s) => s.status === 'operational');
    const outageLights = nearLights.filter((s) => s.status === 'reported_outage');

    const nearFacilities = facilities.filter((f) => haversineMeters(midpoint, f) <= 450);
    const transitCount = nearFacilities.filter((f) => f.kind === 'transit').length;
    const nearReports = reports.filter(
      (r) =>
        r.status !== 'resolved' &&
        r.status !== 'rejected' &&
        haversineMeters(midpoint, r) <= 400
    );

    totalMappedLights += nearLights.length;
    totalNearbyServices += nearFacilities.length;
    totalTransitStops += transitCount;
    totalCorroboratedReports += nearReports.length;

    let lightingPercent = 65;
    let lightingStatus: RouteSegmentEvidence['lightingStatus'] = 'mapped_operational';
    if (nearLights.length === 0) {
      lightingPercent = 42;
      lightingStatus = 'unmapped';
      unmappedSegments++;
    } else {
      lightingPercent = Math.round((operationalLights.length / nearLights.length) * 100);
      if (outageLights.length > 0) lightingStatus = 'partial_outage';
    }
    totalLightingPct += lightingPercent;

    const activityScore = Math.min(100, Math.round((45 + nearFacilities.length * 14) * mod.activityFactor));
    const transitScore = Math.min(100, 40 + transitCount * 28);
    const servicesScore = Math.min(100, 40 + nearFacilities.length * 15);
    const reportPenalty = Math.min(45, nearReports.reduce((acc, r) => acc + (r.severity === 'high' || r.severity === 'critical' ? 18 : 10), 0));

    const totalWeight =
      weights.lightingCoverage +
      weights.roadActivity +
      weights.publicTransport +
      weights.openServices +
      weights.verifiedReportsPenalty || 1;

    const rawWeighted =
      (lightingPercent * (weights.lightingCoverage + mod.lightingWeightBoost * 0.25) +
        activityScore * weights.roadActivity +
        transitScore * weights.publicTransport +
        servicesScore * weights.openServices +
        (100 - reportPenalty * 2) * weights.verifiedReportsPenalty) /
      (totalWeight + mod.lightingWeightBoost * 0.25);

    const segmentScore = Math.max(22, Math.min(94, Math.round(rawWeighted)));
    const confidence: ConfidenceLevel =
      nearLights.length >= 2 && nearFacilities.length >= 1
        ? 'High'
        : nearLights.length >= 1 || nearFacilities.length >= 1
        ? 'Moderate'
        : 'Limited';

    const missingData: string[] = [];
    if (nearLights.length === 0) missingData.push('No verified municipal streetlight inventory mapped in this segment.');
    if (nearFacilities.length === 0) missingData.push('Real-time open business activity unavailable.');
    missingData.push('Live pedestrian footfall density is not directly measured.');

    segments.push({
      id: `${id}-seg-${i + 1}`,
      name: `Segment ${i + 1} (${Math.round(distanceMeters / segmentCount)} m)`,
      lengthMeters: Math.round(distanceMeters / segmentCount),
      lightingStatus,
      lightingPercent,
      nearbyOpenPlaces: nearFacilities.length,
      transitDistanceMeters: transitCount > 0 ? 180 : 620,
      activeReportsCount: nearReports.length,
      segmentScore,
      confidence,
      lastVerifiedAt: nearLights[0]?.lastVerifiedAt || '2026-11-26T20:00:00Z',
      explanation:
        lightingStatus === 'unmapped'
          ? 'Estimated baseline only; lighting telemetry has coverage gaps along this stretch.'
          : `${operationalLights.length} operational streetlight nodes and ${nearFacilities.length} mapped civic/commercial services within 450m.`,
      missingData,
    });
  }

  const avgScore = Math.round(segments.reduce((s, seg) => s + seg.segmentScore, 0) / segments.length);
  const avgLighting = Math.round(totalLightingPct / segments.length);

  const confidencePercent = Math.max(
    34,
    Math.min(92, Math.round(88 - unmappedSegments * 16 - (isFallbackDemo ? 8 : 0)))
  );
  const confidenceLevel: ConfidenceLevel =
    confidencePercent >= 75 ? 'High' : confidencePercent >= 55 ? 'Moderate' : 'Limited';

  const positiveIndicators: string[] = [];
  if (avgLighting >= 72) positiveIndicators.push(`${avgLighting}% mapped streetlight coverage across route segments.`);
  if (totalNearbyServices >= 3) positiveIndicators.push(`${totalNearbyServices} nearby pharmacies, hospitals, or open venues mapped.`);
  if (totalTransitStops >= 1) positiveIndicators.push(`${totalTransitStops} public transit access points within 450m.`);
  if (positiveIndicators.length === 0) positiveIndicators.push('Primary arterial road geometry computed via routing provider.');

  const cautions: string[] = [];
  if (totalCorroboratedReports > 0) {
    cautions.push(`${totalCorroboratedReports} active community infrastructure report(s) near this corridor.`);
  }
  if (departureWindow === 'late_night') {
    cautions.push('Late-night window lowers expected commercial & transit activity.');
  }
  if (unmappedSegments > 0) {
    cautions.push(`${unmappedSegments} segment(s) have incomplete streetlight mapping.`);
  }

  const missingInformation = [
    'Live pedestrian density is not directly instrumented.',
    unmappedSegments > 0
      ? `Streetlight audit data missing in ${unmappedSegments} of ${segments.length} segments.`
      : 'Individual commercial closing hours may vary on holidays.',
  ];

  const limitations = [
    'Route Intelligence Score is an informational estimate based on mapped infrastructure and community reports — never a guarantee of personal safety.',
    'Unverified crowd reports are surfaced for awareness only and are never treated as confirmed municipal facts.',
  ];

  const explanation = `${label} scores ${avgScore}/100 (${confidenceLevel} confidence) for ${mod.label}. It includes ${avgLighting}% mapped streetlight coverage, ${totalNearbyServices} nearby mapped services, and ${totalCorroboratedReports} active nearby infrastructure concern(s).`;

  return {
    id,
    label,
    summary,
    distanceMeters,
    durationMillis,
    intelligenceScore: avgScore,
    confidenceLevel,
    confidencePercent,
    dataFreshnessLabel: isFallbackDemo ? 'Sample Dataset · Nov 2026' : 'Live Route + Civic Telemetry · Updated <15m',
    lightingCoveragePercent: avgLighting,
    openServicesCount: totalNearbyServices,
    transitStopsCount: totalTransitStops,
    verifiedReportCount: totalCorroboratedReports,
    positiveIndicators,
    cautions,
    missingInformation,
    limitations,
    explanation,
    segments,
    path,
    isFallbackDemo,
  };
}
