import { ExternalLink } from 'lucide-react';
import { DEVELOPER_NAME, DEVELOPER_URL } from '../utils/brand';

interface DevelopedByProps {
  className?: string;
  /** "light" is for use on dark/colored backgrounds. */
  tone?: 'default' | 'light';
}

/** "Developed by Grashie Technologix" credit; opens grashietechnologix.com in a new tab. */
export function DevelopedBy({ className = '', tone = 'default' }: DevelopedByProps) {
  const base =
    tone === 'light'
      ? 'text-white/80 hover:text-white'
      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]';
  return (
    <a
      href={DEVELOPER_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="developed-by"
      className={`inline-flex items-center gap-1 text-[11px] leading-snug transition-colors ${base} ${className}`}
    >
      <span>
        Developed by <span className="font-semibold underline-offset-2 hover:underline">{DEVELOPER_NAME}</span>
      </span>
      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
    </a>
  );
}
