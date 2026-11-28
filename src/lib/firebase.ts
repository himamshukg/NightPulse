import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CommunityReport,
  EmergencyEvent,
  InfrastructureIssue,
  JourneySession,
  PrivacyPreferences,
  SavedPlace,
  TrustedContact,
  UserRole,
  VehicleVerificationRecord,
} from '../types/nightpulse';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const databaseId = (firebaseConfig as Record<string, unknown>).firestoreDatabaseId;
export const db =
  typeof databaseId === 'string' && databaseId.length > 0
    ? getFirestore(app, databaseId)
    : getFirestore(app);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/contacts.readonly',
];

// Strictly in-memory OAuth token (never written to localStorage or sessionStorage)
let cachedWorkspaceAccessToken: string | null = null;
let cachedWorkspaceTokenExpiry = 0;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedWorkspaceAccessToken = null;
    cachedWorkspaceTokenExpiry = 0;
  }
});

export function getInMemoryWorkspaceToken(): string | null {
  if (!cachedWorkspaceAccessToken) return null;
  if (cachedWorkspaceTokenExpiry && Date.now() > cachedWorkspaceTokenExpiry) {
    cachedWorkspaceAccessToken = null;
    cachedWorkspaceTokenExpiry = 0;
    return null;
  }
  return cachedWorkspaceAccessToken;
}

export function clearInMemoryWorkspaceToken() {
  cachedWorkspaceAccessToken = null;
  cachedWorkspaceTokenExpiry = 0;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      providerInfo:
        auth.currentUser?.providerData.map((p) => ({
          providerId: p.providerId,
          displayName: p.displayName,
          email: p.email,
          photoUrl: p.photoURL,
        })) || [],
    },
  };
  console.warn('NightPulse Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

export async function testFirestoreConnection(): Promise<{ ok: boolean; reason?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('client is offline')) {
      return { ok: false, reason: 'Firestore unreachable or offline.' };
    }
    // Permission denied still confirms network reachability to Firestore backend
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('missing or insufficient')) {
      return { ok: true };
    }
    return { ok: false, reason: msg };
  }
}

export async function signInWithGoogleWorkspace(includeWorkspaceScopes = true): Promise<{
  user: User;
  accessToken: string | null;
}> {
  const provider = new GoogleAuthProvider();
  if (includeWorkspaceScopes) {
    for (const scope of WORKSPACE_SCOPES) {
      provider.addScope(scope);
    }
  }
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken || null;
  if (token) {
    cachedWorkspaceAccessToken = token;
    cachedWorkspaceTokenExpiry = Date.now() + 50 * 60 * 1000;
  }
  await ensureUserProfileDoc(result.user);
  return { user: result.user, accessToken: token };
}

export async function logoutUser(): Promise<void> {
  clearInMemoryWorkspaceToken();
  await signOut(auth);
}

export async function ensureUserProfileDoc(user: User): Promise<UserRole> {
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      return (data.role as UserRole) || 'traveller';
    }
    const isAdminEmail = user.email?.toLowerCase() === 'chandrachandan16@gmail.com';
    const initialRole: UserRole = isAdminEmail ? 'admin' : 'traveller';
    const now = new Date().toISOString();
    await setDoc(userRef, {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || 'NightPulse Traveller',
      photoURL: user.photoURL || '',
      role: initialRole,
      createdAt: now,
      updatedAt: now,
    });
    return initialRole;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    return 'traveller';
  }
}

export async function savePrivateSettings(uid: string, prefs: PrivacyPreferences): Promise<boolean> {
  const path = `users/${uid}/private/settings`;
  try {
    await setDoc(doc(db, 'users', uid, 'private', 'settings'), {
      ...prefs,
      updatedAt: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export async function loadPrivateSettings(uid: string): Promise<PrivacyPreferences | null> {
  const path = `users/${uid}/private/settings`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'settings'));
    if (!snap.exists()) return null;
    return snap.data() as PrivacyPreferences;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export async function loadUserScopedData(uid: string): Promise<{
  contacts: TrustedContact[];
  journeys: JourneySession[];
  vehicles: VehicleVerificationRecord[];
  places: SavedPlace[];
  emergencyEvents: EmergencyEvent[];
}> {
  const safeQuery = async <T>(colName: string): Promise<T[]> => {
    try {
      const q = query(
        collection(db, colName),
        where('ownerId', '==', uid),
        limit(40)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colName);
      return [];
    }
  };

  const [contacts, journeys, vehicles, places, emergencyEvents] = await Promise.all([
    safeQuery<TrustedContact>('trusted_contacts'),
    safeQuery<JourneySession>('journeys'),
    safeQuery<VehicleVerificationRecord>('vehicle_verifications'),
    safeQuery<SavedPlace>('saved_places'),
    safeQuery<EmergencyEvent>('emergency_events'),
  ]);

  return { contacts, journeys, vehicles, places, emergencyEvents };
}

export async function loadPublicCommunityData(): Promise<{
  reports: CommunityReport[];
  issues: InfrastructureIssue[];
}> {
  let reports: CommunityReport[] = [];
  let issues: InfrastructureIssue[] = [];
  try {
    const snap = await getDocs(query(collection(db, 'community_reports'), orderBy('createdAt', 'desc'), limit(40)));
    reports = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as CommunityReport);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'community_reports');
  }
  try {
    const snap = await getDocs(query(collection(db, 'infrastructure_issues'), orderBy('priorityScore', 'desc'), limit(40)));
    issues = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as InfrastructureIssue);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'infrastructure_issues');
  }
  return { reports, issues };
}

export async function persistRecord<T extends { id: string }>(
  collectionName: string,
  record: T
): Promise<boolean> {
  try {
    await setDoc(doc(db, collectionName, record.id), record as Record<string, unknown>);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${record.id}`);
    return false;
  }
}

export async function removeRecord(collectionName: string, id: string): Promise<boolean> {
  try {
    await deleteDoc(doc(db, collectionName, id));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
    return false;
  }
}
