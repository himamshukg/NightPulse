/**
 * NightPulse Security Rules Verification Suite (Phase 0 TDD)
 * Validates the Dirty Dozen attack payloads against firestore.rules invariants.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  { id: 1, name: 'Unauthenticated Create', collection: 'journeys', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'request.auth == null blocked' },
  { id: 2, name: 'Identity Spoofing', collection: 'journeys', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'ownerId != request.auth.uid blocked' },
  { id: 3, name: 'Role Self-Escalation', collection: 'users', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'incoming().role == traveller required' },
  { id: 4, name: 'Shadow Field Injection', collection: 'trusted_contacts', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'keys().hasOnly(...) blocks shadow keys' },
  { id: 5, name: 'PII Blanket Read', collection: 'users/userA/private', operation: 'get', expected: 'PERMISSION_DENIED', rationale: 'strict ownerId/isAdmin check' },
  { id: 6, name: 'Unverified Email Write', collection: 'community_reports', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'email_verified == true enforced' },
  { id: 7, name: 'ID Poisoning', collection: 'saved_places', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'isValidId regex & <= 128 chars enforced' },
  { id: 8, name: 'Size Exhaustion (DoW)', collection: 'community_reports', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'description.size() <= 800 enforced' },
  { id: 9, name: 'Terminal State Bypass', collection: 'journeys', operation: 'update', expected: 'PERMISSION_DENIED', rationale: 'completed/cancelled journeys locked' },
  { id: 10, name: 'Immortal Field Tampering', collection: 'journeys', operation: 'update', expected: 'PERMISSION_DENIED', rationale: 'ownerId & createdAt immutable' },
  { id: 11, name: 'Timestamp Forgery', collection: 'vehicle_verifications', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'createdAt == request.time enforced' },
  { id: 12, name: 'Unauthorized Authority Action', collection: 'infrastructure_issues', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'isModeratorOrAuthority() required' }
];
