import { UNIT_PRICE_MYR } from '../data/products';
import type { CartLine } from '../types';

/** Minimum and maximum quantity allowed by the storefront steppers. */
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;

/** Clamp a quantity to the allowed 1–99 range and discard invalid numbers. */
export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) {
    return MIN_QUANTITY;
  }
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(value)));
}

/** Round to two decimal places to avoid binary floating-point drift. */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Line total for a quantity of units at the single catalogue price. */
export function lineTotal(quantity: number): number {
  return roundCurrency(UNIT_PRICE_MYR * clampQuantity(quantity));
}

/** Total number of units in a set of cart lines. */
export function totalUnits(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + clampQuantity(line.quantity), 0);
}

/** Subtotal for a set of cart lines. */
export function subtotalForLines(lines: readonly CartLine[]): number {
  return roundCurrency(lines.reduce((sum, line) => sum + lineTotal(line.quantity), 0));
}

/** Display a MYR amount with the RM symbol and exactly two decimals. */
export function formatMYR(amount: number): string {
  return `RM${roundCurrency(amount).toFixed(2)}`;
}
