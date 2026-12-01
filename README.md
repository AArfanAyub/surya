# SURYA — Scents of stillness.

A static, free-to-host storefront for seven Malaysian heritage fragrance and aroma products.
Built with Vite + React + TypeScript + Tailwind CSS. Orders are written automatically to a
Google Sheet through a free Google Apps Script Web App; payment verification stays manual for
the seller. Customer receipts carry the warm **“Thank you for your order.”** line plus the
follow-up notice: **“WE WILL CONTACT YOU AT WHATSAPP WHEN ORDER IS CONFIRM AND FOLLOW UP.”**

The detailed visual and interaction specification is in [DESIGN.md](./DESIGN.md) — tokens,
brand marks, screen-by-screen anatomy, states, touch targets and accessibility rules.

## Quick start

```bash
npm install
cp .env.example .env      # optional for local dev; fill in the Apps Script URL when ready
npm run dev               # http://localhost:5173
npm run test              # unit tests (Vitest)
npm run build             # type-check + production build into dist/
npm run preview           # serve the built site locally
npm run deploy            # build + deploy to Cloudflare Pages via Wrangler
```

## One-time Google Sheet setup (required for automatic order logging)

The target spreadsheet is:
https://docs.google.com/spreadsheets/d/1vbiOXVqEWDoHjayWhVAuo50N5Aq08iSzvytdTY_zERo/edit?usp=sharing

1. Open the sheet → **Extensions → Apps Script**.
2. Delete the starter code and paste the entire contents of `google-apps-script/Code.gs`.
3. Click **Deploy → New deployment → Web app**.
4. Set **Execute as: Me** and **Who has access: Anyone**, then deploy and authorise.
5. Copy the `/exec` URL.
6. Paste it into `.env` as `VITE_SHEETS_WEBAPP_URL=https://script.google.com/macros/s/.../exec`
   for local development, and into the Cloudflare Pages environment variable of the same name.
7. Rebuild/redeploy so Vite inlines the URL at build time.
8. Whenever `Code.gs` changes (including the delivery/self-pickup update), create a **new Web App
   deployment/version** — the existing `/exec` URL keeps serving the old script until redeployed.
   Pasting new code without redeploying leaves the site and sheet out of sync.

For validation, deduplication, rate limiting and manual sheet-protection steps, see
[SECURITY.md](./SECURITY.md).

`Code.gs` writes exactly these thirteen columns in order:
`Timestamp | Reference | Name | Phone | Email | Address | Shipping Region | Shipping Cost (MYR) | Items | Total Units | Total (MYR) | Payment Method | Status`.
`Total (MYR)` is the grand total (items + postage); the item-only amount is shown on the receipt.
Delivery rows carry the region label and RM7/RM10; self-pickup rows carry `Self-pickup` and `0` in
those same two columns — the thirteen-column schema is unchanged. The status written is
`Pending verification`, for the seller only. It is never printed on the customer receipt or
success screen.

The browser posts JSON with `Content-Type: text/plain;charset=utf-8` (a simple request, so no
CORS preflight), retries twice, and queues orders in `localStorage` if all attempts fail. Queued
orders are retried automatically on the next page load. A missing URL shows a small owner setup
notice but never blocks checkout. No Google credentials exist in the frontend.

## Deploy to Cloudflare Pages (primary, free)

**Option A — Git integration (recommended)**

1. Push this repository to GitHub/GitLab.
2. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
3. Build settings: framework preset **Vite**, build command `npm run build`, output directory `dist`.
4. Add environment variable `VITE_SHEETS_WEBAPP_URL` = your `/exec` URL. Leave `VITE_BASE_PATH`
   unset (default `/`, correct for `*.pages.dev`).
5. Deploy.

**Option B — Wrangler CLI**

```bash
npm install
npx wrangler login
npm run deploy     # wrangler pages deploy dist
```

Set the same environment variable in the Cloudflare dashboard before building with Wrangler;
Vite inlines `VITE_*` values at build time. `wrangler.toml` sets `pages_build_output_dir = "dist"`.

## GitHub Pages fallback (secondary, free)

`.github/workflows/deploy.yml` builds and deploys on pushes to `main`. In the repository:

