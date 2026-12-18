import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import type { FriendlyToast, UndoEntry } from '../types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface UndoToastProps {
  undo: UndoEntry | null;
  notice: string | null;
  friendly?: FriendlyToast | null;
  onUndo: () => void;
  onDismiss: () => void;
  onDismissFriendly?: () => void;
}

const FRIENDLY_STYLES: Record<
  FriendlyToast['kind'],
  { border: string; iconBg: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  income: {
    border: 'border-s-[var(--color-income)]',
    iconBg: 'bg-green-500/15',
    iconColor: 'text-[var(--color-income)]',
    Icon: ArrowDownLeft,
  },
  expense: {
    border: 'border-s-[var(--color-expense)]',
    iconBg: 'bg-rose-500/15',
    iconColor: 'text-[var(--color-expense)]',
    Icon: ArrowUpRight,
  },
  transfer: {
    border: 'border-s-[var(--color-transfer)]',
    iconBg: 'bg-indigo-500/15',
    iconColor: 'text-[var(--color-transfer)]',
    Icon: ArrowLeftRight,
  },
  warning: {
    border: 'border-s-[var(--color-warning)]',
    iconBg: 'bg-amber-500/15',
    iconColor: 'text-[var(--color-warning)]',
    Icon: AlertTriangle,
  },
  milestone: {
    border: 'border-s-[var(--color-accent)]',
    iconBg: 'bg-amber-500/15',
    iconColor: 'text-[var(--color-accent)]',
    Icon: Sparkles,
  },
  info: {
    border: 'border-s-[var(--color-primary)]',
    iconBg: 'bg-[var(--color-primary-soft)]',
    iconColor: 'text-[var(--color-primary-text)]',
    Icon: CheckCircle2,
  },
};

export function UndoToast({
  undo,
  notice,
  friendly,
  onUndo,
  onDismiss,
  onDismissFriendly,
}: UndoToastProps) {
  const isOnline = useOnlineStatus();

  return (
    <div className="fixed bottom-[84px] md:bottom-6 start-4 end-4 md:start-auto md:end-6 z-40 flex flex-col gap-2 items-center md:items-end pointer-events-none">
      {!isOnline && (
        <div className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-700 text-white text-xs font-medium shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Offline mode — changes are saved on your device.
        </div>
      )}

      {undo && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[var(--color-text)] text-[var(--color-surface)] text-sm shadow-xl animate-toast-in max-w-sm w-full md:w-auto justify-between"
        >
          <span className="truncate">{undo.label}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 font-semibold text-teal-300 dark:text-teal-700 hover:underline min-h-[32px] px-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss message"
              className="opacity-70 hover:opacity-100 min-w-[28px] min-h-[28px] inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {friendly && !undo && (() => {
        const style = FRIENDLY_STYLES[friendly.kind] ?? FRIENDLY_STYLES.info;
        const Icon = style.Icon;
        return (
          <div
            role="status"
            aria-live="polite"
            data-testid="friendly-toast"
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-[var(--color-surface-elevated)] text-[var(--color-text)] border border-[var(--color-border)] border-s-4 ${style.border} text-sm shadow-[var(--shadow-elevated)] animate-toast-in max-w-md w-full md:w-auto`}
          >
            <span
              className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${style.iconBg} ${style.iconColor}`}
            >
              <Icon className="w-4 h-4" />
            </span>
            <span className="flex-1 text-xs sm:text-sm font-medium leading-snug">
              {friendly.message}
            </span>
            {onDismissFriendly && (
              <button
                type="button"
                onClick={onDismissFriendly}
                aria-label="Dismiss message"
                className="text-[var(--color-text-secondary)] hover:text-[var(--color-text)] min-w-[28px] min-h-[28px] inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        );
      })()}

      {notice && !undo && !friendly && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[var(--color-text)] text-[var(--color-surface)] text-sm shadow-xl animate-toast-in"
        >
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}
