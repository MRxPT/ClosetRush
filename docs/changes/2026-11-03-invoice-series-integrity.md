# Invoice series integrity repair

## Summary

Fixed invoice backfill so a legacy saved invoice number is preserved instead of being replaced when the display-only `invoiceNumber` field is absent.

## What changed

- `app/api/user/quote/pdf/route.js`: reuses `invoice.number` for legacy orders and synchronizes it to `invoiceNumber`; it allocates a new serial only when no invoice number exists at all.
- Existing affected invoice records are synchronized separately in MongoDB using the already-issued PDF evidence.

## Why this approach

The nested invoice snapshot is the historical billing record. Preserving that value prevents a repeated download from issuing a second invoice for the same order.

## Alternatives considered

Always allocating the next serial was rejected because it duplicates invoice numbers for one paid order. Rewriting all historical invoices was rejected because issued invoices should retain their original identifiers.

## Production and scale notes

The repair is an atomic single-order update during download and does not scan all orders. The annual counter remains monotonic, so a consumed serial is never reused.

## Risks and assumptions

This assumes legacy `invoice.number` values are correct issued identifiers. Any previously downloaded duplicate PDF remains outside database control and should not be used.

## Manual steps

Refresh the Admin Invoices page after deployment.

## How to test

Download a legacy invoice whose snapshot has a number but whose top-level field is absent; confirm the same number remains after repeated downloads.
