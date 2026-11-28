import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  Car,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  Navigation,
  ShieldAlert,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ConfirmationModal } from './components/ConfirmationModal';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { IntelligenceGraphView } from './components/IntelligenceGraphView';
import { MapsIntelligenceView } from './components/MapsIntelligenceView';
import { NightPulse3DScene } from './components/NightPulse3DScene';
import { NightPulseLogo } from './components/NightPulseLogo';
import { ToastBar, type ToastItem } from './components/ToastBar';
import { AIAssistantStudioView } from './components/modules/AIAssistantStudioView';
import { AnalyticsAndResilienceView } from './components/modules/AnalyticsAndResilienceView';
import { CommunityAndCivicView } from './components/modules/CommunityAndCivicView';
import { DashboardView } from './components/modules/DashboardView';
import { EmergencyCenterView } from './components/modules/EmergencyCenterView';
import { JourneyGuardianView } from './components/modules/JourneyGuardianView';
import { LandingPage } from './components/modules/LandingPage';
import { OnboardingModal } from './components/modules/OnboardingModal';
import { PrivacyAdminView } from './components/modules/PrivacyAdminView';
import { TrustedCircleView } from './components/modules/TrustedCircleView';
import { VehicleVerificationView } from './components/modules/VehicleVerificationView';
import {
  DEMO_AUDIT_LOGS,
  DEMO_CONTACTS,
  DEMO_EMERGENCY_EVENTS,
  DEMO_FACILITIES,
  DEMO_ISSUES,
  DEMO_JOURNEYS,
  DEMO_PLACES,
  DEMO_REPORTS,
  DEMO_STREETLIGHTS,
  DEMO_VEHICLES,
} from './data/demoData';
import {
  auth,
  ensureUserProfileDoc,
  getInMemoryWorkspaceToken,
  loadPrivateSettings,
  loadPublicCommunityData,
  loadUserScopedData,
  logoutUser,
  persistRecord,
  removeRecord,
  savePrivateSettings,
  signInWithGoogleWorkspace,
} from './lib/firebase';
import {
  enqueueOfflineAction,
  isCacheStale,
  loadOfflineQueue,
  loadResilienceCache,
  saveOfflineQueue,
  saveResilienceCache,
} from './lib/offlineQueue';
import {
  createJourneyCheckinCalendarEvent,
  fetchGoogleContacts,
  listUpcomingCalendarEvents,
  sendSafetyEmailViaGmail,
  type WorkspaceCalendarEvent,
} from './lib/workspace';
import type {
  AssessedRoute,
  AuditLogEntry,
  CommunityReport,
  EmergencyEvent,
  InfrastructureIssue,
  JourneySession,
  OfflineQueuedItem,
  PrivacyPreferences,
  SavedPlace,
  TravelMode,
  TrustedContact,
  UserRole,
  VehicleVerificationRecord,
} from './types/nightpulse';

type ActiveTab =
  | 'landing'
  | 'dashboard'
  | 'routes'
  | '3d'
  | 'guardian'
  | 'vehicle'
  | 'emergency'
  | 'circle'
  | 'community'
  | 'ai'
  | 'analytics'
  | 'privacy';

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Workspace' | 'Journey & Spatial' | 'Network & Civic' | 'Governance & SOS';
}

const VERTICAL_NAV_ITEMS: NavItem[] = [
  { id: 'landing', label: 'Home & Overview', icon: Home, group: 'Workspace' },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'routes', label: 'Smart Routes & Maps', icon: Compass, group: 'Journey & Spatial' },
  { id: '3d', label: '3D Corridor Twin', icon: Eye, group: 'Journey & Spatial' },
  { id: 'guardian', label: 'Journey Guardian', icon: Navigation, group: 'Journey & Spatial' },
  { id: 'vehicle', label: 'Vehicle Check', icon: Car, group: 'Journey & Spatial' },
  { id: 'circle', label: 'Trusted Circle', icon: Users, group: 'Network & Civic' },
  { id: 'community', label: 'Community & Civic', icon: Building2, group: 'Network & Civic' },
  { id: 'ai', label: 'AI & Voice Studio', icon: Sparkles, group: 'Network & Civic' },
  { id: 'analytics', label: 'Analytics & Offline', icon: BarChart3, group: 'Governance & SOS' },
  { id: 'privacy', label: 'Privacy & Roles', icon: Lock, group: 'Governance & SOS' },
  { id: 'emergency', label: 'SOS Emergency Center', icon: ShieldAlert, group: 'Governance & SOS' },
];

