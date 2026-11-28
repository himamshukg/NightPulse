import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Clock,
  Compass,
  ExternalLink,
  Eye,
  Info,
  Layers,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { DEMO_CENTER, DEMO_PATHS } from '../data/demoData';
import { assessRouteIntelligence, DEFAULT_WEIGHTS } from '../lib/scoring';
import type {
  AssessedRoute,
  CommunityReport,
  DepartureWindow,
  PublicFacilityPin,
  ScoringWeights,
  StreetlightAsset,
  TravelMode,
} from '../types/nightpulse';

interface MapsIntelligenceViewProps {
  mapsApiKey: string;
  quotaExceeded: boolean;
  demoMode: boolean;
  streetlights: StreetlightAsset[];
  reports: CommunityReport[];
  facilities: PublicFacilityPin[];
  activeRoute: AssessedRoute | null;
  onSelectRoute: (route: AssessedRoute) => void;
  onStartJourneyWithRoute: (route: AssessedRoute, origin: string, destination: string, mode: TravelMode) => void;
  onNotify: (tone: 'success' | 'warning' | 'info' | 'error', message: string) => void;
}

const PRESET_CORRIDORS = [
  {
    label: 'MG Road → Indiranagar 100ft Rd',
    origin: 'MG Road Metro Station, Bengaluru',
    destination: 'Indiranagar 100 Feet Road, Bengaluru',
    originPos: { lat: 12.9756, lng: 77.6066 },
    destPos: { lat: 12.9784, lng: 77.6408 },
  },
  {
    label: 'Cubbon Park → Trinity Metro',
    origin: 'Cubbon Park, Bengaluru',
    destination: 'Trinity Metro Station, Bengaluru',
    originPos: { lat: 12.9765, lng: 77.5975 },
    destPos: { lat: 12.9730, lng: 77.6170 },
  },
  {
    label: 'Richmond Circle → Domlur Hub',
    origin: 'Richmond Road, Bengaluru',
    destination: 'Domlur Flyover, Bengaluru',
    originPos: { lat: 12.9682, lng: 77.5985 },
    destPos: { lat: 12.9609, lng: 77.6387 },
  },
];

function RoutePolylines({
  routes,
  selectedRouteId,
  onSelect,
}: {
  routes: AssessedRoute[];
  selectedRouteId: string | null;
  onSelect: (id: string) => void;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib) return;
    const polylines: Array<{ setMap: (m: null) => void }> = [];

    routes.forEach((r) => {
      const isSelected = r.id === selectedRouteId;
      const strokeColor = isSelected
        ? '#14B8A6'
        : r.intelligenceScore >= 72
        ? '#8B5CF6'
        : '#F59E0B';
      const poly = new mapsLib.Polyline({
        path: r.path,
        map,
        strokeColor,
        strokeOpacity: isSelected ? 0.95 : 0.55,
        strokeWeight: isSelected ? 6 : 4,
        zIndex: isSelected ? 10 : 2,
      });
      poly.addListener('click', () => onSelect(r.id));
      polylines.push(poly);
    });

    return () => {
      polylines.forEach((p) => p.setMap(null));
    };
  }, [map, mapsLib, routes, selectedRouteId, onSelect]);

  return null;
}

