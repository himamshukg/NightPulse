import React, { useState } from 'react';
import { AlertOctagon, CheckCircle2, Mail, PhoneCall, ShieldAlert, XCircle } from 'lucide-react';
import { INDIA_EMERGENCY_DIRECTORY } from '../../data/demoData';
import type { EmergencyEvent, TrustedContact } from '../../types/nightpulse';

interface EmergencyCenterViewProps {
  ownerId: string;
  contacts: TrustedContact[];
  events: EmergencyEvent[];
  lastKnownLabel: string;
  workspaceConnected: boolean;
  onTriggerGmailAlert: (payload: { recipients: string[]; note: string; locationLabel: string }) => void;
  onRecordEvent: (event: EmergencyEvent) => void;
  onCancelEvent: (event: EmergencyEvent) => void;
}

export function EmergencyCenterView({
  ownerId,
  contacts,
  events,
  lastKnownLabel,
  workspaceConnected,
  onTriggerGmailAlert,
  onRecordEvent,
  onCancelEvent,
}: EmergencyCenterViewProps) {
  const [note, setNote] = useState('Requesting immediate check-in along active evening commute corridor.');
  const emergencyContacts = contacts.filter((c) => c.emergencyAlert && c.email);

  const handlePrepareSOS = () => {
    if (workspaceConnected && emergencyContacts.length > 0) {
      onTriggerGmailAlert({
        recipients: emergencyContacts.map((c) => c.email),
        note,
        locationLabel: lastKnownLabel,
      });
    } else {
      const localEv: EmergencyEvent = {
        id: `sos-${Date.now()}`,
        ownerId,
        status: 'prepared',
        lastKnownLabel,
        deliveryChannel: 'manual_call',
        deliverySummary: workspaceConnected
          ? 'No emergency contact emails configured — dial 112 directly or add a contact.'
          : 'Google Workspace Gmail not connected — prepared locally. Call 112 directly if in danger.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      onRecordEvent(localEv);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Emergency Response Center
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Transparent alert preparation, honest delivery tracking, and direct India emergency helpline access.
        </p>
      </div>

      {/* Mandatory Pre-Activation Disclosure */}
      <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="block text-sm">Pre-Activation Disclosure (Read Carefully)</strong>
          <p>
            NightPulse does <strong>not</strong> directly dispatch police, ambulance, or municipal emergency services. Automated email alerts rely on active internet connectivity and your signed-in Google Workspace Gmail authorization. In any immediate physical danger, always dial <strong>112</strong> directly from your phone dialer.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* SOS Activation & Honest Delivery Status */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Last Known Corridor: <span className="text-slate-900 dark:text-white font-semibold">{lastKnownLabel}</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Message Included with Alert
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] p-3 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={handlePrepareSOS}
            className="w-full rounded-2xl bg-rose-600 hover:bg-rose-500 text-white py-4 px-5 font-bold text-base flex items-center justify-center gap-2.5 shadow-lg transition"
          >
            <AlertOctagon className="h-5 w-5" />
            {workspaceConnected && emergencyContacts.length > 0
              ? `Prepare SOS Alert to ${emergencyContacts.length} Trusted Contact(s)`
              : 'Prepare Local SOS & Helpline Action'}
          </button>

          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Mail className="h-4 w-4 text-teal-400 shrink-0" />
            <span>
              {workspaceConnected
                ? `Gmail dispatch ready for: ${emergencyContacts.map((c) => c.email).join(', ') || 'No contacts with email'}`
                : 'Connect Google Sign-In in the header to enable confirmed Gmail emergency dispatch.'}
            </span>
          </div>

          {/* Delivery Log */}
          {events.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Alert Delivery Status Log
              </h3>
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3 border border-slate-200 dark:border-white/10 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase font-mono text-teal-500">
                      Status: {ev.status.replace(/_/g, ' ')}
                    </span>
                    <span className="text-slate-400">
                      {new Date(ev.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{ev.deliverySummary}</p>
                  {ev.status !== 'cancelled' && ev.status !== 'resolved' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onCancelEvent(ev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <XCircle className="h-3.5 w-3.5 text-rose-400" />
                        Cancel / Mark False Alarm
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRecordEvent({
                            ...ev,
                            status: 'resolved',
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-400"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Resolved
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* India Emergency Directory */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <PhoneCall className="h-4 w-4 text-teal-400" />
            Official India Emergency Services Directory
          </h2>
          <div className="space-y-2.5">
            {INDIA_EMERGENCY_DIRECTORY.map((item) => (
              <div
                key={item.number}
                className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3.5 border border-slate-200 dark:border-white/10"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {item.service}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">{item.coverage}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.note}
                  </div>
                </div>
                <a
                  href={`tel:${item.number}`}
                  className="shrink-0 rounded-xl bg-teal-500 px-4 py-2 font-mono text-sm font-bold text-slate-950 hover:bg-teal-400 transition"
                >
                  Call {item.number}
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
