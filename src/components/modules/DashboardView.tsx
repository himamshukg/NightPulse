import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Compass,
  Eye,
  EyeOff,
  LayoutGrid,
  Navigation,
  Pin,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { WorkspaceCalendarEvent } from '../../lib/workspace';
import type {
  AssessedRoute,
  CommunityReport,
  JourneySession,
  TrustedContact,
  UserRole,
} from '../../types/nightpulse';

interface DashboardViewProps {
  userName: string;
  role: UserRole;
  demoMode: boolean;
  activeRoute: AssessedRoute | null;
  activeJourney: JourneySession | null;
  contacts: TrustedContact[];
  reports: CommunityReport[];
  calendarEvents: WorkspaceCalendarEvent[];
  workspaceConnected: boolean;
  onFetchCalendar: () => void;
  onScheduleCalendarCheckin: () => void;
  onNavigateTab: (tab: string) => void;
}

type WidgetId = 'planner' | 'calendar' | 'circle' | 'reports' | 'ai';

const WIDGET_LABELS: Record<WidgetId, string> = {
  planner: 'Quick Journey & Active Route',
  calendar: 'Google Calendar Evening Events',
  circle: 'Trusted Circle Readiness',
  reports: 'Recent Corridor Reports',
  ai: 'AI Corridor Recommendations',
};

