# Invoice seller address

## Summary

Updated the ClosetRush seller address printed on all generated invoices to Bichpai, Robertsganj, Sonbhadra, Uttar Pradesh - 231216.

## What changed

- `app/api/user/quote/pdf/route.js`: replaced the previous Gurugram address in the invoice header, seller block, footer, and customer-support terms.

## Why this approach

The address is defined consistently at every visible invoice location so customers do not see conflicting seller details.

## Alternatives considered

Leaving the prior address in the footer or terms was rejected because it would make one invoice contain two different seller addresses.

## Production and scale notes

This affects only newly generated PDF files; no order data or invoice totals are changed.

## Risks and assumptions

This assumes the supplied address is the approved legal/business address for ClosetRush invoices.

## Manual steps

None.

## How to test

Download an invoice and confirm the supplied address appears in its header, From section, footer, and terms.
