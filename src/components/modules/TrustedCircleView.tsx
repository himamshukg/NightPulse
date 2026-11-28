import React, { useState } from 'react';
import { Download, Mail, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import type { WorkspaceContact } from '../../lib/workspace';
import type { JourneySession, TrustedContact } from '../../types/nightpulse';

interface TrustedCircleViewProps {
  ownerId: string;
  contacts: TrustedContact[];
  journeys: JourneySession[];
  workspaceConnected: boolean;
  onAddOrUpdateContact: (contact: TrustedContact) => void;
  onDeleteContact: (id: string) => void;
  onImportGoogleContacts: () => Promise<WorkspaceContact[]>;
  onNotify: (tone: 'success' | 'warning' | 'info' | 'error', message: string) => void;
}

export function TrustedCircleView({
  ownerId,
  contacts,
  journeys,
  workspaceConnected,
  onAddOrUpdateContact,
  onDeleteContact,
  onImportGoogleContacts,
  onNotify,
}: TrustedCircleViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('Friend');
  const [priority, setPriority] = useState<TrustedContact['priority']>('primary');
  const [importing, setImporting] = useState(false);
  const [googleContacts, setGoogleContacts] = useState<WorkspaceContact[]>([]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || (!email.trim() && !phone.trim())) {
      onNotify('warning', 'Provide a contact name and at least an email or phone number.');
      return;
    }
    const now = new Date().toISOString();
    onAddOrUpdateContact({
      id: `tc-${Date.now()}`,
      ownerId,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      relationship: relationship.trim() || 'Trusted Contact',
      priority,
      shareJourney: true,
      emergencyAlert: true,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    setName('');
    setEmail('');
    setPhone('');
    onNotify('success', 'Trusted contact added.');
  };

  const handleFetchGoogleContacts = async () => {
    setImporting(true);
    try {
      const list = await onImportGoogleContacts();
      setGoogleContacts(list);
      if (list.length === 0) {
        onNotify('info', 'No contacts with email or phone returned from Google Contacts.');
      }
    } catch (err) {
      onNotify('warning', err instanceof Error ? err.message : 'Unable to import Google Contacts.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Trusted Circle & Contact Access
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Manage who sees your revocable journey check-ins and receives emergency email alerts.
          </p>
        </div>
        <button
          type="button"
          onClick={handleFetchGoogleContacts}
          disabled={importing}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-60 transition"
        >
          <Download className="h-4 w-4" />
          {importing
            ? 'Loading Google Contacts...'
            : workspaceConnected
            ? 'Import from Google Contacts'
            : 'Connect Google to Import Contacts'}
        </button>
      </div>

      {/* Imported Google Contacts Picker */}
      {googleContacts.length > 0 && (
        <div className="rounded-2xl border border-violet-500/35 bg-violet-500/10 p-4 space-y-3">
          <div className="text-xs font-bold text-violet-700 dark:text-violet-300">
            Select Contacts from Your Google Account to Add
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto">
            {googleContacts.map((gc) => (
              <div
                key={gc.resourceName}
                className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#17152F] p-2.5 border border-slate-200 dark:border-white/10 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">{gc.name}</div>
                  <div className="text-slate-500 dark:text-slate-400 truncate">
                    {gc.email || gc.phone}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date().toISOString();
                    onAddOrUpdateContact({
                      id: `tc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                      ownerId,
                      name: gc.name,
                      email: gc.email,
                      phone: gc.phone,
                      relationship: 'Google Contact',
                      priority: 'secondary',
                      shareJourney: true,
                      emergencyAlert: true,
                      status: 'active',
                      createdAt: now,
                      updatedAt: now,
                    });
                    onNotify('success', `Added ${gc.name} to Trusted Circle.`);
                  }}
                  className="rounded-lg bg-teal-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 shrink-0"
                >
                  Add
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Contact Form */}
        <form
          onSubmit={handleAdd}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-3"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="h-4 w-4 text-teal-400" />
            Add Trusted Contact
          </h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name"
            className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address (for Gmail journey/SOS alerts)"
            className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number (e.g. +91 98450 00000)"
            className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="Relationship"
              className="rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TrustedContact['priority'])}
              className="rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="primary">Primary</option>
              <option value="secondary">Secondary</option>
              <option value="campus">Campus Desk</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-teal-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-teal-400 transition"
          >
            Save to Trusted Circle
          </button>
        </form>

        {/* Contacts List + Shared Journey View */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="h-4 w-4 text-teal-400" />
              Configured Contacts ({contacts.length})
            </h2>
            <div className="space-y-3">
              {contacts.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3.5 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">
                      {c.name}{' '}
                      <span className="text-xs font-normal text-teal-600 dark:text-teal-400">
                        · {c.relationship} ({c.priority})
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5 flex flex-wrap gap-3">
                      {c.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3" /> {c.email}
                        </span>
                      )}
                      {c.phone && <span className="font-mono">{c.phone}</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1 cursor-pointer text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={c.shareJourney}
                        onChange={(e) =>
                          onAddOrUpdateContact({
                            ...c,
                            shareJourney: e.target.checked,
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        className="accent-teal-500"
                      />
                      Share Trips
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={c.emergencyAlert}
                        onChange={(e) =>
                          onAddOrUpdateContact({
                            ...c,
                            emergencyAlert: e.target.checked,
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        className="accent-rose-500"
                      />
                      SOS Alert
                    </label>
                    <button
                      type="button"
                      onClick={() => onDeleteContact(c.id)}
                      aria-label={`Remove ${c.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-2">
            <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-400" />
              Trusted Contact Shared Journey Preview
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Active trips visible to contacts with <strong>Share Trips</strong> enabled:{' '}
              {journeys.filter((j) => j.status !== 'cancelled').length} trip(s). Share tokens expire automatically and can be revoked inside Journey Guardian.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
