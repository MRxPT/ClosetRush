# ClosetRush D2C Order Notification Report

## 1. Existing notification infrastructure

- `lib/mailer.js` uses a lazy Nodemailer transport for SMTP. The legacy OTP, rental-order, pause, resume, cancellation, and partner-report mail functions remain unchanged. Several legacy functions still use optional transporter calls; the new D2C notification senders require SMTP and throw a typed configuration error instead of treating an omitted send as success.
- The D2C payment verifier and authenticated payment recovery route both validate captured Razorpay payments and call `finalizePurchaseCheckout()`. That function already creates the BUY order and invoice in one MongoDB transaction.
- The invoice system assigns the invoice number during order creation. The existing PDF route requires an authenticated account and checks order ownership, or allows an authenticated administrator.
- The admin order API requires `verifyAdmin()` and returns all orders with the customer and payment fields. The dashboard already loads these orders and displays customer/order/invoice details. Its visible list does not display `paymentStatus` or a distinct D2C fulfillment state; that gap is documented for the Admin Dashboard Redesign phase and was not changed here.
- Existing notification-related routes include OTP mail, rental lifecycle mail, partner reports, scheduled partner digests, and browser push subscriptions. No durable order-email queue or retry mechanism existed.
- The older `/api/payment/verify` is a separate legacy flow and remains untouched. The outbox integration covers the server-priced Checkout flow in `/api/payment/verify-purchase` and `/api/payment/recover`; legacy purchase requests should not be treated as covered by this notification phase.

## 2. Missing functionality identified

- D2C finalization attempted only a legacy-format customer email, without durable delivery tracking or an admin new-order email.
- The optional SMTP transporter call could resolve without sending if credentials were absent.
- A crash after order commit could lose an email, and a delivery failure could not be retried independently.
- There was no D2C-specific email template, authenticated invoice link in the email, or protected retry endpoint.

## 3. Files created and modified

Created:

- `models/OrderNotification.js` — durable notification outbox schema and index declarations.
- `lib/orderNotifications.js` — transactional enqueueing, independent claims, delivery, retry, and recovery.
- `app/api/cron/order-notifications/route.js` — `CRON_SECRET`-protected retry endpoint.
- `docs/email-previews/customer-order-confirmation.html` — generated fictional customer-email preview.
- `docs/email-previews/admin-new-order.html` — generated fictional admin-email preview.
- `CLOSETRUSH_ORDER_NOTIFICATION_REPORT.md` — this report.

Updated for this phase:

- `lib/mailer.js` — D2C customer/admin templates and required-SMTP send functions; legacy email templates were not redesigned.
- `lib/finalizePurchaseCheckout.js` — enqueue both notification records in the order transaction and process after commit. The persisted delivery name and shipping snapshot are used.
- `models/Order.js` — persisted verified Razorpay payment method.
- `app/api/payment/verify-purchase/route.js` and `app/api/payment/recover/route.js` — pass the verified gateway method and retry existing queued notifications through the shared workflow.
- `.env.example` — admin recipient and cron-secret documentation.

The payment verification and recovery files were already present as local worktree changes before this notification phase; only the notification integration described above was added to them.

## 4. Customer confirmation email

- Subject: `Order Confirmed #[ORDER_ID] — ClosetRush`.
- Uses persisted BUY order and line-item snapshots for the customer, product/collection, size, quantity, unit/line prices, subtotal, discount, shipping, recorded tax, total, status, payment method, address, and invoice number. No catalogue prices or tax rates are recalculated.
- Supports one or multiple line items. There are no canonical public product image URLs in the persisted checkout/order snapshot, so the templates omit images rather than guess or emit broken links.
- Includes a dashboard link, support contact, and invoice PDF link to the existing authenticated owner/admin route. The invoice is not exposed as a public unauthenticated URL.
- Uses inline, email-safe table markup, a plain-text alternative, the requested brand palette/tagline, and HTML escaping for customer/order content.

## 5. Admin new-order email

