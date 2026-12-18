# Security Specification — STAT 2nd Batch · JnU Portal

## 1. Role Hierarchy & Data Invariants
1. **Super Admin (`akmsrs4@gmail.com` verified)**: Full authority, including appointing or removing Admins in `/admins/{uid}`.
2. **Admin (`/admins/{uid}`)**: Can approve/reject profile edits & new member requests, directly edit/add contacts, and create/edit/delete Events and Elections. Cannot modify `/admins/{uid}`.
3. **Verified Member (`email_verified == true`)**: Can submit profile edits and new member requests (`status == 'pending'`), RSVP to open Events, and cast **1 vote** per open Election (keyed strictly by `voterUid == request.auth.uid`).
4. **Passport Photo Bounds**: Uploaded compressed photos or external photo URLs are strictly bounded to `<= 35,000` characters (~25 KB max) to preserve Firestore efficiency and prevent resource exhaustion.
5. **One-Vote-Per-Gmail**: `/elections/{electionId}/votes/{voterUid}` forbids duplicate creation and disallows client ballot tampering once cast; `candidateId` is validated against the parent election's `candidateIds` array.

## 2. Adversarial Audit ("Dirty Dozen" Payloads)
1. Unauthenticated read/write on any collection -> `PERMISSION_DENIED`.
2. Unverified email spoofing `akmsrs4@gmail.com` -> `PERMISSION_DENIED`.
3. Regular Admin attempting to promote/delete `/admins/{uid}` -> `PERMISSION_DENIED`.
4. Member writing directly to `/contacts/{id}`, `/events/{id}`, or `/elections/{id}` -> `PERMISSION_DENIED`.
5. Member submitting `new_member` request pre-marked `status: 'approved'` -> `PERMISSION_DENIED`.
6. Oversized photo >35,000 chars -> `PERMISSION_DENIED`.
7. Duplicate vote in `/elections/{id}/votes/{myUid}` or voting as another `voterUid` -> `PERMISSION_DENIED`.
8. Voting for a non-existent `candidateId` or in a `closed` election -> `PERMISSION_DENIED`.
9. RSVPing to a `closed` event or modifying another friend's RSVP -> `PERMISSION_DENIED`.
10. Shadow fields on any write -> `PERMISSION_DENIED`.
11. Timestamp forgery (`createdAt != request.time`) -> `PERMISSION_DENIED`.
12. Blanket list on `/users`, `/edit_requests`, or `/event_status_checks` -> `PERMISSION_DENIED`.
13. Regular member marking own `paymentStatus: 'paid'` on paid events -> `PERMISSION_DENIED`.

