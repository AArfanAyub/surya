import type { ShippingRegion } from '../types';

/** Label used by the UI, receipts and payload when the buyer collects in person. */
export const PICKUP_LABEL = 'Self-pickup';

/** Short hint shown when pickup is selected. */
export const PICKUP_HINT = 'Collect from seller — no postage';

/** A single postage option: human-facing label and price in MYR. */
export interface ShippingOption {
  readonly label: string;
  readonly cost: number;
}

/**
 * The single client-side source of truth for postage. `Code.gs` mirrors these
 * values server-side and never trusts a client-supplied cost or label.
 */
export const SHIPPING: Readonly<Record<ShippingRegion, ShippingOption>> = {
  west: { label: 'West Malaysia (Semenanjung)', cost: 7 },
  east: { label: 'East Malaysia (Sabah & Sarawak)', cost: 10 },
};

/** Narrow an untrusted string to a supported shipping region. */
export function isShippingRegion(value: unknown): value is ShippingRegion {
  return value === 'west' || value === 'east';
}
