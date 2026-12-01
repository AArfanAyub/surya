import { useState } from 'react';
import { formatMYR } from '../lib/pricing';

interface PaymentPanelProps {
  total: number;
  paid: boolean;
  onPaidChange: (paid: boolean) => void;
}

/** QR payment block with honest Touch 'n Go / DuitNow labelling. */
export function PaymentPanel({ total, paid, onPaidChange }: PaymentPanelProps): JSX.Element {
  const [qrFailed, setQrFailed] = useState(false);
  const qrSrc = `${import.meta.env.BASE_URL}images/payment-qr.png`;

  return (
    <section className="mt-8 border-t border-hairline pt-7" aria-labelledby="payment-title">
      <h3 id="payment-title" className="font-display text-xl text-ink">Payment</h3>
      <p className="mt-2 text-sm text-muted">Pay with Touch &apos;n Go eWallet — scan this DuitNow QR.</p>

      {qrFailed ? (
        <p role="status" className="mt-4 rounded-sm border border-accent/40 p-4 text-xs text-accent">
          QR image is missing. Add the supplied image at public/images/payment-qr.png before going live.
        </p>
      ) : (
        <img
          src={qrSrc}
          onError={() => setQrFailed(true)}
          alt="CIMB DuitNow QR code in the name of AHMAD ARFAN BIN AYUB, scannable in Touch 'n Go eWallet"
          className="mt-4 h-44 w-44 rounded-sm border border-hairline bg-white object-contain p-2"
          width={176}
          height={176}
        />
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-muted">
        DuitNow QR can be scanned in Touch &apos;n Go eWallet and most Malaysian banking apps.
      </p>

      <ol className="mt-5 space-y-2 text-sm text-ink">
        <li>1. Open Touch &apos;n Go eWallet.</li>
        <li>2. Scan the QR code above.</li>
        <li>3. Pay {formatMYR(total)}.</li>
      </ol>

      <label className="mt-6 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={paid}
          onChange={(event) => onPaidChange(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-accent"
        />
        <span>I have completed the payment</span>
      </label>
    </section>
  );
}
