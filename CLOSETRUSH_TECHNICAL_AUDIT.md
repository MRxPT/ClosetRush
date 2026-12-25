# ClosetRush — Complete Technical Audit Report

**Date:** December 2026  
**Auditor:** Kiro AI — Read-Only Inspection  
**Scope:** Full codebase, MongoDB models, API routes, admin dashboard, shop/checkout, performance, security  
**Transition context:** Rental/subscription bedding → Direct-to-consumer bedding sales  
**Target throughput:** 1,000 requests per second  

> All findings are based on direct source-code inspection. Database queries were not executed during this audit. Performance and scalability claims require load-testing before they can be confirmed or denied.

---

## Table of Contents

1. [Current Architecture](#1-current-architecture)
2. [Database Model Inventory](#2-database-model-inventory)
3. [API Endpoint Inventory](#3-api-endpoint-inventory)
4. [Admin Feature Inventory](#4-admin-feature-inventory)
5. [Rental Dependency Map](#5-rental-dependency-map)
6. [E-commerce Functionality Gaps](#6-e-commerce-functionality-gaps)
7. [Performance Bottlenecks](#7-performance-bottlenecks)
8. [Security Vulnerabilities](#8-security-vulnerabilities)
9. [Retain / Modify / Replace / Deprecate](#9-retain--modify--replace--deprecate)
10. [Recommended Implementation Sequence](#10-recommended-implementation-sequence)
11. [Risk Assessment](#11-risk-assessment)
12. [Files Affected by Future Changes](#12-files-affected-by-future-changes)

---

## 1. Current Architecture

### Stack
| Layer | Technology |
|---|---|
| Framework | Next.js 16.2.7, App Router, React 19 |
| Styling | Tailwind CSS v4, CSS Modules |
| Database | MongoDB Atlas — `cluster0.pythvbw.mongodb.net/close` |
| ODM | Mongoose 9.6.3 |
| Auth | Custom JWT (HTTP-only cookie, 7d expiry) + Google OAuth |
| Payments | Razorpay (live mode — `rzp_live_*`) |
| Email | Nodemailer via Gmail SMTP |
| Push | Web Push / VAPID |
| Deployment | Vercel (inferred from `vercel.json`, `@vercel/analytics`) |
| CDN / Images | Cloudinary (upload preset configured) |

### Application Structure
```
app/
  api/            — 72 route.js files across auth, admin, user, payment, cron
  admin/          — Full admin dashboard (SPA-style, single page.js)
  shop/           — Product catalogue (new overlay-first design)
  components/
    homepage/     — Homepage sections
    shop/         — Cart, overlays, checkout drawer
  page.js         — Homepage
models/           — 20 Mongoose schemas
lib/              — 9 shared utilities
```

### Connection Pooling
`lib/db.js` uses a module-level cache (`global.mongoose`) that reuses the connection across serverless invocations. This is the standard Next.js/Vercel Mongoose pattern. `bufferCommands: false` prevents silent queuing on cold starts. No explicit `maxPoolSize` is set — MongoDB driver default is **5 connections per pool**. At 1,000 RPS this will be a bottleneck (see §7).

---

## 2. Database Model Inventory

### 2.1 Collections Summary

| Model | Collection | Primary Purpose | Rental-specific? |
|---|---|---|---|
| User | users | Authentication, profile, active plan | Partial |
| Order | orders | Order / subscription records | Partial |
| Plan | plans | Rental subscription plan templates | Yes |
| Bundle | bundles | WMS — physical bedding bundle tracking | Yes |
| Category | categories | Physical inventory categories with stock | Yes |
| ProductColor | productcolors | Colour + image variants per bedType | Partial |
| Coupon | coupons | Discount codes | Reusable |
| DurationDiscount | durationdiscounts | % discount by subscription duration | Yes |
| BrandSettings | brandsettings | Singleton app config | Partial |
| PartnerLink | partnerlinks | Referral / affiliate tracking | Reusable |
| Quote | quotes | B2B quotation / connection requests | Yes |
| Refund | refunds | Security deposit refund tracking | Yes |
| StaffApproval | staffapprovals | Warehouse/logistics staff onboarding | Reusable |
| SupportTicket | supporttickets | Customer support requests | Reusable |
| Blog | blogs | CMS blog posts | Reusable |
| Analytics | analytics | Page-view and session tracking | Reusable |
| Otp | otps | OTP tokens for auth | Reusable |
| Waitlist | waitlists | Pre-launch interest capture | Reusable |
| InvoiceCounter | invoicecounters | Auto-incrementing invoice sequence | Reusable |
| LaundryLog | laundrylogs | Laundry batch tracking | Yes |

---

### 2.2 Detailed Schema Analysis

#### User (`models/User.js`)
**Fields:**
- `name`, `email` (unique, lowercase), `mobile` (unique, sparse), `password` (bcrypt), `address`, `city`, `pincode`
- `accountType`: `"Individual User"` | `"Commercial Partner"`
- `googleId` (unique, sparse) — Google OAuth
- `role`: `"user"` | `"admin"` | `"warehouse"` | `"logistics"`
- `status`: `"ACTIVE"` | `"INACTIVE"`
- **`selectedPlan` (embedded sub-document)** — entire active subscription embedded on user. Contains: `bedType`, `planName`, `sheetsPerMonth`, `price`, `duration`, `subscriptionType`, `securityDeposit`, `gst`, `totalPrice`, `startDate`, `endDate`, `lastSwapDate`, `isCustom`, `color`, `fabric`, `print`, `couponCode`, `discount`, `isPaused`, `pausedAt`, `pausedUntil`, `pauseDuration`, `pauseAction`, `orderType`, `itemTier`
- `hasPaidDeposit` Boolean
- `referredByCode`, `partnerLinkId` (ref: PartnerLink)
- `pushSubscriptions` Array

**Missing indexes:** `role`, `status`, `createdAt`, `partnerLinkId`, `referredByCode`  
**Issues:**
- `selectedPlan` embeds the full active subscription state on the User document. For D2C e-commerce, users will have multiple historical orders — this 1:1 embedded pattern does not scale.
- No index on `role`, making `User.find({ role: { $ne: "admin" } })` (used in stats) a full collection scan.
- `pushSubscriptions` is typed as `Array` with no subdocument schema — no validation.

---

#### Order (`models/Order.js`)
**Fields:** `bundleOrderId` (unique), `invoiceNumber` (unique, sparse, immutable), `invoice` (embedded snapshot), `userId` (String, not ObjectId ref), `userName`, `phone`, `email`, `bundleName`, `duration`, `finalPrice`, `durationMonths`, `calculatedRent`, `depositCharged`, `gst`, `depositStatus`, `subscriptionStatus`, `totalAmount`, `wmsBundleId`, `dispatchedAt`, `dispatchStatus`, `couponCode`, `discount`, `status` (ACTIVE/CANCELLED/PENDING/DELIVERED/EXPIRED), `swapCycle`, `paymentStyle`, `orderCategory` (B2C/B2B), `frequency` (ALL_AT_ONCE/WEEKLY_SWAP/MONTHLY_SWAP), `orderType` (RENT/BUY), `itemTier` (BASIC/PREMIUM), `startDate`, `endDate`, `deliveryAddress`, `razorpayPaymentId`, `razorpayOrderId`, `lastSwapDate`, `swapCount`, `referredByCode`, `partnerLinkId`

**Missing indexes:** `userId`, `email`, `status`, `startDate`, `orderType`, `partnerLinkId`  
**Issues:**
- `userId` is stored as a **String**, not `mongoose.Schema.Types.ObjectId`. This prevents proper `populate()` calls and means joins require string matching, not ObjectId matching.
- `razorpayOrderId` field exists in schema but is **never populated** — `payment/verify/route.js` does not store it in the Order.
- No compound index on `{ userId, status }` — frequently queried combination.
- `frequency` defaults to `ALL_AT_ONCE` but `orderType` defaults to `RENT` — the defaults are inconsistent for new direct-sale orders.
- `bundleOrderId` uses random 5-digit suffix (`Math.floor(10000 + Math.random() * 90000)`) — collision probability is non-trivial at scale.

---

#### Plan (`models/Plan.js`)
**Fields:** `name`, `tier` (Normal/Premium), `bedType`, `sheetsPerMonth` (1/2/4), `monthlyRate`, `depositAmount`, `price`, `securityDeposit`, `duration`, `features[]`  
**Rental-specific:** Entirely. Subscription duration, monthly rates, security deposits, sheets-per-month.  
**For D2C:** Deprecate or repurpose as a product pricing template.

---

#### Bundle (`models/Bundle.js`)
**Fields:** `bundleId` (unique), `parentOrderId`, `orderId`, `customerName`, `bedType`, `color`, `status` (CREATED → COMPLETED lifecycle), `items[]` (sku, itemType, laundryStatus, qrCode), `returnedItems[]`, `logisticsHistory[]`  
**Rental-specific:** Physical bundle lifecycle (COLLECTED, SENT_TO_LAUNDRY, etc.) is fully rental-focused.  
**For D2C:** Reusable as a simplified dispatch/fulfillment tracking unit. Laundry statuses and return items are rental-only.

---

#### Category (`models/Category.js`)
**Fields:** `name` (unique), `description`, `pricePerItem`, `status`, `totalStock`, `availableStock`, `rentedStock`, `laundryStock`  
**Rental-specific:** `rentedStock` and `laundryStock` are rental inventory states.  
**For D2C:** `totalStock`, `availableStock` are reusable. Need to add `sku`, `images[]`, `collection` for product catalogue.

---

#### ProductColor (`models/ProductColor.js`)
**Fields:** `bedType`, `colorName`, `hexCode`, `images[]` (array of URLs)  
**Purpose:** Currently maps color variants to bedType-keyed products.  
**For D2C:** Directly reusable as a product variant model with minor renaming.

---

#### Coupon (`models/Coupon.js`)
**Fields:** `code` (unique, uppercase), `discountType` (percentage/flat), `discountValue`, `minPurchase`, `maxDiscount`, `startDate`, `endDate`, `isActive`, `usageLimit`, `usedCount`  
**Missing fields:** `usedBy[]` (referenced in verify route with `$addToSet` but not in schema — data is silently dropped by Mongoose strict mode).  
**Reusable for D2C:** Yes, fully.

---

#### BrandSettings (`models/BrandSettings.js`)
**Singleton.** Contains deposit amounts, payment styles with `depositMultiplier`, colors, branding.  
**Rental-specific:** `singleBedDeposit`, `doubleBedDeposit`, `paymentStyles[].depositMultiplier`  
**Issue:** `/api/admin/settings` GET has **no authentication** — any unauthenticated request can read brand settings including deposit configuration.

---

#### PartnerLink (`models/PartnerLink.js`)
**Fields:** `name`, `email`, `phone`, `code` (unique, uppercase), `targetUrl`, `status`, `clicks`, `signups[]`, `orders[]`, `totalRevenue`, `commissionRate`, `discountPercent`, `commissionPaid`, `payouts[]`  
**Issue:** `signups[]` and `orders[]` are embedded arrays that grow unboundedly — a high-traffic partner could cause document bloat exceeding MongoDB's 16MB limit.  
**Reusable for D2C:** Yes.

---

#### Quote (`models/Quote.js`)
**Purpose:** B2B quotation pipeline for hotels/PGs.  
**Fully rental-specific.** Contains `roomsCount`, `bedsCount`, `bedsheetRequirements`, subscription duration logic.  
**For D2C:** Deprecate or retain only for wholesale/B2B bedding orders.

---

#### Refund (`models/Refund.js`)
**Purpose:** Security deposit refund tracking.  
**Mostly rental-specific** (security deposit model). For D2C, repurpose for order return/refund processing.

---

#### Otp (`models/Otp.js`)
**TTL index:** `createdAt` with `expires: 300` (5 minutes). Correctly implemented.  
**Fully reusable.**

---

#### InvoiceCounter (`models/InvoiceCounter.js`)
**Pattern:** `findOneAndUpdate` with `$inc` and `upsert: true` — atomic auto-increment.  
**Correctly implemented.** Reusable for D2C invoicing.

---

#### LaundryLog (`models/LaundryLog.js`)
**Rental-specific.** Physical laundry batch tracking. No relevance to direct-sale model.

---

### 2.3 Missing Indexes (Critical for 1,000 RPS)

| Collection | Field(s) | Query Pattern | Priority |
|---|---|---|---|
| users | `role` | Stats, admin user list | **High** |
| users | `status` | Filter active users | Medium |
| users | `createdAt` | Cohort analysis | High |
| users | `partnerLinkId` | Partner attribution | Medium |
| orders | `userId` | User order history | **Critical** |
| orders | `email` | Deposit check by email | **Critical** |
| orders | `status` | Active/cancelled filter | **Critical** |
| orders | `startDate` | Revenue trend queries | High |
| orders | `{ userId, status }` | Compound — most common filter | **Critical** |
| orders | `orderType` | BUY vs RENT split | High |
| analytics | `sessionId` | Distinct visitor count | High |
| analytics | `path` | Page breakdown aggregate | High |
| analytics | `timestamp` | Date-range queries | Medium |
| bundles | `orderId` | Bundle-by-order lookup | High |
| otps | `emailOrMobile` | OTP verification | High |

---

## 3. API Endpoint Inventory

### 3.1 Authentication Routes

| Route | Method | Purpose | Auth | DB Ops | Status |
|---|---|---|---|---|---|
| `/api/auth/login` | POST | Email/mobile + password login | None | 1 find | **Retain** |
| `/api/auth/signup` | POST | Register new user | None | 2 find + 1 create | **Retain** |
| `/api/auth/logout` | POST | Clear JWT cookie | None | 0 | **Retain** |
| `/api/auth/me` | GET | Fetch session user | JWT | 1 find + conditional 1 find + 1 save | **Retain** (fix side-effect) |
| `/api/auth/otp/send` | POST | Send OTP via email | None | 1 deleteMany + 1 create | **Retain** |
| `/api/auth/otp/verify-login` | POST | Verify OTP and log in | None | 1 find (Otp) + 1 find (User) + 1 delete | **Retain** |
| `/api/auth/otp/reset-password` | POST | Reset password via OTP | None | 1 find (Otp) + 1 find (User) + 1 save | **Retain** |
| `/api/auth/google` | GET | Initiate Google OAuth | None | 0 | **Retain** |
| `/api/auth/google/callback` | GET | Google OAuth callback | None | 1 find + conditional 1 create + 1 update | **Retain** |
| `/api/auth/staff/register` | POST | Staff self-registration | None | 1 find + 1 create (StaffApproval) | **Retain** |

**Issues on `/api/auth/me`:**
- Performs a `user.save()` as a **side effect of a GET request** to sync `hasPaidDeposit`. This turns a read into a write, breaks HTTP semantics, and can cause race conditions. `Priority: High.`
- Returns `selectedPlan` — which contains rental-era fields — to every client on session check.

---

### 3.2 Payment Routes

| Route | Method | Purpose | Auth | DB Ops | Status |
|---|---|---|---|---|---|
| `/api/payment/create-order` | POST | Create Razorpay order | JWT | 1 find (User) + 1 find (DurationDiscount) + 1 find (Coupon via lib) + 1 findOne (BrandSettings) + 1 exists (Order) = **5 DB ops** | **Modify** |
| `/api/payment/verify` | POST | Verify signature, persist order | JWT | 1 find (User) + 1 find (DurationDiscount) + 1 find (Coupon) + 1 findOne (BrandSettings) + 1 exists (Order) + 2 Razorpay API calls + 1 findByIdAndUpdate (User) + 1 updateMany (Orders) + 1 find (PartnerLink) + 1 create (Order) + 1 findByIdAndUpdate (PartnerLink) + 1 findByIdAndUpdate (Coupon) + 1 create (Bundle) + 1 email = **~14 operations** | **Modify** |

**Critical issues on payment/verify:**
1. **No idempotency guard.** If the client calls verify twice (network retry), two Orders are created with different `bundleOrderId` (random suffix). `Priority: Critical.`
2. **No transaction.** Order creation, User update, Bundle creation, Coupon update, PartnerLink update are 5 separate writes — a failure after `Order.create` leaves orphaned data. `Priority: Critical.`
3. `razorpayOrderId` is never stored in the Order document despite existing in the schema. This prevents deduplication by Razorpay order ID. `Priority: High.`
4. `Order.updateMany` cancels all prior ACTIVE/PENDING orders when a new payment completes — destructive for a D2C model where a user can have multiple orders simultaneously. `Priority: High.`
5. 14 DB operations on the payment hot path is severe. BrandSettings should be cached. DurationDiscount should be cached. `Priority: High.`

---

### 3.3 Admin Routes (all require `verifyAdmin()`)

| Route | Method | Purpose | Rental-specific? | DB Ops | Status |
|---|---|---|---|---|---|
| `/api/admin/stats` | GET | Dashboard KPIs, cohorts, revenue trend | Partial | **~30+ ops** (see §7) | **Modify** |
| `/api/admin/analytics` | GET | Page views, referrers, PWA installs | No | 5 aggregations | **Retain** |
| `/api/admin/orders` | GET/POST | List/create orders | Partial | 1 find / 1 create | **Modify** |
| `/api/admin/users` | GET/POST/PUT/DELETE | CRUD users | No | 1–2 per op | **Retain** |
| `/api/admin/plans` | GET/POST/PUT/DELETE | CRUD subscription plans | Yes | 1–2 per op | **Deprecate** |
| `/api/admin/categories` | GET/POST/PUT/DELETE | CRUD inventory categories | Yes | 1–2 per op | **Modify** |
| `/api/admin/coupons` | GET/POST/PUT/DELETE | CRUD coupons | No | 1–2 per op | **Retain** |
| `/api/admin/bundles` | GET/POST/PUT/DELETE | WMS bundle management | Yes | 1–2 per op | **Modify** |
| `/api/admin/settings` | GET/POST | Brand settings | Partial | 1 findOne or create | **Modify** |
| `/api/admin/refunds` | GET/POST/PUT | Refund management | Partial | Multiple | **Modify** |
| `/api/admin/tickets` | GET/PUT | Support tickets | No | 1–2 per op | **Retain** |
| `/api/admin/partner-links` | GET/POST/PUT/DELETE | Referral link management | No | 1–2 per op | **Retain** |
| `/api/admin/partner-links/send-report` | POST | Email partner commission report | No | 1 find + email | **Retain** |
| `/api/admin/quotes` | GET/PUT | B2B quotation management | Yes | 1–2 per op | **Deprecate** |
| `/api/admin/staff` | GET/POST/PUT | Staff approval workflow | No | 1–3 per op | **Retain** |
| `/api/admin/waitlist` | GET | View waitlist | No | 1 find | **Retain** |
| `/api/admin/blogs` | GET/POST/PUT/DELETE | Blog CMS | No | 1–2 per op | **Retain** |
| `/api/admin/blogs/[id]` | GET/PUT/DELETE | Single blog ops | No | 1 per op | **Retain** |
| `/api/admin/blogs/ai-generate` | POST | AI blog generation (Sarvam API) | No | External API | **Retain** |
| `/api/admin/blogs/upload-image` | POST | Cloudinary image upload | No | 0 DB | **Retain** |
| `/api/admin/send-push` | POST | Broadcast push notification | No | 1 find (Users) | **Retain** |
| `/api/admin/seed` | POST | Full database seed | Yes | Destructive | **Deprecate** |
| `/api/admin/clean-seed` | GET/POST | Wipe + reseed database | Yes | Destructive | **Critical: Remove** |
| `/api/admin/seed-customers` | POST | Seed test customers | Yes | Destructive | **Deprecate** |
| `/api/admin/seed-plans` | POST | Seed rental plans | Yes | Destructive | **Deprecate** |
| `/api/admin/seed-pricing` | POST | Seed pricing config | Yes | Destructive | **Deprecate** |
| `/api/admin/fix-dates` | POST | One-off date migration | Yes | Destructive | **Deprecate** |
| `/api/admin/copy-image` | POST | Copy Cloudinary image | No | 0 DB | **Retain** |

---

### 3.4 User Routes (all require JWT)

| Route | Method | Purpose | Rental-specific? | Status |
|---|---|---|---|---|
| `/api/user/profile` | GET/PUT | View/update profile | No | **Retain** |
| `/api/user/complete-profile` | POST | Onboarding profile completion | No | **Retain** |
| `/api/user/apply-coupon` | POST | Validate coupon client-side | No | **Retain** |
| `/api/user/select-plan` | POST | Assign plan without payment | Yes | **Deprecate** |
| `/api/user/cancel-plan` | POST | Cancel subscription | Yes | **Modify** → cancel order |
| `/api/user/pause-plan` | POST | Pause subscription | Yes | **Deprecate** |
| `/api/user/resume-plan` | POST | Resume paused subscription | Yes | **Deprecate** |
| `/api/user/quote` | POST | Submit B2B quotation | Yes | **Deprecate** |
| `/api/user/quote/pdf` | GET | Download quote PDF | Yes | **Deprecate** |
| `/api/user/support` | POST | Submit support ticket | No | **Retain** |
| `/api/user/subscribe-push` | POST | Register push subscription | No | **Retain** |

---

### 3.5 Public & Other Routes

| Route | Method | Purpose | Rental-specific? | Status |
|---|---|---|---|---|
| `/api/plans` | GET | List plans (public) | Yes | **Deprecate** |
| `/api/colors` | GET | List ProductColor records | No | **Retain** |
| `/api/blogs` | GET | List published blogs | No | **Retain** |
| `/api/blogs/[slug]` | GET | Single blog by slug | No | **Retain** |
| `/api/chat` | POST | Chatbot (Sarvam AI) | No | **Retain** |
| `/api/analytics/track` | POST | Record page view | No | **Retain** |
| `/api/waitlist` | POST | Add to waitlist | No | **Retain** |
| `/api/vapid` | GET | VAPID public key | No | **Retain** |
| `/api/public/pricing` | GET | Public pricing page | Yes | **Deprecate** |
| `/api/public/quotes/[token]` | GET/PUT | B2B quote agreement signing | Yes | **Deprecate** |
| `/api/public/partner-click` | GET | Record partner referral click | No | **Retain** |
| `/api/public/sync-refunds` | POST | Trigger refund sync | Yes | **Deprecate** |
| `/api/vendor/sign` | POST | Vendor agreement signing | Yes | **Deprecate** |
| `/api/cron/swap-scheduler` | GET | Automated swap cycle trigger | Yes | **Deprecate** |
| `/api/cron/partner-daily-report` | GET | Daily partner commission cron | No | **Retain** |
| `/api/logistics/runs` | GET/POST | Logistics run management | Yes | **Deprecate** |
| `/api/logistics/scan` | POST | QR code scan for delivery | Yes | **Deprecate** |
| `/api/warehouse/bundle/generate` | POST | Generate warehouse bundle | Yes | **Deprecate** |
| `/api/warehouse/laundry` | GET/POST | Laundry log management | Yes | **Deprecate** |
| `/api/setup-audio` | GET | One-off VAPID key generation | No | **Remove** (runs `npm install` on the server) |
| `/api/fix` | GET | One-off VAPID key fix | No | **Remove** (runs `exec('npm install web-push')`) |

---

## 4. Admin Feature Inventory

| Feature | Location | Reusable for D2C? | Priority |
|---|---|---|---|
| Dashboard KPIs (users, revenue, AOV, LTV, churn) | `app/admin/page.js` | Yes — remap to sales metrics | Modify |
| Revenue trend chart (6 months) | `app/api/admin/stats` | Yes | Modify |
| Cohort retention analysis | `app/api/admin/stats` | Yes | Modify |
| Order management (view, create, update status) | `app/admin/page.js` | Yes | Modify |
| Customer management (CRUD) | `app/admin/page.js` | Yes | Retain |
| Coupon management (CRUD) | `app/admin/page.js` | Yes | Retain |
| Subscription plan management | `app/admin/page.js` | No | Deprecate |
| Inventory categories (stock tracking) | `app/admin/page.js` | Partial | Modify |
| WMS bundle management | `app/admin/page.js` | Partial | Modify |
| Staff management (WH/LP roles) | `app/admin/page.js` | Yes | Retain |
| Refund management | `app/admin/page.js` | Yes (order returns) | Modify |
| Support ticket management | `app/admin/page.js` | Yes | Retain |
| Referral / partner link management | `app/admin/page.js` | Yes | Retain |
| Waitlist management | `app/admin/page.js` | Yes | Retain |
| Blog CMS (create, edit, AI-generate) | `app/admin/blog/page.js` | Yes | Retain |
| Analytics (page views, PWA installs) | `app/admin/page.js` | Yes | Retain |
| Push notifications (broadcast) | `app/admin/page.js` | Yes | Retain |
| Brand settings | `app/admin/page.js` | Partial | Modify |
| B2B quotes management | `app/admin/page.js` | No (rental B2B) | Deprecate |
| Seed / reset tools | `app/admin/page.js` | No | Remove |

---

## 5. Rental Dependency Map

### Files that must change when removing rental logic

| File | Rental dependency | Required change |
|---|---|---|
| `models/User.js` | `selectedPlan` sub-document with rental fields | Slim down or move to Order reference |
| `models/Order.js` | `frequency`, `swapCycle`, `depositCharged`, `subscriptionStatus`, `lastSwapDate`, `swapCount` | Mark as legacy; add `productItems[]` for D2C |
| `models/Plan.js` | Entire model | Deprecate |
| `models/Bundle.js` | `SENT_TO_LAUNDRY`, `IN_LAUNDRY`, `returnedItems[]`, laundry statuses | Simplify to dispatch/delivery tracking |
| `models/Category.js` | `rentedStock`, `laundryStock` | Remove rental stock fields |
| `models/DurationDiscount.js` | Entire model | Deprecate |
| `models/Quote.js` | Entire model | Deprecate |
| `models/LaundryLog.js` | Entire model | Deprecate |
| `models/Refund.js` | Security deposit refund logic | Repurpose for product returns |
| `lib/couponValidation.js` | Restricts coupons to `Individual User` accountType only | Remap to new account type or remove restriction |
| `app/api/payment/create-order/route.js` | Deposit calculation, DurationDiscount lookup, Plan lookup | Remove deposit and duration-discount logic for BUY orders |
| `app/api/payment/verify/route.js` | `Order.updateMany` cancels prior orders, deposit computation | Remove plan-cancel logic; add multi-item order support |
| `app/api/user/cancel-plan` | Subscription cancellation, refund trigger | Repurpose for order cancellation |
| `app/api/user/pause-plan` | Subscription pause | Remove |
| `app/api/user/resume-plan` | Subscription resume | Remove |
| `app/api/cron/swap-scheduler` | Weekly/monthly sheet swap automation | Remove |
| `app/api/logistics/` (2 routes) | Physical swap logistics | Remove |
| `app/api/warehouse/` (2 routes) | WMS bundle generation, laundry logging | Remove |
| `app/api/public/pricing` | Rental pricing page | Remove |
| `app/api/public/quotes/[token]` | B2B agreement signing | Remove |
| `app/api/vendor/sign` | Vendor agreement | Remove |
| `app/shop/page.js` | Fetches `/api/plans` for rental configuration | Already being replaced |
| `app/components/CheckoutModal.jsx` | Rental subscription type selector | Replace |

---

## 6. E-commerce Functionality Gaps

The following are **missing** for a production D2C bedding store:

| Gap | Priority | Description |
|---|---|---|
| **Product catalogue model** | Critical | No `Product` model exists. `Category` + `ProductColor` + `Plan` are proxies. Need `Product` with SKU, collection, images, variants, price, stock. |
| **Multi-item cart persistence** | Critical | Cart state lives in `localStorage` only (`cr_cart_v1`). No server-side cart — loses contents on device switch, can't detect stock depletion before checkout. |
| **Inventory decrement on purchase** | Critical | `Category.availableStock` exists but is **never decremented** in `payment/verify`. Overselling is possible. |
| **Stock reservation / lock** | Critical | No optimistic lock or atomic decrement during checkout. Concurrent purchases of the same SKU can oversell. |
| **Multi-item D2C order shape** | High | `Order` model stores a single `bundleName` string. D2C orders contain multiple products/SKUs/variants. Need `lineItems[]` array. |
| **Product variant model** | High | Colour, size, print variants are split across `ProductColor`, hardcoded arrays in `Plan`, and `Category`. Need unified `ProductVariant`. |
| **Order status for D2C** | High | Current statuses (ACTIVE, CANCELLED, PENDING, DELIVERED, EXPIRED) are rental lifecycle states. D2C needs: PENDING_PAYMENT, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, RETURNED. |
| **Payment idempotency** | Critical | No idempotency key on Razorpay order creation. Duplicate payment attempts create duplicate orders. |
| **Shipping carrier integration** | High | No shipping provider, tracking number, or delivery estimate in Order model. |
| **Return / exchange workflow** | Medium | Refund model handles deposit refunds only. No return merchandise authorization (RMA) flow. |
| **Product search and filtering** | Medium | No search index on product attributes. |
| **Review and rating system** | Low | No model or API. |
| **Wishlist** | Low | No model or API. |
| **B2C pricing API** | High | `/api/plans` returns rental plan prices. No endpoint returns direct-sale product prices. |
| **Real product images** | High | Demo products in `app/components/shop/data/demoProducts.js` use `cat_double.png` etc. No actual anime/classic product photography. |
| **Webhook handler** | High | No `/api/webhooks/razorpay` endpoint for async payment event handling. Only synchronous signature verification exists. |

---

## 7. Performance Bottlenecks

### 7.1 N+1 Queries — Critical

**Location:** `app/api/admin/stats` route — cohort retention analysis  
**Pattern:**
```js
for (const key of cohortKeys) {              // Loop over N cohort months
  for (const u of usersInCohort) {           // Loop over M users per cohort
    const orderCount = await Order.countDocuments({  // DB query per user per month
      email: u.email,
      startDate: { $gte: startRange, $lte: endRange }
    });
  }
}
```
With 20 cohort months × 20 users per cohort × 4 retention periods = **1,600 sequential database queries** per single `/api/admin/stats` request. This will time out at scale.

**Fix:** Replace with a single aggregation pipeline grouping by user+month.

---

### 7.2 Full Collection Scans

| Query | Location | Issue |
|---|---|---|
| `Order.find({})` | `/api/admin/stats` (AOV calc) | Loads all orders into memory to compute sum. Use `$group` aggregation. |
| `User.find({ role: { $ne: "admin" } })` | `/api/admin/stats` | Full scan — no index on `role`. |
| `Order.find({}).sort({ startDate: -1 })` | `/api/admin/orders` GET | No index on `startDate`, no pagination. Returns all orders. |
| `User.find({}).select("-password").sort({ createdAt: -1 })` | `/api/admin/users` GET | No index on `createdAt`, no pagination. |
| `Analytics.distinct("sessionId")` | `/api/admin/analytics` | Loads all sessionIds into memory — becomes very slow as analytics collection grows. |
| `SupportTicket.find({}).sort({ createdAt: -1 })` | `/api/admin/tickets` | No pagination. |

---

### 7.3 BrandSettings — Repeated Uncached Fetches

`BrandSettings.findOne()` is called on **every payment request** (both create-order and verify). BrandSettings is a singleton that changes rarely. This is a pure caching candidate.

**Current:** 2 `BrandSettings.findOne()` calls per payment = 2 wasted DB round-trips at the most latency-sensitive point in the system.

**Fix:** Cache in memory with a 60-second TTL, or use Redis.

---

### 7.4 DurationDiscount — Repeated Uncached Fetches

`DurationDiscount.findOne({ durationMonths: X })` is called on every payment request. There are ≤12 possible duration values. Cache the entire collection in memory.

---

### 7.5 Connection Pool Starvation

MongoDB driver default pool size is 5. At 1,000 RPS with an average of 5 DB operations per request, the system would need 5,000 concurrent connections — far beyond what a single Atlas M0/M10 cluster can support.

**Fix:** Set `maxPoolSize: 50` in `dbConnect()`. Use Atlas connection string with `maxIdleTimeMS`. Move analytics writes to a queue or batched insert.

---

### 7.6 Admin Stats — 30+ Sequential DB Operations

`/api/admin/stats` currently runs:
- 5 `countDocuments` calls
- 1 `aggregate` (revenue)
- 1 `Order.find({})` (all orders, in memory)
- 1 `User.find({})` (all users, in memory)
- 6 `Order.aggregate` calls (revenue trend, one per month in a loop)
- N×M `Order.countDocuments` (cohort retention — worst case 1,600+)

This endpoint is not usable at scale. It needs a complete rewrite using a single aggregation pipeline or a pre-computed analytics snapshot.

---

### 7.7 Invoice Number Generation — Potential Contention

`lib/invoice.js` uses `findOneAndUpdate` with `upsert: true` for sequential invoice numbering. This is atomic and correct. However, it's a single-document hot write that becomes a bottleneck above ~200 orders/second. For current scale (< 100 orders/day) this is acceptable.

---

### 7.8 Missing Pagination

Endpoints returning unbounded collections:
- `GET /api/admin/orders` — returns all orders
- `GET /api/admin/users` — returns all users
- `GET /api/admin/tickets` — returns all tickets
- `GET /api/admin/refunds` — returns all refunds

None implement `limit`/`skip` or cursor-based pagination.

---

### 7.9 `/api/analytics/track` — Synchronous Write on Every Page View

Every page view writes a document to MongoDB. At 1,000 RPS this is 1,000 writes/second to a single collection. This will saturate the Atlas cluster well before other endpoints.

**Fix:** Buffer writes in memory (batch every 50 events or every 2 seconds) and flush with `insertMany`.

---

## 8. Security Vulnerabilities

### 8.1 CRITICAL — Unauthenticated Destructive Endpoints

| Endpoint | Issue |
|---|---|
| `GET /api/admin/clean-seed` | **No authentication at all.** A GET request to this URL wipes the entire `users`, `orders`, and `bundles` collections and replaces them with seed data. HTTP GET is indexable by bots and cached by CDNs. |
| `POST /api/admin/clean-seed` | Same as above for POST. |

**This is the most critical security vulnerability in the codebase.**

---

### 8.2 CRITICAL — Hardcoded Credentials in Source Code

| File | Issue |
|---|---|
| `lib/blogAuth.js` line ~8 | `process.env.BLOG_ADMIN_PASSWORD \|\| "closetrush@admin2026"` — hardcoded fallback password in source code. If `BLOG_ADMIN_PASSWORD` is not set in production, the blog admin is accessible with this password. |
| `lib/mailer.js` | SMTP credentials fallback observed in the sub-agent report. Hardcoded email credentials must be removed. |

---

### 8.3 HIGH — Blog Admin Authentication Bypass

`lib/blogAuth.js` accepts the admin password via the **`x-admin-password` HTTP header** (plain text, not hashed). Any HTTP client that knows the password (or guesses `closetrush@admin2026`) can perform any blog admin action by setting this header, bypassing JWT authentication entirely.

---

### 8.4 HIGH — `/api/admin/settings` Lacks Authentication

`GET /api/admin/settings` has no `verifyAdmin()` call. Any unauthenticated request can read brand settings including deposit amounts and payment style configuration.

The `POST /api/admin/settings` similarly lacks auth — any unauthenticated request can modify brand settings.

**Location:** `app/api/admin/settings/route.js`

---

### 8.5 HIGH — `/api/setup-audio` and `/api/fix` Execute Shell Commands

`app/api/fix/route.js` calls `exec('npm install web-push')` on the server and reads/writes `.env.local`. These are one-off utility routes that were never removed after use. If triggered in production, they execute arbitrary commands on the server process.

---

### 8.6 HIGH — No Rate Limiting

No rate limiting is implemented on any route. Vulnerable endpoints:
- `/api/auth/login` — brute-force password attacks
- `/api/auth/otp/send` — OTP flooding / SMS/email cost abuse
- `/api/auth/signup` — account creation flooding
- `/api/analytics/track` — write flooding

---

### 8.7 HIGH — JWT Does Not Include Role Claim

The JWT payload contains only `{ userId, email }`. On every admin API call, `verifyAdmin()` performs a **database query** to fetch the user and check `user.role`. This is correct for security but adds a DB round-trip to every admin request. At minimum, add `role` to the JWT payload with the understanding that role changes require re-login to take effect.

---

### 8.8 MEDIUM — Payment Idempotency Absent

As noted in §3.2, the payment verify endpoint has no idempotency key. A network timeout causing a client retry could create duplicate orders for the same Razorpay payment.

**Fix:** Store `razorpayOrderId` in the Order. Before creating an order, check `Order.findOne({ razorpayOrderId })` and return the existing order if found.

---

### 8.9 MEDIUM — `tls: { rejectUnauthorized: false }` in Mailer

`lib/mailer.js` has `tls: { rejectUnauthorized: false }` observed in the sub-agent report. This disables TLS certificate verification for the SMTP connection, making it vulnerable to MITM attacks on email delivery.

---

### 8.10 MEDIUM — Google OAuth Callback URL Is Production-Only

`GOOGLE_CALLBACK_URL=https://www.closetrush.in/api/auth/google/callback` is hardcoded in `.env.local` for production. Developers running locally will have broken Google login with no local fallback configured.

---

### 8.11 LOW — Cookie Security

The `token` cookie is set with `secure: process.env.NODE_ENV === "production"`. In development the cookie is sent over plain HTTP. This is acceptable for local dev but should be documented.

`sameSite: "lax"` is correct for most use cases but may need to be `"strict"` for extra CSRF protection given that the JWT is the sole auth mechanism.

---

### 8.12 LOW — `bcryptjs` Salt Rounds = 10

Bcrypt with 10 rounds is the minimum recommended. For a 2026 deployment, 12 rounds is preferred. Not an emergency, but worth upgrading on next password-related change.

---

### 8.13 MEDIUM — RAZORPAY_KEY_ID in `.env.local` Is Live Mode

`RAZORPAY_KEY_ID=rzp_live_SEHTPEZotHKWW1` — the project uses live Razorpay keys in the development environment file. Any developer running the project locally could accidentally trigger real payment orders. Test-mode keys should be used in `.env.local`.

---

## 9. Retain / Modify / Replace / Deprecate

### Models

| Model | Decision | Reason |
|---|---|---|
| User | **Modify** | Remove/slim `selectedPlan` sub-document; add `pushSubscriptions` schema |
| Order | **Modify** | Add `lineItems[]`, `razorpayOrderId`; rename status values for D2C |
| Coupon | **Retain** | Fully reusable |
| Blog | **Retain** | Fully reusable |
| Analytics | **Retain** | Add index on `sessionId`, `path` |
| Otp | **Retain** | Correctly implemented |
| Waitlist | **Retain** | Reusable |
| InvoiceCounter | **Retain** | Correctly implemented |
| PartnerLink | **Retain** | Add pagination for `signups[]` / `orders[]` arrays |
| StaffApproval | **Retain** | Reusable |
| SupportTicket | **Retain** | Reusable |
| ProductColor | **Retain** | Rename fields; becomes product variant model |
| BrandSettings | **Modify** | Remove deposit-specific fields; add D2C settings |
| Category | **Modify** | Remove rental stock fields; add product catalogue fields |
| Bundle | **Modify** | Slim to dispatch/fulfillment; remove laundry states |
| Refund | **Modify** | Repurpose for product return/refund |
| Plan | **Deprecate** | Rental-only |
| DurationDiscount | **Deprecate** | Rental-only |
| Quote | **Deprecate** | Rental B2B only |
| LaundryLog | **Deprecate** | Rental-only |

### New models required for D2C

| Model | Purpose |
|---|---|
| `Product` | Product catalogue with SKU, collection, images, variants, price, stock |
| `ProductVariant` | Size + colour variants with individual SKU and stock |
| `Cart` (optional) | Server-side cart for multi-device persistence |
| `ShippingZone` | Delivery pin-code serviceable areas and rates |
| `Return` | RMA workflow for product returns |

---

## 10. Recommended Implementation Sequence

### Phase 1 — Immediate Security Fixes (< 1 day)

1. **Add `verifyAdmin()` to `/api/admin/settings`** both GET and POST. `Critical`
2. **Delete or gate `/api/admin/clean-seed`** behind a secret header + admin auth. `Critical`
3. **Delete `/api/setup-audio` and `/api/fix`**. `Critical`
4. **Remove hardcoded password fallback** from `lib/blogAuth.js`. `Critical`
5. **Remove hardcoded SMTP credential fallbacks** from `lib/mailer.js`. `High`
6. **Switch to test-mode Razorpay keys** in local `.env.local`. `High`

### Phase 2 — Payment Correctness (1–2 days)

7. Store `razorpayOrderId` in Order on creation.
8. Add idempotency check in `payment/verify`: `Order.findOne({ razorpayOrderId })` before creating.
9. Remove `Order.updateMany` cancel-prior-orders logic from `payment/verify`.
10. Remove deposit calculation from BUY order path.

### Phase 3 — Database Indexes (2–4 hours)

11. Add indexes: `users.role`, `users.createdAt`, `orders.userId`, `orders.email`, `orders.status`, `orders.startDate`, `{ orders.userId, orders.status }`, `analytics.sessionId`, `analytics.path`, `bundles.orderId`.
12. Set `maxPoolSize: 50` in `lib/db.js`.

### Phase 4 — Product Catalogue Model (3–5 days)

13. Create `Product` model with `title`, `slug`, `collection` (anime/classic), `description`, `images[]`, `basePrice`, `mrp`, `available`, `variants[]`.
14. Create `/api/products` CRUD routes.
15. Create `/api/admin/products` admin CRUD.
16. Connect `app/components/shop/data/demoProducts.js` → `catalogueAdapter.js` → real API.

### Phase 5 — Order Model & Checkout (3–5 days)

17. Add `lineItems[]` to Order model.
18. Update `payment/create-order` to accept D2C `lineItems[]`.
19. Update `payment/verify` to persist `lineItems[]` and decrement `Product.stock`.
20. Add inventory reservation (atomic `findOneAndUpdate` with `$inc: { stock: -qty }` conditional on `stock >= qty`).

### Phase 6 — Performance (2–3 days)

21. Rewrite `/api/admin/stats` cohort analysis using aggregation pipelines.
22. Add in-memory caching for BrandSettings and DurationDiscount.
23. Batch analytics writes.
24. Add pagination to all admin list endpoints.

### Phase 7 — Deprecation Cleanup (1–2 days)

25. Remove rental-era routes: plans, quotes, logistics, warehouse, cron/swap-scheduler, public/pricing, vendor/sign.
26. Remove `selectedPlan` from User model (after migration).
27. Remove Plan, DurationDiscount, Quote, LaundryLog models.

---

## 11. Risk Assessment

| Risk | Severity | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| `/api/admin/clean-seed` triggered by bot | **Critical** | High | Wipes entire production database | Delete immediately |
| Payment duplicate order on retry | **Critical** | Medium | Double-charges customer | Add Razorpay order ID idempotency |
| Hardcoded blog admin password discovered | **High** | Medium | Unauthorized blog access | Remove fallback |
| Overselling due to no stock decrement | **High** | High (once D2C launches) | Customer orders unfulfilled | Add atomic stock decrement |
| Analytics collection growth crashing writes | **High** | High (1,000 RPS) | Service degradation | Batch inserts |
| DB connection pool exhaustion | **High** | High (1,000 RPS) | Cascading timeouts | Increase pool size, add caching |
| Stats endpoint timeout under load | **Medium** | High | Admin dashboard unavailable | Rewrite with aggregation |
| Live Razorpay keys in dev environment | **Medium** | Low | Accidental live payment | Switch to test keys locally |
| Blog admin accessible via plain-text header | **High** | Medium | Content manipulation | Remove header auth |

---

## 12. Files Affected by Future Changes

### Adding Product Model
- New: `models/Product.js`, `models/ProductVariant.js`
- New: `app/api/products/route.js`, `app/api/admin/products/route.js`
- Modify: `app/components/shop/data/demoProducts.js` → `catalogueAdapter.js`
- Modify: `app/shop/page.js`

### Payment Flow Update (D2C)
- Modify: `app/api/payment/create-order/route.js`
- Modify: `app/api/payment/verify/route.js`
- Modify: `models/Order.js`
- Modify: `lib/invoice.js`

### Security Fixes
- Modify: `app/api/admin/settings/route.js`
- Modify: `lib/blogAuth.js`
- Modify: `lib/mailer.js`
- Delete: `app/api/admin/clean-seed/route.js`
- Delete: `app/api/setup-audio/route.js`
- Delete: `app/api/fix/route.js`

### Database Index Additions
- Modify: `lib/db.js` — add `maxPoolSize`
- Run once: index creation migration script

### Admin Dashboard Stats Rewrite
- Modify: `app/api/admin/stats/route.js`

### Rental Deprecation
- Delete: `models/Plan.js`, `models/DurationDiscount.js`, `models/Quote.js`, `models/LaundryLog.js`
- Delete: `app/api/admin/plans/route.js`, `app/api/admin/seed*.js` (5 files)
- Delete: `app/api/user/pause-plan`, `app/api/user/resume-plan`, `app/api/user/select-plan`, `app/api/user/quote` (2 files)
- Delete: `app/api/cron/swap-scheduler`, `app/api/logistics/` (2 files), `app/api/warehouse/` (2 files)
- Delete: `app/api/public/pricing`, `app/api/public/quotes/[token]`, `app/api/vendor/sign`
- Modify: `models/User.js` — remove `selectedPlan` sub-document
- Modify: `models/Category.js` — remove rental stock fields
- Modify: `models/Bundle.js` — remove laundry lifecycle states

---

## Summary Scorecard

| Dimension | Current Score | Target Score |
|---|---|---|
| Security | 3 / 10 | 8 / 10 |
| Performance readiness (1,000 RPS) | 2 / 10 | 7 / 10 |
| D2C e-commerce completeness | 2 / 10 | 8 / 10 |
| Code correctness (payment flow) | 5 / 10 | 9 / 10 |
| Database health (indexes) | 3 / 10 | 8 / 10 |
| Admin tooling quality | 6 / 10 | 8 / 10 |
| Test coverage | 0 / 10 | 5 / 10 |

> **Highest priority actions before any public D2C launch:**
> 1. Delete or secure `/api/admin/clean-seed` (10-minute fix, prevents catastrophic data loss)
> 2. Add auth to `/api/admin/settings` (5-minute fix)
> 3. Add payment idempotency (prevents duplicate charges)
> 4. Add database indexes (prevents query timeouts under load)
> 5. Create `Product` model and connect real catalogue data

---

*End of audit. No code was modified during this inspection.*