const NAV_GROUPS: NavItem['group'][] = [
  'Workspace',
  'Journey & Spatial',
  'Network & Civic',
  'Governance & SOS',
];

const DEFAULT_PREFS: PrivacyPreferences = {
  preferredLanguage: 'en',
  locationSharingEnabled: true,
  aiPersonalizationEnabled: true,
  accessibilityNeeds: '',
  emergencyMessage: 'I am requesting a quick safety check-in on my current NightPulse route.',
  phone: '',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [demoMode, setDemoMode] = useState(true);

  // Maps Case A quota & API key state
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState(false);

  // Auth & Workspace state
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [workspaceConnected, setWorkspaceConnected] = useState(false);
  const [role, setRole] = useState<UserRole>('traveller');
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  // Core data state (populated cleanly from Demo dataset or Firestore when live)
  const [prefs, setPrefs] = useState<PrivacyPreferences>(DEFAULT_PREFS);
  const [contacts, setContacts] = useState<TrustedContact[]>(DEMO_CONTACTS);
  const [journeys, setJourneys] = useState<JourneySession[]>(DEMO_JOURNEYS);
  const [vehicles, setVehicles] = useState<VehicleVerificationRecord[]>(DEMO_VEHICLES);
  const [reports, setReports] = useState<CommunityReport[]>(DEMO_REPORTS);
  const [issues, setIssues] = useState<InfrastructureIssue[]>(DEMO_ISSUES);
  const [places, setPlaces] = useState<SavedPlace[]>(DEMO_PLACES);
  const [emergencyEvents, setEmergencyEvents] = useState<EmergencyEvent[]>(DEMO_EMERGENCY_EVENTS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(DEMO_AUDIT_LOGS);
  const [activeRoute, setActiveRoute] = useState<AssessedRoute | null>(null);
  const [activeJourney, setActiveJourney] = useState<JourneySession | null>(DEMO_JOURNEYS[0]);
  const [calendarEvents, setCalendarEvents] = useState<WorkspaceCalendarEvent[]>([]);

  // Resilience & Offline Queue
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedItem[]>(() => loadOfflineQueue());
  const [cacheTimestamp, setCacheTimestamp] = useState<string | undefined>(
    () => loadResilienceCache()?.cachedAt
  );

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const notify = useCallback(
    (tone: ToastItem['tone'], message: string) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setToasts((prev) => [{ id, tone, message }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 5500);
    },
    []
  );

  // Explicit Confirmation Modal state for Gmail, Calendar, SOS cancel, History purge
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    details: string[];
    confirmLabel: string;
    variant: 'primary' | 'danger';
    action: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Theme class sync
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Listen for Maps Case A quota exceeded events
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Load Maps API key from backend if not injected at build time
  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/v1/config/maps')
      .then((r) => r.json())
      .then((d) => {
        if (d.apiKey) setMapsApiKey(d.apiKey);
      })
      .catch(() => {});
  }, [mapsApiKey]);

  // Firebase auth observer & data hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setWorkspaceConnected(Boolean(getInMemoryWorkspaceToken()));
      if (!currentUser) {
        setDemoMode(true);
        setContacts(DEMO_CONTACTS);
        setJourneys(DEMO_JOURNEYS);
        setVehicles(DEMO_VEHICLES);
        setReports(DEMO_REPORTS);
        setIssues(DEMO_ISSUES);
        setPlaces(DEMO_PLACES);
        setEmergencyEvents([]);
        setCalendarEvents([]);
        return;
      }

      const assignedRole = await ensureUserProfileDoc(currentUser);
      setRole(assignedRole);
      setDemoMode(false);

      const [priv, scoped, pub] = await Promise.all([
        loadPrivateSettings(currentUser.uid),
        loadUserScopedData(currentUser.uid),
        loadPublicCommunityData(),
      ]);

      if (priv) setPrefs(priv);
      else setOnboardingOpen(true);

      if (scoped.contacts.length > 0) setContacts(scoped.contacts);
      if (scoped.journeys.length > 0) {
        setJourneys(scoped.journeys);
        setActiveJourney(scoped.journeys[0]);
      }
      if (scoped.vehicles.length > 0) setVehicles(scoped.vehicles);
      if (scoped.places.length > 0) setPlaces(scoped.places);
      if (scoped.emergencyEvents.length > 0) setEmergencyEvents(scoped.emergencyEvents);
      if (pub.reports.length > 0) setReports(pub.reports);
      if (pub.issues.length > 0) setIssues(pub.issues);
    });
    return () => unsub();
  }, []);

  // Keep offline resilience cache fresh when route/contacts update
  useEffect(() => {
    const now = new Date().toISOString();
    saveResilienceCache({
      cachedAt: now,
      activeRoute,
      contacts,
    });
    setCacheTimestamp(now);
  }, [activeRoute, contacts]);

  const ownerId = user?.uid || 'demo-user';

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      const { user: signedUser, accessToken } = await signInWithGoogleWorkspace(true);
      setWorkspaceConnected(Boolean(accessToken));
      notify(
        'success',
        `Signed in as ${signedUser.displayName || signedUser.email}. Workspace permissions cached in memory.`
      );
      if (activeTab === 'landing') setActiveTab('dashboard');
    } catch (err) {
      notify(
        'warning',
        err instanceof Error ? err.message : 'Google Sign-In cancelled or blocked.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logoutUser();
    setWorkspaceConnected(false);
    setDemoMode(true);
    notify('info', 'Signed out. In-memory Google Workspace token cleared.');
  };

  const runWithTokenOrPrompt = async (): Promise<string | null> => {
    let token = getInMemoryWorkspaceToken();
    if (!token) {
      try {
        const res = await signInWithGoogleWorkspace(true);
        token = res.accessToken;
        setWorkspaceConnected(Boolean(token));
      } catch {
        notify('warning', 'Google Workspace sign-in is required for this action.');
        return null;
      }
    }
    return token;
  };

  const handleFetchCalendar = async () => {
    const token = await runWithTokenOrPrompt();
    if (!token) return;
    try {
      const evs = await listUpcomingCalendarEvents(token);
      setCalendarEvents(evs);
      notify('success', `Synced ${evs.length} upcoming Google Calendar event(s).`);
    } catch (err) {
      notify('warning', err instanceof Error ? err.message : 'Failed to fetch Calendar events.');
    }
  };

  const handleScheduleCalendarCheckin = () => {
    const start = new Date(Date.now() + 20 * 60000);
    const end = new Date(start.getTime() + 25 * 60000);
    const summary = `NightPulse Check-In: ${activeJourney?.destinationLabel || 'Evening Arrival'}`;
    const location = activeJourney?.destinationLabel || 'Indiranagar, Bengaluru';
    setConfirmState({
      open: true,
      title: 'Create Google Calendar Check-In Event',
      description: 'Confirm adding a NightPulse arrival check-in reminder to your primary Google Calendar.',
      details: [
        `Event: ${summary}`,
        `Location: ${location}`,
        `Window: ${start.toLocaleTimeString()} – ${end.toLocaleTimeString()}`,
      ],
      confirmLabel: 'Add Calendar Event',
      variant: 'primary',
      action: async () => {
        const token = await runWithTokenOrPrompt();
        if (!token) return;
        await createJourneyCheckinCalendarEvent(token, {
          summary,
          location,
          description: 'Created by NightPulse Journey Guardian.',
          startIso: start.toISOString(),
          endIso: end.toISOString(),
        });
        notify('success', 'Check-in event added to Google Calendar.');
        const evs = await listUpcomingCalendarEvents(token);
        setCalendarEvents(evs);
      },
    });
  };

  const handleSendConfirmedGmail = (payload: {
    title: string;
    to: string[];
    subject: string;
    body: string;
    onSent?: () => void;
  }) => {
    const recipients = payload.to.filter(Boolean);
    if (recipients.length === 0) {
      notify('warning', 'Add at least one trusted contact email address first.');
      return;
    }
    setConfirmState({
      open: true,
      title: payload.title,
      description: 'Review the exact recipients and message content before sending via your Gmail account.',
      details: [`To: ${recipients.join(', ')}`, `Subject: ${payload.subject}`, payload.body],
      confirmLabel: 'Send Email via Gmail',
      variant: payload.title.toLowerCase().includes('sos') ? 'danger' : 'primary',
      action: async () => {
        const token = await runWithTokenOrPrompt();
        if (!token) return;
        await sendSafetyEmailViaGmail(token, {
          to: recipients,
          subject: payload.subject,
          body: payload.body,
        });
        notify('success', `Email delivered via Gmail to ${recipients.length} recipient(s).`);
        payload.onSent?.();
      },
    });
  };

  const handleStartJourneyWithRoute = (
    route: AssessedRoute,
    origin: string,
    destination: string,
    mode: TravelMode
  ) => {
    const now = new Date().toISOString();
    const eta = new Date(Date.now() + route.durationMillis).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newJourney: JourneySession = {
      id: `jr-${Date.now()}`,
      ownerId,
      originLabel: origin,
      destinationLabel: destination,
      travelMode: mode,
      selectedRouteLabel: `${route.label} · ${route.summary}`,
      intelligenceScore: route.intelligenceScore,
      confidenceLevel: route.confidenceLevel,
      status: 'in_progress',
      expectedArrival: eta,
      milestones: [
        { id: 'm1', label: 'Departed origin point', reached: true, checkedInAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
        { id: 'm2', label: 'Mid-corridor illuminated check-in', reached: false },
        { id: 'm3', label: 'Confirmed arrival at destination', reached: false },
      ],
      createdAt: now,
      updatedAt: now,
    };
    setJourneys((prev) => [newJourney, ...prev]);
    setActiveJourney(newJourney);
    if (user && !demoMode) persistRecord('journeys', newJourney);
    setActiveTab('guardian');
    notify('success', 'Journey Guardian session started.');
  };

  const handleConfirmDialogExecute = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setConfirmLoading(false);
    }
  };

  const activeNavMeta = VERTICAL_NAV_ITEMS.find((n) => n.id === activeTab) || VERTICAL_NAV_ITEMS[0];

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-5 overflow-y-auto pr-1 py-4">
        {NAV_GROUPS.map((group) => {
          const items = VERTICAL_NAV_ITEMS.filter((i) => i.group === group);
          return (
            <div key={group} className="space-y-1">
              {(!sidebarCollapsed || isMobile) && (
                <div className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group}
                </div>
              )}
              <div className="flex flex-col gap-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const isSos = item.id === 'emergency';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        if (isMobile) setMobileMenuOpen(false);
                      }}
                      title={sidebarCollapsed && !isMobile ? item.label : undefined}
                      className={`relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? isSos
                            ? 'text-white bg-rose-600 shadow-sm'
                            : 'text-slate-950 dark:text-white'
                          : isSos
                          ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                    >
                      {isActive && !isSos && (
                        <motion.div
                          layoutId={isMobile ? 'npSidebarActiveMobile' : 'npSidebarActive'}
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-teal-500/15 dark:bg-teal-500/20 border border-teal-500/40"
                        />
                      )}
                      <Icon
                        className={`relative z-10 h-4 w-4 shrink-0 ${
                          isActive && !isSos ? 'text-teal-600 dark:text-teal-400' : ''
                        }`}
                      />
                      {(!sidebarCollapsed || isMobile) && (
                        <span className="relative z-10 truncate">{item.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Vertical Sidebar Footer Controls */}
      <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-2 pb-3">
        <button
          type="button"
          onClick={() => {
            if (!user && demoMode) {
              notify('info', 'Viewing live mode structure; sign in with Google to persist to Firestore.');
            }
            setDemoMode((d) => !d);
          }}
          className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-400 transition"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Activity className="h-3.5 w-3.5 text-teal-500 shrink-0" />
            {(!sidebarCollapsed || isMobile) && (demoMode ? 'Demo Mode' : 'Live Mode')}
          </span>
          {(!sidebarCollapsed || isMobile) && (
            <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400">
              {demoMode ? 'SAMPLE' : 'LIVE'}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setDarkMode((m) => !m)}
          className="w-full flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-400 transition"
        >
          {darkMode ? (
            <Sun className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-violet-600 shrink-0" />
          )}
          {(!sidebarCollapsed || isMobile) && (darkMode ? 'Light Theme' : 'Dark Theme')}
        </button>

        {isMobile && (
          <div className="pt-2">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-semibold text-rose-500"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out ({user.displayName || user.email})
              </button>
            ) : (
              <GoogleSignInButton onClick={handleGoogleSignIn} loading={signingIn} label="Sign in with Google" />
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] dark:bg-[#0D0B1A] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Mandatory Google Maps Case A Quota / Auth Warning Banner */}
      {quotaExceeded && !quotaBannerDismissed && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Google Maps demo-key quota exceeded or map authorization failed. Switched to schematic corridor fallback.{' '}
              <a
                href="https://developers.google.com/maps/documentation/javascript/error-messages#over-quota-map-error"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-bold"
              >
                Learn how to resolve Maps quota limits
              </a>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setQuotaBannerDismissed(true)}
            className="rounded px-2 py-0.5 bg-slate-950/15 hover:bg-slate-950/25"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Standard Top Application Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#110E24]/95 px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle vertical navigation menu"
            className="lg:hidden rounded-xl border border-slate-300 dark:border-white/15 p-2 text-slate-700 dark:text-slate-200"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('landing')}
            className="flex items-center gap-2.5 shrink-0 text-left"
          >
            <NightPulseLogo size={32} />
            <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap text-slate-900 dark:text-white">
              NightPulse
            </span>
          </button>

          <span className="hidden sm:inline-block text-slate-300 dark:text-white/20">/</span>
          <span className="hidden sm:inline-block text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
            {activeNavMeta.label}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden md:inline-block text-xs text-slate-500 dark:text-slate-400">
            Role: <strong className="text-slate-800 dark:text-slate-200">{role.replace(/_/g, ' ')}</strong>
          </span>
          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <div className="hidden sm:block">
              <GoogleSignInButton onClick={handleGoogleSignIn} loading={signingIn} label="Sign in" />
            </div>
          )}

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => setActiveTab('emergency')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-bold text-white whitespace-nowrap transition shadow-sm"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            SOS Center
          </motion.button>
        </div>
      </header>

      {/* Mobile Vertical Slide-Over Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden flex"
          >
            <div
              className="fixed inset-0 bg-slate-950/70"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              className="relative z-10 w-72 max-w-[82vw] h-full bg-white dark:bg-[#110E24] border-r border-slate-200 dark:border-white/10 px-3 flex flex-col"
            >
              <div className="h-16 flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-2 shrink-0">
                <div className="flex items-center gap-2">
                  <NightPulseLogo size={28} />
                  <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                    NightPulse
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderSidebarContent(true)}</div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Standard App Body: Left Vertical Sidebar + Main Scrollable Workspace */}
      <div className="flex-1 flex min-w-0">
        <aside
          className={`hidden lg:flex flex-col shrink-0 border-r border-slate-200 dark:border-white/10 bg-white dark:bg-[#110E24] sticky top-16 h-[calc(100vh-4rem)] transition-all duration-200 px-3 ${
            sidebarCollapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          <div className="flex items-center justify-between pt-3 pb-1 px-1">
            {!sidebarCollapsed && (
              <span className="text-[11px] font-mono uppercase tracking-wider text-teal-600 dark:text-teal-400">
                {demoMode ? 'Demo Workspace' : 'Live Workspace'}
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="ml-auto rounded-lg p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            >
              {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>
          {renderSidebarContent(false)}
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          {/* Main Content Container with Smooth Animated Transitions */}
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
        {activeTab === 'landing' && (
          <LandingPage
            onPlanJourney={() => setActiveTab('routes')}
            onExplorePlatform={() => setActiveTab('dashboard')}
            onSignIn={handleGoogleSignIn}
            signingIn={signingIn}
            onNavigateTab={(t) => setActiveTab(t as ActiveTab)}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            userName={user?.displayName || 'Traveller'}
            role={role}
            demoMode={demoMode}
            activeRoute={activeRoute}
            activeJourney={activeJourney}
            contacts={contacts}
            reports={reports}
            calendarEvents={calendarEvents}
            workspaceConnected={workspaceConnected}
            onFetchCalendar={handleFetchCalendar}
            onScheduleCalendarCheckin={handleScheduleCalendarCheckin}
            onNavigateTab={(t) => setActiveTab(t as ActiveTab)}
          />
        )}

        {activeTab === 'routes' && (
          <div className="space-y-8">
            <MapsIntelligenceView
              mapsApiKey={mapsApiKey}
              quotaExceeded={quotaExceeded}
              demoMode={demoMode}
              streetlights={DEMO_STREETLIGHTS}
              reports={reports}
              facilities={DEMO_FACILITIES}
              activeRoute={activeRoute}
              onSelectRoute={setActiveRoute}
              onStartJourneyWithRoute={handleStartJourneyWithRoute}
              onNotify={notify}
            />
            <IntelligenceGraphView
              activeRoute={activeRoute}
              streetlights={DEMO_STREETLIGHTS}
              reports={reports}
              facilities={DEMO_FACILITIES}
              issues={issues}
            />
          </div>
        )}

        {activeTab === '3d' && <NightPulse3DScene streetlights={DEMO_STREETLIGHTS} />}

        {activeTab === 'guardian' && (
          <JourneyGuardianView
            activeJourney={activeJourney}
            journeys={journeys}
            onUpdateJourney={(updated) => {
              setActiveJourney(updated);
              setJourneys((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
              if (user && !demoMode) persistRecord('journeys', updated);
            }}
            onSendArrivalEmail={(journey) => {
              const recipients = contacts.filter((c) => c.shareJourney && c.email).map((c) => c.email);
              handleSendConfirmedGmail({
                title: 'Send Safe Arrival Email via Gmail',
                to: recipients,
                subject: `NightPulse Arrival Confirmation: ${journey.destinationLabel}`,
                body: `Hi,\n\nI have arrived safely at ${journey.destinationLabel} (${journey.selectedRouteLabel}).\nChecked in via NightPulse Journey Guardian at ${new Date().toLocaleTimeString()}.`,
              });
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'vehicle' && (
          <VehicleVerificationView
            ownerId={ownerId}
            records={vehicles}
            contacts={contacts}
            onSaveRecord={(rec) => {
              setVehicles((prev) => [rec, ...prev]);
              if (user && !demoMode) persistRecord('vehicle_verifications', rec);
            }}
            onShareViaGmail={(summary) => {
              const recipients = contacts.filter((c) => c.shareJourney && c.email).map((c) => c.email);
              handleSendConfirmedGmail({
                title: 'Share Pre-Boarding Vehicle Details via Gmail',
                to: recipients,
                subject: 'NightPulse Pre-Boarding Vehicle Details',
                body: summary,
              });
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'emergency' && (
          <EmergencyCenterView
            ownerId={ownerId}
            contacts={contacts}
            events={emergencyEvents}
            lastKnownLabel={activeJourney?.originLabel || 'MG Road Metro Corridor, Bengaluru'}
            workspaceConnected={workspaceConnected}
            onTriggerGmailAlert={({ recipients, note, locationLabel }) => {
              handleSendConfirmedGmail({
                title: 'Confirm SOS Email Dispatch via Gmail',
                to: recipients,
                subject: 'URGENT: NightPulse Check-In / Assistance Request',
                body: `NightPulse Assistance Request\nLocation Context: ${locationLabel}\nNote: ${note}\nTimestamp: ${new Date().toISOString()}\n\nNote: Automated alert from NightPulse. Please attempt direct voice contact or call 112 if unreachable.`,
                onSent: () => {
                  const ev: EmergencyEvent = {
                    id: `sos-${Date.now()}`,
                    ownerId,
                    status: 'delivered',
                    lastKnownLabel: locationLabel,
                    deliveryChannel: 'gmail',
                    deliverySummary: `Delivered via Gmail to ${recipients.join(', ')}`,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  };
                  setEmergencyEvents((prev) => [ev, ...prev]);
                  if (user && !demoMode) persistRecord('emergency_events', ev);
                },
              });
            }}
            onRecordEvent={(ev) => {
              setEmergencyEvents((prev) => {
                const exists = prev.some((e) => e.id === ev.id);
                return exists ? prev.map((e) => (e.id === ev.id ? ev : e)) : [ev, ...prev];
              });
              if (user && !demoMode) persistRecord('emergency_events', ev);
            }}
            onCancelEvent={(ev) => {
              setConfirmState({
                open: true,
                title: 'Cancel SOS Alert / Mark False Alarm',
                description: 'Confirm cancelling this active emergency record in your NightPulse log.',
                details: [`Event ID: ${ev.id}`, `Corridor: ${ev.lastKnownLabel}`],
                confirmLabel: 'Confirm Cancellation',
                variant: 'danger',
                action: async () => {
                  const cancelled: EmergencyEvent = {
                    ...ev,
                    status: 'cancelled',
                    deliverySummary: 'Cancelled by user as false alarm / resolved.',
                    updatedAt: new Date().toISOString(),
                  };
                  setEmergencyEvents((prev) => prev.map((e) => (e.id === ev.id ? cancelled : e)));
                  if (user && !demoMode) persistRecord('emergency_events', cancelled);
                  notify('info', 'SOS alert marked cancelled.');
                },
              });
            }}
          />
        )}

        {activeTab === 'circle' && (
          <TrustedCircleView
            ownerId={ownerId}
            contacts={contacts}
            journeys={journeys}
            workspaceConnected={workspaceConnected}
            onAddOrUpdateContact={(c) => {
              setContacts((prev) => {
                const exists = prev.some((x) => x.id === c.id);
                return exists ? prev.map((x) => (x.id === c.id ? c : x)) : [c, ...prev];
              });
              if (user && !demoMode) persistRecord('trusted_contacts', c);
            }}
            onDeleteContact={(id) => {
              setContacts((prev) => prev.filter((c) => c.id !== id));
              if (user && !demoMode) removeRecord('trusted_contacts', id);
              notify('info', 'Contact removed.');
            }}
            onImportGoogleContacts={async () => {
              const token = await runWithTokenOrPrompt();
              if (!token) return [];
              return fetchGoogleContacts(token);
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'community' && (
          <CommunityAndCivicView
            role={role}
            userId={ownerId}
            reports={reports}
            issues={issues}
            onSubmitReport={(rep) => {
              setReports((prev) => [rep, ...prev]);
              if (user && !demoMode) persistRecord('community_reports', rep);
            }}
            onUpdateReportStatus={(id, status) => {
              setReports((prev) =>
                prev.map((r) => (r.id === id ? { ...r, status, updatedAt: new Date().toISOString() } : r))
              );
              notify('info', `Report updated to ${status.replace(/_/g, ' ')}.`);
            }}
            onCreateIssueFromReport={(rep) => {
              const now = new Date().toISOString();
              const newIssue: InfrastructureIssue = {
                id: `iss-${Date.now()}`,
                title: rep.title,
                area: rep.locationLabel,
                category: rep.category.replace(/_/g, ' '),
                severity: rep.severity,
                priorityScore: rep.severity === 'critical' ? 92 : rep.severity === 'high' ? 84 : 65,
                status: 'assigned',
                department: rep.category.includes('streetlight')
                  ? 'BESCOM Streetlight Maintenance'
                  : 'BBMP Road Infrastructure',
                reportCount: rep.corroborationCount,
                resolutionNotes: 'Escalated from NightPulse moderator review.',
                createdBy: ownerId,
                createdAt: now,
                updatedAt: now,
              };
              setIssues((prev) => [newIssue, ...prev]);
              if (user && !demoMode) persistRecord('infrastructure_issues', newIssue);
              notify('success', 'Created civic infrastructure ticket.');
            }}
            onUpdateIssue={(iss) => {
              setIssues((prev) => prev.map((i) => (i.id === iss.id ? iss : i)));
              if (user && !demoMode) persistRecord('infrastructure_issues', iss);
              notify('success', `Civic ticket status updated to ${iss.status.replace(/_/g, ' ')}.`);
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'ai' && (
          <AIAssistantStudioView
            activeRoute={activeRoute}
            language={prefs.preferredLanguage}
            onLanguageChange={(lang) => setPrefs((p) => ({ ...p, preferredLanguage: lang }))}
            onNotify={notify}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsAndResilienceView
            demoMode={demoMode}
            streetlights={DEMO_STREETLIGHTS}
            reports={reports}
            issues={issues}
            activeRoute={activeRoute}
            simulatedOffline={simulatedOffline}
            onToggleOffline={() => {
              setSimulatedOffline((v) => !v);
              notify('info', !simulatedOffline ? 'Simulated offline resilience mode enabled.' : 'Connectivity restored.');
            }}
            offlineQueue={offlineQueue}
            onQueueTestCheckIn={() => {
              const updated = enqueueOfflineAction('check_in', {
                journeyId: activeJourney?.id || 'demo',
                note: 'Offline corridor milestone check-in',
              });
              setOfflineQueue(updated);
              notify('info', 'Check-in saved to offline queue.');
            }}
            onSyncQueue={() => {
              const synced = offlineQueue.map((item) => ({ ...item, status: 'synced' as const }));
              saveOfflineQueue(synced);
              setOfflineQueue(synced);
              notify('success', 'Synced queued offline actions.');
            }}
            cacheTimestamp={cacheTimestamp}
            cacheStale={isCacheStale(cacheTimestamp)}
          />
        )}

        {activeTab === 'privacy' && (
          <PrivacyAdminView
            role={role}
            onChangeRole={(nextRole) => {
              setRole(nextRole);
              setAuditLogs((prev) => [
                {
                  id: `aud-${Date.now()}`,
                  actorRole: nextRole,
                  action: 'SWITCH_VIEW_ROLE',
                  target: nextRole,
                  timestamp: new Date().toISOString(),
                  outcome: 'allowed',
                },
                ...prev,
              ]);
              notify('info', `Switched preview role to ${nextRole.replace(/_/g, ' ')}.`);
            }}
            prefs={prefs}
            onSavePrefs={(next) => {
              setPrefs(next);
              if (user && !demoMode) savePrivateSettings(user.uid, next);
              notify('success', 'Privacy preferences saved.');
            }}
            places={places}
            onAddPlace={(pl) => {
              setPlaces((prev) => [pl, ...prev]);
              if (user && !demoMode) persistRecord('saved_places', pl);
              notify('success', 'Saved place added.');
            }}
            onDeletePlace={(id) => {
              setPlaces((prev) => prev.filter((p) => p.id !== id));
              if (user && !demoMode) removeRecord('saved_places', id);
            }}
            ownerId={ownerId}
            auditLogs={auditLogs}
            onExportJson={() => {
              const bundle = {
                exportedAt: new Date().toISOString(),
                prefs,
                contacts,
                journeys,
                vehicles,
                places,
              };
              const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'nightpulse-export.json';
              a.click();
              URL.revokeObjectURL(url);
              notify('success', 'Downloaded NightPulse JSON export.');
            }}
            onPurgeHistory={() => {
              setConfirmState({
                open: true,
                title: 'Clear Local Journey & Vehicle History',
                description: 'This clears your current local journey, vehicle, and offline queue records from this session.',
                details: ['Local history & queued offline check-ins will be reset.'],
                confirmLabel: 'Clear History',
                variant: 'danger',
                action: async () => {
                  setJourneys([]);
                  setActiveJourney(null);
                  setVehicles([]);
                  saveOfflineQueue([]);
                  setOfflineQueue([]);
                  notify('info', 'Local history cleared.');
                },
              });
            }}
            onNotify={notify}
          />
        )}
              </motion.div>
            </AnimatePresence>
          </main>

          {/* Footer */}
          <footer className="border-t border-slate-200 dark:border-white/10 mt-12 py-6 px-4 sm:px-6 lg:px-8 text-xs text-slate-500 dark:text-slate-400">
            <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <NightPulseLogo size={22} />
                <span className="font-semibold text-slate-700 dark:text-slate-200">NightPulse</span>
                <span>· Choose Your Route. Stay Connected. Get Home With a Plan.</span>
              </div>
              <div className="flex flex-wrap gap-4">
                <button type="button" onClick={() => setActiveTab('routes')} className="hover:text-teal-400">
                  Route Intelligence
                </button>
                <button type="button" onClick={() => setActiveTab('privacy')} className="hover:text-teal-400">
                  Privacy Center
                </button>
                <button type="button" onClick={() => setActiveTab('emergency')} className="hover:text-rose-400">
                  India Helplines (112)
                </button>
              </div>
            </div>
          </footer>
        </div>
      </div>

      <OnboardingModal
        open={onboardingOpen}
        initialPrefs={prefs}
        onSave={(next) => {
          setPrefs(next);
          if (user) savePrivateSettings(user.uid, next);
          setOnboardingOpen(false);
          notify('success', 'NightPulse setup saved.');
        }}
        onClose={() => setOnboardingOpen(false)}
      />

      <ConfirmationModal
        open={Boolean(confirmState?.open)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        details={confirmState?.details || []}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        variant={confirmState?.variant || 'primary'}
        loading={confirmLoading}
        onConfirm={handleConfirmDialogExecute}
        onCancel={() => setConfirmState(null)}
      />

      <ToastBar
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
