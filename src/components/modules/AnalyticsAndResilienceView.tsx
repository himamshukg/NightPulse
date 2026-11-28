import React from 'react';
import { BarChart3, CloudOff, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import type {
  AssessedRoute,
  CommunityReport,
  InfrastructureIssue,
  OfflineQueuedItem,
  StreetlightAsset,
} from '../../types/nightpulse';

interface AnalyticsAndResilienceViewProps {
  demoMode: boolean;
  streetlights: StreetlightAsset[];
  reports: CommunityReport[];
  issues: InfrastructureIssue[];
  activeRoute: AssessedRoute | null;
  simulatedOffline: boolean;
  onToggleOffline: () => void;
  offlineQueue: OfflineQueuedItem[];
  onQueueTestCheckIn: () => void;
  onSyncQueue: () => void;
  cacheTimestamp?: string;
  cacheStale: boolean;
}

export function AnalyticsAndResilienceView({
  demoMode,
  streetlights,
  reports,
  issues,
  activeRoute,
  simulatedOffline,
  onToggleOffline,
  offlineQueue,
  onQueueTestCheckIn,
  onSyncQueue,
  cacheTimestamp,
  cacheStale,
}: AnalyticsAndResilienceViewProps) {
  const operationalLights = streetlights.filter((s) => s.status === 'operational').length;
  const lightingPct = streetlights.length ? Math.round((operationalLights / streetlights.length) * 100) : 0;

  const categoryCounts = reports.reduce<Record<string, number>>((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {});

  const resolvedIssues = issues.filter((i) => i.status === 'resolved' || i.status === 'closed').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Safety Analytics & Low-Connectivity Resilience
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Transparent infrastructure coverage distributions with explicit sample-size context and offline sync queue controls.
        </p>
      </div>

      {/* Analytics KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Streetlight Coverage</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-600 dark:text-teal-400 mt-1">
            {lightingPct}%
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            n={streetlights.length} mapped poles ({demoMode ? 'Sample' : 'Active'})
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Route Score</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {activeRoute?.intelligenceScore ?? 81}/100
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {activeRoute?.confidenceLevel ?? 'Moderate'} confidence
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Community Reports</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-500 mt-1">
            {reports.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {reports.filter((r) => r.corroborationCount >= 3).length} spatially corroborated (3+)
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Civic Ticket Resolution</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-violet-500 mt-1">
            {resolvedIssues}/{issues.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Municipal maintenance tickets
          </div>
        </div>
      </div>

      {/* SVG Charts + Resilience Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-teal-400" />
            Reported Infrastructure Categories
          </h2>
          <div className="space-y-3">
            {Object.entries(categoryCounts).map(([cat, count]) => {
              const pct = Math.round((count / Math.max(1, reports.length)) * 100);
              return (
                <div key={cat} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-slate-700 dark:text-slate-200 capitalize">
                      {cat.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#0D0B1A] overflow-hidden">
                    <div className="h-full bg-teal-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Low-Connectivity Resilience Engine */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {simulatedOffline ? (
                <WifiOff className="h-4 w-4 text-amber-400" />
              ) : (
                <Wifi className="h-4 w-4 text-teal-400" />
              )}
              Low-Connectivity Resilience Engine
            </h2>
            <button
              type="button"
              onClick={onToggleOffline}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                simulatedOffline
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-100 dark:bg-[#0D0B1A] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10'
              }`}
            >
              {simulatedOffline ? 'Offline Mode Active (Click to Reconnect)' : 'Simulate Poor Connectivity'}
            </button>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3.5 border border-slate-200 dark:border-white/10 text-xs space-y-1">
            <div className="font-semibold text-slate-900 dark:text-white">
              Local Cached Route & Emergency Bundle
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              Cached At: {cacheTimestamp ? new Date(cacheTimestamp).toLocaleString() : 'Just now'} ·{' '}
              <span className={cacheStale ? 'text-amber-500 font-semibold' : 'text-emerald-500'}>
                {cacheStale ? 'Stale (>12h) — refresh recommended' : 'Fresh offline backup'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onQueueTestCheckIn}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <CloudOff className="h-3.5 w-3.5 text-amber-400" />
              Queue Check-In Locally
            </button>
            <button
              type="button"
              onClick={onSyncQueue}
              disabled={simulatedOffline}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Pending Queue ({offlineQueue.filter((q) => q.status === 'queued').length})
            </button>
          </div>

          <div className="space-y-2 max-h-40 overflow-y-auto">
            {offlineQueue.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No pending offline items queued.</p>
            ) : (
              offlineQueue.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-xs border border-slate-200 dark:border-white/10"
                >
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {item.type} · {new Date(item.queuedAt).toLocaleTimeString()}
                  </span>
                  <span
                    className={`font-semibold ${
                      item.status === 'synced' ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
