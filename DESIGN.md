# SURYA — UI/UX Design Specification

This document is the authoritative visual and interaction specification for the SURYA
storefront. It describes the exact tokens, marks, screen anatomy, states and accessibility
rules implemented in `src/`, and explains the layout patterns borrowed from the Mobbin
references in the product brief.

## 1. Design intent

SURYA sells quiet, everyday Malaysian fragrance objects. The interface should feel like a
calm shelf in a small studio: ivory paper, ink type, one warm terracotta accent, generous
empty space and thin rules. Nothing flashes, nothing shouts, nothing decorates for its own
sake. The customer should be able to browse, add, pay and download a receipt with minimal
thinking.

Three principles govern every screen:

1. **Restraint over decoration** — one accent, no gradients, no shadows, near-zero radii.
2. **Reading rhythm over density** — generous vertical spacing; one idea per block.
3. **Clarity over persuasion** — sensory, modest scent language; no invented reviews, no
   stock photography, no unproven benefit claims.

## 2. Visual identity

### 2.1 Exact colour tokens

| Token | Hex | Role |
| --- | --- | --- |
| Ivory | `#FAF8F4` | Page background and header wash |
| Ink | `#1C1A17` | Primary text, wordmark, primary button fill |
| Accent | `#B45B3E` | The single accent: sun mark, product marks, active indicators, primary commerce buttons, receipt closing line |
| Hairline | `#E5DFD6` | All 1px borders, dividers and table rules |
| White | `#FFFFFF` | Product cards, drawer, checkout summary, receipt paper |
| Muted | `#6F6860` | Secondary text, labels, metadata (ink at reduced emphasis) |

Measured WCAG contrast ratios: ink on ivory **16.37:1**; muted on ivory **5.18:1**; white
on accent **4.66:1**; accent on ivory **4.39:1**. Because accent-on-ivory is just below the
4.5:1 threshold for small text, small accent text appears **only on white surfaces** (where
it measures 4.66:1). On ivory, small text uses ink or muted; accent is reserved there for
large display text and non-text indicators such as rules, borders and the cart badge.

### 2.2 Typography

- **Display:** serif, web-safe stack `"Iowan Old Style", "Palatino Linotype", Georgia, serif`.
  Examples of the intended character: *Iowan Old Style*, *Palatino*, *Georgia*, or the
  openly licensed *Cormorant Garamond* / *EB Garamond* (SIL Open Font License) if a web font
  is added later.
- **Body:** clean humanist sans stack `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
  sans-serif`. If a web font is adopted, *Inter* or *Source Sans 3* (both SIL Open Font
  License) are suitable.
- No web font is downloaded in the default build: the stacks above are web-safe, keep the
  site fast and avoid licence obligations. Any future web font must be openly licensed
  (SIL OFL, Apache-2.0 or MIT) and its licence noted in the README.
- Type scale: hero 36–60px serif; section headings 24–30px serif; card titles 20px serif;
  body 14–16px sans; labels/eyebrows 10–12px uppercase with 0.14–0.3em tracking; prices
  shown in tabular numerals.

### 2.3 Spacing, width and surfaces

- **4px spacing scale:** all padding, margins and gaps use Tailwind's default increments
  (`1 = 4px`, `2 = 8px`, `3 = 12px`, `4 = 16px`, `6 = 24px`, `8 = 32px`, `10 = 40px`,
  `12 = 48px`, `16 = 64px`). Micro-typography such as `11px` label size is the only exception.
- **Max content width:** `1200px` (`maxWidth.shell` in `tailwind.config.js`), centred with
  20px side gutters on phones and 32px from `sm` upward.
- **Borders:** exactly `1px solid #E5DFD6` on cards, inputs, panels and dividers. No 2px
  decorative frames; the only 2px rules are semantic accent markers (hero/detail eyebrows,
  inline validation messages, the owner setup notice) and the keyboard focus outline.
- **Radii:** near-zero (`rounded-sm`, 2px). The sun mark and QR thumbnails are naturally
  circular/square; no pill-shaped cards or buttons.
- **No gradients and no box shadows.** Hover and depth are expressed with border colour
  changes, a 1px accent rule, underline or text colour — never elevation.

## 3. Brand mark rationale

**Wordmark + sun mark.** SURYA means sun. The mark is one thin circle above one horizon
line — two strokes, one colour — paired with the letter-spaced serif wordmark `SURYA`. It
is geometric rather than illustrative, so it stays legible at 26px in the header and scales
cleanly to the receipt and the 64px favicon. The same two-stroke mark is reused in
`public/favicon.svg` and drawn natively on the Canvas receipt, keeping brand consistency
across screen and print.

**Seven product marks.** Each product has a bespoke monoline SVG mark in `ProductMark.tsx`,
one colour (`currentColor`), no raster art and no emoji. Each motif is a single graphic idea
built from at most three stroke groups, drawn in a `0 0 48 48` viewBox with 1.5px strokes so
it reads at 32px and larger:

