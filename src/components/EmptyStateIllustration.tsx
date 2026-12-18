type IllustrationKind =
  | 'transactions'
  | 'budgets'
  | 'goals'
  | 'reports'
  | 'accounts'
  | 'debts'
  | 'recurring';

interface EmptyStateIllustrationProps {
  kind: IllustrationKind;
  className?: string;
}

export function EmptyStateIllustration({
  kind,
  className = 'w-28 h-24',
}: EmptyStateIllustrationProps) {
  return (
    <svg
      viewBox="0 0 120 96"
      fill="none"
      className={`mx-auto ${className}`}
      aria-hidden="true"
    >
      <ellipse cx="60" cy="84" rx="40" ry="7" fill="var(--color-primary-soft)" opacity="0.65" />

      {kind === 'transactions' && (
        <>
          <rect x="28" y="16" width="64" height="62" rx="12" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="2" />
          <rect x="38" y="28" width="24" height="6" rx="3" fill="var(--color-primary-soft)" />
          <rect x="38" y="42" width="44" height="5" rx="2.5" fill="var(--color-border)" />
          <rect x="38" y="53" width="34" height="5" rx="2.5" fill="var(--color-border)" />
          <rect x="38" y="64" width="22" height="5" rx="2.5" fill="var(--color-border)" />
          <circle cx="84" cy="24" r="11" fill="var(--color-primary)" />
          <path d="M84 19.5V28.5M79.5 24H88.5" stroke="var(--color-on-primary)" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}

      {kind === 'budgets' && (
        <>
          <circle cx="60" cy="46" r="28" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="2" />
          <path d="M60 22 A24 24 0 0 1 82 55" stroke="var(--color-primary)" strokeWidth="6" strokeLinecap="round" />
          <path d="M82 55 A24 24 0 0 1 45 64" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" />
          <circle cx="60" cy="46" r="10" fill="var(--color-primary-soft)" />
          <path d="M56 46L59 49L64.5 43.5" stroke="var(--color-primary)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {kind === 'goals' && (
        <>
          <circle cx="60" cy="48" r="26" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="2" />
          <circle cx="60" cy="48" r="17" fill="var(--color-primary-soft)" opacity="0.6" />
          <circle cx="60" cy="48" r="8" fill="var(--color-primary)" />
          <path d="M60 48L82 26" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" />
          <path d="M76 26H82V32" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {kind === 'reports' && (
        <>
          <rect x="24" y="18" width="72" height="58" rx="12" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="2" />
          <line x1="34" y1="64" x2="86" y2="64" stroke="var(--color-border)" strokeWidth="2" strokeLinecap="round" />
          <rect x="38" y="46" width="10" height="16" rx="4" fill="var(--color-primary-soft)" />
          <rect x="55" y="34" width="10" height="28" rx="4" fill="var(--color-income)" />
          <rect x="72" y="40" width="10" height="22" rx="4" fill="var(--color-expense)" opacity="0.85" />
          <circle cx="43" cy="36" r="2.5" fill="var(--color-primary)" />
          <circle cx="60" cy="27" r="2.5" fill="var(--color-income)" />
          <circle cx="77" cy="32" r="2.5" fill="var(--color-accent)" />
        </>
      )}

      {kind === 'accounts' && (
        <>
          <rect x="24" y="28" width="72" height="44" rx="10" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="2" />
          <rect x="24" y="38" width="72" height="9" fill="var(--color-primary-soft)" />
          <rect x="34" y="56" width="18" height="6" rx="3" fill="var(--color-primary)" />
          <circle cx="78" cy="59" r="5" fill="var(--color-accent)" opacity="0.85" />
          <circle cx="84" cy="59" r="5" fill="var(--color-transfer)" opacity="0.7" />
        </>
      )}

      {kind === 'debts' && (
        <>
          <circle cx="46" cy="48" r="18" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="2" />
          <circle cx="74" cy="48" r="18" fill="var(--color-primary-soft)" stroke="var(--color-primary)" strokeWidth="2" />
          <path d="M51 44H69M65 40L69 44L65 48" stroke="var(--color-primary)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M69 52H51M55 48L51 52L55 56" stroke="var(--color-transfer)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {kind === 'recurring' && (
        <>
          <rect x="28" y="22" width="64" height="54" rx="12" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="2" />
          <rect x="28" y="22" width="64" height="14" rx="12" fill="var(--color-primary-soft)" />
          <circle cx="44" cy="22" r="3" fill="var(--color-primary)" />
          <circle cx="76" cy="22" r="3" fill="var(--color-primary)" />
          <path d="M48 54 A12 12 0 1 1 70 59" stroke="var(--color-primary)" strokeWidth="3" strokeLinecap="round" />
          <path d="M69 52L70 59L63 59" stroke="var(--color-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