- Separate email with subject `New Order #[ORDER_ID] | ₹[TOTAL] — ClosetRush`.
- Includes order date, customer name/email/phone, items/sizes/quantities, total item count and paid amount, payment status, delivery address, assigned invoice number, Razorpay payment reference, and an authenticated-admin dashboard link.
- Sends to `ORDER_NOTIFICATION_EMAIL` when configured. Multiple comma- or semicolon-separated recipients are supported. Otherwise the existing `BrandSettings.contactEmail` setting is reused. Missing or invalid recipient configuration is a recorded failure, not a successful skip.
- No credentials, card data, OTP, or authentication token is included.

## 6. Invoice integration

- The notification references the invoice number already assigned by `createInvoicedOrder()`; it does not allocate another number.
- The email uses the authenticated `/api/user/quote/pdf?orderId=...` route. The route verifies customer ownership or admin authorization, and generates the existing multi-line purchase invoice from persisted order values.
- No PDF attachment was added because the existing authenticated download path is available.

## 7. Trigger and delivery architecture

1. The normal D2C verifier or payment recovery confirms a captured Razorpay payment and invokes the same finalizer.
2. The finalizer saves the BUY order, invoice, checkout PAID state, and two outbox records in one MongoDB transaction.
3. After commit, it attempts customer and admin delivery separately. No SMTP send occurs within the MongoDB transaction.
4. Each sender checks that the referenced order is BUY and CAPTURED. SMTP or recipient errors leave a retryable FAILED record and do not roll back the paid order.
5. The retry endpoint processes due outbox records. It requires `Authorization: Bearer <CRON_SECRET>` and fails closed if the secret is not configured.

Failed or unverified payments do not enter the finalizer and do not create notification records.

## 8. Duplicate prevention and retry strategy

- A unique `(orderId, type)` index prevents duplicate customer/admin events for an order. Both event records are created with the order transaction.
- Each notification is claimed atomically with a per-claim token. Customer and admin records transition independently through `PENDING`, `PROCESSING`, `SENT`, or `FAILED`; one recipient's failure does not resend the other recipient's successful email.
- Processing claims expire after 15 minutes to recover abandoned work. Attempts are bounded to five with delays of 1 minute, 5 minutes, 30 minutes, and 2 hours.
- Failure reasons store only sanitized categories/codes. SMTP passwords and full SMTP error messages are not stored or logged.
- SMTP cannot guarantee exactly-once delivery. If SMTP accepts a message but the connection or subsequent status write fails ambiguously, a retry may deliver a duplicate. The system does not claim otherwise.

## 9. Environment variables

- `SMTP_USER`, `SMTP_PASS`: required for order email delivery; use the existing SMTP setup and do not expose values.
- `SMTP_FROM`: optional sender override, as with the existing mailer.
- `ORDER_NOTIFICATION_EMAIL`: optional server-side authorized recipient list, comma/semicolon-separated. If unset, the existing `BrandSettings.contactEmail` value is used.
- `CRON_SECRET`: required to call the new retry endpoint; send only in the Authorization header.
- `NEXT_PUBLIC_APP_URL` (or existing `NEXT_PUBLIC_SITE_URL`): used to build dashboard/admin/invoice links. The current fallback is `https://closetrush.in`.

No new owner/admin recipient address or SMTP credential was added to the repository.

## 10. Indexes and cron setup

Index declarations are in `models/OrderNotification.js`; automatic index creation is disabled for this model:

- Unique `{ orderId: 1, type: 1 }` (`uniq_order_notification_event`).
- Retry queue `{ status: 1, nextRetryAt: 1, createdAt: 1 }`.
- Lease recovery `{ status: 1, processingAt: 1 }`.

No database was connected and no index operation was run. Before production, inspect the existing notification collection and apply these indexes through a reviewed database operation; confirm no duplicate event keys first. MongoDB transactions require a replica set or compatible deployment.

The endpoint is `/api/cron/order-notifications`. It is **not** added to `vercel.json`; no production cron was activated. After deployment approval, configure a schedule such as every five minutes and provide `CRON_SECRET` to the scheduler.

## 11. Preview locations