| Product | Motif | Stroke budget |
| --- | --- | --- |
| Kasturi Raudah | Five-petal rosette | One repeated petal path |
| Kasturi Gaharu | Two stacked wood-grain arcs | Two curves |
| Kasturi Putih | Thin circle with one inner dot | One circle + one dot |
| Kasturi Hitam | Rounded square with negative-space crescent | One masked fill |
| Kasturi Kijang | Two short antler curves | Two curves |
| Aroma Terapi Bidara | Leaf outline with one central vein | Two paths |
| Aroma Stick Bidara | Vertical capsule with tiny leaf mark | Two paths |

Marks use ink or accent as a flat colour; there are no fills other than the single
negative-space mask in Kasturi Hitam.

## 4. Layout anatomy, screen by screen

### 4.1 Header (all screens)

`h-16` (64px), sticky at the top with an ivory/95 wash and a 1px hairline bottom border.
Left: the SURYA mark (26px sun + wordmark) as a button returning home. Right: a bordered
`Cart` button with a small terracotta count badge showing total units. Both controls have
at least 44px hit height and visible focus rings. No navigation clutter, search or icons.

### 4.2 Home / hero

Full-width centred block with `pt-20 sm:pt-28` and `pb-16 sm:pb-24`: the full BrandMark,
then `Scents of stillness.` as the single serif headline, one short supporting sentence,
one price line, and **one CTA** — `Explore the collection` — which scrolls to the catalogue.
No carousels, badges or secondary calls to action.

### 4.3 Catalogue grid

Section labelled `The collection` (visually hidden heading for screen readers). Grid is
**1 column below 640px, 2 columns at `sm` (≥640px), 3 columns at `lg` (≥1024px)** with a
20px gap. Every card is a white, 1px-hairline rectangle with 24px padding.

### 4.4 Product card

Top-to-bottom: 64px product mark on a 112px whitespace zone; 20px serif product name;
10px uppercase scent family; 14px `RM14.00` price; a 1px top divider; a compact 44px
quantity stepper (min 1, max 99); and a full-width `Add to cart` button. The mark and name
are inside a button that opens the detail view. Adding changes the button label to `Added`
for 1.8 seconds and increments the header badge.

### 4.5 Product detail

Back link, then a two-column layout at `md` (≥768px): left is a large white mark panel;
right holds the scent-family eyebrow, serif name, the full researched description, price,
a 44px stepper and `Add to cart`, which opens the cart drawer. Below `md` the panels stack.
No stock photos and no review widgets.

### 4.6 Cart drawer

Slides in from the right (`max-w-md`, full height on mobile) over a 30%-ink scrim; no drop
shadow. Header has `Your cart` and a close button; body lists each product with unit price,
a compact stepper, line total and `Remove`; footer shows unit count, subtotal, `Total (MYR)`
and a full-width `Checkout` button. The empty state is a centred `Your cart is empty.` with
`Choose a scent to begin.` The drawer traps initial focus on Close, closes on Escape or
scrim click, and restores body scroll on unmount.

### 4.7 Checkout

A single form in **two columns at `lg`**: left (`minmax(0,1fr)`) holds `Back to scents`,
the page title, the validated fields (Full name, Phone number, Gmail/Email address) and a clearly
visible two-option segmented **Delivery / Self-pickup** radio control (44px targets, default
`Delivery`). Delivery reveals the required Delivery address and Shipping region fields;
Self-pickup hides both entirely, skips their validation and shows `Collect from seller — no
postage`. An editable order list with steppers, line totals and Remove follows. Right column
(360px) is a white, hairline-bordered **sticky summary** (`lg:sticky lg:top-6`) showing units,
subtotal (items), fulfillment, postage (`RM7` West / `RM10` East / `RM0` pickup), `Total (MYR)`
as the grand total in 24px serif, the payment panel and the `Confirm order` button. On mobile the
summary stacks below the form.

### 4.8 Payment panel

Inside the summary: `Payment` heading, the exact label `Pay with Touch 'n Go eWallet — scan
this DuitNow QR.`, the supplied QR image at 176×176px on white, a 1px border and 8px padding,
the DuitNow interoperability note, and a three-step ordered list (open TNG eWallet → scan →
pay the formatted total). A checkbox `I have completed the payment` gates the Confirm
button. If the image fails to load, an inline owner setup message replaces it.

### 4.9 Success screen

Centred, narrow (`max-w-2xl`) and quiet: `Your order` eyebrow, `Keep this reference.`
headline, one sentence about the downloadable receipt, then a white hairline panel with
reference, Malaysia-local date/time, name, email, phone, a fulfillment line (`Self-pickup` or the
delivery region label), the delivery address or `Collect from seller — no postage`, items
subtotal, postage (`RM0` for pickup), grand total, the uppercase WhatsApp follow-up notice,
`Thank you for your order.`, `Download receipt` and `Continue shopping`. There is deliberately
**no status wording**: seller verification never appears here or on the receipt. The PNG receipt
carries the SURYA mark, reference, customer details, fulfillment line, collection/delivery
address, item table, subtotal, postage, grand total, payment method, a QR thumbnail, the same
uppercase WhatsApp notice and the closing line `Thank you for your order.`