1. **Settings → Pages → Source: GitHub Actions** and make the repository public.
2. Add a repository secret `VITE_SHEETS_WEBAPP_URL` with the `/exec` URL.
3. The workflow sets `VITE_BASE_PATH=/surya/` for a project repo. Change it to `/` only if the
   repo is a user/org root site (`<username>.github.io`).

## Design and behaviour notes

- Ivory `#FAF8F4`, ink `#1C1A17`, single accent `#B45B3E`, hairline `#E5DFD6`; serif display and
  system sans; monoline SVG marks only, no stock photography or emoji.
- All item prices come from one constant in `src/data/products.ts` (RM14.00). Checkout offers a
  **Delivery / Self-pickup** choice. Delivery requires a delivery address and a region, with
  postage set in `src/lib/shipping.ts` and mirrored server-side in `Code.gs`: RM7 for West
  Malaysia (Semenanjung), RM10 for East Malaysia (Sabah & Sarawak). Self-pickup needs no address
  or region and costs RM0. The summary and receipt show fulfillment, items subtotal, postage and
  the grand total (equal to the subtotal for pickup).
- Cart persists in `localStorage`; quantity steppers are keyboard-operable and bounded 1–99.
- References are `SURYA-YYYYMMDD-XXXXX` using `crypto.getRandomValues` (5 chars from 36, over 60
  million combinations per day); the date stamp uses Malaysia time (UTC+8).
- Receipts are generated with native Canvas 2D and downloaded as PNG — no PDF library and no
  paid dependency. They include a thumbnail of the exact supplied QR image.
- Dependencies: React (MIT), Vite (MIT), Tailwind CSS (MIT), TypeScript (Apache-2.0), Vitest
  (MIT), Wrangler (MIT). No secret is committed; `.env` is gitignored.

## Known limitations / assumptions

- **QR brand mismatch:** the supplied QR is a **CIMB DuitNow personal QR** in the name
  **AHMAD ARFAN BIN AYUB**, not a dedicated Touch 'n Go merchant QR. DuitNow is Malaysia's
  interoperable national QR standard and can be scanned inside Touch 'n Go eWallet, so the flow
  works. Replace `public/images/payment-qr.png` with a TNG merchant QR later if preferred —
  do not regenerate the current image.
- Payment verification is manual. The receipt intentionally contains no status wording.
- The Apps Script Web App runs as the sheet owner; "Anyone" access is required for the static
  site to post. It is an unauthenticated write endpoint by design — keep the reference format
  and review incoming rows before fulfilment.
- Without a deployed Apps Script URL, orders still complete but remain on that device's queue
  until the URL is configured and the page is loaded again.
- The site is single-page with view state; `react-router-dom` was not needed.

## File map

```
DESIGN.md                        Detailed UI/UX design specification
index.html                       HTML entry with favicon and metadata
package.json                     Scripts and dependencies
vite.config.ts                   Vite + Vitest config; VITE_BASE_PATH support
tsconfig*.json                   TypeScript configurations
tailwind.config.js               Design tokens
postcss.config.js                Tailwind/Autoprefixer pipeline
wrangler.toml                    Cloudflare Pages output directory
.env.example                     Environment variable template
.github/workflows/deploy.yml     GitHub Pages fallback deployment
public/favicon.svg               Minimal sun mark favicon
public/images/payment-qr.png     Supplied DuitNow QR, copied byte-for-byte
src/main.tsx                     React entry point
src/App.tsx                      Storefront views and order placement
src/index.css                    Tailwind layers and base styles
src/vite-env.d.ts                Vite env typings
src/data/products.ts             Seven products and the single RM14.00 price
src/types.ts                     Shared domain types
src/lib/pricing.ts               Quantity, totals and MYR formatting
src/lib/shipping.ts              Postage regions, labels and costs (shared)
src/lib/reference.ts             Crypto-random order references
src/lib/sheet.ts                 Apps Script POST, retries and pending queue
src/lib/receipt.ts               Canvas receipt rendering and PNG download
src/hooks/useCart.ts             localStorage-backed cart
src/components/*.tsx             Brand, marks, cards, cart, checkout, payment, receipt, footer
google-apps-script/Code.gs       Sheet web-app bridge (doPost)
tests/*.test.ts                  Pricing and reference unit tests
```
