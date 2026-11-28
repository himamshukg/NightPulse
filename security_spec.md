# NightPulse Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity & Role Isolation**: A user may only create/update their own `/users/{userId}` document with `uid == request.auth.uid`, and cannot self-assign elevated roles (`moderator`, `campus_security`, `civic_authority`, `admin`) during creation or update unless verified as `isAdmin()`.
2. **PII Isolation**: Private settings (`/users/{userId}/private/{settingId}`) containing email, phone, and emergency message are readable and writable strictly by the owning user (`userId == request.auth.uid`) or `isAdmin()`.
3. **Owner-Scoped Resources**: `/trusted_contacts`, `/journeys`, `/vehicle_verifications`, `/emergency_events`, `/saved_places` strictly enforce `ownerId == request.auth.uid` on `create`, `get`, `list`, `update`, and `delete`.
4. **Terminal State Locking**: Once a `/journeys/{journeyId}` reaches `status` in `['completed', 'cancelled']` or an `/emergency_events/{eventId}` reaches `status` in `['resolved', 'cancelled']`, non-admin updates are rejected.
5. **Temporal & ID Integrity**: Document IDs must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and `createdAt`/`updatedAt` timestamps must match `request.time`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Create**: Unauthenticated user writes to `/journeys/j1`.
2. **Identity Spoofing**: User A writes `/journeys/j2` with `ownerId: "userB"`.
3. **Role Self-Escalation**: User A creates `/users/userA` with `role: "admin"`.
4. **Shadow Field Injection**: User A creates `/trusted_contacts/c1` with extra key `isVerifiedOfficial: true`.
5. **PII Blanket Read**: User B attempts `get` on `/users/userA/private/settings`.
6. **Unverified Email Write**: User with `email_verified: false` attempts to create a `/community_reports/r1`.
7. **ID Poisoning**: User attempts to write `/saved_places/` with a 200-char ID containing `$` / spaces.
8. **Size Exhaustion (DoW)**: User submits `/community_reports/r2` with a 50,000-character `description`.
9. **Terminal State Bypass**: User attempts to modify a `completed` journey's `status` back to `in_progress`.
10. **Immortal Field Tampering**: User updates `/journeys/j1` changing `createdAt` or `ownerId`.
11. **Timestamp Forgery**: User creates `/vehicle_verifications/v1` with backdated `createdAt` (`!= request.time`).
12. **Unauthorized Authority Action**: Standard `traveller` attempts to create or update `/infrastructure_issues/i1`.
