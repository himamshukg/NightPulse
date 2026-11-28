import React, { useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { TrustedContact, VehicleVerificationRecord } from '../../types/nightpulse';

interface VehicleVerificationViewProps {
  ownerId: string;
  records: VehicleVerificationRecord[];
  contacts: TrustedContact[];
  onSaveRecord: (record: VehicleVerificationRecord) => void;
  onShareViaGmail: (summary: string) => void;
  onNotify: (tone: 'success' | 'warning' | 'info' | 'error', message: string) => void;
}

function normalizePlate(raw: string): string {
  return raw.replace(/[^A-Z0-9]/gi, '').toUpperCase();
}

export function VehicleVerificationView({
  ownerId,
  records,
  contacts,
  onSaveRecord,
  onShareViaGmail,
  onNotify,
}: VehicleVerificationViewProps) {
  const [registrationNumber, setRegistrationNumber] = useState('KA-03-MN-4821');
  const [category, setCategory] = useState<VehicleVerificationRecord['category']>('cab');
  const [provider, setProvider] = useState('Namma Yatri / Ride App');
  const [driverName, setDriverName] = useState('Ramesh K.');
  const [pickupLocation, setPickupLocation] = useState('MG Road Metro Exit B');
  const [expectedDestination, setExpectedDestination] = useState('Indiranagar 12th Main');
  const [ocrText, setOcrText] = useState('');
  const [ocrObservations, setOcrObservations] = useState<string[]>([]);
  const [ocrLoading, setOcrLoading] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const result = String(reader.result || '');
        const base64 = result.split(',')[1];
        if (!base64) return;
        try {
          const res = await fetch('/api/v1/ai/analyze-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: base64,
              mimeType: file.type || 'image/jpeg',
              mode: 'vehicle_plate',
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            onNotify('warning', data.error || 'OCR analysis unavailable.');
            return;
          }
          setOcrText(data.extractedPlateOrLabel || '');
          setOcrObservations(Array.isArray(data.observations) ? data.observations : []);
          onNotify('success', `Plate inspection completed via ${data.model}.`);
        } catch {
          onNotify('error', 'Failed to reach Gemini Vision service.');
        } finally {
          setOcrLoading(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setOcrLoading(false);
    }
  };

  const mismatchDetected =
    Boolean(ocrText.trim()) &&
    normalizePlate(ocrText) !== normalizePlate(registrationNumber);

  const handleSave = () => {
    if (!registrationNumber.trim()) {
      onNotify('warning', 'Enter a vehicle registration number first.');
      return;
    }
    const status: VehicleVerificationRecord['comparisonStatus'] = !ocrText.trim()
      ? 'official_verification_unavailable'
      : mismatchDetected
      ? 'mismatch_detected'
      : 'details_compared';

    const record: VehicleVerificationRecord = {
      id: `veh-${Date.now()}`,
      ownerId,
      registrationNumber: registrationNumber.trim().toUpperCase(),
      category,
      provider,
      driverName,
      pickupLocation,
      expectedDestination,
      ocrExtractedText: ocrText || undefined,
      comparisonStatus: status,
      mismatchNotes: mismatchDetected
        ? `Entered "${registrationNumber}" does not match OCR text "${ocrText}". Double-check before boarding.`
        : 'User-entered ride details logged. Official government Vahan verification is not connected.',
      createdAt: new Date().toISOString(),
    };
    onSaveRecord(record);
    onNotify(mismatchDetected ? 'warning' : 'success', 'Pre-boarding vehicle record saved.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Pre-Boarding Vehicle Verification
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Log ride details, run Gemini Vision license plate comparison, and send ride context to your trusted contacts before boarding.
        </p>
      </div>

      {/* Mandatory Honesty Disclaimer */}
      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <strong className="block text-sm mb-0.5">Verification Scope Disclosure</strong>
          Plate OCR and pre-boarding comparisons help you confirm visual matches against your booking screen. They do <strong>not</strong> confirm legal vehicle ownership, driver background, or official government transport registry records.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Booked Registration Number
              </label>
              <input
                type="text"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 font-mono uppercase text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Vehicle Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VehicleVerificationRecord['category'])}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-slate-900 dark:text-white"
              >
                <option value="cab">Cab / Taxi</option>
                <option value="auto_rickshaw">Auto-Rickshaw</option>
                <option value="bus">City Bus</option>
                <option value="shuttle">Campus Shuttle</option>
                <option value="two_wheeler">Two-Wheeler Taxi</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Ride Provider / Fleet
              </label>
              <input
                type="text"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Driver Name (as shown in booking)
              </label>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Pickup Point
              </label>
              <input
                type="text"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Expected Destination
              </label>
              <input
                type="text"
                value={expectedDestination}
                onChange={(e) => setExpectedDestination(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Photo OCR Section */}
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-violet-500/35 bg-slate-50 dark:bg-[#0D0B1A] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                <Camera className="h-4 w-4 text-teal-400" />
                License Plate Photo OCR (gemini-4-neon)
              </div>
              <label className="cursor-pointer rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500">
                {ocrLoading ? 'Scanning...' : 'Upload Plate Image'}
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Extracted / Observed Plate Text (editable to test mismatch check)
              </label>
              <input
                type="text"
                value={ocrText}
                onChange={(e) => setOcrText(e.target.value)}
                placeholder="Upload photo or enter observed plate text..."
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#17152F] px-3 py-2 font-mono text-xs text-slate-900 dark:text-white"
              />
            </div>

            {ocrText.trim() && (
              <div
                className={`rounded-xl p-3 text-xs flex items-center gap-2 ${
                  mismatchDetected
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                }`}
              >
                {mismatchDetected ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {mismatchDetected
                    ? `Mismatch detected: booked "${registrationNumber}" vs observed "${ocrText}". Do not board until verified.`
                    : 'Observed plate characters match your entered registration number.'}
                </span>
              </div>
            )}

            {ocrObservations.length > 0 && (
              <ul className="text-xs text-slate-600 dark:text-slate-300 list-disc pl-4 space-y-0.5">
                {ocrObservations.map((obs, idx) => (
                  <li key={idx}>{obs}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400 transition"
            >
              <ShieldCheck className="h-4 w-4" />
              Save Verification Check
            </button>
            <button
              type="button"
              onClick={() =>
                onShareViaGmail(
                  `NightPulse Pre-Boarding Ride Note\nRegistration: ${registrationNumber}\nCategory: ${category}\nProvider: ${provider}\nDriver: ${driverName}\nPickup: ${pickupLocation}\nExpected Destination: ${expectedDestination}\nComparison Status: ${
                    mismatchDetected ? 'MISMATCH FLAGGED' : 'Entered & compared locally'
                  }`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-400"
            >
              <Mail className="h-4 w-4 text-teal-400" />
              Email Ride Details to {contacts.filter((c) => c.shareJourney).length} Contact(s)
            </button>
          </div>
        </div>

        {/* History List */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Verification History
          </h2>
          <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
            {records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3.5 border border-slate-200 dark:border-white/10 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {rec.registrationNumber}
                  </span>
                  <span
                    className={`font-semibold ${
                      rec.comparisonStatus === 'mismatch_detected'
                        ? 'text-rose-500'
                        : 'text-teal-500'
                    }`}
                  >
                    {rec.comparisonStatus.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  {rec.provider} · {rec.driverName}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {rec.pickupLocation} → {rec.expectedDestination}
                </div>
                {rec.mismatchNotes && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    {rec.mismatchNotes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
