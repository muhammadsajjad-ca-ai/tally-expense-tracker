import { useEffect } from 'react';
import { ArrowRight, KeyRound, ShieldCheck, Wallet, PieChart, FileText } from 'lucide-react';
import { DevelopedBy } from './DevelopedBy';
import { PWAInstallButton } from './PWAInstallButton';
import { APP_TAGLINE } from '../utils/brand';

interface WelcomeGateProps {
  onEnter: () => void;
}

/**
 * First-time landing screen (before setup). Returning users see the PIN login screen instead.
 * There are no online accounts: all data stays on the device, protected by a PIN set during setup.
 */
export function WelcomeGate({ onEnter }: WelcomeGateProps) {
  useEffect(() => {
    window.scrollTo(0, 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') onEnter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEnter]);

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
              Get started
              <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
            </button>
            <PWAInstallButton />
            <p className="pt-1 flex items-start justify-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
              <KeyRound className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              No sign-up needed. You will create a 4-digit PIN to log in each time.
            </p>
            <p className="flex items-center justify-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Your data stays on this device.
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