### 4.10 Footer

Hairline top border, small mark, one sentence describing SURYA as a small Malaysian
fragrance studio, the `Scents of stillness.` sign-off, and — only when the sheet endpoint is
missing — a discreet owner setup notice. No address and no social links are invented.

## 5. Interaction and feedback states

| State | Treatment |
| --- | --- |
| Default | Ink text on ivory/white; 1px hairline borders; no elevation |
| Hover | Border or text transitions to accent over 150ms; primary buttons lighten to accent (cart/checkbox) or darken to accent (ink buttons); no shadows |
| Focus | 2px accent outline with 2px offset on every keyboard-focusable control (`:focus-visible`) |
| Active | Primary buttons darken on `:active`; stepper buttons use an accent text press state |
| Disabled | 40% opacity and `not-allowed` cursor — used for out-of-bound steppers, empty-cart Checkout and in-flight Confirm |
| Error | Inline `role="alert"` text beside the field; hairline border changes to accent; invalid fields expose `aria-invalid` and `aria-describedby` |
| Success | `Added` label on product buttons for 1.8s; a calm reference screen after Confirm |
| Empty | Dedicated cart empty state; empty cart disables Checkout |
| Loading | `Placing order…` on Confirm and `Preparing receipt…` on Download; both disabled while busy |

Additional rules:

- **Add-to-cart feedback:** header badge count updates immediately; card button switches to
  `Added` for 1.8s; detail view opens the drawer so the item is visible.
- **Inline validation:** name ≥2 characters; Malaysian mobile patterns such as
  `012-345 6789` or `+60123456789`; valid email format; payment confirmation required.
  Errors clear as the customer corrects each field.
- **Double-submit lock:** a ref guard plus disabled button state prevents two orders from a
  rapid double click; a server-side sheet failure still never reverses a completed order.
- **Touch targets:** every button, checkbox row, link control and stepper key is at least
  44×44px; inputs are at least 44px tall.
- **Motion:** transitions run 150ms with an ease curve (within the specified 150–200ms band).
  A `prefers-reduced-motion: reduce` media query reduces all transition and animation
  durations to near zero and disables smooth scrolling.

## 6. UX rules and accessibility

- Calm rhythm: one idea per block, 48–96px between major sections, 24px inside cards.
- Wording stays sensory and modest (`traditionally used`, `inspired by`, `often enjoyed for`);
  spiritual or health associations are never presented as proven fact.
- No invented reviews, no stock photography, no fake address or social links.
- Minimal cognitive load: one price, one stepper, one primary action per product card.
- Semantic HTML (`header`, `main`, `section`, `aside`, `footer`, labelled lists), a visually
  hidden section heading for the grid, and `aria-modal` dialog semantics for the cart.
- Alt text on the QR identifies the actual CIMB DuitNow payee and TNG scannability; decorative
  SVGs are `aria-hidden`. Buttons and steppers carry descriptive `aria-label`s.
- Keyboard operation: Tab/Shift+Tab through all controls, Enter/Space to activate, Escape to
  close the drawer; no mouse-only interactions.
- WCAG AA contrast with the token ratios listed in §2.1; never place small accent text on
  ivory, and never rely on colour alone to convey an error.

## 7. Rationale — borrowed Mobbin patterns

- **Apple Shop grid / Hers grid:** large white cards on an ivory field, tiny uppercase
  labels, sparse two/three-column rhythm and one clear action per card → §4.3–4.4.
- **HelloFresh product cards:** quantity stepper directly on the card with instant `Added`
  feedback → §4.4 and §5.
- **lululemon / Shop checkout:** cart on the left, sticky order summary on the right,
  one-page numbered payment flow that collapses below the form on mobile → §4.6–4.8.
- **ZARA confirmation:** restrained thank-you/order-number screen with a quiet reference
  rather than a celebratory success page → §4.9.

These are pattern inspirations only; no pixels, copy or copyrighted screen content were
copied.

## 8. Acceptance check

- [x] Exact tokens (#FAF8F4 / #1C1A17 / #B45B3E / #E5DFD6), serif+sans pairing, 4px scale,
      1200px shell, 1px hairlines, near-zero radii, no gradients or shadows.
- [x] Brand mark + seven monoline marks reused across header, receipt and favicon.
- [x] Screen anatomy documented for header, hero CTA, grid, card, detail, drawer, checkout,
      payment panel, success and footer; implemented in `src/`.
- [x] States, 44px targets, 150ms transitions, reduced-motion, inline validation, double-submit
      lock and AA contrast documented and implemented.
- [x] Receipt and success screen contain no seller-verification status wording.
