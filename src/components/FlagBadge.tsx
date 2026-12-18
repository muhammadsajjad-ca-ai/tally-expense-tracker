import React from 'react';

const CURRENCY_TO_COUNTRY: Record<string, string> = {
  PKR: 'PK',
  USD: 'US',
  GBP: 'GB',
  EUR: 'EU',
  INR: 'IN',
  AED: 'AE',
  SAR: 'SA',
  CAD: 'CA',
  AUD: 'AU',
  TRY: 'TR',
  MYR: 'MY',
  SGD: 'SG',
  JPY: 'JP',
  CNY: 'CN',
  CHF: 'CH',
  NZD: 'NZ',
  HKD: 'HK',
  KRW: 'KR',
  QAR: 'QA',
  KWD: 'KW',
  BHD: 'BH',
  OMR: 'OM',
  EGP: 'EG',
  BDT: 'BD',
};

const SUPPORTED_SVG_FLAGS = new Set(Object.values(CURRENCY_TO_COUNTRY));

/**
 * Resolves a currency (e.g. "PKR") or country code (e.g. "PK") to an ISO 2-letter
 * flag code if an inline SVG flag is bundled, or null to render an ISO chip.
 */
export function resolveFlagCode(
  code: string,
  kind: 'currency' | 'country' = 'currency'
): string | null {
  const upper = (code || '').trim().toUpperCase();
  if (!upper || upper === 'GENERIC') return null;
  if (kind === 'country') {
    return SUPPORTED_SVG_FLAGS.has(upper) ? upper : null;
  }
  const mapped = CURRENCY_TO_COUNTRY[upper];
  if (mapped && SUPPORTED_SVG_FLAGS.has(mapped)) return mapped;
  return SUPPORTED_SVG_FLAGS.has(upper) ? upper : null;
}

interface FlagBadgeProps {
  code: string;
  kind?: 'currency' | 'country';
  size?: 'sm' | 'md';
  className?: string;
}

