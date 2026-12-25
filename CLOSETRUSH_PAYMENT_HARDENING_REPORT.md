# ClosetRush Payment Hardening Report

## Summary

The D2C checkout path now binds payment verification and recovery to an authenticated, server-priced Checkout record. Order creation, invoice creation, coupon usage, partner attribution, and the checkout `PAID` transition run in one MongoDB transaction. No live payment, refund, database access, index operation, or deployment was performed.

This is a local code change, not production certification. MongoDB transaction capability, production indexes, and the legacy rental checkout's price authority still require deployment review.

## 1–2. Verified problems and root causes

- **Rental cancellation from D2C BUY verification:** `verify-purchase` ran `Order.updateMany` for the authenticated user without an `orderType` predicate. A one-time BUY could therefore cancel active RENT orders. That query is removed from the D2C finalizer. The legacy verification route only performs replacement for an explicit RENT order and scopes the update to that user's RENT orders.
- **Rental plan overwrite:** the legacy verifier wrote `User.selectedPlan` for BUY requests. It now changes the selected plan and deposit flag only for explicit RENT orders. The D2C finalizer does not write either field.
- **Duplicate payment initiation:** the UI set `rzpOpenRef` only after its asynchronous checkout request. Two rapid clicks could therefore create two checkout/order requests. The ref lock is now acquired synchronously before the first request and held through verification. The server also refuses a new checkout while an earlier payment is unresolved.
- **Verification weaknesses:** D2C verification previously did not prove that the fetched payment's `order_id` matched the stored checkout order, and failure paths could reset a captured/ambiguous checkout to a payable state. D2C verification now checks the stored order ID, constant-time HMAC, payment/order relationship, exact integer-paise totals, INR, and `captured` status. Authorized payments are not marked paid.
- **Partial finalization:** order/invoice creation, checkout status, coupon usage, and partner totals were separate writes. A crash between them could leave an order without a paid checkout marker or repeat side effects. Those database writes now use one transaction; failed finalization remains `RECONCILIATION_REQUIRED`.
- **Unsafe expiry proposal:** a `createdAt` TTL would delete records based only on age, irrespective of payment status. The new strategy uses a separate `expiresAt` value only while a checkout is pre-payment. It is cleared as soon as a Razorpay order exists and on processing/reconciliation.
- **Pricing divergence risk:** D2C frontend and server values were maintained in separate literals. The current values matched on inspection, but were vulnerable to future drift. They now read one shared pricing table; the server remains authoritative.

## 3. Files created and modified

Created:

- `app/api/payment/recover/route.js` — authenticated recovery against Razorpay's stored order/payment records.
- `lib/finalizePurchaseCheckout.js` — transactional, idempotent D2C order/invoice finalization.
- `lib/productCatalogPricing.js` — shared temporary D2C product prices.
- `lib/purchasePaymentValidation.js` — checkout amount and gateway record consistency checks.
- `CLOSETRUSH_PAYMENT_HARDENING_REPORT.md` — this report.

Modified:

- `app/api/payment/checkout/route.js`
- `app/api/payment/verify-purchase/route.js`
- `app/api/payment/verify/route.js`
- `app/components/shop/CheckoutDrawer.jsx`
- `app/components/shop/data/demoProducts.js`
- `lib/productPrices.js`
- `lib/invoice.js`
- `models/Checkout.js`

No dependency or lockfile changes were made.

## 4. Rental cancellation fix

The D2C BUY finalizer has no rental-replacement query. In the legacy verifier, selected-plan updates and rental replacement are guarded by `orderType === "RENT"`; the cancellation query additionally filters `userId`, `orderType: "RENT"`, and active/pending statuses. Existing orders and subscription records are not migrated or deleted.

## 5. Duplicate payment prevention

- The UI lock is acquired before any awaited request and stays held during Razorpay and verification. Captured/ambiguous attempts expose recovery instead of allowing another payment initiation.
- Before creating a new Checkout, the server checks the authenticated customer's unresolved payment records.
- `PROCESSING` is claimed atomically. A 15-minute processing lease allows a later recovery request to reclaim abandoned processing safely.
- Repeated verification returns the existing order and invoice when present.

The frontend is still responsible for a customer's explicit second click after the server total is shown; the server-side unresolved-checkout check is the independent guard.

## 6. Verification, atomicity, and recovery

D2C verification requires an authenticated owner-scoped checkout, the Checkout's stored Razorpay order ID, a valid HMAC, exact amount in paise, INR, matching payment `order_id`, and a captured payment. Browser-supplied prices and payment-success claims are not used to build the D2C order.

Order and invoice creation, coupon `usedCount`, partner revenue attribution, eligible profile contact updates, checkout `PAID` status, and unique customer/admin notification records are transactional. The email records are processed only after commit; no D2C fulfillment action is currently triggered by this finalizer.

There is no existing Razorpay webhook route. The new authenticated recovery endpoint fetches the stored Razorpay order and its payments, then calls the same finalizer for a matching captured payment. It does not initiate another charge. A browser that returns after losing connectivity can trigger recovery before starting another checkout. Pending/authorized or inconclusive records remain blocked from a new checkout for manual/retry reconciliation.

Customer confirmation and admin new-order messages are sent after transaction commit from their independent durable outbox records. The authenticated `/api/cron/order-notifications` route retries failed or abandoned jobs. SMTP may still duplicate a message after an ambiguous delivery/status-write failure; delivery is not exactly-once. A payment retry does not duplicate the order, invoice, coupon usage, partner accounting, or outbox event records.

## 7. Checkout expiry strategy

