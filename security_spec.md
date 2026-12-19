# Kharayo Surf Online — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner Isolation**: `/users/{userId}`, `/users/{userId}/runs/{runId}`, and `/users/{userId}/settings/{prefId}` are strictly readable and writable only by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **Zero PII Exposure**: No collection stores `email`, `phone`, or `address`. Public `/leaderboard/{userId}` entries expose only `userId`, `displayName`, `photoURL` (HTTPS only or empty), `bestScore`, `bestDistance`, `selectedCharacter`, `selectedLocation`, `createdAt`, and `updatedAt`.
3. **Master Gate & Atomicity**:
   - Subcollections `/runs/{runId}` and `/settings/{prefId}` verify the parent `/users/{userId}` document exists and belongs to `request.auth.uid`.
   - `/leaderboard/{userId}` create/update verify `existsAfter(/databases/$(database)/documents/users/$(userId))` so no orphaned leaderboard entry can be created without a profile.
4. **Immutable Audit Fields & Server Timestamps**:
   - `userId`, `runId`, and `createdAt` cannot change after creation.
   - `createdAt == request.time` on create; `updatedAt == request.time` on create/update.
5. **Monotonic Leaderboard & Safe Bounds**:
   - On `/leaderboard/{userId}` update, `bestScore >= existing().bestScore` and `bestDistance >= existing().bestDistance`.
   - All strings, arrays, and numbers are bounded against resource exhaustion.
6. **Immutable Run History**: `/users/{userId}/runs/{runId}` cannot be updated by clients once recorded.
7. **Secure List Queries**:
   - `/users` has NO `allow list`.
   - `/users/{userId}/runs` `allow list` checks `resource.data.userId == request.auth.uid` and `request.query.limit <= 50`.
   - `/leaderboard` `allow list` checks `resource.data.bestScore is int && resource.data.bestScore >= 0 && request.query.limit <= 50`.

## 2. The "Dirty Dozen" Attack Payloads (All MUST Return `PERMISSION_DENIED`)
1. **Cross-user profile read**: User B attempts `GET /users/userA`.
2. **Identity spoofing on create**: User A creates `/users/userA` with `{ userId: "userB", ... }`.
3. **Unverified email write**: User A with `email_verified: false` attempts `CREATE /leaderboard/userA`.
4. **Shadow/ghost field injection**: User A creates `/users/userA` with extra `{ isAdmin: true }`.
5. **ID poisoning**: User A creates `/users/bad$id!...` or >128 char document ID.
6. **Oversized displayName**: User A writes `displayName: "A".repeat(41)` to `/leaderboard/userA`.
7. **Score tampering downgrade / overflow**: User A updates `/leaderboard/userA` with `bestScore: 9999999999` or lower than existing score.
8. **Invalid character / biome enum**: User A writes `selectedCharacter: "hacked_boss"` or `unlockedLocations: ["mars"]`.
9. **Client-forged timestamp**: User A sets `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Run history mutation**: User A attempts `UPDATE /users/userA/runs/run1` to inflate score.
11. **Unbounded leaderboard scrape**: Client requests `LIST /leaderboard` with no `limit` or `limit(500)`.
12. **Orphaned leaderboard write / non-HTTPS photoURL**: User A creates `/leaderboard/userA` with no matching `/users/userA` doc, or `photoURL: "javascript:alert(1)"`.
