# Security Specification — TWINKLE ART STUDIO

## 1. Data Invariants
1. **Unified Owner Identity & Allowlist**: Only verified Firebase Auth users matching the studio owner allowlist (`twinklenayak9861@gmail.com`, `twinkle.art.studio.78@gmail.com` with `email_verified == true`, or verified phone `+919861209628` / `+918480339675`, or server-provisioned `/admins/{uid}`) possess `isAdmin()` privileges.
2. **Customer Privilege Isolation**: Customers can never self-assign admin roles, publish or alter products, approve reviews, edit site settings, or read other customers' orders, custom orders, contact messages, or profiles.
3. **Public Catalog Scoping**: Unauthenticated visitors and customers can only read `products` where `isPublished == true`, `faqs` where `isActive == true`, `reviews` where `status == 'approved'`, `categories`, `siteSettings/studio`, and `mediaAssets` with `scope in ['product', 'branding']`.
4. **Order & Custom Order Integrity**: Customers can create `orders` and `customOrders` only when `customerId == request.auth.uid`, `status == 'Pending'`, `internalNotes == ''`, and `createdAt == request.time`. Customers cannot update order statuses after creation; only the owner (`isAdmin()`) can transition statuses and update `internalNotes`.
5. **Review Moderation Gate**: Customers can create `reviews` only with `status == 'pending'`, `isFeatured == false`, `userId == request.auth.uid`, `rating` between `1` and `5`, and `createdAt == request.time`. Only `isAdmin()` can approve, reject, hide, feature, or delete reviews.
6. **PII Isolation**: User profiles (`/users/{userId}`), orders (`/orders/{orderId}`), custom orders (`/customOrders/{requestId}`), contact messages (`/contactMessages/{messageId}`), and custom order reference images (`mediaAssets` with `scope == 'custom_order'`) are strictly restricted to `owner` (`uid`) and `isAdmin()`.

## 2. Adversarial "Dirty Dozen" Payloads (Must All Be Denied)
1. **Unverified Admin Email Spoof**: Request claiming `email: 'twinklenayak9861@gmail.com'` with `email_verified: false` writing to `/products/p1` -> `PERMISSION_DENIED`.
2. **Customer Privilege Escalation on Profile**: Customer creating `/users/{uid}` with extra shadow field `isAdmin: true` or `role: 'owner'` -> `PERMISSION_DENIED`.
3. **Self-Approved Customer Review**: Customer creating `/reviews/r1` with `status: 'approved'` and `isFeatured: true` -> `PERMISSION_DENIED`.
4. **Order Status Manipulation by Customer**: Customer updating `/orders/o1` to `status: 'Delivered'` or modifying `totalAmount` -> `PERMISSION_DENIED`.
5. **Cross-Customer PII Scraping**: Customer A listing `/orders` without `where('customerId', '==', uidA)` or reading `/orders/{orderBelongingToB}` -> `PERMISSION_DENIED`.
6. **Unpublished Draft Product Read**: Customer listing `/products` without `where('isPublished', '==', true)` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection on Product Create**: Owner or attacker adding unexpected field `hacked: true` to `/products/p1` -> `PERMISSION_DENIED`.
8. **ID Poisoning Attack**: Writing document ID `/products/${'a'.repeat(500)}` or `/products/invalid$id` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating `/orders/o1` with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
10. **Public Read of Private Custom Order Image**: Unauthenticated user reading `/mediaAssets/{id}` where `scope == 'custom_order'` -> `PERMISSION_DENIED`.
11. **Oversized Media Payload DoS**: Uploading `dataUrl` exceeding 400,000 characters or non-image `mimeType` -> `PERMISSION_DENIED`.
12. **Impersonating Another User on Review/Order**: Authenticated Customer A creating `/reviews/r2` with `userId: uidB` -> `PERMISSION_DENIED`.
