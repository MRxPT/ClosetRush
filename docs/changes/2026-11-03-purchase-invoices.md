# Purchase invoices

## Summary

Added downloadable, professional PDF invoices for every purchase and subscription order in both the customer dashboard and Super Admin order screen. Each invoice receives a unique, persisted identifier and uses an immutable billing snapshot.

## What changed

- `models/Order.js`: stores a unique invoice number and invoice snapshot alongside the order.
- `lib/invoice.js`: creates collision-resistant invoice numbers and stable amount snapshots.
- `app/api/payment/verify/route.js`: issues an invoice when a Razorpay payment creates an order.
- `app/api/admin/orders/route.js`: issues invoices for manually created Super Admin orders.
- `app/api/user/quote/pdf/route.js`: authorizes invoice downloads, backfills older orders on first download, and renders purchase/subscription PDFs from saved invoice values.
- `app/dashboard/page.js`: adds a dedicated My Invoices sidebar panel for current and previous orders, plus invoice downloads and numbers.
- `app/admin/page.js`: adds a dedicated sidebar Invoices panel for current and previous orders, and exposes invoice PDF downloads in order management.

## Why this approach

The database is the source of truth: a MongoDB unique index guarantees invoice-number uniqueness, while a saved pricing snapshot prevents later order edits from changing an issued invoice. Existing orders are migrated lazily on their first authorized download, avoiding a long production migration.

## Alternatives considered

Generating an invoice number only in the browser or only while producing a PDF was rejected because it could produce different invoice numbers on later downloads. A separate invoice collection was unnecessary for the current one-invoice-per-order model.

## Production and scale notes

The unique index protects concurrent checkouts; invoice creation retries a duplicate-key collision. Older orders are backfilled one at a time, so no unbounded batch job runs during deployment. PDF access is now limited to the order owner or an authenticated admin.

## Risks and assumptions

This assumes one invoice per order and that stored order totals are the approved billing values. Existing orders receive their first invoice snapshot on their first download.

## Manual steps

Deploy the code and confirm MongoDB creates the `invoiceNumber` unique sparse index. No environment variables or manual data migration are required.

## How to test

1. Complete a paid purchase and confirm the order has an `invoiceNumber` and `invoice` snapshot.
2. Download its PDF from Dashboard and Super Admin; confirm both show the same invoice number and totals.
3. Try opening another customer's invoice URL as a non-admin user and confirm it returns `403`.
4. Run `npx eslint app/api/payment/verify/route.js app/api/admin/orders/route.js app/api/user/quote/pdf/route.js app/dashboard/page.js app/admin/page.js lib/invoice.js models/Order.js`.
