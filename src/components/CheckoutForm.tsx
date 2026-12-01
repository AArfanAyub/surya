import { useState } from 'react';
import type { FormEvent } from 'react';
import { formatMYR } from '../lib/pricing';
import type { CartLineView, Customer } from '../types';
import { PaymentPanel } from './PaymentPanel';
import { QuantityStepper } from './QuantityStepper';

interface CheckoutFormProps {
  lines: CartLineView[];
  customer: Customer;
  onCustomerChange: (customer: Customer) => void;
  onQuantityChange: (slug: string, quantity: number) => void;
  onRemove: (slug: string) => void;
  subtotal: number;
  units: number;
  submitting: boolean;
  onConfirm: () => void;
  onBack: () => void;
}

interface FormErrors {
  name?: string;
  phone?: string;
  email?: string;
  payment?: string;
}

const PHONE_PATTERN = /^(?:\+60|0)1\d[\s-]?\d{3}[\s-]?\d{4}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One-page checkout with inline validation and a sticky order summary. */
export function CheckoutForm({
  lines,
  customer,
  onCustomerChange,
  onQuantityChange,
  onRemove,
  subtotal,
  units,
  submitting,
  onConfirm,
  onBack,
}: CheckoutFormProps): JSX.Element {
  const [errors, setErrors] = useState<FormErrors>({});
  const [paid, setPaid] = useState(false);

  const update = (field: keyof Customer, value: string): void => {
    onCustomerChange({ ...customer, [field]: value });
    if (errors[field] !== undefined) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  };

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (customer.name.trim().length < 2) {
      next.name = 'Enter your full name.';
    }
    if (!PHONE_PATTERN.test(customer.phone.replace(/\s+/g, ' ').trim())) {
      next.phone = 'Enter a Malaysian mobile number, e.g. 012-345 6789.';
    }
    if (!EMAIL_PATTERN.test(customer.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!paid) {
      next.payment = 'Please confirm that you have completed the payment.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (submitting || lines.length === 0 || !validate()) {
      return;
    }
    onConfirm();
  };

  const fieldClass = (invalid: boolean): string =>
    `mt-2 min-h-11 w-full rounded-sm border bg-white px-3 py-3 text-sm text-ink outline-none placeholder:text-muted/70 focus-visible:border-accent ${
      invalid ? 'border-accent' : 'border-hairline'
    }`;

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center text-xs uppercase tracking-[0.14em] text-muted transition-colors hover:text-accent"
        >
          ← Back to scents
        </button>
        <h1 className="mt-6 font-display text-4xl text-ink sm:text-5xl">Checkout</h1>
        <p className="mt-3 text-sm text-muted">Your details and your order, on one calm page.</p>

        <section className="mt-10 space-y-6" aria-labelledby="details-title">
          <h2 id="details-title" className="font-display text-2xl text-ink">Your details</h2>
          <div>
            <label htmlFor="checkout-name" className="text-xs uppercase tracking-[0.14em] text-muted">
              Full name <span aria-hidden="true">*</span>
            </label>
            <input
              id="checkout-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={customer.name}
              onChange={(event) => update('name', event.target.value)}
              aria-invalid={errors.name !== undefined}
              aria-describedby={errors.name !== undefined ? 'error-name' : undefined}
              className={fieldClass(errors.name !== undefined)}
              placeholder="Your full name"
            />
            {errors.name !== undefined && <p id="error-name" role="alert" className="mt-2 border-l-2 border-accent pl-3 text-xs text-ink">{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="checkout-phone" className="text-xs uppercase tracking-[0.14em] text-muted">
              Phone number <span aria-hidden="true">*</span>
            </label>
            <input
              id="checkout-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={customer.phone}
              onChange={(event) => update('phone', event.target.value)}
              aria-invalid={errors.phone !== undefined}
              aria-describedby={errors.phone !== undefined ? 'error-phone' : undefined}
              className={fieldClass(errors.phone !== undefined)}
              placeholder="012-345 6789"
            />
            {errors.phone !== undefined && <p id="error-phone" role="alert" className="mt-2 border-l-2 border-accent pl-3 text-xs text-ink">{errors.phone}</p>}
          </div>
          <div>
            <label htmlFor="checkout-email" className="text-xs uppercase tracking-[0.14em] text-muted">
              Gmail / Email address <span aria-hidden="true">*</span>
            </label>
            <input
              id="checkout-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={customer.email}
              onChange={(event) => update('email', event.target.value)}
              aria-invalid={errors.email !== undefined}
              aria-describedby={errors.email !== undefined ? 'error-email' : undefined}
              className={fieldClass(errors.email !== undefined)}
              placeholder="you@gmail.com"
            />
            {errors.email !== undefined && <p id="error-email" role="alert" className="mt-2 border-l-2 border-accent pl-3 text-xs text-ink">{errors.email}</p>}
          </div>
        </section>

        <section className="mt-12" aria-labelledby="items-title">
          <h2 id="items-title" className="font-display text-2xl text-ink">Your order</h2>
          <ul className="mt-6 divide-y divide-hairline border-y border-hairline">
            {lines.map((line) => (
              <li key={line.slug} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="text-sm text-ink">{line.product.name}</p>
                  <p className="mt-0.5 text-xs text-muted">{formatMYR(line.unitPrice)} each</p>
                </div>
                <div className="flex items-center gap-4">
                  <QuantityStepper
                    value={line.quantity}
                    onChange={(quantity) => onQuantityChange(line.slug, quantity)}
                    itemName={line.product.name}
                    compact
                  />
                  <span className="w-20 text-right text-sm tabular-nums text-ink">
                    {formatMYR(line.lineTotal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(line.slug)}
                    className="inline-flex min-h-11 items-center text-xs text-muted underline underline-offset-4 transition-colors hover:text-accent"
                    aria-label={`Remove ${line.product.name} from order`}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="self-start border border-hairline bg-white p-6 lg:sticky lg:top-6">
        <h2 className="font-display text-2xl text-ink">Summary</h2>
        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between text-muted">
            <dt>Units</dt>
            <dd className="tabular-nums">{units}</dd>
          </div>
          <div className="flex justify-between text-muted">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatMYR(subtotal)}</dd>
          </div>
          <div className="flex justify-between border-t border-hairline pt-4 text-ink">
            <dt>Total (MYR)</dt>
            <dd className="font-display text-2xl tabular-nums">{formatMYR(subtotal)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-[11px] text-muted">Price includes no shipping or tax.</p>

        <PaymentPanel
          total={subtotal}
          paid={paid}
          onPaidChange={(value) => {
            setPaid(value);
            if (value) {
              setErrors((current) => ({ ...current, payment: undefined }));
            }
          }}
        />
        {errors.payment !== undefined && (
          <p role="alert" className="mt-2 border-l-2 border-accent pl-3 text-xs text-ink">{errors.payment}</p>
        )}

        <button
          type="submit"
          disabled={submitting || lines.length === 0}
          className="mt-6 min-h-11 w-full rounded-sm bg-accent px-5 py-3 text-xs uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90 active:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? 'Placing order…' : 'Confirm order'}
        </button>
      </aside>
    </form>
  );
}
