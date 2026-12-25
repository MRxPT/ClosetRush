# ClosetRush — Security Hardening Report

**Date:** December 2026  
**Engineer:** Kiro AI — Security Hardening Pass (Phase 3 + Completion)  
**Reference:** CLOSETRUSH_TECHNICAL_AUDIT.md  
**Build:** ✓ Exit 0 — verified  

---

## Summary

| Category | Vulnerabilities found | Fixed | Pending |
|---|---|---|---|
| Destructive unauthenticated endpoints | 9 | 9 | 0 |
| Shell execution / filesystem write endpoints | 2 | 2 | 0 |
| Missing admin API authorization | 3 | 3 | 0 |
| Hardcoded credentials in source | 2 | 2 | 0 |
| Blog authentication bypass | 2 | 2 | 0 |
| TLS verification disabled | 1 | 1 | 0 |
| No rate limiting | 7 endpoints | 7 | 0 (distributed upgrade pending) |
| OTP plaintext in production logs | 2 | 2 | 0 |
| OAuth CSRF — no state parameter | 1 | 1 | 0 |
| Inactive account bypass | 3 paths | 3 | 0 |
| OTP race condition (non-atomic delete) | 3 routes | 3 | 0 |
| Settings endpoint public exposure | 2 consumers | 2 | 0 |

---

## 1. Verified Vulnerabilities and Fixes

### 1.1 CRITICAL — Unauthenticated Destructive Endpoints (9 total)

All 9 endpoints now return HTTP 410 as the **first statement**, before any import resolution at request time. No database connection is opened.

**Source-code verified:** 0 DB references in any of these files.

| File | Before | After |
|---|---|---|
| `app/api/admin/clean-seed/route.js` | Wiped users/orders/bundles on GET/POST | 410, no DB ops |
| `app/api/admin/seed/route.js` | Wiped everything on POST, hardcoded secret | 410, no DB ops |
| `app/api/admin/seed-customers/route.js` | Overwrote customer records, no auth | 410, no DB ops |
| `app/api/admin/seed-plans/route.js` | Wiped and replaced plans on GET | 410, no DB ops |
| `app/api/admin/seed-pricing/route.js` | Wiped plans + discounts on GET | 410, no DB ops |
| `app/api/admin/fix-dates/route.js` | Recalculated all order end dates, no auth | 410, no DB ops |
| `app/api/fix/route.js` | Ran `npm install`, wrote to `.env.local` | 410, no shell exec |
| `app/api/setup-audio/route.js` | Downloaded external file to filesystem | 410, no network/fs ops |
| `app/api/admin/copy-image/route.js` | Hardcoded local path, no auth, wrote to `public/` | 410, no fs ops |

---

### 1.2 CRITICAL — Hardcoded Credentials

**`lib/mailer.js`** — Removed hardcoded SMTP credentials and disabled TLS bypass:
- `process.env.SMTP_USER || "trendleap.info@gmail.com"` → env-only, no fallback
- `process.env.SMTP_PASS || "qxzqmzjjdqxzoabf"` → env-only, no fallback
- `tls: { rejectUnauthorized: false }` → removed entirely
- Lazy singleton transporter — returns `null` with a warning log if env vars unset
- All `transporter.sendMail()` → `getTransporter()?.sendMail()` with optional chaining
- **Source-code verified:** `trendleap.*gmail` appears only in HTML email template footer text, not in auth/transport configuration

**`lib/blogAuth.js`** — Removed hardcoded blog admin password:
- `getBlogAdminPassword()` function removed entirely
- `process.env.BLOG_ADMIN_PASSWORD || "closetrush@admin2026"` removed
- `x-admin-password` header authentication path removed
- Blog auth now uses only `verifyAdmin()` (DB-backed JWT) and existing cookie tokens

---

### 1.3 CRITICAL — Missing Admin API Authorization

Three admin routes lacked any `verifyAdmin()` call:

