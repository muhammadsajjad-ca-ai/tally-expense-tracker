import { getBankById, getInitials } from '../data/banks';
import { CategoryIcon } from './CategoryIcon';

interface BankBadgeProps {
  bankId?: string;
  name: string;
  color: string;
  icon?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Displays a colored initials placeholder for bundled banks/wallets (no copyrighted logos)
 * or falls back to a clean icon for generic custom accounts.
 */
export function BankBadge({ bankId, name, color, icon, size = 'md' }: BankBadgeProps) {
  const bank = getBankById(bankId);
  const box =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg text-[11px]'
      : size === 'lg'
        ? 'w-11 h-11 rounded-xl text-sm'
        : 'w-10 h-10 rounded-xl text-xs';

  if (bank) {
    return (
      <span
        className={`${box} inline-flex items-center justify-center shrink-0 font-display font-bold tracking-tight text-white shadow-sm select-none`}
        style={{ backgroundColor: color || bank.color }}
        aria-hidden="true"
      >
        {bank.initials}
      </span>
    );
  }

  if (icon && icon !== 'building-2') {
    return <CategoryIcon icon={icon} color={color} size={size} />;
  }

  return (
    <span
      className={`${box} inline-flex items-center justify-center shrink-0 font-display font-bold tracking-tight text-white select-none`}
      style={{ backgroundColor: color || '#0F766E' }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
