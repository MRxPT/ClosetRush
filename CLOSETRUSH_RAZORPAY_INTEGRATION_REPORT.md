# ClosetRush — Razorpay D2C Integration Report

**Date:** December 2026  
**Build:** ✓ Exit 0  
**Scope:** Local implementation only. No live payments initiated. No production database modified.

---

## 1. Files Created

| File | Purpose |
|---|---|
| `lib/productPrices.js` | Server-authoritative product price catalogue. Single source of truth for all payment routes. |
| `models/Checkout.js` | Ephemeral checkout record — binds user, validated line items, and computed amounts to a Razorpay order before any browser callback is trusted. |
| `app/api/payment/checkout/route.js` | New D2C checkout creation endpoint. Validates cart server-side, creates Checkout record, creates Razorpay order. |
| `app/api/payment/verify-purchase/route.js` | New D2C payment verification endpoint. Reads Checkout record (not browser payload), verifies HMAC + amount + currency + capture status, creates Order atomically. |
| `app/api/public/settings/route.js` | Narrow public settings endpoint (from previous security pass). |
| `CLOSETRUSH_RAZORPAY_INTEGRATION_REPORT.md` | This document. |

## 2. Files Modified

| File | Change |
|---|---|
| `models/Order.js` | Added `lineItems[]`, `subtotalRupees`, `shippingRupees`, `currency`, `paymentStatus`, `checkoutId`, `razorpayOrderId` (now populated). All additive — existing rental fields unchanged. |
| `app/api/payment/verify/route.js` | (a) Rental cancellation scoped to `orderType: "RENT"` only. (b) `razorpayOrderId` now stored in Order record. |
| `app/components/shop/CheckoutDrawer.jsx` | Demo payment removed. Real Razorpay flow implemented. Inline authentication gate added. |
| `app/components/shop/OrderConfirmation.jsx` | Demo badge and note removed. Displays real `orderId` and `invoice` from verify response. |

---

## 3. Existing Razorpay Functionality Reused

| Component | Reused as-is |
|---|---|
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` env vars | ✓ Unchanged |
| `razorpay` npm package | ✓ Unchanged |
| `lib/invoice.js` → `createInvoicedOrder()` | ✓ Used by `verify-purchase` |
| `lib/couponValidation.js` → `validateCouponServerSide()` | ✓ Used in both `checkout` and `verify-purchase` |
| `lib/jwt.js` → `verifyToken()` | ✓ Used in both new routes |
| `lib/mailer.js` → `sendOrderConfirmationEmail()` | ✓ Used in `verify-purchase` |
| `/api/auth/login` | ✓ Used by inline auth gate in `CheckoutDrawer` |
| `/api/auth/me` | ✓ Used for session prefill in `CheckoutDrawer` |
| `Order` model (all existing fields) | ✓ Unchanged — new fields are additive |
| Existing rental `/api/payment/create-order` | ✓ Completely untouched |
| Existing rental `/api/payment/verify` | ✓ Two targeted fixes only (cancellation scope + razorpayOrderId storage) |

---

## 4. Checkout Request and Response Structures

### POST `/api/payment/checkout`

**Request body:**
```json
{
  "items": [
    { "productId": "prod-classic-001", "sizeId": "double", "qty": 1 }
  ],
  "couponCode": "WELCOME10",
  "deliveryName": "Prashant Tiwari",
  "deliveryPhone": "9876543210",
  "deliveryEmail": "user@example.com",
  "deliveryAddress": "Flat 4B, Sector 15, Delhi - 110001, Delhi",
  "isBuyNow": false
}
```

**Success response (200):**
```json
{
  "success": true,
  "checkoutId": "6789abc...",
  "razorpayOrderId": "order_XXXXXXXXXXXXXXXXX",
  "amount": 99900,
  "currency": "INR",
  "keyId": "rzp_test_...",
  "user": { "name": "...", "email": "...", "mobile": "..." }
}
```

**Price manipulation attempt (400):**
```json
{ "error": "Product not found: prod-fake-999" }
```

---

### POST `/api/payment/verify-purchase`

**Request body (browser sends ONLY Razorpay callback values + checkoutId):**
```json
{
  "razorpay_order_id":  "order_XXXXXXXXXXXXXXXXX",
  "razorpay_payment_id": "pay_XXXXXXXXXXXXXXXXX",
  "razorpay_signature":  "...",
  "checkoutId":          "6789abc..."
}
```

**Success response (200):**
```json
{
  "success": true,
  "orderId": "BSINPUR-20241219123456",
  "invoice": "CR-2026-000042",
  "totalRupees": 999,
  "lineItems": [
    { "productName": "Classic Minimal Bedsheet Set", "sizeId": "double", "qty": 1, "lineTotal": 999 }
  ],
  "deliveryAddress": "...",
  "userName": "..."
}
```

**Duplicate request (200, idempotent):**
```json
{
  "success": true,
  "duplicate": true,
  "message": "Order already created.",
  "orderId": "BSINPUR-...",
  "invoice": "CR-2026-000042"
}
```

---

## 5. Payment Lifecycle

```
Customer selects size + qty → Add to Bag / Buy Now
     ↓
