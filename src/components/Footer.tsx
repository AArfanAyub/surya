import { BrandMark } from './BrandMark';

interface FooterProps {
  showSetupNotice: boolean;
}

/** Restrained footer with no invented address or social links. */
export function Footer({ showSetupNotice }: FooterProps): JSX.Element {
  return (
    <footer className="mt-24 border-t border-hairline bg-white">
      <div className="mx-auto max-w-shell px-5 py-12 sm:px-8">
        <BrandMark compact />
        <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted">
          SURYA is a small Malaysian fragrance studio, making quiet scents for everyday ritual.
        </p>
        {showSetupNotice && (
          <p className="mt-6 max-w-xl border-l-2 border-accent pl-3 text-xs leading-relaxed text-muted">
            Setup notice for the site owner: VITE_SHEETS_WEBAPP_URL is not configured. Orders are
            queued on this device and will be sent automatically once the endpoint is set.
          </p>
        )}
        <p className="mt-8 text-[11px] uppercase tracking-[0.16em] text-muted">Scents of stillness.</p>
      </div>
    </footer>
  );
}
