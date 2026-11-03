# Branded sequential invoices

## Summary

Updated invoice generation to use a database-backed annual series and embedded the ClosetRush logo in the PDF header for a more professional, branded invoice.

## What changed

- `models/InvoiceCounter.js`: stores the per-year invoice sequence counter.
- `lib/invoice.js`: atomically allocates invoice numbers in `CR-YYYY-000001` format.
- `app/api/user/quote/pdf/route.js`: embeds the existing `public/logo.jpg` asset in the generated invoice PDF and allocates a serial number for legacy orders on first authorized download.

## Why this approach

MongoDB's atomic increment prevents duplicate invoice numbers during concurrent checkouts without relying on a random ID. The existing JPEG logo is embedded directly into the PDF so downloads do not depend on a browser or external URL.

## Alternatives considered

Using a timestamp/random suffix was rejected because it is not a readable invoice series. Generating a new logo asset was rejected because the approved ClosetRush logo already exists in the repository.

## Production and scale notes

The counter has one compact document per year and an indexed unique key, so allocation remains constant time at high volume. Gaps may occur only if payment/order creation fails after a sequence is reserved; numbers are never reused.

## Risks and assumptions

This assumes the supplied `public/logo.jpg` is the approved invoice logo. Existing randomly numbered invoices remain unchanged to preserve issued records; invoices created after this change use the new series.

## Manual steps

None. Deploy code before generating new invoices.

## How to test

1. Complete two new payments and confirm invoice numbers increment, for example `CR-2026-000001` then `CR-2026-000002`.
2. Download either invoice and confirm the ClosetRush logo appears in the header.
3. Download an older order invoice and confirm it receives a number only once.
