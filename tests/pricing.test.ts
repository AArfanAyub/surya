import { describe, expect, it } from 'vitest';
import { PRODUCTS, UNIT_PRICE_MYR } from '../src/data/products';
import {
  clampQuantity,
  formatMYR,
  lineTotal,
  subtotalForLines,
  totalUnits,
} from '../src/lib/pricing';

describe('catalogue pricing', () => {
  it('defines one price of RM14.00 for all seven products', () => {
    expect(UNIT_PRICE_MYR).toBe(14);
    expect(PRODUCTS).toHaveLength(7);
    expect(new Set(PRODUCTS.map((product) => product.slug)).size).toBe(7);
  });

  it('computes line totals and subtotals', () => {
    expect(lineTotal(1)).toBe(14);
    expect(lineTotal(2)).toBe(28);
    expect(lineTotal(99)).toBe(1386);
    expect(subtotalForLines([{ slug: PRODUCTS[0].slug, quantity: 2 }, { slug: PRODUCTS[1].slug, quantity: 1 }])).toBe(42);
    expect(totalUnits([{ slug: PRODUCTS[0].slug, quantity: 2 }, { slug: PRODUCTS[1].slug, quantity: 1 }])).toBe(3);
  });

  it('clamps quantities and formats MYR with two decimals', () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(100)).toBe(99);
    expect(clampQuantity(3.8)).toBe(3);
    expect(clampQuantity(Number.NaN)).toBe(1);
    expect(formatMYR(UNIT_PRICE_MYR)).toBe('RM14.00');
    expect(formatMYR(42)).toBe('RM42.00');
  });
});
