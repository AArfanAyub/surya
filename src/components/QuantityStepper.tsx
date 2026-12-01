import { clampQuantity, MAX_QUANTITY, MIN_QUANTITY } from '../lib/pricing';

interface QuantityStepperProps {
  value: number;
  onChange: (quantity: number) => void;
  itemName: string;
  compact?: boolean;
}

/** Accessible 1–99 quantity control operated by buttons or direct entry. */
export function QuantityStepper({
  value,
  onChange,
  itemName,
  compact = false,
}: QuantityStepperProps): JSX.Element {
  const padding = 'h-11 w-11';
  return (
    <div
      data-compact={compact}
      className="inline-flex items-center rounded-sm border border-hairline bg-white"
    >
      <button
        type="button"
        className={`${padding} grid place-items-center text-lg text-ink transition-colors hover:text-accent active:text-accent disabled:cursor-not-allowed disabled:opacity-40`}
        onClick={() => onChange(clampQuantity(value - 1))}
        disabled={value <= MIN_QUANTITY}
        aria-label={`Decrease quantity of ${itemName}`}
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={MIN_QUANTITY}
        max={MAX_QUANTITY}
        value={value}
        onChange={(event) => onChange(clampQuantity(Number(event.target.value)))}
        aria-label={`Quantity of ${itemName}`}
        className="h-11 w-12 border-x border-hairline bg-transparent text-center text-sm tabular-nums text-ink outline-none focus-visible:bg-ivory"
      />
      <button
        type="button"
        className={`${padding} grid place-items-center text-lg text-ink transition-colors hover:text-accent active:text-accent disabled:cursor-not-allowed disabled:opacity-40`}
        onClick={() => onChange(clampQuantity(value + 1))}
        disabled={value >= MAX_QUANTITY}
        aria-label={`Increase quantity of ${itemName}`}
      >
        +
      </button>
    </div>
  );
}
