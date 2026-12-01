# SURYA — Security hardening of the order pipeline

**Scope.** The storefront is a free static Vite/React site; orders are posted straight from the
browser to a public Google Apps Script Web App (`Execute as: Me`, `Who has access: Anyone`)
that appends a row to the `Orders` tab of the SURYA sheet. Payment is verified manually by the
seller. Nothing in this design adds a paid service, a login step, or a secret to the frontend.

**Assumptions (documented, not asked):**
- The seven catalogue products and the single price `RM14` are stable; both are mirrored as a
  server-side allow-list in `Code.gs`.
- Postage is RM7 for West Malaysia (Semenanjung) and RM10 for East Malaysia
  (Sabah & Sarawak); the server mirrors these as its own allow-list.
- Self-pickup is an explicit alternative to delivery: no address, no region and zero postage.
  The thirteen-column sheet schema does not change; pickup rows carry `Self-pickup` and `0`.
- The storefront's `items` format is exactly `"<name> x<qty>; <name> x<qty>"` (produced in
  `src/App.tsx`), so it can be parsed strictly for legacy queued orders.
- The owner will paste the new `Code.gs` into the Apps Script editor and redeploy manually;
  the read-only Drive connector cannot change sheet sharing or protection.
- `doGet` and `doPost` response shapes must stay byte-compatible with what the current frontend
  checks (`ok === true`, and `reference` on success).

---

## 1. Threat model — what a public Apps Script endpoint can and cannot stop

| # | Threat | Impact | Mitigation in this design | Residual risk |
|---|--------|--------|---------------------------|---------------|
| T1 | Stranger discovers the public `/exec` URL and POSTs fake orders | Polluted order list, wasted seller time | Strict server-side validation of every field; allow-listed products; global rate limit; server-owned timestamp and status | **Cannot be eliminated.** With "Anyone" access there is no caller identity. An attacker can craft a fully valid-looking order. Rate limiting caps the *rate*, not the ability. |
| T2 | Anyone with the sheet link manually edits or deletes rows | Loss/alteration of the sales record | Owner-only sharing + sheet protection on `Orders` and `Audit` (manual steps in §3) | Protection stops *other editors*; it does not stop the owner's own account if compromised, and it does not stop writes made *through* the script (that is T1). |
| T3 | Formula injection: a name/email/phone beginning with `= + - @` | Sheet formula executes on open/export; data exfiltration or cell corruption | `safeCell()` prefixes a `'` to any value with a dangerous leading char and strips control characters. `Items` is regenerated from the allow-list, so attacker text never reaches that column at all | CSV export of a sanitised cell may show the leading apostrophe; harmless. |
| T4 | Replay of the same reference | Duplicate rows / double counting | Hidden `Audit` sheet is the durable ledger; duplicate reference is detected under `LockService` and returns an idempotent ack with **no new row** | Only exact replays are blocked; an attacker can mint unlimited fresh references. |
| T5 | Client inflates `totalMYR`/`totalUnits`, invents products, sets its own postage, or claims pickup to dodge delivery fees | Fake totals, bogus items in the ledger | Server **ignores** client `totalMYR`, `itemsSubtotal`, `totalUnits`, `shippingCost`, `shippingLabel`, `status`, `timestamp` and per-line prices. `fulfillment` is allow-listed (`delivery`/`pickup`); pickup discards client address/region and writes cost 0, delivery recomputes `14 × units + RM7/RM10` from validated catalog entries and a region allow-list | None for the ledger. A pickup order is genuinely collected by the buyer; payment verification remains manual. |
| T6 | Flood of requests (DoS / quota exhaustion) | Legitimate orders delayed; Apps Script quotas consumed | Body-size cap, cheap validation before any sheet access, global fixed-window counter in `CacheService` (30 accepted orders/hour), all under lock | Global, not per-client: a flood can still block real customers. Apps Script does not expose a reliable client IP. |
| T7 | Developer adds an "API secret" or signed token to the React bundle | False sense of security; secret is public | **No frontend secret exists by design** — see §4 | Anyone who loads the site can read and replay any value shipped in the bundle. |
| T8 | Client backdates `timestamp` or sets `Status = Paid` | Misleading ledger | Server writes `new Date().toISOString()` and the fixed status `Pending verification`; client values are discarded | None. |

