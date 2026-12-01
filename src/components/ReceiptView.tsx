import { useState } from 'react';
import { formatMYR } from '../lib/pricing';
import { formatMalaysiaDateTime, WHATSAPP_LINE } from '../lib/receipt';
import { PICKUP_HINT, PICKUP_LABEL } from '../lib/shipping';
import type { Order } from '../types';

interface ReceiptViewProps {
  order: Order;
  onDownload: () => Promise<void>;
  onContinue: () => void;
}

/** Calm confirmation screen with the reference and a PNG receipt download. */
export function ReceiptView({ order, onDownload, onContinue }: ReceiptViewProps): JSX.Element {
  const [downloadError, setDownloadError] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const isPickup = order.fulfillment === 'pickup';
  const shippingLabel = order.shippingLabel ?? 'Legacy (no postage)';
  const fulfillmentLabel = isPickup ? PICKUP_LABEL : shippingLabel;
  const shippingCost = order.shippingCost ?? 0;
  const itemsSubtotal = order.itemsSubtotal ?? order.totalMYR - shippingCost;

  const handleDownload = async (): Promise<void> => {
    setDownloading(true);
    setDownloadError(false);
    try {
      await onDownload();
    } catch {
      setDownloadError(true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="mx-auto max-w-2xl py-16 sm:py-24" aria-labelledby="receipt-title">
      <p className="border-l-2 border-accent pl-3 text-xs uppercase tracking-[0.2em] text-ink">Your order</p>
      <h1 id="receipt-title" className="mt-4 font-display text-4xl text-ink sm:text-5xl">
        Keep this reference.
      </h1>
      <p className="mt-4 text-sm text-muted">
        A receipt with these details is ready to download.
      </p>

      <div className="mt-10 border border-hairline bg-white p-7 sm:p-9">
        <dl className="space-y-4 text-sm">
          <div className="flex flex-wrap justify-between gap-2 border-b border-hairline pb-4">
            <dt className="text-muted">Reference</dt>
            <dd className="font-mono text-ink">{order.reference}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted">Date &amp; time (MYT)</dt>
            <dd className="tabular-nums text-ink">{formatMalaysiaDateTime(order.timestamp)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted">Name</dt>
            <dd className="text-ink">{order.name}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted">Email</dt>
            <dd className="text-ink">{order.email}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted">Phone</dt>
            <dd className="tabular-nums text-ink">{order.phone}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted">Fulfillment</dt>
            <dd className="text-right text-ink">{fulfillmentLabel}</dd>
          </div>
          {isPickup ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted">Collection</dt>
              <dd className="text-right text-ink">{PICKUP_HINT}</dd>
            </div>
          ) : (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted">Delivery address</dt>
              <dd className="max-w-md whitespace-pre-line text-right text-ink">{order.address}</dd>
            </div>
          )}
          <div className="flex flex-wrap justify-between gap-2 border-t border-hairline pt-4">
            <dt className="text-muted">Subtotal (items)</dt>
            <dd className="tabular-nums text-ink">{formatMYR(itemsSubtotal)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted">Postage — {shippingLabel}</dt>
            <dd className="tabular-nums text-ink">{formatMYR(shippingCost)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-t border-hairline pt-4">
            <dt className="text-ink">Total (MYR)</dt>
            <dd className="font-display text-2xl tabular-nums text-ink">{formatMYR(order.totalMYR)}</dd>
          </div>
        </dl>

        <p role="status" className="mt-7 border-l-2 border-accent bg-accent/5 px-4 py-3 text-xs font-semibold leading-relaxed tracking-[0.06em] text-accent">
          {WHATSAPP_LINE}
        </p>
        <p className="mt-4 text-center font-display text-lg italic text-accent">Thank you for your order.</p>

        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          className="mt-8 min-h-11 w-full rounded-sm bg-ink px-5 py-3 text-xs uppercase tracking-[0.16em] text-white transition-colors hover:bg-accent active:bg-accent disabled:opacity-40"
        >
          {downloading ? 'Preparing receipt…' : 'Download receipt'}
        </button>
        {downloadError && (
          <p role="alert" className="mt-2 text-xs text-accent">
            The receipt could not be prepared. Please try again.
          </p>
        )}
        <button
          type="button"
          onClick={onContinue}
          className="mt-4 min-h-11 w-full text-xs uppercase tracking-[0.14em] text-muted transition-colors hover:text-ink"
        >
          Continue shopping
        </button>
      </div>
    </section>
  );
}
