# Security Specification — TO UCHIHA Permanent Student Accounts & Progress

## 1. Roles & Authorization Matrix
- **Admin (`isAdmin()`)**: Verified Google account with `request.auth.token.email == 'angginihyaa@gmail.com'` OR an existing `/admins/{uid}` document.
  - Full read/list/create/update/delete access to `/students/{uid}`, `/students/{uid}/attempts/{attemptId}`, `/students/{uid}/drafts/{draftId}`, `/usernames/{username}`, `/deletedMembers/{memberId}`, `/admins/{uid}`.
- **Student (`isOwner(uid)`)**: Verified Google account (`request.auth != null && request.auth.token.email_verified == true`) where `request.auth.uid == uid`.
  - Can create their own `/students/{uid}` document once (with `role == 'student'` and `unlockedStep == 1`) and reserve `/usernames/{username}`.
  - Can read their own `/students/{uid}`, `/students/{uid}/attempts/*`, `/students/{uid}/drafts/*`.
  - Can update ONLY `['unlockedStep', 'lastLoginAt', 'lastActiveAt', 'updatedAt']` on `/students/{uid}` (with `unlockedStep` increasing by at most +1, never downgrading, never changing `role`, `uid`, `username`, `email`, `passwordHash`, `memberId`, `createdAt`).
  - Can create immutable attempt records in `/students/{uid}/attempts/{attemptId}` (no updates, no deletes).
  - Can create/update their own `/students/{uid}/drafts/{draftId}` (no deletes; marks `status: 'completed'` when finished).
  - **NEVER** allowed to delete ANY document in ANY collection.
  - **NEVER** allowed to list `/students` or `/usernames` or `/deletedMembers` or `/admins`.
- **Unauthenticated / Unverified**: Denied all reads and writes everywhere.

## 2. Data Invariants
1. **Default Deny**: Catch-all `match /{document=**} { allow read, write: if false; }` is placed first.
2. **Admin-Only Deletion**: Every `allow delete` rule across the entire database requires `isAdmin()`.
3. **Immutable Audit Fields**: `createdAt`, `uid`/`ownerUid`, `role`, `username`, `email`, `memberId` cannot be altered by students after creation.
4. **Server Timestamps**: `createdAt == request.time` on create; `updatedAt == request.time` on create/update.
5. **Bounded Inputs**: Every string field enforces strict `.size()` bounds; every integer enforces min/max bounds; `hasOnly(...)` blocks extra unknown keys on every write.
6. **Valid Path IDs**: `isValidId()` rejects malformed or oversized IDs.

## 3. Dirty Dozen Attack Vectors (Must ALL Deny)
1. **Privilege Escalation on Create**: Student creates `/students/{uid}` with `role: 'admin'` or `unlockedStep: 12` -> DENY.
2. **Self-Deletion Attempt**: Student calls `deleteDoc(doc(db, 'students', myUid))` -> DENY (`isAdmin()` required).
3. **Cross-User Account Deletion**: Student A attempts to delete Student B's `/students/{uidB}` or `/usernames/{uB}` -> DENY.
4. **PII Collection Scraping**: Student runs `getDocs(collection(db, 'students'))` -> DENY (`allow list: if isAdmin()`).
5. **Cross-User Read**: Student A reads `/students/{uidB}` or `/students/{uidB}/attempts/{id}` -> DENY.
6. **Step Jump Cheating**: Student updates `/students/{uid}` with `unlockedStep: existing.unlockedStep + 5` -> DENY.
7. **Attempt Tampering**: Student updates an existing `/students/{uid}/attempts/{attemptId}` to change `score: 250` -> DENY (`allow update: if false`).
8. **Attempt Deletion**: Student deletes a failed attempt from `/students/{uid}/attempts/{attemptId}` -> DENY (`isAdmin()` required).
9. **Username Hijacking**: Student B overwrites or updates `/usernames/{studentA_username}` -> DENY (`allow update: if false`, create fails if doc exists).
10. **Admin Registry Injection**: Student writes `/admins/{myUid}` -> DENY (`isAdmin()` required).
11. **Oversized Payload / Field Injection**: Student injects extra keys (`isAdmin: true`) or 2MB string into `fullName` -> DENY (`hasOnly` + `.size()`).
12. **Unverified / Unauthenticated Access**: Anonymous or unverified token reads/writes any path -> DENY (`email_verified == true` required).