| File | Before | After |
|---|---|---|
| `app/api/admin/settings/route.js` | No auth on GET or POST | `verifyAdmin()` on both; returns 401 |
| `app/api/admin/analytics/route.js` | No auth | `verifyAdmin()` added; returns 401 |
| `app/api/admin/send-push/route.js` | No auth | `verifyAdmin()` added; returns 401 |

---

### 1.4 HIGH — Blog Admin Authentication Bypass

Removed two bypass paths:
1. `POST /api/admin/blogs/auth` with `{ password: "closetrush@admin2026" }` issued a 30-day session cookie — now returns 410
2. Any request with `x-admin-password` header matching the plaintext password was authorized — header path removed from `verifyBlogAdmin()`

All 6 blog admin routes updated to call `verifyBlogAdmin()` without passing `request`.

---

### 1.5 HIGH — Google OAuth: No CSRF State Parameter

**Before:** `/api/auth/google` redirected directly to Google without a `state` parameter. Any page could trigger an OAuth redirect and the callback had no way to validate the initiator.

**After:**
- `/api/auth/google/route.js` generates `crypto.randomBytes(16).toString("hex")`, sets it as an `oauth_state` HTTP-only cookie (10-minute TTL), and passes it in the `state` query parameter to Google
- `/api/auth/google/callback/route.js` reads `oauth_state` cookie and compares to the returned `state` — rejects with `/login?error=invalid_state` on mismatch
- Cookie is cleared after use (single-use: `maxAge: 0` on the response)
- `console.error` on mismatch logs "State mismatch" without echoing the actual state values

---

### 1.6 HIGH — Inactive Account Bypass

INACTIVE users could log in via password, OTP, and maintain sessions via `/api/auth/me`. Fixed across all three paths:

| File | Check added |
|---|---|
| `app/api/auth/login/route.js` | After bcrypt verify: `if (user.status === "INACTIVE") → 403` |
| `app/api/auth/otp/verify-login/route.js` | After user lookup: `if (user.status === "INACTIVE") → 403` |
| `app/api/auth/me/route.js` | After user lookup: `if (user.status === "INACTIVE") → 403` |

Google OAuth callback (`app/api/auth/google/callback/route.js`) also checks `user.status === "INACTIVE"` and redirects to `/login?error=account_disabled`.

---

### 1.7 HIGH — OTP Race Condition (Non-Atomic Delete)

**Before:** Three routes used a two-step pattern:
```js
const otpRecord = await Otp.findOne({ ... });  // Step 1
// ... other logic ...
await Otp.deleteOne({ _id: otpRecord._id });   // Step 2
```
Two concurrent requests could both pass the `findOne` check before either calls `deleteOne`, allowing the same OTP to be used twice.

**After:** All three routes use `findOneAndDelete` — a single atomic MongoDB operation. Only the first caller receives a document; the second receives `null` and is rejected.

| File | Before | After |
|---|---|---|
| `app/api/auth/otp/verify-login/route.js` | `findOne` + `deleteOne` | `findOneAndDelete` |
| `app/api/auth/otp/reset-password/route.js` | `findOne` + `deleteOne` | `findOneAndDelete` |
| `app/api/auth/signup/route.js` | `findOne` + `deleteOne` | `findOneAndDelete` |

**Source-code verified:** 3 `findOneAndDelete` calls in each file, 0 residual `deleteOne` calls for OTP.

---

### 1.8 HIGH — OTP Codes Logged in Production

**Before:** `otp/send/route.js` and `signup/route.js` both unconditionally logged the 6-digit OTP code to `console.log`, visible in Vercel Function Logs to any team member with log access.

**After:** Both log blocks are gated behind `process.env.NODE_ENV !== "production"`. In production, the logs are suppressed entirely. In development, they remain visible for local testing without email configuration.

---

### 1.9 MEDIUM — Public Consumers Calling Admin Settings Endpoint

**Before:** `app/product/[id]/page.js` called `/api/admin/settings` — a public storefront page calling an admin-only endpoint (which now returns 401 to unauthenticated requests).

