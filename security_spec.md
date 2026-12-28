# Security Specification — Vessel Marketplace

## Data Invariants
1. Public user profiles (`/users/{userId}`) contain zero PII (no email, phone, or physical address). Private PII lives exclusively in `/userSecrets/{userId}` readable only by the owner or an admin.
2. Users cannot self-assign `verified: true`, `isSuspended: true`, or admin status on profile creation or update.
3. Listing owners can only create listings where `ownerId == request.auth.uid` and `status == 'active'`. Owners cannot bypass moderation once flagged/removed.
4. Purchase orders (`/orders/{orderId}`) require `buyerId == request.auth.uid`, an existing listing (`exists`), `paymentStatus == 'unconfigured_demo'`, and `status == 'pending'` on create. Terminal statuses (`completed`, `cancelled`) block non-admin mutations.
5. Rental bookings (`/rentalBookings/{bookingId}`) require `renterId == request.auth.uid`, an existing rental listing, `paymentStatus == 'unconfigured_demo'`, and `status == 'pending'` on create. Only the owner may approve/reject; only participants may move to active/completed/cancelled.
6. Messages inside `/conversations/{conversationId}/messages/{messageId}` use the Master Gate (`get()` on parent conversation) confirming `request.auth.uid in parent.participantIds`.
7. Notifications (`/notifications/{notificationId}`) can only be read, updated (`read` flag), or deleted by `recipientId`.
8. All `list` rules explicitly constrain `resource.data` (or public `status == 'active'` for marketplace browsing) — never blanket `allow list: if isSignedIn();`.
9. Every timestamp on create/update is validated against `request.time`.
10. Every string and array field has strict `.size()` upper bounds, and document IDs match `^[a-zA-Z0-9_\-]+$`.

## Dirty Dozen Adversarial Payloads
1. **Self-Verified User**: Create `/users/alice` with `verified: true` → DENIED.
2. **Shadow Field Injection**: Create `/listings/l1` with extra `isPromoted: true` → DENIED (`hasOnly`).
3. **Owner Spoofing**: Create `/listings/l2` with `ownerId: "bob"` while signed in as `"alice"` → DENIED.
4. **Fake Paid Order**: Create `/orders/o1` with `paymentStatus: "paid"` → DENIED.
5. **Direct Completed Order**: Create `/orders/o2` with `status: "completed"` → DENIED.
6. **PII Leak Attempt**: Signed-in user `"bob"` reads `/userSecrets/alice` → DENIED.
7. **Unverified Admin Spoof**: User with email `edavidbest@gmail.com` and `email_verified: false` reads `/reports` → DENIED.
8. **Cross-Participant Message Read**: `"eve"` reads `/conversations/c1/messages/m1` where participants are `["alice", "bob"]` → DENIED.
9. **Terminal State Reopen**: Seller updates order with `status: "completed"` back to `status: "pending"` → DENIED.
10. **ID Poisoning**: Create `/listings/<2000-char string>` → DENIED (`isValidId`).
11. **Value Poisoning on Update**: Update `/listings/l1` setting `price: "free"` or `title` > 100 chars → DENIED (`isValidListing`).
12. **Blanket Order List**: `"eve"` lists `/orders` without buyerId/sellerId constraint → DENIED.
