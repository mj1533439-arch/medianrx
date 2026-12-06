# Pharmacy Management Security Specification

## 1. Data Invariants
1. **No Self-Assigned Admin Privileges**: A newly registered user creating `/users/{userId}` can only assign `role: 'seller'` and `status: 'active'` (unless they match the verified bootstrapped admin email).
2. **PII Isolation**: Staff emails, phone numbers, and license numbers live in `/users/{userId}/private/info` and are readable only by the document owner or a verified admin.
3. **Email Verification Gate**: All standard writes and staff operations require `request.auth.token.email_verified == true`.
4. **Immutable Audit Trail**: Sales invoices (`/sales/{saleId}`) and line items (`/sales/{saleId}/items/{itemId}`) cannot be deleted. Once a sale reaches `status: 'refunded'`, only an admin can preserve or manage it.
5. **Seller Inventory Guard**: Sellers can decrement `medicines/{id}.stockQty` during checkout, but cannot inflate stock, change prices, create medicines, or delete inventory.
6. **Master Gate & Atomicity**: Sale line items require `existsAfter(/databases/$(database)/documents/sales/$(saleId))` and valid `medicineId` existence.
7. **Server Timestamps**: All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Role Escalation**: Non-admin user creates `/users/{uid}` with `role: 'admin'`.
2. **Status Tampering**: Suspended seller updates `/users/{uid}` setting `status: 'active'`.
3. **Ghost Field Injection (Shadow Update)**: User writes `/users/{uid}` with extra field `isSuperAdmin: true`.
4. **PII Cross-Read**: Seller A attempts `get` on `/users/{sellerB}/private/info`.
5. **Unverified Email Spoof**: Unverified account (`email_verified: false`) attempts to create a medicine or sale.
6. **ID Poisoning**: User attempts to write `/medicines/invalid$id!@#` or a 500-char document ID.
7. **Client Timestamp Forgery**: User creates `/sales/{saleId}` with backdated `createdAt`.
8. **Seller Price Manipulation**: Seller attempts `update` on `/medicines/{id}` changing `unitPrice` from `15` to `0.01`.
9. **Seller Stock Inflation**: Seller attempts `update` on `/medicines/{id}` increasing `stockQty` from `10` to `999`.
10. **Sales Scraping (`allow list`)**: Seller queries `/sales` without filtering `where('sellerId', '==', uid)`.
11. **Orphaned Sale Item**: User creates `/sales/{nonExistentSale}/items/{itemId}` without an atomic parent sale document.
12. **Invoice Deletion / Refund Replay**: Seller attempts to `delete` `/sales/{saleId}` or re-open a `refunded` invoice.