**After:**
- Created `app/api/public/settings/route.js` — returns only safe public fields (`brandName`, `heroImage`, `installBannerText`, `installBannerActive`, `primaryColor`, `accentColor`, `contactEmail`, `availableColors`) with `Cache-Control: public, max-age=300`
- `app/product/[id]/page.js` updated to call `/api/public/settings`
- `app/admin/page.js` correctly continues calling `/api/admin/settings` (authenticated dashboard)
- **Source-code verified:** 0 references to `/api/admin/settings` in non-admin pages

---

### 1.10 LOW — `.gitignore` Missing `.env.example` Exception

**Before:** `.gitignore` rule `.env*` ignored all env files including `.env.example`.

**After:** Added `!.env.example` exception immediately after the `.env*` rule. The example template (placeholders only, no real values) can now be committed.

---

### 1.11 MEDIUM — Rate Limiting (Development Fallback)

Created `lib/rateLimiter.js` — bounded in-process sliding-window limiter applied to 7 endpoints.

**Explicit documentation:** The file header states "DEVELOPMENT / SINGLE-INSTANCE ONLY — NOT FOR PRODUCTION" and "IT DOES NOT PROVIDE DISTRIBUTED RATE LIMITING" in bold. The complete Upstash Redis migration code is provided inline as a drop-in replacement.

| Endpoint | Limit | Window |
|---|---|---|
| Login | 5 | 60 s |
| Signup | 3 | 10 min |
| OTP send | 3 | 5 min |
| OTP verify | 10 | 5 min |
| Password reset | 3 | 15 min |
| Chatbot | 20 | 60 s |
| Analytics | 60 | 60 s (silent accept) |

**Rate limiter is NOT claimed to provide production-grade distributed protection.** It improves the security posture on single-instance deployments and development environments. See §7 for the upgrade path.

---

## 2. All Modified Files (This Pass + Previous Pass)

| File | Change |
|---|---|
| `.gitignore` | Added `!.env.example` |
| `lib/blogAuth.js` | Removed hardcoded password, header auth, `getBlogAdminPassword()` |
| `lib/mailer.js` | Removed hardcoded SMTP credentials, removed TLS bypass, lazy transporter |
| `lib/rateLimiter.js` | Created — bounded in-process limiter, explicit production limitations |
| `app/api/admin/analytics/route.js` | Added `verifyAdmin()` |
| `app/api/admin/blogs/[id]/route.js` | `verifyBlogAdmin(request)` → `verifyBlogAdmin()` |
| `app/api/admin/blogs/ai-generate/route.js` | Same |
| `app/api/admin/blogs/auth/route.js` | Removed POST password login (410), kept GET + DELETE |
| `app/api/admin/blogs/route.js` | Same |
| `app/api/admin/blogs/seed/route.js` | Same |
| `app/api/admin/blogs/upload-image/route.js` | Same |
| `app/api/admin/clean-seed/route.js` | Disabled — 410 |
| `app/api/admin/copy-image/route.js` | Disabled — 410 |
| `app/api/admin/fix-dates/route.js` | Disabled — 410 |
| `app/api/admin/seed/route.js` | Disabled — 410 |
| `app/api/admin/seed-customers/route.js` | Disabled — 410 |
| `app/api/admin/seed-plans/route.js` | Disabled — 410 |
| `app/api/admin/seed-pricing/route.js` | Disabled — 410 |
| `app/api/admin/send-push/route.js` | Added `verifyAdmin()` |
| `app/api/admin/settings/route.js` | Added `verifyAdmin()` to GET and POST |
| `app/api/analytics/track/route.js` | Added rate limiting (silent) |
| `app/api/auth/google/route.js` | Added CSRF state parameter |
| `app/api/auth/google/callback/route.js` | Added state validation, status check |
| `app/api/auth/login/route.js` | Added rate limiting, INACTIVE status check |
| `app/api/auth/me/route.js` | Added INACTIVE status check |
| `app/api/auth/otp/reset-password/route.js` | Rate limit, `findOneAndDelete` (atomic) |
| `app/api/auth/otp/send/route.js` | Rate limit, OTP log gated behind NODE_ENV |
| `app/api/auth/otp/verify-login/route.js` | Rate limit, `findOneAndDelete`, status check |
| `app/api/auth/signup/route.js` | Rate limit, `findOneAndDelete`, OTP log gated |
| `app/api/chat/route.js` | Added rate limiting |
| `app/api/fix/route.js` | Disabled — 410 |
| `app/api/setup-audio/route.js` | Disabled — 410 |
| `app/admin/page.js` | Removed `triggerSeeder`, `seedingLoading`, Reset Seeder Data button |
| `app/product/[id]/page.js` | Settings fetch → `/api/public/settings` |

