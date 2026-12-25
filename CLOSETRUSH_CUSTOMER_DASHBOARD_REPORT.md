# ClosetRush Customer Dashboard Redesign Report

## 1. Previous dashboard architecture

The dashboard was a single, large client component that loaded the customer, every order, quotes, warehouse bundles, and refunds from `/api/user/profile`. It combined rental-plan controls, delivery swaps, corporate quote tools, profile forms, support tickets, and invoice links in one rental-oriented interface.

## 2. Problems identified

- Purchase orders appeared beside rental plans and used subscription, swap, billing, deposit, and tier terminology.
- The profile endpoint returned an unbounded order list and extra data the redesigned customer account did not need.
- Order history had no pagination or purchase-specific summary.
- Invoice links reused the quotation PDF route, whose customer order lookup could fall back to email-only matches and whose customer path could create missing invoice numbers.
- The current address schema stores one address on `User`; it has no address list or default-address API.
- No D2C returns/refunds API exists. The existing `Refund` model records rental deposit refunds and is not suitable for purchase refunds.
- The push-subscription endpoint looked up `decoded.id`, while the application JWT uses `decoded.userId`.
- The existing purchase verification route cancels active `RENT` orders when it records a `BUY` order. It was left untouched because payment verification is explicitly out of scope; see blockers below.

## 3. New dashboard architecture

- Replaced the rental-first page with a responsive account experience using the existing Navbar and Footer, ClosetRush storefront palette, existing serif/sans fonts, and Lucide icons.
- Added Overview, My Orders, Saved Addresses, My Invoices, Returns & Refunds, My Profile, and Help & Support sections. Legacy Rentals appears only when rental data exists.
- Added purchase overview counts, recent purchases, order progress, invoice shortcuts, address summary, and the “it’s not my problem anymore” collection section.
- Added a paginated D2C order API and an order-details dialog using stored line-item and amount snapshots. Legacy orders without line items render from their stored order name and amounts.
- Kept payment and fulfillment states separate. A payment status does not advance the fulfillment timeline.

## 4. Files created

- `app/api/user/orders/route.js` — authenticated, bounded customer order history and purchase statistics.
- `app/dashboard/dashboard.module.css` — responsive customer-account presentation.
- `CLOSETRUSH_CUSTOMER_DASHBOARD_REPORT.md` — this implementation and verification report.

## 5. Files modified

- `app/dashboard/page.js` — new account sections, pagination, order dialog, support and address workflows, conditional legacy rental tools, and preserved PWA/notification controls.
- `app/api/user/profile/route.js` — profile-only projected GET response; profile updates also return only approved customer fields.
- `app/api/user/support/route.js` — bounded, projected support-ticket history.
- `app/api/user/quote/pdf/route.js` — strict customer order ownership lookup, no customer-side invoice-number generation, stored D2C line items/totals in PDFs, and D2C-specific tax/shipping display.
- `lib/invoice.js` — D2C invoices now snapshot the stored pre-discount subtotal rather than the already-discounted final amount.
- `app/api/user/cancel-plan/route.js` — rental cancellation excludes BUY orders and rejects a BUY plan.
- `app/api/user/pause-plan/route.js` and `app/api/user/resume-plan/route.js` — reject one-time BUY plans.
- `app/api/user/subscribe-push/route.js` — uses the existing JWT `userId` claim.

No homepage, global Navbar, shop, product overlay, cart, checkout, payment creation/verification, product pricing, or admin UI files were edited for this work. The worktree had many unrelated pre-existing edits; those were preserved.

## 6. Existing APIs reused

- `/api/user/profile` for authenticated profile retrieval, profile updates, and existing account deletion checks.
- `/api/user/support` for customer ticket creation and ticket history.
- `/api/user/quote/pdf?orderId=...` for the existing PDF renderer, now with customer ownership and invoice-availability checks.
- `/api/user/pause-plan`, `/api/user/resume-plan`, and `/api/user/cancel-plan` only in the conditional Legacy Rentals section.
- `/api/auth/logout`, `/api/user/subscribe-push`, the existing PWA installer, and `PushNotificationManager`.

## 7. Backend changes

- Added `/api/user/orders?type=BUY|RENT&page=N`, authenticated by the existing token cookie. It caps each page at eight orders, selects only dashboard fields, and uses a single aggregation for purchase and legacy-rental counts.
- Profile GET no longer fetches all orders, quotes, bundles, or refunds; it returns an explicit customer profile projection without password or push subscription data.
- Support history selects display fields and is limited to the latest 50 tickets.
- Existing rental cancellation now scopes its order update to non-BUY orders. Pause/resume/cancel reject a selected BUY plan.
- No schema migration, index creation, payment operation, refund operation, seed script, or production database write was performed.
- Multiple saved addresses require an address collection/schema, authenticated CRUD endpoints, and a default-address field or equivalent. The current one-address profile schema was retained; that single address is treated as the default.

