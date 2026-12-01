import type { Order, SheetOrderPayload } from '../types';

/** Apps Script Web App URL injected at build time; empty when not yet configured. */
export const SHEETS_WEBAPP_URL = (import.meta.env.VITE_SHEETS_WEBAPP_URL ?? '').trim();

const QUEUE_KEY = 'surya.pendingOrders.v1';
const MAX_ATTEMPTS = 3; // first attempt + two retries
const RETRY_BASE_MS = 250;

// React StrictMode runs mount effects twice in development; guard against
// posting the same queued order twice.
let pendingFlushStarted = false;

export interface SheetPostResult {
  ok: boolean;
  queued: boolean;
  error?: string;
}

/** True when the site owner has configured the Apps Script Web App URL. */
export function isSheetConfigured(): boolean {
  return /^https:\/\/script\.google\.com\/.*\/exec(?:[/?#].*)?$/.test(SHEETS_WEBAPP_URL);
}

/** Map a completed order onto the exact thirteen sheet columns. */
export function buildSheetPayload(order: Order): SheetOrderPayload {
  return {
    timestamp: order.timestamp,
    reference: order.reference,
    name: order.name,
    phone: order.phone,
    email: order.email,
    fulfillment: order.fulfillment,
    address: order.address,
    shippingRegion: order.shippingRegion,
    shippingLabel: order.shippingLabel,
    shippingCost: order.shippingCost,
    itemsSubtotal: order.itemsSubtotal,
    lines: order.lines.map(({ slug, name, quantity }) => ({ slug, name, quantity })),
    items: order.items,
    totalUnits: order.totalUnits,
    totalMYR: order.totalMYR,
    paymentMethod: order.paymentMethod,
    status: order.status,
  };
}

/** Read the locally queued orders that could not yet be posted. */
export function readPendingOrders(): SheetOrderPayload[] {
  try {
    const raw = globalThis.localStorage?.getItem(QUEUE_KEY) ?? '';
    if (raw === '') {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SheetOrderPayload[]) : [];
  } catch {
    return [];
  }
}

/** Append an order payload to the local retry queue. */
export function enqueuePendingOrder(payload: SheetOrderPayload): void {
  try {
    const existing = readPendingOrders();
    if (existing.some((item) => item.reference === payload.reference)) {
      return;
    }
    globalThis.localStorage?.setItem(QUEUE_KEY, JSON.stringify([...existing, payload]));
  } catch {
    // Storage can be unavailable in private browsing; the receipt is still shown.
  }
}

/** Remove a payload from the retry queue after a successful POST. */
export function removePendingOrder(reference: string): void {
  try {
    const remaining = readPendingOrders().filter((item) => item.reference !== reference);
    globalThis.localStorage?.setItem(QUEUE_KEY, JSON.stringify(remaining));
  } catch {
    // Nothing else can be done when storage is unavailable.
  }
}

/** Wait before retrying, with a small linear backoff. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

/**
 * POST one payload with `text/plain` so Apps Script receives a simple request
 * with no CORS preflight. Returns true only on a successful JSON `{ok:true}`.
 */
export async function postPayload(
  payload: SheetOrderPayload,
  url: string,
  attempts: number = MAX_ATTEMPTS,
): Promise<boolean> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow',
        cache: 'no-store',
      });
      const text = await response.text();
      if (response.ok) {
        try {
          const parsed = JSON.parse(text) as { ok?: boolean };
          if (parsed.ok === true) {
            return true;
          }
        } catch {
          // A non-JSON success body means the endpoint is not our Apps Script.
        }
      }
    } catch {
      // Network or CORS failure: retry below.
    }
    if (attempt < attempts - 1) {
      await delay(RETRY_BASE_MS * (attempt + 1));
    }
  }
  return false;
}

/**
 * Place an order's sheet write. Never throws: a failed write is queued locally
 * and retried on the next page load so the customer journey always completes.
 */
export async function submitOrder(order: Order): Promise<SheetPostResult> {
  const payload = buildSheetPayload(order);
  if (!isSheetConfigured()) {
    enqueuePendingOrder(payload);
    return { ok: false, queued: true, error: 'Sheet endpoint is not configured.' };
  }

  const posted = await postPayload(payload, SHEETS_WEBAPP_URL);
  if (!posted) {
    enqueuePendingOrder(payload);
    return { ok: false, queued: true, error: 'Sheet endpoint did not confirm the order.' };
  }
  return { ok: true, queued: false };
}

/** Retry all queued orders once; successfully posted orders are removed. */
export async function flushPendingOrders(): Promise<number> {
  if (!isSheetConfigured() || pendingFlushStarted) {
    return 0;
  }
  pendingFlushStarted = true;
  let delivered = 0;
  for (const payload of readPendingOrders()) {
    const posted = await postPayload(payload, SHEETS_WEBAPP_URL);
    if (posted) {
      removePendingOrder(payload.reference);
      delivered += 1;
    }
  }
  return delivered;
}
