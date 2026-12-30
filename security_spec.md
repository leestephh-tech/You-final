# Security Specification — You

## 1. Data Invariants
1. **Default Deny**: Any path outside `/admins/{adminId}`, `/dailyMessages/{dateKey}`, `/events/{eventId}`, and `/readReceipts/{dateKey}` is denied.
2. **Admin-Only Management**: Only a verified admin (`email == 'leestephan73@gmail.com' && email_verified == true`, or a document in `/admins/{uid}`) may create, update, or delete `/dailyMessages` or `/events`, or read/update/delete `/readReceipts`.
3. **Read Scope**:
   - `/dailyMessages/{dateKey}`: single-document `get` allowed for valid calendar `YYYY-MM-DD` keys when the document does not exist or `resource.data.active == true` (or for admins); `list` restricted strictly to admins.
   - `/events/{eventId}`: `get` and `list` restricted strictly to `resource.data.visible == true` (or admins).
   - `/admins/{adminId}`: `get` restricted strictly to `request.auth.uid == adminId`; no client writes or list queries.
   - `/readReceipts/{dateKey}`: `get`, `list`, `update`, and `delete` restricted strictly to admins.
4. **Evaluation Order (Denial-of-Wallet Guard)**: `isSignedIn()` and static path/schema validations always execute before `isAdmin()`'s `exists()` lookup.
5. **Strict Field Validation & Server Timestamps**: Every create/update validates required/allowed keys (`hasAll` + `hasOnly`), string sizes, calendar-valid `dateKey` / ISO UTC `readAtIso` / `DD/MM/YYYY à HH:mm` `localTimeLabel` formats, integer bounds, regex IDs, `updatedBy == request.auth.uid`, and `updatedAt == request.time`.
6. **Trade-off Note on `/readReceipts/{dateKey}` `create`**: Because the recipient opens the app without signing in and queues read receipts offline, `create` is intentionally write-once without requiring auth. Anyone wanting strict per-user ownership on receipt creation should enable user authentication for the recipient and add `isSignedIn()` (and `userId == request.auth.uid`) to `readReceipts`.

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated write to `/dailyMessages/2026-12-30` -> `PERMISSION_DENIED`
2. Non-admin authenticated user writing `/dailyMessages/2026-12-30` -> `PERMISSION_DENIED`
3. Spoofed email (`leestephan73@gmail.com` with `email_verified: false`) writing `/events/ev1` -> `PERMISSION_DENIED`
4. Shadow field injection (`isAdmin: true`) in `/dailyMessages/2026-12-30` -> `PERMISSION_DENIED`
5. Client-forged timestamp (`updatedAt: "2020-01-01T00:00:00Z"`) in `/events/ev1` -> `PERMISSION_DENIED`
6. Wrong `updatedBy` UID in `/dailyMessages/2026-12-30` -> `PERMISSION_DENIED`
7. Oversized `text` (> 2000 chars) in `/dailyMessages/2026-12-30` -> `PERMISSION_DENIED`
8. Invalid `dateKey` path (`../bad` or `2026-99-99`) -> `PERMISSION_DENIED`
9. Out-of-range `month: 13` or `day: 32` in `/events/ev1` -> `PERMISSION_DENIED`
10. Unauthenticated `list` on `/dailyMessages` or `/readReceipts` -> `PERMISSION_DENIED`
11. Unauthenticated `list` on `/events` without `where('visible', '==', true)` -> `PERMISSION_DENIED`
12. Malformed `readAtIso` / `localTimeLabel` or overwrite on `/readReceipts/2026-12-30` -> `PERMISSION_DENIED`
