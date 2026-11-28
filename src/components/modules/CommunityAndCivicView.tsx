import React, { useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Flag,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  CommunityReport,
  InfrastructureIssue,
  ReportCategory,
  UserRole,
} from '../../types/nightpulse';

interface CommunityAndCivicViewProps {
  role: UserRole;
  userId: string;
  reports: CommunityReport[];
  issues: InfrastructureIssue[];
  onSubmitReport: (report: CommunityReport) => void;
  onUpdateReportStatus: (id: string, status: CommunityReport['status']) => void;
  onCreateIssueFromReport: (report: CommunityReport) => void;
  onUpdateIssue: (issue: InfrastructureIssue) => void;
  onNotify: (tone: 'success' | 'warning' | 'info' | 'error', message: string) => void;
}

export function CommunityAndCivicView({
  role,
  userId,
  reports,
  issues,
  onSubmitReport,
  onUpdateReportStatus,
  onCreateIssueFromReport,
  onUpdateIssue,
  onNotify,
}: CommunityAndCivicViewProps) {
  const [subTab, setSubTab] = useState<'submit' | 'moderation' | 'civic'>('submit');

  const [category, setCategory] = useState<ReportCategory>('broken_streetlight');
  const [title, setTitle] = useState('');
  const [locationLabel, setLocationLabel] = useState('Ulsoor Lake Service Lane, Bengaluru');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState(12.9721);
  const [lng, setLng] = useState(77.6189);
  const [anonymous, setAnonymous] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [photoNotes, setPhotoNotes] = useState<string[]>([]);

  const handlePhotoInspect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '').split(',')[1];
      if (!base64) return;
      try {
        const res = await fetch('/api/v1/ai/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType: file.type, mode: 'infrastructure' }),
        });
        const data = await res.json();
        if (!res.ok) {
          onNotify('warning', data.error || 'Photo inspection unavailable.');
          return;
        }
        setPhotoNotes(Array.isArray(data.observations) ? data.observations : []);
        if (!description.trim() && data.extractedPlateOrLabel) {
          setDescription(`Photo observation (${data.model}): ${data.extractedPlateOrLabel}`);
        }
        onNotify('success', 'Infrastructure photo analyzed with Gemini Vision.');
      } catch {
        onNotify('error', 'Failed to inspect infrastructure image.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      onNotify('warning', 'Please enter a report title and clear description.');
      return;
    }
    setSubmitting(true);
    try {
      let aiSummary = 'Submitted for spatial corroboration & moderation review.';
      let severity: CommunityReport['severity'] = 'medium';

      // 1. Server spatial corroboration check
      const corrRes = await fetch('/api/v1/reports/corroborate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: { id: 'new', category, lat, lng },
          existingReports: reports,
        }),
      });
      const corrData = corrRes.ok ? await corrRes.json() : { corroborationCount: 1, recommendedStatus: 'submitted' };

      // 2. Fast Gemini 3.1 Flash Lite structured classification
      try {
        const aiRes = await fetch('/api/v1/ai/classify-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, description, locationLabel }),
        });
        if (aiRes.ok) {
          const aiData = await aiRes.json();
          if (aiData.aiSummary) aiSummary = aiData.aiSummary;
          if (['low', 'medium', 'high', 'critical'].includes(aiData.severity?.toLowerCase())) {
            severity = aiData.severity.toLowerCase() as CommunityReport['severity'];
          }
        }
      } catch {
        // Fallback smoothly without failing report submission
      }

      const now = new Date().toISOString();
      const newReport: CommunityReport = {
        id: `rep-${Date.now()}`,
        authorId: userId,
        anonymous,
        category,
        title: title.trim(),
        description: description.trim(),
        locationLabel: locationLabel.trim(),
        lat,
        lng,
        severity,
        status: corrData.recommendedStatus || 'submitted',
        corroborationCount: corrData.corroborationCount || 1,
        aiSummary,
        createdAt: now,
        updatedAt: now,
      };
      onSubmitReport(newReport);
      setTitle('');
      setDescription('');
      setPhotoNotes([]);
      onNotify(
        'success',
        corrData.corroborationCount >= 3
          ? 'Report corroborated by 3+ independent nearby reports!'
          : 'Report submitted to moderation queue.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Community Reporting & Civic Digital Twin
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Submit lighting or footpath hazards, review 3-report corroboration, and route municipal work orders.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          {(
            [
              ['submit', 'Submit & Feed'],
              ['moderation', `Moderation Queue (${reports.length})`],
              ['civic', `Civic Authority Twin (${issues.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`rounded-xl px-3.5 py-2 transition ${
                subTab === id
                  ? 'bg-teal-500 text-slate-950'
                  : 'bg-white dark:bg-[#17152F] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'submit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flag className="h-4 w-4 text-teal-400" />
              Report Streetlight or Walkway Hazard
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ReportCategory)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-slate-900 dark:text-white"
                >
                  <option value="broken_streetlight">Broken Streetlight</option>
                  <option value="poorly_lit_road">Poorly Lit Road</option>
                  <option value="road_construction">Road Construction</option>
                  <option value="damaged_footpath">Damaged Footpath</option>
                  <option value="isolated_area">Isolated Stretch</option>
                  <option value="obstructed_pathway">Obstructed Pathway</option>
                  <option value="public_facility_issue">Public Facility Issue</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Corridor / Area Label
                </label>
                <input
                  type="text"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary (e.g., 2 poles out near Trinity exit)"
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe exact lighting, sidewalk, or visibility condition..."
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] p-3 text-sm text-slate-900 dark:text-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymous}
                  onChange={(e) => setAnonymous(e.target.checked)}
                  className="accent-teal-500"
                />
                Submit anonymously (hide name from public feed)
              </label>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500">
                <Camera className="h-3.5 w-3.5" /> Inspect Photo (AI)
                <input type="file" accept="image/*" onChange={handlePhotoInspect} className="hidden" />
              </label>
            </div>

            {photoNotes.length > 0 && (
              <ul className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3 text-xs text-slate-600 dark:text-slate-300 list-disc pl-6 space-y-0.5">
                {photoNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-teal-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-60 transition"
            >
              {submitting ? 'Classifying & Checking Proximity...' : 'Submit Community Report'}
            </button>
          </form>

          {/* Live Community Feed */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Corridor Reports (Awareness Only Until Verified)
            </h2>
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3.5 border border-slate-200 dark:border-white/10 text-xs space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">{r.title}</span>
                    <span className="font-mono text-amber-500 shrink-0">
                      {r.corroborationCount}x corroborated
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">{r.description}</div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <span>
                      {r.locationLabel} · Status: <strong className="text-teal-500">{r.status.replace(/_/g, ' ')}</strong>
                    </span>
                    <span>{r.anonymous ? 'Anonymous' : 'Named Contributor'}</span>
                  </div>
                  {r.aiSummary && (
                    <div className="text-[11px] text-violet-600 dark:text-violet-300 flex items-center gap-1">
                      <Sparkles className="h-3 w-3 shrink-0" /> {r.aiSummary}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'moderation' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-teal-400" />
              Moderator Verification Queue
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Active Role: {role.replace(/_/g, ' ')}
            </span>
          </div>
          <div className="space-y-3">
            {reports.map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-4 border border-slate-200 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">{r.title}</div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {r.locationLabel} · Severity: {r.severity} · Reports: {r.corroborationCount} · Current: {r.status.replace(/_/g, ' ')}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateReportStatus(r.id, 'verified_by_moderator')}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateReportStatus(r.id, 'forwarded_to_authority');
                      onCreateIssueFromReport(r);
                    }}
                    className="rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Escalate to Civic Ticket
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateReportStatus(r.id, 'rejected')}
                    className="rounded-lg border border-rose-500/40 px-3 py-1.5 font-semibold text-rose-500"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'civic' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="h-4 w-4 text-teal-400" />
              Civic Authority Infrastructure Priority Engine
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Sorted by impact priority & corroboration count
            </span>
          </div>
          <div className="space-y-3">
            {issues.map((iss) => (
              <div
                key={iss.id}
                className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-4 border border-slate-200 dark:border-white/10 space-y-2 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">{iss.title}</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {iss.area} · {iss.department} · {iss.reportCount} report(s)
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-amber-500">
                      Priority {iss.priorityScore}/100
                    </span>
                    <select
                      value={iss.status}
                      onChange={(e) =>
                        onUpdateIssue({
                          ...iss,
                          status: e.target.value as InfrastructureIssue['status'],
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#17152F] px-2.5 py-1.5 text-slate-900 dark:text-white font-semibold"
                    >
                      <option value="open">Open</option>
                      <option value="assigned">Assigned</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Wrench className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                  <span>{iss.resolutionNotes || 'Awaiting municipal crew update.'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
