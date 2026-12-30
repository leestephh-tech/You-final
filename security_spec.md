# Security Specification — You

## 1. Data Invariants
1. **Default Deny**: Any path outside `/admins/{adminId}`, `/dailyMessages/{dateKey}`, and `/events/{eventId}` is denied.
2. **Admin-Only Writes**: Only a verified admin (`email == 'leestephan73@gmail.com' && email_verified == true`, or a document in `/admins/{uid}`) may create, update, or delete `/dailyMessages` or `/events`.
3. **Read Scope**:
   - `/dailyMessages/{dateKey}`: single-document `get` allowed for valid `YYYY-MM-DD` keys when `resource.data.active == true` (or for admins); `list` restricted strictly to admins.
   - `/events/{eventId}`: `get` and `list` restricted strictly to `resource.data.visible == true` (or admins).
   - `/admins/{adminId}`: `get` restricted strictly to `request.auth.uid == adminId`; no client writes or list queries.
4. **Strict Field Validation & Server Timestamps**: Every create/update validates required/allowed keys, string sizes, integer bounds, regex IDs, `updatedBy == request.auth.uid`, and `updatedAt == request.time`.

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
10. Unauthenticated `list` on `/dailyMessages` -> `PERMISSION_DENIED`
11. Unauthenticated `list` on `/events` without `where('visible', '==', true)` -> `PERMISSION_DENIED`
12. Client attempt to write `/admins/{uid}` -> `PERMISSION_DENIED`