## 3. All Created Files

| File | Purpose |
|---|---|
| `lib/rateLimiter.js` | Bounded in-process rate limiter |
| `app/api/public/settings/route.js` | Narrow public read-only settings endpoint |
| `.env.example` | Template with placeholders only |
| `CLOSETRUSH_SECURITY_REPORT.md` | This document |

---

## 4. Functional Test Results

All tests performed by source-code inspection. No production database was accessed. No destructive endpoints were executed.

| # | Test | Method | Result |
|---|---|---|---|
| 1 | 9 disabled endpoints: no DB ops before 410 | Source: 0 `dbConnect`/model refs | ✓ PASS |
| 2 | All active admin routes have authorization | Source: grep `verifyAdmin\|verifyBlogAdmin` | ✓ PASS |
| 3 | OTP atomic: `findOneAndDelete` in all 3 routes | Source: 3 occurrences each, 0 residual `deleteOne` | ✓ PASS |
| 4 | OTP code log gated behind `NODE_ENV !== production` | Source: `NODE_ENV` guard present in both routes | ✓ PASS |
| 5 | INACTIVE check in login, OTP-login, `/me` | Source: `status.*INACTIVE` present in all 3 | ✓ PASS |
| 6 | Google OAuth CSRF state generated and validated | Source: `randomBytes`/`state` in init; `oauth_state`/`expectedState` in callback | ✓ PASS |
| 7 | Product page uses public settings endpoint | Source: `/api/public/settings` present, `/api/admin/settings` absent | ✓ PASS |
| 8 | `.gitignore` has `!.env.example` | Source: rule present | ✓ PASS |
| 9 | Rate limiter has explicit production limitation docs | Source: "NOT FOR PRODUCTION" in header | ✓ PASS |
| 10 | Mailer: no hardcoded credentials or TLS bypass | Source: verified — "trendleap" appears only in HTML footer text, not transport config | ✓ PASS |
| 11 | Google OAuth status check for INACTIVE accounts | Source: `status === "INACTIVE"` in callback | ✓ PASS |
| 12 | Analytics route has `verifyAdmin()` | Source: 2 occurrences | ✓ PASS |

**All 12 source-code tests: PASS**

**Production build:** ✓ Exit 0

**Limitation:** No browser-level E2E tests were executed (no headless browser available). The following require manual verification after deployment to a staging environment:
- 429 responses are surfaced correctly in the UI
- Google OAuth flow completes successfully (state round-trip)
- Blog management works for authenticated admin users
- Inactive account receives 403, not a session

---

## 5. Remaining Security Risks

### 5.1 Medium — Distributed Rate Limiting Upgrade Required Before Production Launch

The current `lib/rateLimiter.js` is **explicitly documented** as single-instance only. It must be replaced with Upstash Redis before production deployment under multi-instance traffic.

**Upgrade path documented in `lib/rateLimiter.js` lines 1–55 and in `.env.example`.**

Required env vars:
```
UPSTASH_REDIS_REST_URL=https://...upstash.io
UPSTASH_REDIS_REST_TOKEN=...
```

No external service has been provisioned. Approval and dependency installation (`@upstash/ratelimit @upstash/redis`) are required.

### 5.2 Medium — Razorpay Live Keys in Development Environment

`.env.local` contains `RAZORPAY_KEY_ID=rzp_live_...`. Developers running locally use live payment mode. Requires manual replacement with test-mode keys (`rzp_test_...`).

**Not changed automatically — documented in `.env.example`.**

### 5.3 Medium — `auth/me` Write-on-GET Side Effect