---

## 2. Exact server-side design (`google-apps-script/Code.gs`)

### 2.1 Constants and allow-list (server-side source of truth)

```js
var SHEET_NAME = 'Orders';
var AUDIT_SHEET_NAME = 'Audit';            // hidden; durable dedup ledger
var UNIT_PRICE_MYR = 14;                   // mirrors src/data/products.ts
var PAYMENT_METHOD = "Touch 'n Go eWallet (DuitNow QR)";
var FIXED_STATUS = 'Pending verification';

var MAX_BODY_BYTES = 8192;
var MAX_LINES = 7;                         // seven catalogue products
var MIN_QTY = 1, MAX_QTY_PER_LINE = 99;    // matches frontend QuantityStepper
var NAME_MAX = 80, PHONE_MAX = 16, EMAIL_MAX = 120;
var ADDRESS_MIN = 10, ADDRESS_MAX = 300;
var SHIPPING = {
  west: { label: 'West Malaysia (Semenanjung)', cost: 7 },
  east: { label: 'East Malaysia (Sabah & Sarawak)', cost: 10 }
};
var LEGACY_SHIPPING_LABEL = 'Legacy (no postage)';
var PICKUP_LABEL = 'Self-pickup';

var REF_RE   = /^SURYA-(\d{8})-([A-Z0-9]{5})$/;
var PHONE_RE = /^(?:\+60|0)1\d[\s-]?\d{3}[\s-]?\d{4}$/;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var CTRL_RE  = /[\u0000-\u001F\u007F-\u009F]/;   // includes \t \r \n

// slug -> canonical display name. Only these may be ordered.
var CATALOG = {
  'kasturi-raudah':      'Kasturi Raudah',
  'kasturi-gaharu':      'Kasturi Gaharu',
  'kasturi-putih':       'Kasturi Putih',
  'kasturi-hitam':       'Kasturi Hitam',
  'kasturi-kijang':      'Kasturi Kijang',
  'aroma-terapi-bidara': 'Aroma Terapi Bidara',
  'aroma-stick-bidara':  'Aroma Stick Bidara (Inhaler)'
};

var RATE_WINDOW_MS = 60 * 60 * 1000;       // 1 hour, fixed window
var RATE_MAX_ACCEPTED = 30;                // accepted orders per window, GLOBAL
```

`HEADERS` is exactly thirteen columns — Timestamp | Reference | Name | Phone |
Email | Address | Shipping Region | Shipping Cost (MYR) | Items | Total Units |
Total (MYR) | Payment Method | Status — and `doGet()` returns exactly
`{"ok":true,"service":"SURYA order log","columns":13}`.

**Server-owned fulfillment and shipping.** The browser sends a `fulfillment` code plus, for
delivery only, a `shippingRegion` and delivery address. The script allow-lists `fulfillment`,
looks up RM7 / RM10 and the display label in its own `SHIPPING` table, and ignores any client
`shippingCost` or `shippingLabel` in **both** modes. Pickup discards client address/region and
forces `address = ''`, `shippingRegion = 'pickup'`, `shippingLabel = 'Self-pickup'`,
`shippingCost = 0`; delivery validates the region and address strictly. The grand total is
always `14 × units + serverShippingCost`. A missing `fulfillment` defaults to `delivery` so
pre-pickup payloads stay valid; any other explicit value is rejected generically. The oldest
queued orders with neither `fulfillment` nor `shippingRegion` keep their legacy zero postage and
`Legacy (no postage)` label; an explicit `delivery` with no region is rejected (no free postage).

### 2.2 Payload contract

Accepted request body is the `SheetOrderPayload` with `fulfillment: 'delivery' | 'pickup'`;
older queued payloads may omit it and are treated as delivery. A pickup payload simply omits
address and region (the server discards them even if present):

```json
{
  "timestamp": "…", "reference": "SURYA-20261201-A1B2C", "name": "…",
  "phone": "…", "email": "…", "fulfillment": "delivery",
  "address": "12 Jalan Mawar, 50000 Kuala Lumpur",
  "shippingRegion": "west", "shippingLabel": "…", "shippingCost": 7,
  "items": "Kasturi Raudah x2; …",
  "totalUnits": 2, "totalMYR": 35, "paymentMethod": "…", "status": "…",
  "lines": [ { "slug": "kasturi-raudah", "name": "Kasturi Raudah", "quantity": 2 } ]
}
```