export function DashboardView({
  userName,
  role,
  demoMode,
  activeRoute,
  activeJourney,
  contacts,
  reports,
  calendarEvents,
  workspaceConnected,
  onFetchCalendar,
  onScheduleCalendarCheckin,
  onNavigateTab,
}: DashboardViewProps) {
  const [widgetOrder, setWidgetOrder] = useState<WidgetId[]>([
    'planner',
    'calendar',
    'circle',
    'reports',
    'ai',
  ]);
  const [hiddenWidgets, setHiddenWidgets] = useState<Record<string, boolean>>({});
  const [pinnedWidgets, setPinnedWidgets] = useState<Record<string, boolean>>({ planner: true });
  const [compact, setCompact] = useState(false);

  const moveWidget = (id: WidgetId, dir: -1 | 1) => {
    const idx = widgetOrder.indexOf(id);
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= widgetOrder.length) return;
    const copy = [...widgetOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setWidgetOrder(copy);
  };

  const orderedVisible = [...widgetOrder].sort((a, b) => {
    const pa = pinnedWidgets[a] ? 1 : 0;
    const pb = pinnedWidgets[b] ? 1 : 0;
    return pb - pa;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-teal-600 dark:text-teal-400">
            {demoMode ? 'Demonstration Workspace' : 'Live Signed-In Workspace'} · Role: {role.replace(/_/g, ' ')}
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Good evening, {userName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCompact((c) => !c)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#17152F] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            {compact ? 'Detailed View' : 'Compact View'}
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('routes')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400 transition"
          >
            <Compass className="h-3.5 w-3.5" />
            Assess Route
          </button>
        </div>
      </div>

      {/* Hidden widget restore strip */}
      {Object.values(hiddenWidgets).some(Boolean) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#17152F] px-3 py-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Hidden widgets:</span>
          {(Object.keys(hiddenWidgets) as WidgetId[])
            .filter((k) => hiddenWidgets[k])
            .map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setHiddenWidgets((h) => ({ ...h, [k]: false }))}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-500/15 px-2 py-1 text-teal-600 dark:text-teal-300 font-medium"
              >
                <Eye className="h-3 w-3" /> Show {WIDGET_LABELS[k]}
              </button>
            ))}
        </div>
      )}

      {/* Customizable Widget Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {orderedVisible
          .filter((id) => !hiddenWidgets[id])
          .map((id) => (
            <div
              key={id}
              className={`rounded-2xl border ${
                pinnedWidgets[id]
                  ? 'border-teal-500/40 dark:border-teal-400/30'
                  : 'border-slate-200 dark:border-white/10'
              } bg-white dark:bg-[#17152F] ${compact ? 'p-4' : 'p-5'} space-y-3`}
            >
              {/* Widget Controls Bar */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {WIDGET_LABELS[id]}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Pin widget"
                    onClick={() => setPinnedWidgets((p) => ({ ...p, [id]: !p[id] }))}
                    className={`rounded p-1 ${
                      pinnedWidgets[id] ? 'text-teal-400' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Move up"
                    onClick={() => moveWidget(id, -1)}
                    className="rounded p-1 text-slate-400 hover:text-slate-200"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Move down"
                    onClick={() => moveWidget(id, 1)}
                    className="rounded p-1 text-slate-400 hover:text-slate-200"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Hide widget"
                    onClick={() => setHiddenWidgets((h) => ({ ...h, [id]: true }))}
                    className="rounded p-1 text-slate-400 hover:text-rose-400"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {id === 'planner' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-base font-bold text-slate-900 dark:text-white">
                        {activeJourney
                          ? `${activeJourney.originLabel.split(',')[0]} → ${activeJourney.destinationLabel.split(',')[0]}`
                          : activeRoute?.label || 'MG Road → Indiranagar 100ft Rd'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {activeJourney
                          ? `Guardian Status: ${activeJourney.status.replace(/_/g, ' ')} · ETA ${activeJourney.expectedArrival}`
                          : activeRoute
                          ? `${activeRoute.lightingCoveragePercent}% mapped lighting · ${activeRoute.confidenceLevel} confidence`
                          : 'Assess a route to inspect segment evidence.'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold font-mono tabular-nums text-teal-600 dark:text-teal-400">
                        {activeRoute?.intelligenceScore ?? 82}
                        <span className="text-xs text-slate-400">/100</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('guardian')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Open Guardian
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('vehicle')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verify Vehicle
                    </button>
                  </div>
                </div>
              )}

              {id === 'calendar' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      {workspaceConnected
                        ? 'Google Calendar connected (in-memory OAuth).'
                        : 'Sign in with Google Workspace to sync upcoming evening trips.'}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={onFetchCalendar}
                        className="rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                      >
                        Sync Events
                      </button>
                      <button
                        type="button"
                        onClick={onScheduleCalendarCheckin}
                        className="rounded-lg border border-teal-500/40 px-2.5 py-1.5 text-xs font-semibold text-teal-600 dark:text-teal-300"
                      >
                        + Check-In Event
                      </button>
                    </div>
                  </div>
                  {calendarEvents.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {calendarEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-2.5 border border-slate-200 dark:border-white/10 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {ev.summary}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400 truncate">
                              {ev.location || 'No location set'}
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-teal-400 shrink-0">
                            {ev.start ? new Date(ev.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'All day'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-violet-400 shrink-0" />
                      Click Sync Events after Google Sign-In to view upcoming evening commitments.
                    </div>
                  )}
                </div>
              )}

              {id === 'circle' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {contacts.filter((c) => c.status === 'active').length} Active Trusted Contact(s)
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('circle')}
                      className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Users className="h-3.5 w-3.5" /> Manage Circle
                    </button>
                  </div>
                  <div className="space-y-2">
                    {contacts.slice(0, 3).map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-xs border border-slate-200 dark:border-white/10"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{c.name}</div>
                          <div className="text-slate-500 dark:text-slate-400">
                            {c.relationship} · {c.priority}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-teal-500">
                          {c.emergencyAlert ? 'Emergency Ready' : 'Journey Only'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {id === 'reports' && (
                <div className="space-y-2.5">
                  {reports.slice(0, 3).map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-2.5 border border-slate-200 dark:border-white/10 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-white">
                        <span className="truncate">{r.title}</span>
                        <span className="font-mono text-amber-500 shrink-0 ml-2">
                          {r.corroborationCount} reports
                        </span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5 truncate">{r.locationLabel}</p>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => onNavigateTab('community')}
                    className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    Open Community & Civic Queue →
                  </button>
                </div>
              )}

              {id === 'ai' && (
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl bg-violet-500/10 border border-violet-500/25 p-3 text-slate-700 dark:text-slate-200 leading-relaxed">
                    <div className="font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5 mb-1">
                      <Sparkles className="h-3.5 w-3.5" /> Corridor Advisory Summary
                    </div>
                    {activeRoute
                      ? `${activeRoute.label} shows ${activeRoute.lightingCoveragePercent}% operational streetlight coverage. Check out-of-service poles along Ulsoor service lanes before departing after 21:30.`
                      : 'Select a route in Smart Route Intelligence to generate a tailored pre-trip summary.'}
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('ai')}
                    className="rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    Open AI & Voice Studio
                  </button>
                </div>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}
