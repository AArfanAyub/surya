import { useCallback, useEffect, useMemo, useState } from 'react';
import { getProductBySlug } from '../data/products';
import { clampQuantity, subtotalForLines, totalUnits } from '../lib/pricing';
import type { CartLine } from '../types';

const CART_KEY = 'surya.cart.v1';

/** Parse and sanitise a persisted cart so unknown slugs or bad values cannot leak in. */
function readCart(): CartLine[] {
  try {
    const raw = globalThis.localStorage?.getItem(CART_KEY) ?? '';
    if (raw === '') {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((entry): entry is CartLine => {
        if (typeof entry !== 'object' || entry === null) {
          return false;
        }
        const candidate = entry as Partial<CartLine>;
        return (
          typeof candidate.slug === 'string' &&
          getProductBySlug(candidate.slug) !== undefined &&
          typeof candidate.quantity === 'number'
        );
      })
      .map((entry) => ({ slug: entry.slug, quantity: clampQuantity(entry.quantity) }));
  } catch {
    return [];
  }
}

/** A localStorage-persisted cart with bounded quantities and derived totals. */
export function useCart() {
  const [lines, setLines] = useState<CartLine[]>(readCart);

  useEffect(() => {
    try {
      globalThis.localStorage?.setItem(CART_KEY, JSON.stringify(lines));
    } catch {
      // Storage can be unavailable; the cart still works for this session.
    }
  }, [lines]);

  const addItem = useCallback((slug: string, quantity: number): void => {
    if (getProductBySlug(slug) === undefined) {
      return;
    }
    const amount = clampQuantity(quantity);
    setLines((current) => {
      const existing = current.find((line) => line.slug === slug);
      if (existing === undefined) {
        return [...current, { slug, quantity: amount }];
      }
      return current.map((line) =>
        line.slug === slug
          ? { ...line, quantity: clampQuantity(line.quantity + amount) }
          : line,
      );
    });
  }, []);

  const setQuantity = useCallback((slug: string, quantity: number): void => {
    setLines((current) =>
      current.map((line) =>
        line.slug === slug ? { ...line, quantity: clampQuantity(quantity) } : line,
      ),
    );
  }, []);

  const removeItem = useCallback((slug: string): void => {
    setLines((current) => current.filter((line) => line.slug !== slug));
  }, []);

  const clearCart = useCallback((): void => {
    setLines([]);
  }, []);

  const units = useMemo(() => totalUnits(lines), [lines]);
  const subtotal = useMemo(() => subtotalForLines(lines), [lines]);

  return { lines, addItem, setQuantity, removeItem, clearCart, units, subtotal };
}
