import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  Compass,
  Eye,
  Lock,
  Navigation,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { GoogleSignInButton } from '../GoogleSignInButton';

interface LandingPageProps {
  onPlanJourney: () => void;
  onExplorePlatform: () => void;
  onSignIn: () => void;
  signingIn: boolean;
  onNavigateTab: (tab: string) => void;
}

const FAQS = [
  {
    q: 'Does NightPulse guarantee that a high-scoring route is 100% safe?',
    a: 'No. NightPulse never guarantees personal safety. Our Route Intelligence Score is a transparent estimate combining mapped streetlight coverage, nearby open public services, transit access, and corroborated community reports — alongside explicit data gaps and confidence levels.',
  },
  {
    q: 'Does Vehicle Verification check government registration databases?',
    a: 'No. Image OCR compares visible license plate text against what you enter before boarding so you can spot mismatches and share ride details with trusted contacts. It does not verify official ownership or government registry records.',
  },
  {
    q: 'How does NightPulse handle privacy and location data?',
    a: 'You control granular sharing toggles. Trusted-contact share links expire automatically and can be revoked immediately. Community reports can be submitted anonymously, and private user preferences stay isolated in user-scoped records.',
  },
  {
    q: 'Can I test NightPulse without connecting Google Workspace or live GPS?',
    a: 'Yes. NightPulse includes a clearly labeled Demo Mode populated with an illustrative Bengaluru dataset so you can explore route comparison, 3D corridors, community moderation, and Journey Guardian workflows safely.',
  },
];