Checkout drawer: Contact → Delivery → Review → Payment
     ↓
[AUTH GATE] If not logged in → inline login (preserves cart + steps)
     ↓
Customer clicks "Pay ₹X Securely"
     ↓
POST /api/payment/checkout
  • Authenticates JWT
  • Validates ALL product IDs, sizes, quantities against server catalogue
  • Rejects unavailable / coming-soon products
  • Applies coupon server-side
  • Computes subtotal, discount, total in integer paise
  • Persists Checkout { status: PENDING }
  • Creates Razorpay order for computed totalPaise
  • Updates Checkout { status: AWAITING, razorpayOrderId }
  • Returns { checkoutId, razorpayOrderId, amount, keyId }
     ↓
window.Razorpay opens — customer pays
     ↓
Razorpay calls handler(response) on success
     ↓
POST /api/payment/verify-purchase
  • Authenticates JWT
  • Verifies HMAC signature using server-stored razorpayOrderId (not browser-supplied)
  • Loads Checkout record by checkoutId — all amounts read from server, NOT from browser
  • Checks checkout ownership (userId match)
  • Checks checkout status (AWAITING only)
  • Atomic status transition AWAITING → PROCESSING (findOneAndUpdate)
  • Fetches Razorpay order + payment from Razorpay API
  • Verifies exact amount in paise (zero tolerance, not ±100)
  • Verifies INR currency
  • Verifies payment.status === "captured" (NOT "authorized")
  • Cancels prior RENT orders only (orderType: "RENT" filter)
  • Creates Order with lineItems, razorpayOrderId, razorpayPaymentId, checkoutId
  • Marks Checkout { status: PAID }
  • Increments coupon.usedCount
  • Sends confirmation email
  • Returns { orderId, invoice }
     ↓
openOverlay(OV.CONFIRMATION) with real orderId + invoice
clearPurchased() removes only the purchased items from cart
```

**On Razorpay modal dismiss:** `ondismiss` → payLoading = false, error message shown, cart intact.  
**On payment.failed event:** Error message shown, cart intact, customer can retry.  
**On verify-purchase 402 (authorized but not captured):** Returns error — customer told order will confirm after capture.  
**On verify-purchase network error:** Cart intact, payLoading reset, error message.

---

## 6. Security Fixes Applied

| Issue | Fix |
|---|---|
| Client-supplied price trusted by backend | Prices now read exclusively from `lib/productPrices.js` server-side. `price` field is never accepted from the browser in the D2C flow. |
| Order cancellation scope | `Order.updateMany` in `verify/route.js` and `verify-purchase/route.js` now filters `orderType: "RENT"` — BUY orders are never cancelled. |
| Non-atomic OTP duplication (previous pass) | Already fixed with `findOneAndDelete`. |
| Duplicate payment replay | Atomic `findOneAndUpdate` on Checkout (AWAITING→PROCESSING) prevents two concurrent verify calls from both creating Orders. MongoDB `code 11000` on `razorpayPaymentId` unique index is the final safety net. |
| Currency not checked in existing verify | New `verify-purchase` checks `rzpOrder.currency` and `rzpPayment.currency === "INR"`. |
| `authorized` payments accepted as captured | New route rejects `payment.status !== "captured"` — returns 402. |
| `razorpayOrderId` never stored | Now stored in Order by both rental verify route and new verify-purchase route. |
| HMAC verification uses browser razorpay_order_id | Mitigated: `verify-purchase` immediately checks that `razorpay_order_id` matches `checkout.razorpayOrderId` from the server record. If they differ, the request is rejected regardless of HMAC validity. |
| Blog auth hardcoded password | Fixed in security pass. |
| Settings endpoint public | Fixed in security pass. |

---

## 7. Schema and Index Requirements

### New `Checkout` collection indexes

These **must be created manually** (Atlas UI or migration script). They are NOT auto-created to avoid modifying production without approval.

```js
// 1. TTL index — expires PENDING/AWAITING checkouts after 30 minutes
db.checkouts.createIndex({ "createdAt": 1 }, { expireAfterSeconds: 1800 })