## 8. Rental functionality preserved

Customers with rental records see a separate Legacy Rentals section with rental history, the existing selected rental plan when present, its existing pause/resume/cancel actions, and recorded invoices. Rental refund records remain associated with the legacy rental workflows and are not shown as D2C purchase refunds. Customer-initiated cancellation remains possible only from that conditional section; the server now excludes BUY orders.

**Known conflict:** the already-present D2C purchase verification route itself cancels active RENT orders when a BUY payment verifies. It was not changed due to the explicit restriction against modifying payment verification. This prevents guaranteeing that an existing rental order remains unchanged after a new purchase.

## 9. Order and fulfillment status mapping

- `ACTIVE`/`PENDING` → Order confirmed.
- `PACKED`/`READY_TO_DISPATCH` → Packed.
- Recorded `dispatchedAt`, or explicit `SHIPPED`/`IN_TRANSIT`/`OUT_FOR_DELIVERY` → Shipped.
- `DELIVERED` order or dispatch status → Delivered.
- `CANCELLED`, `RETURNED`, and `REFUNDED` remain distinct terminal states.
- The schema's default `dispatchStatus: "DISPATCHED"` is not treated as shipment without a dispatch timestamp. `paymentStatus` is displayed independently and never marks an order shipped or delivered.

## 10. Invoice integration

- The dashboard exposes a download only when an order already has `invoiceNumber` or `invoice.number`.
- Customer downloads must match the authenticated `userId`; email is accepted only for older records without a user ID. The customer endpoint no longer creates a missing invoice number.
- D2C PDFs use the order's stored `lineItems`, `subtotalRupees`, discount, shipping, tax, and paid-total fields. No current catalogue prices are used.
- Historical orders without `lineItems` use their stored order description and amounts. Historical delivery addresses remain on their order documents.
- Existing admin invoice generation remains available through the shared PDF endpoint.

## 11. Security and authorization checks

- Profile and order routes require a valid `token` cookie and load the user from the verified JWT `userId`.
- Order queries are scoped to that user's ID, with an email fallback only when a historical order has no user ID; each result is paginated and projected.
- Customer invoice lookup combines the requested order identifier with the same ownership constraint. No customer-side latest-order or synthetic-plan fallback is used for a requested invoice.
- Profile responses exclude passwords and push-subscription credentials.
- No payment secrets, environment values, or database credentials are returned.
- Authentication, Google OAuth, password, and OTP flows were not modified.

## 12. Responsive design verification

The new stylesheet defines desktop, tablet, and mobile breakpoints; the mobile account navigation is a select control rather than an overflowing horizontal tab row. Order cards, address forms, details dialog, ticket history, and collection section have mobile-specific layouts.

**Browser verification was not completed.** Production compilation failed before the dashboard could be rendered, so no desktop/mobile viewport, overflow, or browser-console result is claimed.

## 13. Build results

- Targeted ESLint over the changed dashboard and account/API files: **passed**.
- `npm run build` (Turbopack): **failed before app compilation** because the installed environment could not resolve `@vercel/turbopack-next/internal/font/google/font` for existing `next/font/google` imports.
- `npx next build --webpack`: **failed** on the pre-existing storefront CSS module `app/components/shop/shop.module.css:15` because its `:root` selector is not pure for a CSS Module. That protected storefront file was not changed.
- A successful production build is therefore **not verified**.

## 14. Actual functional test results

No database-backed or browser functional tests were run. No isolated test database was supplied or used, and production data was not accessed. Authenticated/unauthenticated API behavior, single- and multi-item orders, legacy order compatibility, invoice authorization/download, address/profile persistence, support-ticket persistence, rental actions, and empty/loading/error UI remain unverified at runtime.

Source checks and lint are not reported as functional test passes.

## 15. Remaining blockers

1. Existing purchase verification cancels active rental orders on successful D2C purchase; payment verification was out of scope and remains unchanged.
2. The current build is blocked by existing font/Turbopack resolution and storefront CSS Module errors.
3. No isolated database or browser build was available to run the requested end-to-end scenarios.
4. The existing support ticket schema has no dedicated `orderId` or issue-category field; order context is included in the submitted subject instead.

## 16. Features requiring future implementation

- D2C return/refund request model, customer endpoints, eligibility policy, and administrative workflow. The dashboard currently routes purchase concerns to support and never creates a Razorpay refund.
- Multi-address schema/API support for add, edit, remove, and default-address behavior.
- Dedicated support ticket order-reference and issue-category fields.
- A buildable baseline after resolving the unrelated font and storefront CSS Module errors, followed by isolated-database and responsive browser tests.
- Revisit the purchase-verification rental cancellation side effect within a separately authorized payment-flow change.