export function LandingPage({
  onPlanJourney,
  onExplorePlatform,
  onSignIn,
  signingIn,
  onNavigateTab,
}: LandingPageProps) {
  const [previewRoute, setPreviewRoute] = useState<'A' | 'B' | 'C'>('A');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [publicSection, setPublicSection] = useState<'overview' | 'how' | 'privacy' | 'safety' | 'faq'>('overview');

  const routePreviewData = {
    A: {
      name: 'Route A · MG Rd & CMH Illuminated Arterial',
      score: 84,
      confidence: 'High (86%)',
      lighting: '91% mapped operational LEDs',
      notes: '2 metro hubs, 24x7 pharmacy within 280m, 0 unresolved lighting outages.',
      color: '#14B8A6',
    },
    B: {
      name: 'Route B · Ulsoor Service Shortcut',
      score: 54,
      confidence: 'Moderate (68%)',
      lighting: '48% operational · 3 poles reported dark',
      notes: '4 corroborated community outage reports along service lane; faster by 3 min.',
      color: '#F59E0B',
    },
    C: {
      name: 'Route C · Langford Residential Cross',
      score: 69,
      confidence: 'Limited (52%)',
      lighting: '64% operational · unmapped side stretch',
      notes: 'Lower commercial activity after 21:30; partial tree-canopy shadow reported.',
      color: '#8B5CF6',
    },
  }[previewRoute];

  return (
    <div className="space-y-16 pb-16">
      {/* Sub-navigation for public information pages */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          {(
            [
              ['overview', 'About NightPulse'],
              ['how', 'How It Works'],
              ['privacy', 'Privacy First'],
              ['safety', 'Safety Education'],
              ['faq', 'FAQ'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPublicSection(id)}
              className={`rounded-lg px-3 py-1.5 transition ${
                publicSection === id
                  ? 'bg-teal-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Choose Your Route · Stay Connected · Get Home With a Plan
        </span>
      </div>

      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-400">
            Personal Journey Intelligence · Smart City Safety
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08]">
            Your Journey Deserves More Than Navigation.
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            NightPulse transforms urban travel with explainable corridor lighting scores, pre-boarding vehicle checks, milestone check-ins with your trusted circle, and civic infrastructure visibility — without claiming impossible safety guarantees.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onPlanJourney}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-teal-400 transition shadow-sm"
            >
              <Compass className="h-4 w-4" />
              Plan a Journey
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onExplorePlatform}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#17152F] px-5 py-3 text-sm font-semibold text-slate-800 dark:text-white hover:border-teal-400 transition"
            >
              Explore NightPulse
            </button>
            <GoogleSignInButton onClick={onSignIn} loading={signingIn} />
          </div>

          {/* Honest Pilot / Sample Impact Strip */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-white/10">
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                3+
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Corridor alternatives scored side-by-side
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-teal-600 dark:text-teal-400">
                350m
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                3-report spatial corroboration radius
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-violet-600 dark:text-violet-400">
                100%
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Transparent confidence & gap disclosure
              </div>
            </div>
          </div>
        </motion.div>

        {/* Interactive Hero Corridor Preview */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
          className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-violet-500/25 bg-[#0D0B1A] p-5 text-white shadow-2xl space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">
              Interactive Corridor Intelligence Preview (Bengaluru Sample)
            </span>
            <div className="flex gap-1.5">
              {(['A', 'B', 'C'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setPreviewRoute(r)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-mono font-bold transition ${
                    previewRoute === r
                      ? 'bg-teal-500 text-slate-950'
                      : 'bg-[#17152F] text-slate-300 hover:bg-[#221F44]'
                  }`}
                >
                  Route {r}
                </button>
              ))}
            </div>
          </div>

          <svg viewBox="0 0 560 220" className="w-full h-52 rounded-xl bg-[#090814] border border-white/10">
            <motion.path
              d="M 45 145 Q 190 50 340 65 T 515 78"
              fill="none"
              stroke={previewRoute === 'A' ? '#14B8A6' : 'rgba(20,184,166,0.28)'}
              strokeWidth={previewRoute === 'A' ? 5 : 3}
              initial={{ pathLength: 0.3 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: 'easeInOut' }}
            />
            <motion.path
              d="M 45 145 Q 200 130 330 140 T 515 78"
              fill="none"
              stroke={previewRoute === 'B' ? '#F59E0B' : 'rgba(245,158,11,0.28)'}
              strokeWidth={previewRoute === 'B' ? 5 : 3}
              strokeDasharray="6 4"
              animate={previewRoute === 'B' ? { strokeDashoffset: [0, -20] } : {}}
              transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }}
            />
            <motion.path
              d="M 45 145 Q 205 205 350 185 T 515 78"
              fill="none"
              stroke={previewRoute === 'C' ? '#8B5CF6' : 'rgba(139,92,246,0.28)'}
              strokeWidth={previewRoute === 'C' ? 5 : 3}
              initial={{ pathLength: 0.3 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: 'easeInOut' }}
            />
            <circle cx="45" cy="145" r="7" fill="#14B8A6" />
            <circle cx="515" cy="78" r="7" fill="#8B5CF6" />
            <motion.circle
              cx="285"
              cy="138"
              r="5"
              fill="#EF4444"
              animate={{ r: [5, 8, 5], opacity: [0.95, 0.55, 0.95] }}
              transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
            />
            <text x="32" y="170" fill="#CBD5E1" fontSize="11">MG Road</text>
            <text x="452" y="60" fill="#CBD5E1" fontSize="11">Indiranagar</text>
            <text x="236" y="160" fill="#FCA5A5" fontSize="10">Outage Cluster</text>
          </svg>

          <AnimatePresence mode="wait">
            <motion.div
              key={previewRoute}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="rounded-xl bg-[#17152F] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-sm font-bold" style={{ color: routePreviewData.color }}>
                  {routePreviewData.name}
                </div>
                <div className="text-xs text-slate-300">{routePreviewData.lighting}</div>
                <div className="text-xs text-slate-400">{routePreviewData.notes}</div>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <div className="text-3xl font-bold font-mono tabular-nums text-white">
                  {routePreviewData.score}
                  <span className="text-sm text-slate-400">/100</span>
                </div>
                <div className="text-xs text-teal-400 font-medium">{routePreviewData.confidence}</div>
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </section>

      {/* Public Section Switcher Content */}
      {publicSection === 'how' && (
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-6 space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">How NightPulse Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
            {[
              ['1. Assess Corridors', 'Compare alternative routes using mapped streetlight poles, open 24x7 services, transit proximity, and time-of-night modifiers.'],
              ['2. Pre-Board Vehicle', 'Log ride details or scan plate photos with Gemini OCR to detect mismatches before stepping in.'],
              ['3. Journey Guardian', 'Start milestone check-ins, share an expiring revocable link, or toggle simplified Companion Mode.'],
              ['4. Civic Feedback Loop', 'Report dark streets or damaged footpaths; 3 independent nearby reports surface corridors for municipal repair.'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-4 border border-slate-200 dark:border-white/10">
                <div className="font-bold text-slate-900 dark:text-white">{title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {publicSection === 'privacy' && (
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-6 space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Lock className="h-5 w-5 text-teal-400" />
            Privacy & Transparency Architecture
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Google Workspace OAuth tokens are kept strictly in browser memory and never written to persistent storage. Every Gmail alert or Calendar check-in event requires explicit user confirmation before sending. You can export your JSON data or purge personal history from the Privacy Center at any time.
          </p>
        </section>
      )}

      {publicSection === 'safety' && (
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-6 space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Practical Evening & Late-Night Travel Practices</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-4 border border-slate-200 dark:border-white/10">
              <strong className="text-slate-900 dark:text-white block mb-1">Before Boarding</strong>
              Confirm the license plate, driver name, and pickup bay with your app screen before entering any cab or auto-rickshaw.
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-4 border border-slate-200 dark:border-white/10">
              <strong className="text-slate-900 dark:text-white block mb-1">During Transit</strong>
              Prefer illuminated arterial roads near active transit stops and 24x7 pharmacies over unmapped shortcuts.
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-4 border border-slate-200 dark:border-white/10">
              <strong className="text-slate-900 dark:text-white block mb-1">When Connectivity Drops</strong>
              Cache your active corridor and emergency helplines locally so offline check-ins and SOS numbers stay reachable.
            </div>
          </div>
        </section>
      )}

      {/* Core Capabilities Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Eight Connected Safety & Civic Capabilities
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Click any capability to launch directly into that workspace module.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { tab: 'routes', icon: Compass, title: 'Smart Route Intelligence', desc: 'Google Maps alternative routes scored by lighting, open services, transit & reports.' },
            { tab: '3d', icon: Eye, title: '3D Urban Digital Twin', desc: 'Interactive Three.js night corridor showing poles, transit hubs & active traffic.' },
            { tab: 'vehicle', icon: ShieldCheck, title: 'Vehicle Verification', desc: 'Gemini Vision plate OCR comparison & instant ride summary sharing.' },
            { tab: 'guardian', icon: Navigation, title: 'Journey Guardian', desc: 'Milestone check-ins, delay awareness, arrival confirmation & Companion Mode.' },
            { tab: 'circle', icon: Users, title: 'Trusted Circle & Workspace', desc: 'Import Google Contacts, sync Calendar check-ins & send Gmail updates.' },
            { tab: 'community', icon: Radio, title: 'Community & Civic Twin', desc: '3-report spatial corroboration, moderation queue & municipal work orders.' },
            { tab: 'ai', icon: Sparkles, title: 'Multimodal Gemini Studio', desc: 'Voice Guardian Live API, Search/Maps grounding, TTS, Image & Video tools.' },
            { tab: 'emergency', icon: Lock, title: 'Emergency Response', desc: 'Honest delivery tracking, pre-activation disclosure & India 112/1091 directory.' },
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.tab}
                type="button"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: idx * 0.04 }}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => onNavigateTab(card.tab)}
                className="text-left rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 hover:border-teal-400 transition group"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 group-hover:bg-teal-500 group-hover:text-slate-950 transition">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">{card.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{card.desc}</p>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Frequently Asked Questions</h2>
        <div className="space-y-2.5">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isOpen ? 'rotate-180 text-teal-400' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-white/5 pt-3">
                        {item.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
