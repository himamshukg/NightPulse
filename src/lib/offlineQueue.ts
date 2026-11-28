import type { AssessedRoute, OfflineQueuedItem, TrustedContact } from '../types/nightpulse';

const CACHE_KEY = 'nightpulse_resilience_cache_v1';
const QUEUE_KEY = 'nightpulse_offline_queue_v1';

export interface CachedResilienceBundle {
  cachedAt: string;
  activeRoute: AssessedRoute | null;
  contacts: TrustedContact[];
}

export function saveResilienceCache(bundle: CachedResilienceBundle): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadResilienceCache(): CachedResilienceBundle | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedResilienceBundle;
  } catch {
    return null;
  }
}

export function isCacheStale(cachedAt?: string, thresholdHours = 12): boolean {
  if (!cachedAt) return true;
  const ageMs = Date.now() - new Date(cachedAt).getTime();
  return ageMs > thresholdHours * 3600 * 1000;
}

export function loadOfflineQueue(): OfflineQueuedItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as OfflineQueuedItem[];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items: OfflineQueuedItem[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function enqueueOfflineAction(
  type: OfflineQueuedItem['type'],
  payload: Record<string, unknown>
): OfflineQueuedItem[] {
  const existing = loadOfflineQueue();
  const next: OfflineQueuedItem[] = [
    {
      id: `oq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      payload,
      queuedAt: new Date().toISOString(),
      status: 'queued',
    },
    ...existing,
  ];
  saveOfflineQueue(next);
  return next;
}