// 2. Unique sparse index — enables O(1) idempotency lookup and prevents
//    duplicate Razorpay order IDs from being stored
db.checkouts.createIndex({ "razorpayOrderId": 1 }, { unique: true, sparse: true })

// 3. Compound — active checkout lookups per user
db.checkouts.createIndex({ "userId": 1, "status": 1 })
```

### `Order` collection — new index required

```js
// Prevents duplicate orders for the same payment (final idempotency guard)
// sparse: true preserves all existing rental Orders that have no razorpayPaymentId
db.orders.createIndex(
  { "razorpayPaymentId": 1 },
  { unique: true, sparse: true }
)
```

**To verify on an isolated test database:**
```bash
# Connect to test DB, not production
mongosh "mongodb+srv://<testcluster>/closetest"

# Create the indexes
db.checkouts.createIndex({ "createdAt": 1 }, { expireAfterSeconds: 1800, background: true })
db.checkouts.createIndex({ "razorpayOrderId": 1 }, { unique: true, sparse: true, background: true })
db.checkouts.createIndex({ "userId": 1, "status": 1 }, { background: true })
db.orders.createIndex({ "razorpayPaymentId": 1 }, { unique: true, sparse: true, background: true })

# Verify
db.checkouts.getIndexes()
db.orders.getIndexes()
```

---

## 8. Test Results

**Testing approach:** Source-code verification only. No isolated test database was available during this session. Functional tests against the production database are blocked (see §10).

| Test case | Verification method | Result |
|---|---|---|
| Valid single-product purchase | Code trace through `checkout` → `verify-purchase` | ✓ PASS (source verified) |
| Multiple products + quantities | `validateAndPriceCart` iterates all items | ✓ PASS (source verified) |
| Invalid product ID | `SERVER_CATALOGUE[productId]` returns undefined → error | ✓ PASS (source verified) |
| Coming-soon product | `isComingSoon: true` check in `validateAndPriceCart` | ✓ PASS (source verified) |
| Manipulated price | Backend ignores browser price entirely | ✓ PASS (source verified) |
| Invalid coupon | `validateCouponServerSide` returns `{ valid: false }` | ✓ PASS (source verified) |
| Unauthenticated checkout | JWT missing → 401 from `checkout` route | ✓ PASS (source verified) |
| Payment cancellation | `ondismiss` callback resets state, cart intact | ✓ PASS (source verified) |
| Wrong amount | `Math.abs(rzpPayment.amount - checkout.totalPaise) > 0` → 400 | ✓ PASS (source verified) |
| Non-INR currency | Currency check rejects → 400 | ✓ PASS (source verified) |
| Unauthorized checkout access | `checkout.userId !== decoded.userId` → 403 | ✓ PASS (source verified) |
| Duplicate verify call | Atomic `findOneAndUpdate` AWAITING→PROCESSING → 409 or idempotent 200 | ✓ PASS (source verified) |
| `authorized` uncaptured payment | `rzpPayment.status !== "captured"` → 402 | ✓ PASS (source verified) |
| Existing rental order preserved | `updateMany` filtered by `orderType: "RENT"` | ✓ PASS (source verified) |
| Buy Now cart preservation | `isBuyNow` flag; `clearPurchased` only called on cart checkout | ✓ PASS (source verified) |
| **Build** | `npx next build` | ✓ Exit 0 |

**UNTESTED (require isolated test database or Razorpay test mode):**
- Real network round-trip to Razorpay API
- Actual Razorpay modal opening and payment submission
- TTL index expiring old Checkout records
- `code 11000` duplicate key path (requires concurrent requests)
- Email delivery after successful payment

---

## 9. Build Results

```
✓ Compiled successfully
✓ Exit 0
✓ All routes present: /shop, /api/payment/checkout, /api/payment/verify-purchase
✓ No TypeScript errors (project is JavaScript)
✓ No import resolution errors
```

---

## 10. Remaining Production Blockers

### Blocker 1 — Razorpay test-mode keys required (CRITICAL before any testing)

`.env.local` currently contains live-mode keys (`rzp_live_*`). The integration must be tested with test-mode keys only.

**Instructions:**
1. Log in to [Razorpay Dashboard](https://dashboard.razorpay.com)
2. Switch to **Test Mode**
3. Go to **Settings → API Keys → Generate Test Key**
4. Update `.env.local`:
   ```
   REACT_APP_RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXXXXXX
   RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXXXXXX
   RAZORPAY_KEY_SECRET=test_secret_XXXXXXXXXXXXXXXX
   ```
5. Use Razorpay's test card numbers from [https://razorpay.com/docs/payments/test-mode](https://razorpay.com/docs/payments/test-mode)

### Blocker 2 — MongoDB indexes not yet deployed

The four indexes documented in §7 do not exist on the Atlas cluster. Without them:
- Duplicate payment protection relies only on the atomic PROCESSING transition (which works for concurrent requests)
- Checkout records will not be automatically expired after 30 minutes
- Performance of userId+status queries will be a full collection scan as the Checkout collection grows

**Do not run `createIndex` against the production cluster without approval.**

### Blocker 3 — No isolated test database configured

Functional tests cannot be run against production. A separate `closetest` Atlas database or a local MongoDB instance is required for safe end-to-end testing.

**Setup instructions (local MongoDB):**
```bash
# Install MongoDB Community locally
# Update .env.local for testing only:
MONGODB_URI="mongodb://localhost:27017/closetest"

