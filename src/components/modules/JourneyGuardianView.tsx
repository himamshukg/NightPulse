import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Link2Off,
  Mail,
  Navigation,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react';
import type { JourneySession, JourneyStatus } from '../../types/nightpulse';

interface JourneyGuardianViewProps {
  activeJourney: JourneySession | null;
  journeys: JourneySession[];
  onUpdateJourney: (journey: JourneySession) => void;
  onSendArrivalEmail: (journey: JourneySession) => void;
  onNotify: (tone: 'success' | 'warning' | 'info' | 'error', message: string) => void;
}

export function JourneyGuardianView({
  activeJourney,
  journeys,
  onUpdateJourney,
  onSendArrivalEmail,
  onNotify,
}: JourneyGuardianViewProps) {
  const [companionMode, setCompanionMode] = useState(false);
  const current = activeJourney || journeys[0];

  if (!current) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          No journey sessions available yet. Start one from Smart Route Intelligence.
        </p>
      </div>
    );
  }

  const updateStatus = (status: JourneyStatus) => {
    onUpdateJourney({
      ...current,
      status,
      updatedAt: new Date().toISOString(),
    });
    onNotify('info', `Journey status updated to "${status.replace(/_/g, ' ')}".`);
  };

  const toggleMilestone = (mId: string) => {
    const nextMilestones = current.milestones.map((m) =>
      m.id === mId
        ? {
            ...m,
            reached: !m.reached,
            checkedInAt: !m.reached
              ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : undefined,
          }
        : m
    );
    const allDone = nextMilestones.every((m) => m.reached);
    onUpdateJourney({
      ...current,
      milestones: nextMilestones,
      status: allDone ? 'arrived' : 'in_progress',
      updatedAt: new Date().toISOString(),
    });
    onNotify('success', allDone ? 'All milestones reached — marked Arrived!' : 'Milestone check-in recorded.');
  };

  const generateShareLink = () => {
    const token = `np-${Math.random().toString(36).slice(2, 10)}`;
    const expires = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    onUpdateJourney({
      ...current,
      shareLinkToken: token,
      shareLinkExpiresAt: expires,
      updatedAt: new Date().toISOString(),
    });
    onNotify('success', 'Created 2-hour revocable share token.');
  };

  const revokeShareLink = () => {
    onUpdateJourney({
      ...current,
      shareLinkToken: undefined,
      shareLinkExpiresAt: undefined,
      updatedAt: new Date().toISOString(),
    });
    onNotify('info', 'Share link revoked immediately.');
  };

  // Simplified Companion Mode (large calm touch controls)
  if (companionMode) {
    return (
      <div className="max-w-xl mx-auto rounded-3xl border border-teal-500/40 bg-[#110E24] p-7 text-white space-y-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-widest text-teal-400">
            Simplified Companion Mode
          </span>
          <button
            type="button"
            onClick={() => setCompanionMode(false)}
            className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200"
          >
            Exit Companion Mode
          </button>
        </div>
        <div>
          <div className="text-2xl font-bold">{current.destinationLabel}</div>
          <div className="text-sm text-slate-300 mt-1">
            Status: <span className="text-teal-400 font-semibold">{current.status.replace(/_/g, ' ')}</span> · ETA {current.expectedArrival}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3">
          <button
            type="button"
            onClick={() => {
              const next = current.milestones.find((m) => !m.reached);
              if (next) toggleMilestone(next.id);
              else updateStatus('completed');
            }}
            className="rounded-2xl bg-teal-500 py-5 text-base font-bold text-slate-950 hover:bg-teal-400 transition"
          >
            Check In Safe Now
          </button>
          <button
            type="button"
            onClick={() => {
              updateStatus('arrived');
              onSendArrivalEmail(current);
            }}
            className="rounded-2xl bg-emerald-600 py-4 text-base font-bold text-white hover:bg-emerald-500 transition"
          >
            I Have Arrived Safely
          </button>
          <button
            type="button"
            onClick={() => updateStatus('delayed')}
            className="rounded-2xl bg-amber-600 py-4 text-base font-bold text-white hover:bg-amber-500 transition"
          >
            Running 10 Min Late
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Journey Guardian & Check-Ins
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Track trip milestones, handle delays transparently, and manage revocable trusted-contact links.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCompanionMode(true)}
          className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 transition"
        >
          Launch Simplified Companion Mode
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
            <div>
              <div className="text-xs font-mono text-teal-600 dark:text-teal-400 uppercase">
                {current.travelMode} · {current.selectedRouteLabel}
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                {current.originLabel} → {current.destinationLabel}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Expected Arrival: {current.expectedArrival} · Corridor Score: {current.intelligenceScore}/100 ({current.confidenceLevel})
              </p>
            </div>
            <div className="rounded-xl bg-teal-500/15 px-3 py-1.5 text-xs font-bold text-teal-600 dark:text-teal-300 uppercase">
              {current.status.replace(/_/g, ' ')}
            </div>
          </div>

          {/* State Controls */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updateStatus('in_progress')}
              className="inline-flex items-center gap-1 rounded-xl bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950"
            >
              <Play className="h-3.5 w-3.5" /> Start / Resume
            </button>
            <button
              type="button"
              onClick={() => updateStatus('paused')}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Pause className="h-3.5 w-3.5" /> Pause
            </button>
            <button
              type="button"
              onClick={() => updateStatus('delayed')}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-300"
            >
              <Clock className="h-3.5 w-3.5" /> Report Delay
            </button>
            <button
              type="button"
              onClick={() => updateStatus('check_in_due')}
              className="inline-flex items-center gap-1 rounded-xl border border-violet-500/40 px-3 py-1.5 text-xs font-semibold text-violet-600 dark:text-violet-300"
            >
              <AlertCircle className="h-3.5 w-3.5" /> Simulate Check-In Due
            </button>
            <button
              type="button"
              onClick={() => {
                updateStatus('arrived');
                onSendArrivalEmail(current);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              <Mail className="h-3.5 w-3.5" /> Confirm Arrival & Notify
            </button>
          </div>

          {/* Milestones */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Trip Check-In Milestones
            </h3>
            {current.milestones.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleMilestone(m.id)}
                className={`w-full flex items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                  m.reached
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D0B1A] text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className={`h-4 w-4 ${m.reached ? 'text-emerald-400' : 'text-slate-400'}`} />
                  {m.label}
                </span>
                <span className="font-mono text-[11px]">
                  {m.checkedInAt || 'Tap to check in'}
                </span>
              </button>
            ))}
          </div>

          {/* Revocable Expiring Share Link */}
          <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-4 border border-slate-200 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-teal-400" />
                Revocable Expiring Share Link
              </span>
              {current.shareLinkToken ? (
                <button
                  type="button"
                  onClick={revokeShareLink}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:underline"
                >
                  <Link2Off className="h-3.5 w-3.5" /> Revoke Now
                </button>
              ) : (
                <button
                  type="button"
                  onClick={generateShareLink}
                  className="rounded-lg bg-teal-500 px-3 py-1 text-xs font-bold text-slate-950"
                >
                  Generate 2h Share Link
                </button>
              )}
            </div>
            {current.shareLinkToken && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#17152F] px-3 py-2 text-xs font-mono border border-slate-200 dark:border-white/10">
                <span className="truncate text-teal-600 dark:text-teal-300">
                  {`${window.location.origin}/#share=${current.shareLinkToken}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${window.location.origin}/#share=${current.shareLinkToken}`);
                    onNotify('success', 'Copied revocable journey link.');
                  }}
                  className="text-slate-500 hover:text-teal-400"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Journey Replay & History */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Navigation className="h-4 w-4 text-teal-400" />
            Journey History & Replay
          </h2>
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {journeys.map((j) => (
              <button
                key={j.id}
                type="button"
                onClick={() => onUpdateJourney(j)}
                className={`w-full text-left rounded-xl p-3.5 border text-xs space-y-1.5 transition ${
                  j.id === current.id
                    ? 'border-teal-400 bg-teal-500/5 dark:bg-[#0D0B1A]'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D0B1A]'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                  <span className="truncate">
                    {j.originLabel.split(',')[0]} → {j.destinationLabel.split(',')[0]}
                  </span>
                  <span className="font-mono text-teal-500 ml-2">{j.intelligenceScore}/100</span>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Status: {j.status.replace(/_/g, ' ')} · {j.milestones.filter((m) => m.reached).length}/{j.milestones.length} check-ins
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
