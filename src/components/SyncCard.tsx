import { CheckCircle2, Cloud, Loader2, RefreshCw, TriangleAlert } from 'lucide-react';
import type { SyncState } from '../utils/googleSync';

export type SyncStatus = 'idle' | 'syncing' | 'error';

/** Official-style multicolour Google "G". */
export function GoogleG({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** White "Continue with Google" button (Google's standard look). */
export function ContinueWithGoogleButton({
  onClick,
  busy,
  label = 'Continue with Google',
  testId,
}: {
  onClick: () => void;
  busy?: boolean;
  label?: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      data-testid={testId}
      className="w-full min-h-[48px] px-4 rounded-xl bg-white text-[#1f1f1f] border border-[#dadce0] shadow-sm text-[15px] font-semibold inline-flex items-center justify-center gap-3 hover:bg-[#f8f9fa] active:bg-[#f1f3f4] disabled:opacity-60 transition-colors"
    >
      {busy ? <Loader2 className="w-5 h-5 animate-spin text-slate-500" /> : <GoogleG />}
      {busy ? 'Connecting…' : label}
    </button>
  );
}

function timeAgo(ts?: number): string {
  if (!ts) return 'not yet';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(ts).toLocaleDateString();
}

interface SyncCardProps {
  sync: SyncState;
  status: SyncStatus;
  message?: string;
  onConnect: () => void;
  onSyncNow: () => void;
  onDisconnect: () => void;
}

/** Home-screen card: connect Google Drive sync, or show its status. */
export function SyncCard({ sync, status, message, onConnect, onSyncNow, onDisconnect }: SyncCardProps) {
  if (!sync.connected) {
    return (
      <div className="tally-card p-4 space-y-3" data-testid="sync-card">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-[var(--color-primary-soft)] tally-text-primary grid place-items-center shrink-0">
            <Cloud className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--color-text)]">Sync with Google Drive</p>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              Use Tally on your phone and laptop with the same data and PIN. Saved in your own Google Drive.
            </p>
          </div>
        </div>
        <ContinueWithGoogleButton onClick={onConnect} busy={status === 'syncing'} testId="sync-connect" />
        {status === 'error' && message && (
          <p className="text-xs text-[var(--color-danger-text)]" role="alert">{message}</p>
        )}
      </div>
    );
  }

  return (
    <div className="tally-card px-4 py-3 flex items-center gap-3" data-testid="sync-card">
      <span className="w-9 h-9 rounded-xl bg-white border border-[#dadce0] grid place-items-center shrink-0">
        <GoogleG className="w-[18px] h-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--color-text)] inline-flex items-center gap-1.5">
          {status === 'error' ? (
            <TriangleAlert className="w-4 h-4 text-[var(--color-warning-text)]" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[var(--color-income)]" />
          )}
          {status === 'error' ? 'Sync paused' : 'Synced with Google Drive'}
        </p>
        <p className="text-[11px] text-[var(--color-text-secondary)] truncate">
          {status === 'error' && message
            ? message
            : `${sync.email ?? 'Google account'} · ${status === 'syncing' ? 'syncing…' : `last synced ${timeAgo(sync.lastSyncAt)}`}`}
        </p>
        <button
          type="button"
          onClick={onDisconnect}
          className="text-[11px] text-[var(--color-text-secondary)] underline underline-offset-2 hover:text-[var(--color-text)]"
        >
          Disconnect
        </button>
      </div>
      <button
        type="button"
        onClick={onSyncNow}
        disabled={status === 'syncing'}
        data-testid="sync-now"
        className="min-h-[38px] px-3 rounded-xl tally-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${status === 'syncing' ? 'animate-spin' : ''}`} />
        Sync now
      </button>
    </div>
  );
}