- [Customer order confirmation preview](./docs/email-previews/customer-order-confirmation.html)
- [Admin new-order preview](./docs/email-previews/admin-new-order.html)

Both previews use fictional order/customer data and the same template renderers as delivery.

## 12. Test results

**Template/source tests (local, no external email):**

- Passed single-item and multi-item customer rendering.
- Passed persisted total, item prices, invoice reference, order links, and admin payment reference assertions.
- Passed customer-controlled HTML escaping and a check excluding the specified rental-only terms from the D2C email.
- Passed missing-SMTP configuration behavior: a notification send throws `SMTP_CONFIG_MISSING`.
- Passed mocked SMTP timeout behavior: the sender surfaces the mocked `ETIMEDOUT`; no external SMTP request was made.
- Missing admin-recipient resolution and persisted FAILED/retry transitions were reviewed in source but not exercised against a database.
- Targeted ESLint passed with exit code 0.

**Not run:** MongoDB outbox/transaction/concurrency tests, isolated database tests, Razorpay route tests with mocked gateway responses, live browser payment/recovery tests, or authorized email delivery. No production database, live payment, or real customer email was used.

**Builds:**

- `npm run build` with Turbopack failed during resolution of Next.js Google Font internal modules (`@vercel/turbopack-next/internal/font/google/font`).
- `npm run build -- --webpack` passed, including compilation, type checking, and page generation. Existing Mongoose reserved-path warnings and the `/blog` dynamic-server-usage diagnostic appeared during static generation.

Email delivery has not been verified by sending and checking an authorized test email.

## 13. Admin dashboard verification

- New BUY orders are included by the authenticated admin order API's unfiltered order query; the dashboard already loads that API and shows customer identity, email, order, invoice, date, and amount.
- The API returns `paymentStatus` and `dispatchStatus`, but the visible dashboard does not surface a distinct paid indicator or D2C fulfillment status. Those UI changes are deferred to the Admin Dashboard Redesign phase as requested; no dashboard redesign was made here.
- Existing RENT order records and rental email templates are not modified by the D2C outbox.

## 14. Safe test instructions

1. Use a non-production deployment with an isolated MongoDB replica-set database and Razorpay **Test Mode** credentials. Do not use production data or live keys.
2. Review and apply the outbox indexes in that isolated database only.
3. Configure a test SMTP mailbox, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`. Set `ORDER_NOTIFICATION_EMAIL` to an authorized test mailbox; otherwise verify the configured `BrandSettings.contactEmail`.
4. Set a random `CRON_SECRET`. Do not put it in browser code or a query string.
5. Place a single-item and multi-item Test Mode order. Confirm the database has one order, its assigned invoice number and matching line totals, and exactly two outbox records.
6. Check both test inboxes for the customer and admin messages. Open the invoice link while signed in as the customer; verify another customer receives no invoice.
7. In the isolated environment, test SMTP rejection and absent recipient configuration; verify each notification is FAILED independently, then correct configuration and run the authenticated retry endpoint after the recorded delay.
8. Replay normal verification and run payment recovery for the same captured test payment; confirm there are no duplicate outbox event records or duplicate order/invoice records.
9. Test concurrent recovery/cron processing against the isolated database and verify a claim cannot be processed twice concurrently.
10. Verify failed/authorized-but-uncaptured test payments create neither an order-confirmation event nor an admin new-order event. Do not send test emails to real customers.

## 15. Remaining production blockers

- Configure and verify SMTP and the authorized order-notification recipient.
- Apply and validate the outbox indexes and transaction support in the target MongoDB environment.
- Configure the protected cron schedule only after deployment approval; it is deliberately not activated here.
- Run end-to-end Razorpay Test Mode and isolated-database concurrency/recovery tests.
- Keep legacy purchase traffic off the separate `/api/payment/verify` path until its existing pricing/idempotency blocker is resolved; this phase does not retrofit its non-transactional order workflow.
- Confirm customer and admin invoice access with real non-production accounts before release.
- The admin screen still lacks clear payment/fulfillment indicators, and the persisted D2C snapshot has no verified public image URLs. Both are documented limitations; dashboard changes were explicitly out of scope.
