import { useEffect, useRef } from 'react';
import { formatMYR } from '../lib/pricing';
import type { CartLineView } from '../types';
import { QuantityStepper } from './QuantityStepper';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  lines: CartLineView[];
  onQuantityChange: (slug: string, quantity: number) => void;
  onRemove: (slug: string) => void;
  onCheckout: () => void;
  subtotal: number;
  units: number;
}

/** Slide-in cart with an empty state, editable lines and a subtotal. */
export function CartDrawer({
  open,
  onClose,
  lines,
  onQuantityChange,
  onRemove,
  onCheckout,
  subtotal,
  units,
}: CartDrawerProps): JSX.Element | null {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-ink/30"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-hairline bg-ivory"
      >
        <div className="flex items-center justify-between border-b border-hairline px-6 py-5">
          <h2 id="cart-title" className="font-display text-2xl text-ink">Your cart</h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="grid h-11 w-11 place-items-center rounded-sm text-2xl text-muted transition-colors hover:text-ink active:text-accent"
            aria-label="Close cart"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {lines.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-xl text-ink">Your cart is empty.</p>
              <p className="mt-2 text-sm text-muted">Choose a scent to begin.</p>
            </div>
          ) : (
            <ul className="space-y-6">
              {lines.map((line) => (
                <li key={line.slug} className="border-b border-hairline pb-6 last:border-0">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-display text-lg text-ink">{line.product.name}</p>
                      <p className="mt-1 text-xs text-muted">
                        {formatMYR(line.unitPrice)} each
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(line.slug)}
                      className="inline-flex min-h-11 items-center text-xs uppercase tracking-wider text-muted underline underline-offset-4 transition-colors hover:text-accent"
                      aria-label={`Remove ${line.product.name} from cart`}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <QuantityStepper
                      value={line.quantity}
                      onChange={(quantity) => onQuantityChange(line.slug, quantity)}
                      itemName={line.product.name}
                      compact
                    />
                    <span className="text-sm tabular-nums text-ink">
                      {formatMYR(line.lineTotal)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-hairline px-6 py-6">
          <div className="flex items-baseline justify-between text-sm text-muted">
            <span>{units} unit{units === 1 ? '' : 's'}</span>
            <span>Subtotal</span>
          </div>
          <p className="mt-1 text-right font-display text-3xl tabular-nums text-ink">
            {formatMYR(subtotal)}
          </p>
          <button
            type="button"
            onClick={onCheckout}
            disabled={lines.length === 0}
            className="mt-5 min-h-11 w-full rounded-sm bg-accent px-5 py-3 text-xs uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90 active:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            Checkout
          </button>
        </div>
      </aside>
    </div>
  );
}
