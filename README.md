# SURYA

A storefront for seven Malaysian fragrance and aroma products, with no hosting bill and no backend server. Customers browse, order and pay by QR; every order is written to a Google Sheet by a Google Apps Script Web App. The seller verifies payment by hand.

**Live demo:** https://aarfanayub.github.io/surya/

![SURYA storefront](docs/screenshots/home.png)

## The problem

A small seller needs a shop that costs nothing to run, records every order without manual copying, and never exposes payment verification to the buyer. A static site handles the catalogue and cart, but cannot write into a private spreadsheet on its own. SURYA bridges that gap with one Apps Script endpoint and keeps every pricing decision on the server.

## How it fits together

```mermaid
flowchart LR
    A[Browser<br/>Vite + React] -->|POST JSON as text/plain| B[Apps Script Web App<br/>runs as sheet owner]
    B -->|validated row| C[(Orders<br/>13 columns)]
    B -->|reference ledger| D[(Audit<br/>hidden)]
    A -->|PNG receipt drawn in canvas| E[Buyer download]
    F[Buyer] -->|DuitNow QR in TNG eWallet| G[Seller]
    G -->|manual verification| C
```

The frontend ships no credentials. `VITE_SHEETS_WEBAPP_URL` is inlined at build time; it is a public write endpoint by design, and the script is the only component that can touch the sheet.

## What a customer can do

- Browse seven products at RM14.00 each, each identified by a hand-drawn monoline mark instead of stock photography.
- Add up to 99 units per product to a cart that survives reloads in `localStorage`.
- Choose **Delivery** (RM7 West Malaysia, RM10 East Malaysia) or **Self-pickup** (no address, no postage).
- Scan the DuitNow QR inside Touch 'n Go eWallet and confirm the order.
- Download a PNG receipt carrying a `SURYA-YYYYMMDD-XXXXX` reference, the items, postage and total.

![Checkout](docs/screenshots/checkout.png)

![Receipt](docs/screenshots/receipt.png)

## Why the order pipeline is the interesting part

A public write endpoint invites tampering, so the browser is treated as untrusted throughout:

- Products resolve against a seven-slug allow-list; unknown items are rejected.
- Unit price, postage, timestamp and status are computed server-side. A forged `shippingCost: 0` or an inflated total in the POST body has no effect.
- Names, phone numbers, emails and addresses are length-checked and stripped of control characters. `safeCell()` prefixes any value beginning with `=`, `+`, `-` or `@` so spreadsheet formulas cannot execute.
- A hidden `Audit` sheet records every reference. A replay is acknowledged without a second write.
- `CacheService` caps accepted orders at 30 per hour and `LockService` serialises writes.
- Every rejection returns the same generic JSON. No stack trace, sheet ID or server error reaches the caller.

The full threat model, sequence diagram and manual sheet-protection steps are in [SECURITY.md](./SECURITY.md).

## Run locally

```bash
npm install
cp .env.example .env      # optional; add the Apps Script URL when you have one
npm run dev               # http://localhost:5173
npm run test              # Vitest
npm run build             # type-check + production bundle in dist/
```

If the Apps Script URL is missing, checkout still completes and the order stays in a local retry queue. Nothing is sent anywhere until a URL is configured.

## Connect the sheet

1. Open your order spreadsheet → **Extensions → Apps Script**.
2. Replace the starter code with the whole of `google-apps-script/Code.gs` and save.
3. **Deploy → New deployment → Web app**. Execute as **Me**, give access to **Anyone**, deploy and authorise.
4. Put the `/exec` URL in `.env` as `VITE_SHEETS_WEBAPP_URL` for local use, and in the host's environment variable or GitHub secret for production.
5. Rebuild: Vite inlines the URL at build time.

Whenever `Code.gs` changes, create a **new Web App deployment/version**. An existing `/exec` URL keeps serving the old script until redeployed.

The script writes exactly thirteen columns, in order:

```
Timestamp | Reference | Name | Phone | Email | Address | Shipping Region |
Shipping Cost (MYR) | Items | Total Units | Total (MYR) | Payment Method | Status
```

`Total (MYR)` is the grand total including postage. Delivery rows carry the region label and RM7 or RM10; self-pickup rows carry `Self-pickup` and `0`. `Status` is `Pending verification` and stays seller-side — it never appears on a customer receipt.

## Deploy for free

**GitHub Pages** — `.github/workflows/deploy.yml` builds and deploys on every push to `main`. In the repo settings, set Pages source to **GitHub Actions**, make the repository public, and add the `VITE_SHEETS_WEBAPP_URL` secret. The workflow sets `VITE_BASE_PATH=/surya/` for a project page; change it to `/` only for a user/org root site.

**Cloudflare Pages** — connect the repo with build command `npm run build`, output directory `dist`, and the same environment variable. Leave `VITE_BASE_PATH` unset for a `*.pages.dev` site. `wrangler.toml` is included for CLI deploys via `npm run deploy`.

## Design and tests

Ivory `#FAF8F4`, ink `#1C1A17`, one terracotta accent `#B45B3E`. Serif display type, system sans body, monoline SVG marks, 44px minimum touch targets, and a reduced-motion override. No stock photography, no emoji, no animation library. The screen-by-screen specification is in [DESIGN.md](./DESIGN.md).

`npm run test` runs 11 unit tests covering catalogue integrity, price and quantity math, Malaysia-time reference generation, and delivery/pickup totals and payloads. The Apps Script endpoint was separately exercised with a stubbed harness covering forging, replay, rate limiting, injection and both fulfilment paths.

## Limitations

- The supplied QR is a **CIMB DuitNow personal QR** in the name AHMAD ARFAN BIN AYUB, not a Touch 'n Go merchant QR. DuitNow is Malaysia's interoperable QR standard, so it scans inside Touch 'n Go eWallet. Replace `public/images/payment-qr.png` with a merchant QR later if preferred; do not regenerate the supplied image.
- Payment verification is manual. The receipt deliberately says only "Thank you for your order." plus the WhatsApp follow-up notice.
- The Web App runs as the sheet owner with "Anyone" access because a static site cannot authenticate. It is an unauthenticated write endpoint; review incoming rows before fulfilment and protect the sheet tabs as described in [SECURITY.md](./SECURITY.md).
- The order pipe keeps the flow usable offline-ish: failed posts retry twice, then queue in `localStorage` and flush on the next page load.

## Licence

MIT. See [LICENSE](./LICENSE). The supplied payment QR image is a third-party asset and is excluded, as noted in the licence file.