Only a new `PENDING` checkout receives `expiresAt = createdAt + 30 minutes`. Once the Razorpay order is created, the expiry is removed. Captured, `AWAITING`, `PROCESSING`, and `RECONCILIATION_REQUIRED` records are therefore retained for recovery.

**Production blocker:** no database was inspected. Before deployment, inspect and remove any existing `{ createdAt: 1 }` TTL index that would delete payment records regardless of status. Do not add the old 30-minute `createdAt` TTL.

## 8. Pricing consistency

The D2C catalogue and backend now share values without changing them:

| Product ID | Price | MRP |
| --- | ---: | ---: |
| `prod-anime-001` | ₹1 | ₹1 |
| `prod-anime-002` | ₹1,399 | ₹1,699 |
| `prod-classic-001` | ₹999 | ₹1,299 |
| `prod-classic-002` | ₹1,099 | ₹1,399 |

The server creates the Razorpay order from its calculated paise total and checks the gateway's returned order amount/currency before returning it. The client displays that server amount first; a difference from the locally reviewed amount requires a separate confirmation click before Razorpay opens.

The reported ₹1/₹1,299 discrepancy was not reproducible as a same-SKU difference between the inspected D2C client and server catalogues. There is, however, a separate legacy `/product/[id]` purchase path that displays ₹200/₹350 and posts browser-supplied plan prices to `/api/payment/create-order`. Its product/price mapping conflicts with the new D2C catalogue and cannot safely be mapped without an approved price source. That legacy flow remains a production blocker for direct purchases through that route; no selling price was guessed or changed. The new `/shop` D2C path uses the shared, server-authoritative values above.

## 9. Required database indexes

No indexes were created. Review existing documents for duplicates before manually adding any unique index:

- `checkouts`: unique sparse `{ razorpayOrderId: 1 }`; `{ userId: 1, status: 1, createdAt: -1 }` for unresolved-checkout lookup.
- `orders`: unique partial `{ checkoutId: 1 }` for string checkout IDs and unique sparse `{ razorpayPaymentId: 1 }` after auditing historical rental and purchase records.
- `checkouts`: TTL `{ expiresAt: 1 }` with `expireAfterSeconds: 0`; only PENDING records have this field.
- Verify the existing invoice counter key and order invoice-number constraints against historical records before relying on them.

Apply indexes manually in a reviewed migration/Atlas operation only after duplicate checks. Do not enable automatic production index creation for these additions.

MongoDB transactions require a replica set or a compatible sharded deployment. Confirm this in the target environment before enabling this finalizer.

## 10–12. Tests and build

- **Source/helper assertions:** passed 11 direct assertions for valid single- and multi-item totals, mismatched gateway amount, wrong currency, wrong payment-order relationship, inconsistent stored paise total, inconsistent line-item total, and parity of every D2C displayed price/MRP with the shared pricing source.
- **Targeted ESLint:** passed with zero errors. One existing `<img>` optimization warning remains in `CheckoutDrawer.jsx`.
- **Production build:** `npm run build` passed with Next.js 16.2.7. Existing non-fatal Mongoose reserved-path warnings and the `/blog` dynamic-render diagnostic appeared during generation.
- **Not executed:** mocked Razorpay route tests, isolated MongoDB transaction/concurrency tests, authenticated authorization tests, live browser payment tests, and end-to-end invoice/coupon recovery tests. No isolated test database was available; no production database or live Razorpay operation was used.
- **Visual verification:** no browser checkout/payment test was performed. The production build verifies compilation only.

## 13. Remaining production blockers

1. Use Razorpay **Test Mode** and an isolated replica-set test database to verify payment capture, duplicate callbacks, crash recovery, invoice/coupon consistency, and concurrent verification.
2. Audit and manually provision the indexes above. Inspect/drop any existing `createdAt` TTL index before relying on retained payment records.
3. The legacy `/api/payment/create-order` and `/api/payment/verify` flow does not persist a server-owned Checkout record and still takes rental plan price input from the browser. Its amount checks are now exact, currency-checked, order-related, and capture-only, but it does not gain the D2C ownership/idempotency guarantees. The legacy direct-purchase prices also conflict with the new catalogue; approve a server-side price source or route those purchases through the D2C catalogue before enabling that legacy purchase path.
4. There is no webhook reconciliation path. Recovery is customer-triggered; production operations still need monitoring/manual reconciliation for unresolved payments. If a webhook is later added, it must validate the raw-body signature and call the same idempotent finalizer.

## 14. Manual test-mode verification

1. Point a non-production deployment at an isolated replica-set database and Razorpay Test Mode credentials; do not use live keys.
2. Complete one-item and multi-item orders. Confirm server-returned amount equals the stored paise total and that the UI displays it before opening Razorpay.
3. Change a client-side displayed amount in browser tools; confirm the server amount is still authoritative and a differing total requires an explicit second confirmation.
4. Verify wrong user/checkout, invalid HMAC, altered amount, wrong currency/order ID, and an authorized-but-uncaptured payment do not create a paid order.
5. Submit the same captured callback concurrently and replay it; confirm exactly one BUY order, invoice, coupon increment, and partner update.
6. Interrupt the browser after test capture, reopen checkout, and use recovery. Confirm it finalizes the captured order and prevents a second checkout.
7. Compare the customer's existing RENT order and `selectedPlan` before/after a BUY test; both must remain unchanged.
8. Confirm a genuinely failed payment can be retried after recovery marks the old checkout failed, and confirm PENDING-only expiry never removes AWAITING/processing/reconciliation records.
