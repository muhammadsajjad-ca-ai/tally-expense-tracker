import { getIconComponent } from '../data/icons';

interface CategoryIconProps {
  icon: string;
  color: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function CategoryIcon({ icon, color, size = 'md', className = '' }: CategoryIconProps) {
  const Icon = getIconComponent(icon);
  const box =
    size === 'sm'
      ? 'w-8 h-8 rounded-[10px]'
      : size === 'lg'
        ? 'w-11 h-11 rounded-[14px]'
        : 'w-10 h-10 rounded-xl';
  const iconCls = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-[18px] h-[18px]';

  return (
    <span
      className={`${box} inline-flex items-center justify-center shrink-0 ring-1 ring-inset ring-black/[0.04] dark:ring-white/[0.08] ${className}`}
      style={{ backgroundColor: `${color}22`, color }}
      aria-hidden="true"
    >
      <Icon className={iconCls} strokeWidth={2} />
    </span>
  );
}