- **Preferred path:** `lines` present and valid → build items from `slug` only.
- **Legacy path:** `lines` absent (orders already queued in `localStorage` from the old build) →
  parse the `items` string with `/^(.+) x(\d{1,2})$/` after splitting on `'; '`; each parsed name
  must be an exact canonical name in `CATALOG`. This preserves the customer journey with zero
  lost orders.
- `lines` present but malformed → reject (do **not** silently fall back).
- The client's `name`, `unitPrice`, `lineTotal`, `totalUnits`, `itemsSubtotal`, `totalMYR`,
  `shippingCost`, `shippingLabel`, `status` and `timestamp` inside `lines`/top level are never
  trusted for pricing; `fulfillment` selects the mode and only a valid `shippingRegion` selects
  the server's delivery postage entry. Client address/region are ignored entirely on pickup.

### 2.3 Validation pipeline (order matters — cheap checks first)

1. Reject missing body, `contents.length > MAX_BODY_BYTES`, invalid JSON, or parsed value that is
   not a plain object.
2. `reference`: must match `REF_RE`; the `YYYYMMDD` part must be a calendar-valid month/day. Do
   **not** enforce a tight date window — queued orders may be retried days later.
3. `name`: string, trimmed, length 2–80, no control characters.
4. `phone`: string, trimmed, length ≤16, `PHONE_RE`, no control characters (`\s` in the regex
   would otherwise allow tabs/newlines).
5. `email`: string, trimmed, length ≤120, `EMAIL_RE`, no control characters.
6. `fulfillment`: only `delivery` or `pickup`; missing defaults to `delivery` (legacy queued
   payloads), any other explicit value is rejected. For `pickup`, set address `''`, region
   `'pickup'`, label `Self-pickup`, cost 0 — no address validation, client values discarded.
   For `delivery`, `shippingRegion` must be exactly `west` or `east` and `address` must be a
   string of 10–300 trimmed characters with no control characters. Payloads with neither
   field are the oldest legacy orders: zero postage, `Legacy (no postage)`, no address check.
7. `paymentMethod`: must equal `PAYMENT_METHOD` exactly (if absent on a legacy payload, accept
   and substitute the constant).
8. Resolve items via §2.2; enforce 1–7 lines, no duplicate slugs, qty integer 1–99.
   Recompute `itemsSubtotal = UNIT_PRICE_MYR * units` and the grand total
   `totalMYR = itemsSubtotal + serverShippingCost`. Rebuild the canonical `items` string from
   allow-listed names, so no attacker-supplied text reaches that cell.
9. Only after all of the above passes: acquire the script lock.

### 2.4 Formula-injection sanitisation

```js
function safeCell(value) {
  var s = String(value === null || value === undefined ? '' : value);
  s = s.replace(CTRL_RE, ' ');          // belt-and-braces; validation already rejects these
  if (/^[=+\-@]/.test(s)) s = "'" + s;  // force text, never a formula
  return s;
}
```

Apply `safeCell()` to `name`, `phone`, `email`, `address`, the server-generated shipping label,
the canonical `items` string and `paymentMethod` before `appendRow`. Numbers (`shippingCost`,
`units`, `totalMYR`) are written as real numbers, not strings.

### 2.5 Duplicate check, rate limit, and atomic-ish write

All three happen **inside** `LockService.getScriptLock().waitLock(15000)` with `releaseLock()` in
`finally` (keep the existing lock pattern):

1. **Dedup:** read `Audit` column B from row 2 down into a `Set`. If the reference is present,
   return `{ok:true, reference: ref}` — an idempotent ack that writes nothing. This deliberately
   stops the frontend retry loop and neutralises replay without a confusing failure.
2. **Rate limit:** `key = 'surya.accepted.' + Math.floor(Date.now() / RATE_WINDOW_MS)`;
   `count = Number(CacheService.getScriptCache().get(key)) || 0`; if `count >= RATE_MAX_ACCEPTED`,
   reject with the generic error. The cache is script-scoped, so the counter is global across all
   visitors — the only option without client identity.
