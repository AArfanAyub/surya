import { useId } from 'react';
import type { MotifKey } from '../types';

interface ProductMarkProps {
  motif: MotifKey;
  className?: string;
}

/**
 * Minimalist monoline marks: one colour, no raster art, legible at 32px.
 * Each motif is hand-built from simple SVG geometry.
 */
export function ProductMark({ motif, className = '' }: ProductMarkProps): JSX.Element {
  const maskId = `crescent-${useId().replace(/:/g, '')}`;
  const common = {
    className,
    viewBox: '0 0 48 48',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };

  switch (motif) {
    case 'rosette':
      return (
        <svg {...common}>
          <g transform="translate(24 24)">
            {[0, 72, 144, 216, 288].map((angle) => (
              <ellipse key={angle} cx="0" cy="-11" rx="4.4" ry="7.6" transform={`rotate(${angle})`} />
            ))}
          </g>
        </svg>
      );
    case 'wood-arcs':
      return (
        <svg {...common}>
          <path d="M11 18c7-6 19-6 26 0" />
          <path d="M11 30c7 6 19 6 26 0" />
        </svg>
      );
    case 'circle-dot':
      return (
        <svg {...common}>
          <circle cx="24" cy="24" r="12" />
          <circle cx="24" cy="24" r="2.4" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'crescent-square':
      return (
        <svg {...common}>
          <mask id={maskId}>
            <rect x="9" y="9" width="30" height="30" rx="9" fill="white" />
            <circle cx="30" cy="20" r="12" fill="black" />
          </mask>
          <rect x="9" y="9" width="30" height="30" rx="9" fill="currentColor" stroke="none" mask={`url(#${maskId})`} />
        </svg>
      );
    case 'antlers':
      return (
        <svg {...common}>
          <path d="M12 36c0-11 4-18 10-23" />
          <path d="M36 36c0-11-4-18-10-23" />
        </svg>
      );
    case 'leaf':
      return (
        <svg {...common}>
          <path d="M11 37c-2-13 8-25 26-26 1 18-10 28-26 26Z" />
          <path d="M11 37c7-9 14-16 26-26" />
        </svg>
      );
    case 'capsule-leaf':
      return (
        <svg {...common}>
          <rect x="17" y="7" width="14" height="34" rx="7" />
          <path d="M24 27c-3-3-1-7-1-7s4 2 1 7Z" strokeWidth="1.2" />
        </svg>
      );
  }
}
