# Battle Arena PK - Omega Security Specification

## Data Invariants
1. Every `/players/{playerId}` document belongs strictly to `request.auth.uid == playerId`. Only the owner or a verified Admin can read or write it; no unverified or cross-user reads are permitted.
2. Initial player creation sets `coins == 15`, `pkr == 0`, `xp == 0`, `wins == 0`, and timestamps equal to `request.time`.
3. Non-admin players cannot arbitrarily inflate `coins`, `pkr`, or `xp` beyond bounded single-action reward limits (`+50` coins/xp max per task/spin) and cannot change `wins` directly.
4. Only verified Admins (runtime owner email with `email_verified == true` or `/admins/{uid}` entry) can create/delete tournaments, approve/reject deposits or withdrawals, or settle tournament winners.
5. Deposit and withdrawal requests enforce terminal state locking once `status` transitions from `'Pending'` to `'Approved'` or `'Rejected'`.
6. Every `allow list` on private collections (`/joins`, `/deposits`, `/withdrawals`, `/transfers`) explicitly checks `resource.data.playerUid == request.auth.uid || resource.data.fromUid == request.auth.uid || isAdmin()`.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write on `/players/{uid}` -> `PERMISSION_DENIED`
2. Verified user reading another user's `/players/{otherUid}` -> `PERMISSION_DENIED`
3. Unverified email (`email_verified: false`) trying to create `/players/{uid}` -> `PERMISSION_DENIED`
4. Player creating `/players/{uid}` with `coins: 999999` or `pkr: 50000` -> `PERMISSION_DENIED`
5. Player updating `/players/{uid}` with shadow field `isAdmin: true` -> `PERMISSION_DENIED`
6. Player updating `/players/{uid}` with unbounded `coins: existing + 5000` -> `PERMISSION_DENIED`
7. Non-admin creating or deleting `/tournaments/{tourId}` -> `PERMISSION_DENIED`
8. Player creating `/joins/{joinId}` with `settled: true` or forged `playerUid` -> `PERMISSION_DENIED`
9. Player creating `/joins/{joinId}` referencing nonexistent `tourId` -> `PERMISSION_DENIED`
10. Player approving their own `/deposits/{depositId}` (`status: 'Approved'`) -> `PERMISSION_DENIED`
11. Admin or player modifying an already-`'Approved'` `/deposits/{depositId}` -> `PERMISSION_DENIED`
12. Non-admin issuing blanket `list` on `/deposits` without `where('playerUid', '==', uid)` -> `PERMISSION_DENIED`
