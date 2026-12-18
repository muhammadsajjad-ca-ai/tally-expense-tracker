import { useEffect } from 'react';
import { ArrowRight, LogIn, ShieldCheck, Wallet, PieChart, FileText } from 'lucide-react';
import { DevelopedBy } from './DevelopedBy';
import { APP_TAGLINE } from '../utils/brand';

interface WelcomeGateProps {
  /** Local profile name, if the user set one. Used for "Continue as …". */
  profileName?: string;
  onEnter: () => void;
}

/**
 * Landing screen shown every time the app is opened (once per browser session).
 * "Open" and "Log in" both enter the app: there are no real accounts, all data stays on the device.
 */
export function WelcomeGate({ profileName, onEnter }: WelcomeGateProps) {
  useEffect(() => {
    window.scrollTo(0, 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') onEnter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEnter]);

  const name = profileName?.trim();

  return (
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-[var(--color-bg)] text-[var(--color-text)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      data-testid="welcome-gate"
    >
      <div className="min-h-full flex flex-col items-center px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-sm flex-1 flex flex-col">
          {/* Brand + actions first, so "Open" is always visible at the top without scrolling */}
          <div className="text-center">
            <img src="./icon.svg" alt="" className="w-16 h-16 rounded-2xl mx-auto shadow-sm" />
            <h1 id="welcome-title" className="mt-4 font-display text-3xl font-extrabold tracking-tight">
              Tally
            </h1>
            <p className="mt-1 text-base font-semibold tally-text-primary">{APP_TAGLINE}</p>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Track income, expenses and budgets across all your accounts.
            </p>
          </div>

          <div className="mt-7 space-y-2.5">
            <button
              type="button"
              autoFocus
              onClick={onEnter}
              data-testid="welcome-open"
              className="w-full min-h-[50px] rounded-xl tally-btn-primary text-base font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors tally-press"
            >
              Open Tally
              <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={onEnter}
              data-testid="welcome-login"
              className="w-full min-h-[50px] rounded-xl tally-card text-base font-semibold inline-flex items-center justify-center gap-2 text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)] transition-colors tally-press"
            >
              <LogIn className="w-4 h-4" />
              {name ? `Continue as ${name}` : 'Log in'}
            </button>
            <p className="pt-1 flex items-center justify-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
              <ShieldCheck className="w-3.5 h-3.5" />
              No account or password needed. Your data stays on this device.
            </p>
          </div>

          <ul className="mt-8 grid grid-cols-3 gap-2 text-center text-[11px] text-[var(--color-text-secondary)]">
            <li className="tally-card rounded-xl px-2 py-3">
              <Wallet className="w-4 h-4 mx-auto mb-1 tally-text-primary" />
              Multi-account &amp; currency
            </li>
            <li className="tally-card rounded-xl px-2 py-3">
              <PieChart className="w-4 h-4 mx-auto mb-1 tally-text-primary" />
              Budgets
            </li>
            <li className="tally-card rounded-xl px-2 py-3">
              <FileText className="w-4 h-4 mx-auto mb-1 tally-text-primary" />
              PDF, Excel &amp; CSV reports
            </li>
          </ul>
        </div>

        <DevelopedBy className="mt-8" />
      </div>
    </div>
  );
}
