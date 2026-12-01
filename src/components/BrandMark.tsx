interface BrandMarkProps {
  className?: string;
  compact?: boolean;
}

/** One-colour SURYA wordmark with a thin-circle-and-horizon sun mark. */
export function BrandMark({ className = '', compact = false }: BrandMarkProps): JSX.Element {
  const size = compact ? 26 : 32;
  return (
    <span className={`inline-flex items-center gap-3 text-ink ${className}`} aria-label="SURYA">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="24" cy="21" r="13" stroke="currentColor" strokeWidth="1.3" />
        <path d="M4 40h40" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      <span className="font-display text-base uppercase tracking-[0.3em] sm:text-lg">SURYA</span>
    </span>
  );
}