function renderSvgFlag(iso: string): React.ReactNode {
  switch (iso) {
    case 'PK':
      return (
        <>
          <rect width="24" height="16" fill="#01411C" />
          <rect width="6" height="16" fill="#FFFFFF" />
          <circle cx="15.2" cy="8" r="4.1" fill="#FFFFFF" />
          <circle cx="16.4" cy="7.2" r="3.4" fill="#01411C" />
          <polygon points="17.2,5.6 17.6,6.8 18.8,6.8 17.8,7.5 18.2,8.7 17.2,8 16.2,8.7 16.6,7.5 15.6,6.8 16.8,6.8" fill="#FFFFFF" />
        </>
      );
    case 'US':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} y={(i * 16) / 13} width="24" height={16 / 13} fill="#B22234" />
          ))}
          <rect width="10.5" height="8.6" fill="#3C3B6E" />
          <circle cx="2.5" cy="2.2" r="0.7" fill="#FFFFFF" />
          <circle cx="5.2" cy="2.2" r="0.7" fill="#FFFFFF" />
          <circle cx="7.9" cy="2.2" r="0.7" fill="#FFFFFF" />
          <circle cx="3.8" cy="4.3" r="0.7" fill="#FFFFFF" />
          <circle cx="6.6" cy="4.3" r="0.7" fill="#FFFFFF" />
          <circle cx="2.5" cy="6.4" r="0.7" fill="#FFFFFF" />
          <circle cx="5.2" cy="6.4" r="0.7" fill="#FFFFFF" />
          <circle cx="7.9" cy="6.4" r="0.7" fill="#FFFFFF" />
        </>
      );
    case 'GB':
      return (
        <>
          <rect width="24" height="16" fill="#012169" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#C8102E" strokeWidth="1.4" />
          <path d="M12,0 L12,16 M0,8 L24,8" stroke="#FFFFFF" strokeWidth="4.6" />
          <path d="M12,0 L12,16 M0,8 L24,8" stroke="#C8102E" strokeWidth="2.6" />
        </>
      );
    case 'EU':
      return (
        <>
          <rect width="24" height="16" fill="#003399" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => {
            const angle = (idx * 30 * Math.PI) / 180;
            const cx = 12 + Math.cos(angle) * 4.5;
            const cy = 8 + Math.sin(angle) * 4.5;
            return <circle key={idx} cx={cx} cy={cy} r="0.75" fill="#FFCC00" />;
          })}
        </>
      );
    case 'IN':
      return (
        <>
          <rect width="24" height="5.34" fill="#FF9933" />
          <rect y="5.34" width="24" height="5.33" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.33" fill="#138808" />
          <circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth="0.9" />
          <circle cx="12" cy="8" r="0.6" fill="#000080" />
        </>
      );
    case 'AE':
      return (
        <>
          <rect x="6" width="18" height="5.34" fill="#00732F" />
          <rect x="6" y="5.34" width="18" height="5.33" fill="#FFFFFF" />
          <rect x="6" y="10.67" width="18" height="5.33" fill="#000000" />
          <rect width="6" height="16" fill="#FF0000" />
        </>
      );
    case 'SA':
      return (
        <>
          <rect width="24" height="16" fill="#006C35" />
          <rect x="6" y="6" width="12" height="1.5" rx="0.7" fill="#FFFFFF" />
          <rect x="7" y="9.2" width="10" height="1.1" rx="0.5" fill="#FFFFFF" />
        </>
      );
    case 'CA':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect width="6" height="16" fill="#FF0000" />
          <rect x="18" width="6" height="16" fill="#FF0000" />
          <path d="M12,4 L13,6.8 L15.2,6.2 L14,8.6 L15.2,9.8 L12.6,9.8 L12.6,12.2 L11.4,12.2 L11.4,9.8 L8.8,9.8 L10,8.6 L8.8,6.2 L11,6.8 Z" fill="#FF0000" />
        </>
      );
    case 'AU':
      return (
        <>
          <rect width="24" height="16" fill="#012169" />
          <rect width="10.5" height="7.5" fill="#012169" />
          <path d="M0,0 L10.5,7.5 M10.5,0 L0,7.5" stroke="#FFFFFF" strokeWidth="1.4" />
          <path d="M5.25,0 L5.25,7.5 M0,3.75 L10.5,3.75" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M5.25,0 L5.25,7.5 M0,3.75 L10.5,3.75" stroke="#C8102E" strokeWidth="1.2" />
          <circle cx="5.2" cy="11.5" r="1.2" fill="#FFFFFF" />
          <circle cx="17.5" cy="4.2" r="0.9" fill="#FFFFFF" />
          <circle cx="20.2" cy="7.5" r="0.8" fill="#FFFFFF" />
          <circle cx="17.8" cy="11.8" r="1" fill="#FFFFFF" />
          <circle cx="15" cy="8" r="0.7" fill="#FFFFFF" />
        </>
      );
    case 'TR':
      return (
        <>
          <rect width="24" height="16" fill="#E30A17" />
          <circle cx="10.2" cy="8" r="3.9" fill="#FFFFFF" />
          <circle cx="11.3" cy="8" r="3.1" fill="#E30A17" />
          <polygon points="15.5,6.4 16,7.6 17.3,7.6 16.3,8.3 16.7,9.5 15.5,8.8 14.3,9.5 14.7,8.3 13.7,7.6 15,7.6" fill="#FFFFFF" />
        </>
      );
    case 'MY':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} y={(i * 16) / 14} width="24" height={16 / 14} fill="#CC0001" />
          ))}
          <rect width="12" height="9.2" fill="#010066" />
          <circle cx="5.2" cy="4.6" r="2.6" fill="#FFCC00" />
          <circle cx="6" cy="4.6" r="2.1" fill="#010066" />
          <circle cx="8.4" cy="4.6" r="1.2" fill="#FFCC00" />
        </>
      );
    case 'SG':
      return (
        <>
          <rect width="24" height="8" fill="#EF3340" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
          <circle cx="6" cy="4" r="2.6" fill="#FFFFFF" />
          <circle cx="7" cy="4" r="2.1" fill="#EF3340" />
          <circle cx="8.8" cy="2.6" r="0.55" fill="#FFFFFF" />
          <circle cx="10.1" cy="3.6" r="0.55" fill="#FFFFFF" />
          <circle cx="9.6" cy="5.1" r="0.55" fill="#FFFFFF" />
          <circle cx="8" cy="5.1" r="0.55" fill="#FFFFFF" />
          <circle cx="7.6" cy="3.6" r="0.55" fill="#FFFFFF" />
        </>
      );
    case 'JP':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.2" fill="#BC002D" />
        </>
      );
    case 'CN':
      return (
        <>
          <rect width="24" height="16" fill="#DE2910" />
          <circle cx="5.4" cy="5" r="2.1" fill="#FFDE00" />
          <circle cx="9.4" cy="2.6" r="0.7" fill="#FFDE00" />
          <circle cx="10.8" cy="4.6" r="0.7" fill="#FFDE00" />
          <circle cx="10.5" cy="7" r="0.7" fill="#FFDE00" />
          <circle cx="8.8" cy="8.5" r="0.7" fill="#FFDE00" />
        </>
      );
    case 'CH':
      return (
        <>
          <rect width="24" height="16" fill="#DA291C" />
          <rect x="10.3" y="3.5" width="3.4" height="9" fill="#FFFFFF" />
          <rect x="7.5" y="6.3" width="9" height="3.4" fill="#FFFFFF" />
        </>
      );
    case 'NZ':
      return (
        <>
          <rect width="24" height="16" fill="#012169" />
          <path d="M0,0 L10.5,7.5 M10.5,0 L0,7.5" stroke="#FFFFFF" strokeWidth="1.4" />
          <path d="M5.25,0 L5.25,7.5 M0,3.75 L10.5,3.75" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M5.25,0 L5.25,7.5 M0,3.75 L10.5,3.75" stroke="#C8102E" strokeWidth="1.2" />
          <circle cx="17.8" cy="4" r="1" fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.4" />
          <circle cx="20.4" cy="7.2" r="0.9" fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.4" />
          <circle cx="18" cy="12" r="1.1" fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.4" />
          <circle cx="15.2" cy="7.8" r="0.8" fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.4" />
        </>
      );
    case 'HK':
      return (
        <>
          <rect width="24" height="16" fill="#DE2910" />
          <circle cx="12" cy="8" r="3.4" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeDasharray="2.5 1.8" />
          <circle cx="12" cy="8" r="1.1" fill="#FFFFFF" />
        </>
      );
    case 'KR':
      return (
        <>
          <rect width="24" height="16" fill="#FFFFFF" />
          <path d="M12,4.4 A3.6,3.6 0 0,1 12,11.6 A1.8,1.8 0 0,1 12,8 A1.8,1.8 0 0,0 12,4.4 Z" fill="#CD2E3A" />
          <path d="M12,11.6 A3.6,3.6 0 0,1 12,4.4 A1.8,1.8 0 0,0 12,8 A1.8,1.8 0 0,1 12,11.6 Z" fill="#0047A0" />
        </>
      );
    case 'QA':
      return (
        <>
          <rect width="24" height="16" fill="#8A1538" />
          <polygon points="0,0 7,0 9,1.6 7,3.2 9,4.8 7,6.4 9,8 7,9.6 9,11.2 7,12.8 9,14.4 7,16 0,16" fill="#FFFFFF" />
        </>
      );
    case 'KW':
      return (
        <>
          <rect width="24" height="5.34" fill="#007A3D" />
          <rect y="5.34" width="24" height="5.33" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.33" fill="#CE1126" />
          <polygon points="0,0 6.5,5.34 6.5,10.67 0,16" fill="#000000" />
        </>
      );
    case 'BH':
      return (
        <>
          <rect width="24" height="16" fill="#CE1126" />
          <polygon points="0,0 6.5,0 9.5,2 6.5,4 9.5,6 6.5,8 9.5,10 6.5,12 9.5,14 6.5,16 0,16" fill="#FFFFFF" />
        </>
      );
    case 'OM':
      return (
        <>
          <rect width="24" height="5.34" fill="#FFFFFF" />
          <rect y="5.34" width="24" height="5.33" fill="#DB161B" />
          <rect y="10.67" width="24" height="5.33" fill="#008000" />
          <rect width="6.5" height="16" fill="#DB161B" />
        </>
      );
    case 'EG':
      return (
        <>
          <rect width="24" height="5.34" fill="#CE1126" />
          <rect y="5.34" width="24" height="5.33" fill="#FFFFFF" />
          <rect y="10.67" width="24" height="5.33" fill="#000000" />
          <circle cx="12" cy="8" r="1.4" fill="#C09300" />
        </>
      );
    case 'BD':
      return (
        <>
          <rect width="24" height="16" fill="#006A4E" />
          <circle cx="10.5" cy="8" r="4.2" fill="#F42A41" />
        </>
      );
    default:
      return null;
  }
}

export function FlagBadge({
  code,
  kind = 'currency',
  size = 'sm',
  className = '',
}: FlagBadgeProps) {
  const iso = resolveFlagCode(code, kind);
  const label = (code || '').trim().toUpperCase();

  if (iso) {
    const dims = size === 'md' ? 'w-6 h-4' : 'w-[18px] h-3';
    return (
      <svg
        viewBox="0 0 24 16"
        className={`${dims} rounded-[3px] shrink-0 border border-black/10 dark:border-white/15 inline-block ${className}`}
        role="img"
        aria-label={`${label} flag`}
      >
        {renderSvgFlag(iso)}
      </svg>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-[var(--color-text-secondary)] shrink-0 ${className}`}
      aria-label={label}
    >
      {label.slice(0, 3) || 'FX'}
    </span>
  );
}
