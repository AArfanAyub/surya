import { useEffect, useRef, useState } from 'react';
import { UNIT_PRICE_MYR } from '../data/products';
import { formatMYR } from '../lib/pricing';
import type { Product } from '../types';
import { ProductMark } from './ProductMark';
import { QuantityStepper } from './QuantityStepper';

interface ProductCardProps {
  product: Product;
  onAdd: (slug: string, quantity: number) => void;
  onOpen: (slug: string) => void;
}

/** Catalogue card with inline quantity stepper and add feedback. */
export function ProductCard({ product, onAdd, onOpen }: ProductCardProps): JSX.Element {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
  }, []);

  const handleAdd = (): void => {
    onAdd(product.slug, quantity);
    setAdded(true);
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => setAdded(false), 1800);
  };

  return (
    <article className="flex flex-col rounded-sm border border-hairline bg-white p-6 transition-colors hover:border-accent">
      <button
        type="button"
        onClick={() => onOpen(product.slug)}
        className="text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        aria-label={`View details for ${product.name}`}
      >
        <span className="flex h-28 items-center justify-center text-accent">
          <ProductMark motif={product.motif} className="h-16 w-16" />
        </span>
        <h3 className="mt-5 font-display text-xl text-ink">{product.name}</h3>
        <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted">{product.scentFamily}</p>
      </button>
      <p className="mt-5 text-sm tabular-nums text-ink">{formatMYR(UNIT_PRICE_MYR)}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-hairline pt-5">
        <QuantityStepper value={quantity} onChange={setQuantity} itemName={product.name} compact />
        <button
          type="button"
          onClick={handleAdd}
          className="min-h-11 flex-1 rounded-sm bg-ink px-4 py-2 text-xs uppercase tracking-[0.14em] text-white transition-colors hover:bg-accent active:bg-ink"
          aria-live="polite"
        >
          {added ? 'Added' : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}
