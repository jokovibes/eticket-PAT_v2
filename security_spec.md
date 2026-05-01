# Security Specification - ETicket PAT

## Data Invariants
1. A **TicketConfig** can only be modified by an Admin.
2. A **Seat** can only be updated to 'locked' if it is currently 'available'.
3. A **Seat** can only be 'locked' by an authenticated user, and that user's UID must be stored in `lockedBy`.
4. A **Seat** can only be 'unlocked' or 'sold' by the user who locked it or an Admin.
5. An **Order** must be created with `status: 'pending'`.
6. An **Order**'s `userId` must match the authenticated user's UID.
7. An **Order**'s `email` must match the authenticated user's email.
8. Only an Admin can change an **Order** status from 'pending' to 'paid'.
9. Users can only see their own **Orders**.
10. Personally Identifiable Information (PII) like parent name and student name must be protected and only visible to the owner or Admin.

## The Dirty Dozen Payloads

1. **Identity Spoofing (Order)**: Create an order for another user's UID.
   ```json
   { "userId": "attacker-uid", "email": "joko@lazuardi.sch.id", "status": "pending", ... }
   ```
2. **Email Spoofing (Order)**: Create an order with an email not matching the auth token.
   ```json
   { "userId": "user-uid", "email": "fake@gmail.com", "status": "pending", ... }
   ```
3. **Privilege Escalation (Order)**: Create an order already marked as 'paid'.
   ```json
   { "status": "paid", ... }
   ```
4. **State Shortcut (Seat)**: Directly update a seat from 'available' to 'sold' bypassing 'locked' state or payment.
   ```json
   { "status": "sold" }
   ```
5. **Identity Poisoning (ID)**: Attempt to create a document with a massive ID to cause resource exhaustion.
   ```js
   db.collection('orders').doc('a'.repeat(2000)).set({...})
   ```
6. **Relational Break (Seat)**: Lock a seat that is already locked by someone else.
7. **Shadow Field injection**: Adding `isAdmin: true` to a user profile or order.
8. **PII Leakage**: Authenticated user attempts to list all orders from other users.
9. **Timestamp Manipulation**: Providing a future `createdAt` from the client.
10. **Unauthorized Unlock**: User A attempts to unlock a seat locked by User B.
11. **Negative Payment**: Setting `totalAmount` to -100.
12. **Bypassing Verification**: Writing to orders despite `email_verified` being false (if enforced).

## Test Runner (Planned)
The `firestore.rules.test.ts` will verify these rejections.