function PlacesAutocompleteInput({
  label,
  value,
  onChange,
  onSelectPlace,
  placeholder,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  onSelectPlace: (label: string, coords?: { lat: number; lng: number }) => void;
  placeholder: string;
  disabled?: boolean;
}) {
  const placesLib = useMapsLibrary('places');
  const [suggestions, setSuggestions] = useState<
    Array<{ text: string; fetchCoords: () => Promise<{ lat: number; lng: number } | undefined> }>
  >([]);
  const [open, setOpen] = useState(false);
  const tokenRef = useRef<unknown>(null);

  useEffect(() => {
    if (!placesLib || disabled || value.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        if (!tokenRef.current) {
          tokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const { suggestions: raw } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: value,
            sessionToken: tokenRef.current as any,
            includedRegionCodes: ['in'],
          });
        const mapped = (raw || [])
          .filter((s: any) => s.placePrediction)
          .slice(0, 5)
          .map((s: any) => {
            const pred = s.placePrediction!;
            return {
              text: pred.text.text,
              fetchCoords: async () => {
                try {
                  const place = pred.toPlace();
                  await place.fetchFields({ fields: ['location', 'displayName'] });
                  tokenRef.current = null;
                  const loc = place.location;
                  if (loc) return { lat: loc.lat(), lng: loc.lng() };
                } catch {
                  return undefined;
                }
                return undefined;
              },
            };
          });
        setSuggestions(mapped);
        setOpen(mapped.length > 0);
      } catch {
        setSuggestions([]);
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [value, placesLib, disabled]);

  return (
    <div className="relative">
      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-teal-400 focus:outline-none"
      />
      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 mt-1 w-full rounded-xl border border-slate-200 dark:border-violet-500/30 bg-white dark:bg-[#17152F] shadow-xl overflow-hidden">
          {suggestions.map((item, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={async () => {
                  setOpen(false);
                  onChange(item.text);
                  const coords = await item.fetchCoords();
                  onSelectPlace(item.text, coords);
                }}
                className="w-full text-left px-3 py-2 text-xs text-slate-800 dark:text-slate-200 hover:bg-teal-500/10 transition flex items-center gap-2"
              >
                <MapPin className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                <span className="truncate">{item.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LiveRoutesEngine({
  originPos,
  destPos,
  travelMode,
  triggerCount,
  onComputed,
  onError,
}: {
  originPos: { lat: number; lng: number };
  destPos: { lat: number; lng: number };
  travelMode: TravelMode;
  triggerCount: number;
  onComputed: (
    rawRoutes: Array<{
      id: string;
      label: string;
      summary: string;
      distanceMeters: number;
      durationMillis: number;
      path: Array<{ lat: number; lng: number }>;
    }>
  ) => void;
  onError: (msg: string) => void;
}) {
  const routesLib = useMapsLibrary('routes');

  useEffect(() => {
    if (!routesLib || triggerCount === 0) return;
    let cancelled = false;

    const run = async () => {
      try {
        const gMode =
          travelMode === 'WALKING'
            ? routesLib.TravelMode.WALKING
            : travelMode === 'TRANSIT'
            ? routesLib.TravelMode.TRANSIT
            : routesLib.TravelMode.DRIVING;

        const { routes } = await routesLib.Route.computeRoutes({
          origin: originPos,
          destination: destPos,
          travelMode: gMode,
          provideRouteAlternatives: true,
          fields: ['path', 'distanceMeters', 'durationMillis', 'routeLabels', 'legs'],
        });

        if (cancelled) return;
        if (!routes || routes.length === 0) {
          onError('No live Google route returned for this pair. Displaying sample fallback.');
          return;
        }

        const mapped = routes.slice(0, 3).map((r: any, idx: number) => {
          const pts = (r.path || []).map((p: any) => ({
            lat: typeof p.lat === 'function' ? p.lat() : p.lat,
            lng: typeof p.lng === 'function' ? p.lng() : p.lng,
          }));
          return {
            id: `live-route-${idx}-${Date.now()}`,
            label: `Route ${String.fromCharCode(65 + idx)}`,
            summary:
              r.legs?.[0]?.steps?.[0]?.instructions?.replace(/<[^>]+>/g, '').slice(0, 48) ||
              `Computed ${travelMode.toLowerCase()} corridor`,
            distanceMeters: Number(r.distanceMeters || 3400),
            durationMillis: Number(r.durationMillis || 780000),
            path: pts.length > 1 ? pts : DEMO_PATHS.routeA,
          };
        });
        onComputed(mapped);
      } catch (err) {
        if (!cancelled) {
          onError(err instanceof Error ? err.message : 'Routes API request failed.');
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [routesLib, triggerCount, originPos, destPos, travelMode, onComputed, onError]);

  return null;
}

export function MapsIntelligenceView({
  mapsApiKey,
  quotaExceeded,
  demoMode,
  streetlights,
  reports,
  facilities,
  activeRoute,
  onSelectRoute,
  onStartJourneyWithRoute,
  onNotify,
}: MapsIntelligenceViewProps) {
  const [originText, setOriginText] = useState(PRESET_CORRIDORS[0].origin);
  const [destText, setDestText] = useState(PRESET_CORRIDORS[0].destination);
  const [originPos, setOriginPos] = useState(PRESET_CORRIDORS[0].originPos);
  const [destPos, setDestPos] = useState(PRESET_CORRIDORS[0].destPos);
  const [travelMode, setTravelMode] = useState<TravelMode>('WALKING');
  const [departureWindow, setDepartureWindow] = useState<DepartureWindow>('late_night');
  const [weights, setWeights] = useState<ScoringWeights>(DEFAULT_WEIGHTS);
  const [showWeights, setShowWeights] = useState(false);

  const [layers, setLayers] = useState({
    streetlights: true,
    outages: true,
    reports: true,
    facilities: true,
  });

  const [selectedPin, setSelectedPin] = useState<{
    lat: number;
    lng: number;
    title: string;
    subtitle: string;
    source: string;
  } | null>(null);

  const [liveRouteTrigger, setLiveRouteTrigger] = useState(0);
  const [computedRawRoutes, setComputedRawRoutes] = useState<
    Array<{
      id: string;
      label: string;
      summary: string;
      distanceMeters: number;
      durationMillis: number;
      path: Array<{ lat: number; lng: number }>;
      isFallbackDemo?: boolean;
    }>
  >([
    {
      id: 'demo-a',
      label: 'Route A',
      summary: 'MG Road & Indiranagar 100ft Illuminated Arterial',
      distanceMeters: 4850,
      durationMillis: 19 * 60 * 1000,
      path: DEMO_PATHS.routeA,
      isFallbackDemo: true,
    },
    {
      id: 'demo-b',
      label: 'Route B',
      summary: 'Ulsoor Service Lane & Domlur Shortcut',
      distanceMeters: 4320,
      durationMillis: 16 * 60 * 1000,
      path: DEMO_PATHS.routeB,
      isFallbackDemo: true,
    },
    {
      id: 'demo-c',
      label: 'Route C',
      summary: 'Richmond & Langford Residential Cross',
      distanceMeters: 5210,
      durationMillis: 22 * 60 * 1000,
      path: DEMO_PATHS.routeC,
      isFallbackDemo: true,
    },
  ]);

  const [aiExplainLoading, setAiExplainLoading] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<{
    model?: string;
    narrative?: string;
    keyStrengths?: string[];
    keyRisks?: string[];
    dataLimitations?: string[];
  } | null>(null);

  const [mapsGroundQuery, setMapsGroundQuery] = useState('24 hour pharmacies and metro hubs near Indiranagar');
  const [mapsGroundResult, setMapsGroundResult] = useState<{
    text: string;
    places: Array<{ uri: string; title: string }>;
  } | null>(null);
  const [mapsGroundLoading, setMapsGroundLoading] = useState(false);

  const assessedRoutes = useMemo(() => {
    return computedRawRoutes.map((raw) =>
      assessRouteIntelligence({
        ...raw,
        departureWindow,
        weights,
        streetlights,
        reports,
        facilities,
        isFallbackDemo: Boolean(raw.isFallbackDemo || demoMode),
      })
    );
  }, [computedRawRoutes, departureWindow, weights, streetlights, reports, facilities, demoMode]);

  const currentSelected = useMemo(() => {
    if (activeRoute) {
      const match = assessedRoutes.find((r) => r.id === activeRoute.id);
      if (match) return match;
    }
    return assessedRoutes[0] || null;
  }, [assessedRoutes, activeRoute]);

  useEffect(() => {
    if (currentSelected) {
      onSelectRoute(currentSelected);
    }
  }, [currentSelected, onSelectRoute]);

  const handleComputeClick = () => {
    if (mapsApiKey && !quotaExceeded && !demoMode) {
      setLiveRouteTrigger((c) => c + 1);
      onNotify('info', 'Requesting live alternative routes from Google Maps Routes API...');
    } else {
      setComputedRawRoutes([
        {
          id: 'demo-a',
          label: 'Route A',
          summary: `${originText.split(',')[0]} → ${destText.split(',')[0]} (Primary Arterial)`,
          distanceMeters: 4850,
          durationMillis: travelMode === 'WALKING' ? 46 * 60 * 1000 : 18 * 60 * 1000,
          path: DEMO_PATHS.routeA,
          isFallbackDemo: true,
        },
        {
          id: 'demo-b',
          label: 'Route B',
          summary: `${originText.split(',')[0]} → ${destText.split(',')[0]} (Service Shortcut)`,
          distanceMeters: 4320,
          durationMillis: travelMode === 'WALKING' ? 41 * 60 * 1000 : 15 * 60 * 1000,
          path: DEMO_PATHS.routeB,
          isFallbackDemo: true,
        },
        {
          id: 'demo-c',
          label: 'Route C',
          summary: `${originText.split(',')[0]} → ${destText.split(',')[0]} (Residential Cross)`,
          distanceMeters: 5210,
          durationMillis: travelMode === 'WALKING' ? 50 * 60 * 1000 : 21 * 60 * 1000,
          path: DEMO_PATHS.routeC,
          isFallbackDemo: true,
        },
      ]);
      onNotify('info', 'Recalculated NightPulse corridor scores using demonstration baseline.');
    }
  };

  const handleLiveComputed = useCallback(
    (
      rawRoutes: Array<{
        id: string;
        label: string;
        summary: string;
        distanceMeters: number;
        durationMillis: number;
        path: Array<{ lat: number; lng: number }>;
      }>
    ) => {
      setComputedRawRoutes(rawRoutes.map((r) => ({ ...r, isFallbackDemo: false })));
      onNotify('success', `Evaluated ${rawRoutes.length} live Google Maps route(s).`);
    },
    [onNotify]
  );

  const handleLiveError = useCallback(
    (msg: string) => {
      onNotify('warning', `${msg} Using clearly labeled sample geometry.`);
    },
    [onNotify]
  );

  const handleExplainWithAI = async (deepThinking: boolean) => {
    if (!currentSelected) return;
    setAiExplainLoading(true);
    try {
      const res = await fetch('/api/v1/ai/explain-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: currentSelected, deepThinking }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(
          'warning',
          data.requiresPaidKey
            ? `${data.error} (Paid Gemini key required for this model; try standard explanation.)`
            : data.error || 'AI explanation failed.'
        );
        return;
      }
      setAiExplanation(data);
    } catch {
      onNotify('error', 'Failed to connect to NightPulse AI explainability service.');
    } finally {
      setAiExplainLoading(false);
    }
  };

  const handleMapsGrounding = async () => {
    if (!mapsGroundQuery.trim()) return;
    setMapsGroundLoading(true);
    try {
      const res = await fetch('/api/v1/ai/ground-maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: mapsGroundQuery,
          lat: originPos.lat,
          lng: originPos.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify('warning', data.error || 'Maps grounding request failed.');
        return;
      }
      setMapsGroundResult({ text: data.text, places: data.places || [] });
    } catch {
      onNotify('error', 'Failed to reach Maps Grounding endpoint.');
    } finally {
      setMapsGroundLoading(false);
    }
  };

  const canRenderGoogleMap = Boolean(mapsApiKey) && !quotaExceeded;

  const mapContent = (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Smart Route Intelligence
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Compare corridors by mapped lighting, open public services, transit access, and corroborated reports — with transparent confidence ratings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {PRESET_CORRIDORS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setOriginText(p.origin);
                setDestText(p.destination);
                setOriginPos(p.originPos);
                setDestPos(p.destPos);
              }}
              className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#17152F] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-400 transition"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Route Planner Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            {canRenderGoogleMap ? (
              <PlacesAutocompleteInput
                label="Origin"
                value={originText}
                onChange={setOriginText}
                onSelectPlace={(lbl, coords) => {
                  setOriginText(lbl);
                  if (coords) setOriginPos(coords);
                }}
                placeholder="Start point..."
              />
            ) : (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Origin
                </label>
                <input
                  type="text"
                  value={originText}
                  onChange={(e) => setOriginText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            )}
          </div>
          <div className="md:col-span-4">
            {canRenderGoogleMap ? (
              <PlacesAutocompleteInput
                label="Destination"
                value={destText}
                onChange={setDestText}
                onSelectPlace={(lbl, coords) => {
                  setDestText(lbl);
                  if (coords) setDestPos(coords);
                }}
                placeholder="Destination..."
              />
            ) : (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Destination
                </label>
                <input
                  type="text"
                  value={destText}
                  onChange={(e) => setDestText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            )}
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Mode
            </label>
            <select
              value={travelMode}
              onChange={(e) => setTravelMode(e.target.value as TravelMode)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="WALKING">Walking</option>
              <option value="TRANSIT">Public Transit</option>
              <option value="DRIVING">Cab / Car</option>
              <option value="TWO_WHEELER">Two-Wheeler</option>
            </select>
          </div>
          <div className="md:col-span-2 flex gap-2">
            <button
              type="button"
              onClick={handleComputeClick}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-teal-400 transition"
            >
              <Compass className="h-4 w-4" />
              Assess
            </button>
            <button
              type="button"
              onClick={() => setShowWeights((s) => !s)}
              title="Adjust scoring weights"
              className="rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <Sliders className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Temporal Departure Simulator + Layers */}
        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" /> Departure Window:
            </span>
            {(
              [
                ['daytime', 'Daytime'],
                ['evening', 'Evening'],
                ['late_night', 'Late Night'],
                ['early_morning', 'Early Morning'],
              ] as Array<[DepartureWindow, string]>
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setDepartureWindow(val)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  departureWindow === val
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 dark:bg-[#0D0B1A] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400">
              <Layers className="h-3.5 w-3.5" /> Layers:
            </span>
            {(
              [
                ['streetlights', 'Streetlights'],
                ['outages', 'Outages'],
                ['reports', 'Community Reports'],
                ['facilities', 'Public Facilities'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={(e) => setLayers((prev) => ({ ...prev, [key]: e.target.checked }))}
                  className="accent-teal-500 rounded"
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        {/* Configurable Scoring Weights Panel */}
        {showWeights && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-5 gap-3">
            {(
              [
                ['lightingCoverage', 'Streetlight Coverage'],
                ['roadActivity', 'Evening Activity'],
                ['publicTransport', 'Transit Access'],
                ['openServices', 'Open Facilities'],
                ['verifiedReportsPenalty', 'Report Penalty'],
              ] as Array<[keyof ScoringWeights, string]>
            ).map(([k, lbl]) => (
              <div key={k} className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-2.5 border border-slate-200 dark:border-white/10">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300">{lbl}</span>
                  <span className="font-mono font-semibold text-teal-600 dark:text-teal-400">
                    {Math.round(weights[k] * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.5}
                  step={0.05}
                  value={weights[k]}
                  onChange={(e) => setWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                  className="w-full accent-teal-500"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Split: Interactive Map + Route Comparison Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="relative h-[440px] w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#0D0B1A]">
            {canRenderGoogleMap ? (
              <>
                <GoogleMap
                  defaultCenter={DEMO_CENTER}
                  defaultZoom={14}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  gestureHandling="greedy"
                  colorScheme="DARK"
                  className="w-full h-full"
                >
                  <LiveRoutesEngine
                    originPos={originPos}
                    destPos={destPos}
                    travelMode={travelMode}
                    triggerCount={liveRouteTrigger}
                    onComputed={handleLiveComputed}
                    onError={handleLiveError}
                  />
                  <RoutePolylines
                    routes={assessedRoutes}
                    selectedRouteId={currentSelected?.id || null}
                    onSelect={(id) => {
                      const found = assessedRoutes.find((r) => r.id === id);
                      if (found) onSelectRoute(found);
                    }}
                  />

                  <AdvancedMarker
                    position={originPos}
                    onClick={() =>
                      setSelectedPin({
                        ...originPos,
                        title: 'Origin',
                        subtitle: originText,
                        source: 'User Route Origin',
                      })
                    }
                  >
                    <Pin background="#14B8A6" borderColor="#042F2E" glyphColor="#042F2E" />
                  </AdvancedMarker>

                  <AdvancedMarker
                    position={destPos}
                    onClick={() =>
                      setSelectedPin({
                        ...destPos,
                        title: 'Destination',
                        subtitle: destText,
                        source: 'User Route Destination',
                      })
                    }
                  >
                    <Pin background="#8B5CF6" borderColor="#2E1065" glyphColor="#FFFFFF" />
                  </AdvancedMarker>

                  {layers.streetlights &&
                    streetlights
                      .filter((s) => s.status === 'operational')
                      .map((s) => (
                        <AdvancedMarker
                          key={s.id}
                          position={{ lat: s.lat, lng: s.lng }}
                          onClick={() =>
                            setSelectedPin({
                              lat: s.lat,
                              lng: s.lng,
                              title: `Pole ${s.poleCode} (Operational)`,
                              subtitle: `${s.corridor} · Verified ${new Date(s.lastVerifiedAt).toLocaleDateString()}`,
                              source: demoMode ? 'Sample Civic Dataset' : 'Civic Telemetry',
                            })
                          }
                        >
                          <Pin background="#22C55E" borderColor="#052E16" glyphColor="#052E16" scale={0.75} />
                        </AdvancedMarker>
                      ))}

                  {layers.outages &&
                    streetlights
                      .filter((s) => s.status !== 'operational')
                      .map((s) => (
                        <AdvancedMarker
                          key={s.id}
                          position={{ lat: s.lat, lng: s.lng }}
                          onClick={() =>
                            setSelectedPin({
                              lat: s.lat,
                              lng: s.lng,
                              title: `Pole ${s.poleCode} (${s.status.replace(/_/g, ' ')})`,
                              subtitle: `${s.corridor} · Updated ${new Date(s.lastVerifiedAt).toLocaleDateString()}`,
                              source: 'Community / Maintenance Dataset',
                            })
                          }
                        >
                          <Pin background="#F59E0B" borderColor="#451A03" glyphColor="#451A03" scale={0.85} />
                        </AdvancedMarker>
                      ))}

                  {layers.reports &&
                    reports.map((r) => (
                      <AdvancedMarker
                        key={r.id}
                        position={{ lat: r.lat, lng: r.lng }}
                        onClick={() =>
                          setSelectedPin({
                            lat: r.lat,
                            lng: r.lng,
                            title: r.title,
                            subtitle: `${r.corroborationCount} report(s) · Status: ${r.status.replace(/_/g, ' ')}`,
                            source: 'Community Report (Aware Only)',
                          })
                        }
                      >
                        <Pin background="#EF4444" borderColor="#450A0A" glyphColor="#FFFFFF" scale={0.85} />
                      </AdvancedMarker>
                    ))}

                  {layers.facilities &&
                    facilities.map((f) => (
                      <AdvancedMarker
                        key={f.id}
                        position={{ lat: f.lat, lng: f.lng }}
                        onClick={() =>
                          setSelectedPin({
                            lat: f.lat,
                            lng: f.lng,
                            title: f.name,
                            subtitle: `${f.kind.toUpperCase()} · ${f.openStatus}`,
                            source: f.source,
                          })
                        }
                      >
                        <Pin background="#38BDF8" borderColor="#082F49" glyphColor="#082F49" scale={0.8} />
                      </AdvancedMarker>
                    ))}

                  {selectedPin && (
                    <InfoWindow
                      position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
                      onCloseClick={() => setSelectedPin(null)}
                    >
                      <div className="max-w-xs p-1 text-slate-900">
                        <p className="font-bold text-xs">{selectedPin.title}</p>
                        <p className="text-xs text-slate-700 mt-0.5">{selectedPin.subtitle}</p>
                        <p className="text-[11px] text-slate-500 mt-1">Source: {selectedPin.source}</p>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </>
            ) : (
              /* Non-blank interactive fallback schematic if Maps key unavailable or quota exceeded */
              <div className="h-full w-full flex flex-col justify-between p-5 bg-[#0D0B1A] text-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-amber-300">
                    {quotaExceeded
                      ? 'Google Maps demo quota exceeded — interactive corridor schematic active'
                      : 'Interactive Corridor Schematic (Demo Baseline)'}
                  </span>
                  <span className="text-xs text-slate-400">Bengaluru Reference Grid</span>
                </div>
                <svg viewBox="0 0 600 260" className="w-full h-64">
                  <defs>
                    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="600" height="260" fill="url(#grid)" />
                  <path d="M 60 150 Q 200 75 340 90 T 540 95" fill="none" stroke="#14B8A6" strokeWidth="5" />
                  <path d="M 60 150 Q 220 155 340 165 T 540 95" fill="none" stroke="#F59E0B" strokeWidth="3.5" strokeDasharray="6 4" />
                  <path d="M 60 150 Q 190 225 350 200 T 540 95" fill="none" stroke="#8B5CF6" strokeWidth="3.5" />
                  <circle cx="60" cy="150" r="7" fill="#14B8A6" />
                  <text x="48" y="135" fill="#E2E8F0" fontSize="11">Origin</text>
                  <circle cx="540" cy="95" r="7" fill="#8B5CF6" />
                  <text x="490" y="80" fill="#E2E8F0" fontSize="11">Destination</text>
                  <circle cx="290" cy="162" r="5" fill="#EF4444" />
                  <text x="235" y="182" fill="#FCA5A5" fontSize="10">Outage Report</text>
                </svg>
                <p className="text-xs text-slate-400">
                  Route intelligence calculations remain active below across lighting, transit, facility, and community report layers.
                </p>
              </div>
            )}
          </div>

          {/* Google Maps Grounding Lookup */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-teal-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Nearby Open Services Lookup (Google Maps Grounding)
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">gemini-4-hydrogen</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={mapsGroundQuery}
                onChange={(e) => setMapsGroundQuery(e.target.value)}
                placeholder="Search 24h pharmacies, metro hubs, hospitals near corridor..."
                className="flex-1 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleMapsGrounding}
                disabled={mapsGroundLoading}
                className="rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition inline-flex items-center gap-1.5"
              >
                {mapsGroundLoading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
                Ground Places
              </button>
            </div>
            {mapsGroundResult && (
              <div className="mt-3 rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3 text-xs space-y-2 border border-slate-200 dark:border-white/10">
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {mapsGroundResult.text}
                </p>
                {mapsGroundResult.places.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex flex-wrap gap-2">
                    {mapsGroundResult.places.map((p, idx) => (
                      <a
                        key={idx}
                        href={p.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-500/15 px-2.5 py-1 text-teal-600 dark:text-teal-300 hover:underline font-medium"
                      >
                        {p.title}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Route Comparison & Explainability */}
        <div className="lg:col-span-5 space-y-4">
          <div className="space-y-3">
            {assessedRoutes.map((route) => {
              const selected = currentSelected?.id === route.id;
              return (
                <div
                  key={route.id}
                  onClick={() => onSelectRoute(route)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onSelectRoute(route)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    selected
                      ? 'border-teal-400 bg-teal-500/5 dark:bg-[#1C1A38] shadow-md'
                      : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] hover:border-violet-400/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-slate-900 dark:text-white text-sm">
                          {route.label}
                        </span>
                        <span>/</span>
                        <span>{route.isFallbackDemo ? 'Sample Dataset' : 'Live Route'}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {route.summary}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-2xl font-bold font-mono tabular-nums text-teal-600 dark:text-teal-400">
                        {route.intelligenceScore}
                        <span className="text-xs text-slate-400">/100</span>
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {route.confidenceLevel} confidence ({route.confidencePercent}%)
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-4 gap-2 text-xs border-t border-slate-200 dark:border-white/10 pt-2.5">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Distance</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">
                        {(route.distanceMeters / 1000).toFixed(1)} km
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">ETA</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">
                        {Math.round(route.durationMillis / 60000)} min
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Lighting</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">
                        {route.lightingCoveragePercent}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Concerns</div>
                      <div className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                        {route.verifiedReportCount}
                      </div>
                    </div>
                  </div>

                  {selected && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartJourneyWithRoute(route, originText, destText, travelMode);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 transition"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Start Journey Guardian
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExplainWithAI(false);
                        }}
                        disabled={aiExplainLoading}
                        className="inline-flex items-center gap-1 rounded-xl border border-violet-500/40 px-3 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/10 transition"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Explain Score
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExplainWithAI(true);
                        }}
                        disabled={aiExplainLoading}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition"
                      >
                        Deep Audit
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Evidence & Explainability Drawer */}
          {currentSelected && (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Eye className="h-4 w-4 text-teal-400" />
                  Route Evidence & Limitations
                </h3>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {currentSelected.dataFreshnessLabel}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {currentSelected.explanation}
              </p>

              {aiExplanation && (
                <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 text-xs space-y-1.5">
                  <div className="font-semibold text-violet-700 dark:text-violet-300 flex items-center justify-between">
                    <span>AI Route Transparency Brief</span>
                    <span className="font-mono text-[11px]">{aiExplanation.model}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                    {aiExplanation.narrative}
                  </p>
                </div>
              )}

              {/* Segments */}
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {currentSelected.segments.map((seg) => (
                  <div
                    key={seg.id}
                    className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-2.5 border border-slate-200 dark:border-white/10 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-slate-800 dark:text-slate-200">{seg.name}</span>
                      <span className="font-mono text-teal-600 dark:text-teal-400">
                        {seg.segmentScore}/100 · {seg.confidence}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 mt-1">{seg.explanation}</p>
                    {seg.missingData.length > 0 && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                        Gap: {seg.missingData[0]}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Honest Limitations */}
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  Important Scoring Limitations
                </div>
                {currentSelected.limitations.map((lim, i) => (
                  <p key={i} className="leading-snug opacity-90">
                    • {lim}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (canRenderGoogleMap) {
    return <APIProvider apiKey={mapsApiKey}>{mapContent}</APIProvider>;
  }
  return mapContent;
}