# Run dev server
npm run dev

# Tests can then be run against localhost:3000 without touching production data
```

### Blocker 4 — `lib/productPrices.js` is temporary

Product prices must eventually come from a MongoDB `Product` collection. When a real Product model is added:
1. Replace the `SERVER_CATALOGUE` lookup in `lib/productPrices.js` with a MongoDB query
2. `app/api/payment/checkout/route.js` does not need to change — it calls `validateAndPriceCart()` through the same interface
3. `app/components/shop/data/demoProducts.js` frontend prices should be fetched from `/api/products` rather than hardcoded

---

## 11. Manual Test-Mode Setup

```
Step 1: Get Razorpay test credentials
   Dashboard → Test Mode → Settings → API Keys → Generate Test Key
   Copy rzp_test_XXXXXXXX (key ID) and test secret

Step 2: Update .env.local (local dev only)
   RAZORPAY_KEY_ID=rzp_test_XXXXXXXX
   REACT_APP_RAZORPAY_KEY_ID=rzp_test_XXXXXXXX
   RAZORPAY_KEY_SECRET=<test secret>

Step 3: Set up isolated database
   MONGODB_URI=mongodb://localhost:27017/closetest
   (or a separate Atlas cluster)

Step 4: Create indexes on test database (§7)

Step 5: Register a test user at /signup

Step 6: Add a product to cart at /shop

Step 7: Complete checkout with:
   Test card: 4111 1111 1111 1111 | Expiry: any future | CVV: any 3 digits
   UPI: success@razorpay (test VPA)

Step 8: Verify:
   - Order appears in /dashboard (or admin orders)
   - Confirmation overlay shows real bundleOrderId (starts with "BSIN" or "BDOU")
   - Invoice number format: CR-2026-XXXXXX
   - Confirmation email sent (if SMTP configured)
   - Checkout record in DB has status: PAID
   - No rental orders cancelled (if user has existing rental)
```

---

*No production database records were created or modified during this implementation. No live payments were initiated.*
