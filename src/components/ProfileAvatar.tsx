import { User } from 'lucide-react';
import { getAvatarColor, getAvatarInitials } from '../utils/profile';

interface ProfileAvatarProps {
  name?: string;
  nickname?: string;
  photoDataUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

const ICON_MAP = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
  xl: 'w-9 h-9',
};

export function ProfileAvatar({
  name,
  nickname,
  photoDataUrl,
  size = 'md',
  className = '',
}: ProfileAvatarProps) {
  const initials = getAvatarInitials(name, nickname);
  const bg = getAvatarColor(name || nickname);

  if (photoDataUrl) {
    return (
      <img
        src={photoDataUrl}
        alt={name?.trim() || nickname?.trim() || 'Profile avatar'}
        className={`${SIZE_MAP[size]} rounded-full object-cover shrink-0 border border-[var(--color-border)] ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${SIZE_MAP[size]} rounded-full inline-flex items-center justify-center font-semibold text-white shrink-0 select-none ${className}`}
      style={{ backgroundColor: initials ? bg : 'var(--color-primary)' }}
    >
      {initials || <User className={ICON_MAP[size]} />}
    </span>
  );
}
