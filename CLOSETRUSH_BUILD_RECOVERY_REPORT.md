# ClosetRush Build Recovery & Dashboard Verification

## Summary

The default production build now succeeds with the existing Next.js version and fonts. The shop CSS tokens use a valid CSS Module selector and are attached to the document root so layout-mounted overlays inherit them. No dependencies, font imports, payment code, or prices were changed.

## 1. Font resolution investigation

- Installed versions: Next.js `16.2.7`, Node.js `v22.19.0`, npm `10.9.3`.
- `package.json`, `package-lock.json`, and `node_modules/next/package.json` agree on Next.js `16.2.7`; its Node engine requirement (`>=20.9.0`) is met.
- The only `next/font/google` import is in `app/layout.js`; the four existing font families and their weights remain unchanged.
- Next.js does not declare `@vercel/turbopack-next` as a project dependency. The reported path is an internal Turbopack font asset request, not a package missing from the project dependency graph.
- `npm ls next eslint-config-next react react-dom @vercel/turbopack-next --depth=1` showed the installed framework and React versions consistently resolved. `npm cache verify` completed successfully.
- `.next` contained generated build and dev caches. After the CSS Module correction, the unmodified default Turbopack build passed twice with the same dependencies and font imports. Thus the original Turbopack font-resolution error is not reproducible; evidence does not establish a missing dependency or a persistent font source defect. No dependency or font workaround was necessary.
- As a secondary comparison only, `npx next build --webpack` reached the Google font loader but failed parsing the response for Plus Jakarta Sans (`TypeError: Cannot read properties of null (reading '1')`). The default `npm run build` uses Turbopack and succeeds. This webpack-only, response-dependent failure remains documented rather than changing the existing fonts.

## 2. CSS Module correction

`app/components/shop/shop.module.css` previously declared tokens on bare `:root`, which is invalid in a pure CSS Module. The selector is now `:global(html).tokenScope`: it contains a local class for CSS Module purity while applying variables to the root element. `app/layout.js` imports the module and applies that class to `<html>`. This makes variables available to the shop and sibling/layout-mounted overlays, including quick shop, product detail, cart, checkout, and order confirmation. No overlay backgrounds or storefront styles were changed.

## 3. Dashboard compatibility and security checks

- A workspace search found `/api/user/profile` called only from `app/dashboard/page.js`. Its current caller reads the profile only; purchase and legacy rental orders load from the separate paginated `/api/user/orders` endpoint. No active caller expects the removed `orders`, `bundles`, `quotes`, or `refunds` properties on the profile response.
- Existing order documents and rental plan fields were not changed. The conditional Legacy Rentals section reads rental history through `type=RENT` and the existing selected-plan profile data. Rental cancellation, pause, and resume remain separate from BUY orders.
- The removed profile response no longer supplies rental `Refund` history, and the redesigned Legacy Rentals view does not fetch those refund records. This remains an accessibility gap for historical rental deposit-refund status, not a D2C refund implementation.
- Invoice generation uses stored D2C line items, subtotal, discount, shipping, tax, and paid-total fields; it does not consult current product prices. Orders without D2C line items continue to use their stored legacy order description and amounts. Customer download requests require an existing invoice number and are ownership-scoped.
- Historical orders without a `userId` still use email matching as a compatibility fallback, and the existing profile API permits changing an account email without a separate verification step. If an account changes its email and that old address is later registered to another customer, an unlinked historical order could be exposed by the fallback. Orders with a nonempty `userId` do not use this fallback. Requiring verified email ownership or migrating legacy order ownership would remove this residual risk.
- No production database was contacted or changed.

## 4. Files changed for recovery

- `app/components/shop/shop.module.css` — make root token selector valid in a CSS Module.
- `app/layout.js` — apply the CSS Module token-scope class to `<html>`.
- `CLOSETRUSH_BUILD_RECOVERY_REPORT.md` — this report.

No dependency manifests or locks changed.

## 5. Build and lint results

- Targeted ESLint for the dashboard, profile/order/invoice APIs, invoice helper, and layout: **passed**.
- `npm run build` (default Turbopack): **passed twice**, including TypeScript checks and route generation. The build logs a Mongoose reserved-path warning and an existing dynamic-server-usage message while prerendering `/blog`; the command exits successfully.
- `npx next build --webpack`: **failed** in the existing Google font loader while parsing the external Plus Jakarta Sans response. This is not the configured default build path.
- `npm run dev`: invoked, but exited because another Next.js dev server was already running for this repository (PID reported as `17912`). That existing server served the dashboard and shop. It was not stopped or replaced.

## 6. Browser and visual checks

- The development server rendered `/shop`; the Quick Shop overlay rendered with computed background `rgb(248, 247, 242)` and the root `--s-ivory` token resolved to `#f8f7f2`.
- Storefront horizontal-overflow checks passed at 1440px and 390px viewport widths.
- The unauthenticated dashboard page rendered in development, but authenticated dashboard API calls could not be reliably served from the browser's mock route handlers. No customer data was accessed; authenticated order, rental, and invoice interactions are not claimed as browser-tested.
- No visual comparison baseline was supplied. No dashboard visual-regression pass is claimed.

## 7. Remaining blockers

1. The earlier Turbopack font-resolution failure did not recur, so its precise transient trigger could not be proven; the default build is verified successful.
2. The optional webpack build remains dependent on a Google Fonts response compatible with the installed Next font loader.
3. Historical rental deposit-refund records are no longer shown in the redesigned customer account.
4. Legacy orders without `userId` retain the email-reassignment authorization risk described above.
5. Authenticated dashboard browser tests require reliable mocked API routing or an isolated test database; neither was available in this run.