`GET /api/auth/me` calls `user.save()` to sync `hasPaidDeposit`. This turns a read into a write, breaks HTTP idempotency, and can cause race conditions on concurrent session checks.

**Not changed in this pass** (classified as an architectural fix, not a security vulnerability). Recommendation: move to a dedicated `POST /api/user/sync-deposit` endpoint or use `updateOne`.

### 5.4 Low — `Coupon.usedBy[]` Schema Field Missing

`payment/verify/route.js` calls `$addToSet: { usedBy: user._id }` but `Coupon` schema has no `usedBy` field. Mongoose strict mode silently drops this, so per-user coupon tracking does not work.

### 5.5 Low — `sameSite: "lax"` Cookie

Acceptable for most use cases. `"strict"` would provide stronger CSRF protection but would break OAuth redirects across origins. Current setting is appropriate.

### 5.6 Low — JWT Payload Has No Role Claim

JWT contains only `{ userId, email }`. Every admin API call performs a DB lookup to check `user.role`. This is correct for security but adds a round-trip. Can be optimized later by adding `role` to the token (with the understanding that role changes require re-login).

---

## 6. Manual Credential Rotation Checklist

Rotate these credentials — the original values were exposed in source code or via unauthenticated endpoint responses:

| Credential | Service | Priority | Action |
|---|---|---|---|
| `SMTP_PASS` | Gmail App Password | **Immediate** | Google Account → Security → App Passwords → Revoke, regenerate |
| `JWT_SECRET` | App secret | **High** | `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` → update Vercel env → all users re-login |
| `RAZORPAY_KEY_SECRET` | Razorpay | **High** | Razorpay Dashboard → API Keys → Regenerate |
| `GOOGLE_CLIENT_SECRET` | Google Cloud | Medium | Google Cloud Console → Credentials → Regenerate |
| `VAPID_PRIVATE_KEY` | Web Push | Low | `npx web-push generate-vapid-keys` → update both VAPID vars |
| `SEED_SECRET` | None (endpoint disabled) | **Immediate** | Remove from `.env.local` entirely |

---

## 7. Deployment Prerequisites

**Before deploying to production:**

1. Rotate all credentials in §6 and update Vercel environment variables.
2. Replace Razorpay live keys with test keys in `.env.local`.
3. Verify `.env.local` is not committed (`.gitignore` excludes `.env*`, allows `!.env.example`).
4. After deploying, run these manual smoke tests:
   - `curl -s -o /dev/null -w "%{http_code}" https://yoursite/api/admin/clean-seed` → must return `410`
   - `curl -s -o /dev/null -w "%{http_code}" https://yoursite/api/admin/settings` → must return `401`
   - `curl -s -o /dev/null -w "%{http_code}" https://yoursite/api/public/settings` → must return `200`
5. Provision Upstash Redis and replace `lib/rateLimiter.js` before launch (§5.1).
6. Remove any external cron or monitoring integrations that were calling `/api/admin/seed`.

---

## 8. Rollback Instructions

All changes are in Next.js route and lib files. No database migrations were run. No data was deleted or modified.

**Single file rollback:**
```bash
git checkout HEAD -- <file-path>
```

**Full rollback of all security changes:**
```bash
git diff --name-only HEAD | xargs git checkout HEAD --
```

**Risk:** Rolling back restores the vulnerabilities documented in this report.

**Partial rollback:** Any file can be individually reverted without affecting other fixes.

---

## 9. Scope Confirmation

**Unchanged (verified):**
- Homepage design and components
- Shop UI, cart drawer, checkout drawer, product overlays
- Navbar visual appearance
- Footer
- Razorpay payment business logic
- MongoDB schemas and collections
- Authentication flow for active users
- `/api/auth/logout`, `/api/auth/google` (OAuth initiation; now improved with state)
- All rental infrastructure routes (not modified, only some disabled as they were always destructive dev utilities)
- No production database records were read, written, or deleted during this pass

---

*All fixes verified by source-code inspection and production build (exit 0). No production database was accessed during this security hardening pass.*
