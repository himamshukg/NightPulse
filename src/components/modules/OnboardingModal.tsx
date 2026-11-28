import React, { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { LanguageCode, PrivacyPreferences } from '../../types/nightpulse';

export function OnboardingModal({
  open,
  initialPrefs,
  onSave,
  onClose,
}: {
  open: boolean;
  initialPrefs: PrivacyPreferences;
  onSave: (prefs: PrivacyPreferences) => void;
  onClose: () => void;
}) {
  const [prefs, setPrefs] = useState<PrivacyPreferences>(initialPrefs);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="np-onboarding-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-violet-500/30 bg-white dark:bg-[#17152F] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-teal-400" />
            <div>
              <h2 id="np-onboarding-title" className="text-lg font-bold text-slate-900 dark:text-white">
                Welcome to NightPulse Setup
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure your language, accessibility preferences, and privacy boundaries.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Skip setup"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Preferred Assistant Language
            </label>
            <select
              value={prefs.preferredLanguage}
              onChange={(e) => setPrefs((p) => ({ ...p, preferredLanguage: e.target.value as LanguageCode }))}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="kn">Kannada (ಕನ್ನಡ)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Accessibility & Corridor Notes (Optional)
            </label>
            <input
              type="text"
              value={prefs.accessibilityNeeds}
              onChange={(e) => setPrefs((p) => ({ ...p, accessibilityNeeds: e.target.value }))}
              placeholder="e.g., Step-free metro exits, well-lit wide footpaths"
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Default Trusted Contact Check-in Message
            </label>
            <input
              type="text"
              value={prefs.emergencyMessage}
              onChange={(e) => setPrefs((p) => ({ ...p, emergencyMessage: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-2 rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3.5 border border-slate-200 dark:border-white/10 text-xs">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                Allow revocable journey link sharing with Trusted Circle
              </span>
              <input
                type="checkbox"
                checked={prefs.locationSharingEnabled}
                onChange={(e) => setPrefs((p) => ({ ...p, locationSharingEnabled: e.target.checked }))}
                className="accent-teal-500"
              />
            </label>
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                Enable AI corridor explanation & context assistance
              </span>
              <input
                type="checkbox"
                checked={prefs.aiPersonalizationEnabled}
                onChange={(e) => setPrefs((p) => ({ ...p, aiPersonalizationEnabled: e.target.checked }))}
                className="accent-teal-500"
              />
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 dark:border-white/15 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Skip for Now
          </button>
          <button
            type="button"
            onClick={() => onSave(prefs)}
            className="rounded-xl bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400 transition"
          >
            Save Preferences
          </button>
        </div>
      </div>
    </div>
  );
}