3. **Write `Orders` (13 columns):** `[serverNowIso, ref, safe(name), safe(phone), safe(email),
   safe(address), safe(shippingLabel), shippingCost, itemsCanonical, units, totalMYR,
   PAYMENT_METHOD, FIXED_STATUS]`. Pickup occupies the same columns with `''`, `Self-pickup` and
   `0`; the sheet schema never changes.
4. **Write `Audit`:** `[serverNowIso, ref, units, totalMYR]` into columns A–D. This is the durable
   dedup ledger; even if the cache is flushed, replay protection survives.
5. **Increment:** `CacheService.getScriptCache().put(key, count + 1, 3600)`.
6. **Return:** `{ok:true, reference: ref}`.

Use `getOrCreateSheet()` and `ensureHeaders()` as today (extend them to create `Audit` with its
four headers). Generic rejection body for **every** failure path:
`{"ok":false,"error":"Order could not be accepted."}` — never echo `error.message`, client input,
sheet IDs, or stack traces.

### 2.6 Call flow

```mermaid
sequenceDiagram
    participant C as Customer browser
    participant G as Apps Script doPost
    participant L as LockService
    participant A as Audit sheet
    participant O as Orders sheet
    participant K as CacheService

    C->>G: POST text/plain JSON (payload + optional lines)
    G->>G: Cap body size, parse JSON, validate reference/customer/payment
    G->>G: Resolve items from allow-list, recompute units, postage & grand total, safeCell()
    G->>L: waitLock(15000)
    L-->>G: acquired
    G->>A: Read used references (column B)
    alt reference already seen
        G-->>C: {ok:true, reference} — idempotent, no row written
    else new reference
        G->>K: get(global window counter)
        alt count >= 30
            G-->>C: {ok:false, error:"Order could not be accepted."}
        else under limit
            G->>O: appendRow(13 sanitised columns, server timestamp/status)
            G->>A: appendRow(reference ledger row)
            G->>K: put(count+1, 3600s)
            G-->>C: {ok:true, reference}
        end
    end
    G->>L: releaseLock() in finally
```

---

## 3. Manual sheet protection — exact click-by-click steps for the owner

These **must** be done by the owner in a browser while signed in. The Drive connector is read-only
and cannot do any of them.

1. **Open the sheet.** Go to
   `https://docs.google.com/spreadsheets/d/1vbiOXVqEWDoHjayWhVAuo50N5Aq08iSzvytdTY_zERo/edit`
   signed in as the owner.
2. **Restrict sharing.**
   - Click **Share** (top right).
   - Under **General access**, change **Anyone with the link** → **Restricted**.
   - Under **People with access**, remove every account except the owner; if a collaborator must
     stay, change their role to **Viewer**.
   - Click **Done**.
   - Verify: copy the URL, open it in an incognito/private window → Google must ask you to sign in
     and must not display the sheet.
3. **Create the Audit tab** (if absent): click **+** at bottom-left → rename the new tab to
   `Audit` → enter `Timestamp | Reference | Units | Total (MYR)` in cells A1:D1. (The script also
   creates it, but creating it now lets you protect and hide it.)
