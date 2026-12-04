# Security Specification — SURF CLUB Store & Admin

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unmapped Firestore path denies both reads and writes (`allow read, write: if false`).
2. **PII Isolation**: Customer records (`/customers/{customerId}`), order records (`/orders/{orderId}`), and fiscal invoices (`/invoices/{invoiceId}`) contain PII (CPF, email, phone, street address). Only the owning verified user (`resource.data.userId == request.auth.uid`) or a verified administrator (`mktflorestaverde@gmail.com` or `/admins/{uid}`) may read them.
3. **Immutable Ownership & Creation Timestamps**: `userId`, `createdAt`, and `orderId` cannot be reassigned or backdated after creation. Every `create` enforces `createdAt == request.time && updatedAt == request.time`, and every `update` enforces `updatedAt == request.time`.
4. **No Self-Escalation**: Users cannot write to `/admins/{uid}` or set admin-only fields on `/orders/{orderId}` (`trackingCode`, `invoiceId`, `status` transitions) during creation.
5. **Terminal State Locking**: Cancelled orders (`status == 'Cancelado'`) and cancelled invoices (`status == 'Cancelada'`) cannot be updated further.
6. **Secret Exclusion**: Raw Melhor Envio bearer tokens and Fiscal API keys are never persisted in `/publicSettings`; integration secrets stay server-side in `server.ts`.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Customer Read**: `GET /customers/user-123` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-Tenant Customer Read**: `GET /customers/victim-uid` signed in as `attacker-uid` -> `PERMISSION_DENIED`.
3. **Customer List Scraping**: `LIST /customers` signed in as a regular customer without `userId == request.auth.uid` filter -> `PERMISSION_DENIED`.
4. **Order Spoofing (`userId` hijack)**: `CREATE /orders/ord-1` with `userId: "victim-uid"` by `attacker-uid` -> `PERMISSION_DENIED`.
5. **Order Initial Status Bypass**: `CREATE /orders/ord-1` with `status: "Entregue"` by customer -> `PERMISSION_DENIED`.
6. **Shadow Ghost Field Injection**: `CREATE /orders/ord-1` including unallowed field `isAdminApproved: true` -> `PERMISSION_DENIED`.
7. **Timestamp Backdating**: `CREATE /orders/ord-1` with client-forged `createdAt: "2020-01-01"` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Email Spoofing (`email_verified: false`)**: Admin email `mktflorestaverde@gmail.com` with `email_verified: false` attempting `CREATE /products/p-1` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: `CREATE /products/<150-char-invalid-id$>` -> `PERMISSION_DENIED`.
10. **Cancelled Order Mutation**: `UPDATE /orders/ord-cancelled` attempting to change `status` to `"Entregue"` -> `PERMISSION_DENIED`.
11. **Invoice Deletion**: `DELETE /invoices/inv-1` even by admin -> `PERMISSION_DENIED`.
12. **Integration Config Public Read**: `GET /integrations/default` by non-admin customer -> `PERMISSION_DENIED`.
13. **Reward Wallet Cross-Tenant / Coin Overflow**: `GET` or `UPDATE /rewardWallets/victim-uid` by another user or with `coins: 99999` -> `PERMISSION_DENIED`.