4. **Protect `Orders`.** Right-click the **Orders** tab → **Protect sheet** → set
   **Editors: Only you** (or explicitly select just the owner's account) → click **Save**.
   Confirm a **lock icon** appears on the tab.
5. **Protect `Audit`.** Right-click the **Audit** tab → **Protect sheet** → **Only you** →
   **Save**. Confirm the lock icon.
6. **Hide `Audit`.** Right-click the **Audit** tab → **Hide sheet**. The `Orders` tab remains
   visible. To change its protection later: **View → Hidden sheets → Audit** to unhide.
7. **Verify protection.** Open the sheet in a second browser profile signed in as a non-owner with
   Viewer access: click an `Orders` cell and try to type → you must see a "protected" message and
   the cell must not change. Confirm the Audit tab is not visible and both tabs show the lock icon.
   Confirm the owner can still edit — the script runs as "Me" and needs this.
8. **Verify the Web App deployment.** **Extensions → Apps Script → Deploy → Manage deployments**
   → confirm **Execute as: Me** and **Who has access: Anyone**. This is intentional: it is what lets
   customers POST. Sheet protection does **not** block the script because it runs as the owner.
9. **If the `/exec` URL leaks:** **Deploy → New deployment** (this yields a new URL) → remove the
   old deployment → set `VITE_SHEETS_WEBAPP_URL` to the new URL → rebuild and redeploy the site.

---

## 4. Residual risks that remain (and why)

- **No caller authentication.** "Anyone" access means the `/exec` URL is the only thing needed to
  POST. Any stranger who finds it can submit orders that pass every check. Validation enforces
  *shape*, not *identity*. Eliminating this requires user authentication (Google Sign-In, magic
  link) which changes the customer journey, or a paid CAPTCHA service — both explicitly out of
  scope here.
- **Frontend secrets are useless.** Vite inlines `VITE_*` values into a public JS bundle that
  anyone can read in DevTools or fetch directly. A hard-coded token/HMAC key/shared secret would be
  visible to every attacker and replayable with `curl`, so it adds no security at all. CORS rules
  and `Referer`/`Origin` checks do not help either: non-browser clients ignore CORS and can spoof
  those headers. This design therefore ships **no** secret.
- **Rate limiting is global and coarse.** Apps Script's Web App event does not give a reliable
  client IP, so the 30/hour cap applies to all customers combined. A flood can delay genuine
  orders; this is the accepted trade-off for protecting the ledger. Tune `RATE_MAX_ACCEPTED` to
  the shop's real volume.
- **The Audit ledger and the rate-limit counter live in different places.** The hidden sheet is
  durable; the cache may be flushed by Google. Flushing only weakens throttling, never replay
  protection.
- **No true transactions.** Apps Script offers no multi-range transaction. A failure between the
  `Orders` and `Audit` appends can leave one orphan row; the owner should reconcile monthly. This
  does not create a tamper vector, because an attacker cannot choose to trigger it.
- **Payment is still unverified.** A spammer can submit without paying. The `Status` column stays
  `Pending verification` and the seller must confirm the DuitNow QR payment manually, exactly as
  before.
- **Protection is not backup.** Sheet protection stops edits/deletes by other editors; it does not
  stop the owner's own account being misused, nor accidental deletion by the owner. Periodic
  exports of the sheet remain advisable.

---

## 5. Implementation checklist (engineer)

| # | File | Change | Notes |
|---|------|--------|-------|
| 1 | `google-apps-script/Code.gs` | Replace with the hardened script from §2 | Keep `doGet` response exactly `{"ok":true,"service":"SURYA order log","columns":13}` and `doPost` success exactly `{ok:true,reference}`. Keep `LockService`, the 13 columns and the allow-listed `fulfillment` mode (pickup = zero postage). |
| 2 | `src/types.ts` | Add optional `lines?: Array<{ slug: string; name: string; quantity: number }>` to `SheetOrderPayload` | Additive only; existing fields unchanged. |
| 3 | `src/lib/sheet.ts` | In `buildSheetPayload()`, include `lines: order.lines.map(({slug,name,quantity}) => ({slug,name,quantity}))` | No other logic changes; `App.tsx` already carries `order.lines`. Legacy queued payloads without `lines` still work via the server fallback. |
| 4 | `SECURITY.md` | This document | Owner performs §3 manually; nothing to code. |
| 5 | `README.md` *(optional)* | Add one line linking to `SECURITY.md` in the Google Sheet setup section | No functional change. |

**Keep stable:** the `Thank you for your order.` wording on the receipt, the `doGet`/`doPost`
response shapes, all `VITE_*` variables, `package.json`, and the thirteen sheet columns.

**Deployment order:** merge code → owner pastes `Code.gs` into Apps Script and creates a new
deployment/version → owner completes §3 → rebuild/redeploy the static site with the updated
`buildSheetPayload` → smoke-test one real delivery order and one self-pickup order, confirming
exactly one row each in `Orders` and `Audit`. **A new Web App deployment/version is mandatory:**
pasting new code without redeploying leaves the old script live at the same `/exec` URL, so new
pickup payloads would be rejected or logged without the server-owned fulfillment rules.

**Compatibility concern to watch:** the current frontend queues any `{ok:false}` response and
retries it on future page loads. During a rate-limit flood, a genuine customer's order will be
queued rather than rejected outright — the receipt is still shown, so the journey is intact, but
the row appears only after the window resets. This is intentional and should be verified by QA.
