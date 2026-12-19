import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { hashPin, verifyPin } from '../utils/crypto';
import { APP_TAGLINE } from '../utils/brand';
import { DevelopedBy } from './DevelopedBy';
import { PWAInstallButton } from './PWAInstallButton';
import { ContinueWithGoogleButton } from './SyncCard';

const PIN_LENGTH = 4;

interface LockScreenProps {
  /** "unlock" = log in with an existing PIN. "setup" = create a PIN (first time, mandatory). */
  mode: 'unlock' | 'setup';
  pinHash?: string;
  pinSalt?: string;
  biometricEnabled?: boolean;
  profileName?: string;
  onUnlock: () => void;
  onPinCreated?: (hash: string, salt: string) => void;
  /** Erase all data on this device (only offered from "Forgot PIN?"). */
  onResetApp?: () => void;
  /** When Google sync is on: sign in with Google again to set a new PIN (keeps data). */
  onResetPinWithGoogle?: () => Promise<void>;
}

/**
 * Branded login screen. Shown every time Tally opens: there are no online accounts,
 * the device PIN is the login. Also used to create the PIN the first time.
 */
export function LockScreen({
  mode,
  pinHash,
  pinSalt,
  biometricEnabled = false,
  profileName,
  onUnlock,
  onPinCreated,
  onResetApp,
  onResetPinWithGoogle,
}: LockScreenProps) {
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetText, setResetText] = useState('');
  const clearTimer = useRef<number | null>(null);

  const name = profileName?.trim();
  const isSetup = mode === 'setup';
  const confirming = isSetup && firstPin !== null;

  const title = isSetup
    ? confirming
      ? 'Confirm your PIN'
      : 'Create your 4-digit PIN'
    : name
      ? `Welcome back, ${name}`
      : 'Welcome back';
  const subtitle = isSetup
    ? confirming
      ? 'Enter the same PIN again.'
      : 'You will use this PIN to log in to Tally every time you open it.'
    : 'Enter your PIN to log in.';

  const complete = useCallback(
    async (pin: string) => {
      setBusy(true);
      try {
        if (!isSetup) {
          if (pinHash && pinSalt && (await verifyPin(pin, pinHash, pinSalt))) {
            onUnlock();
            return;
          }
          setError('Incorrect PIN. Try again.');
        } else if (firstPin === null) {
          setFirstPin(pin);
          setDigits('');
          return;
        } else if (pin === firstPin) {
          const { hash, salt } = await hashPin(pin);
          onPinCreated?.(hash, salt);
          return;
        } else {
          setFirstPin(null);
          setError('PINs did not match. Start again.');
        }
        clearTimer.current = window.setTimeout(() => {
          clearTimer.current = null;
          setDigits('');
        }, 200);
      } finally {
        setBusy(false);
      }
    },
    [isSetup, pinHash, pinSalt, firstPin, onUnlock, onPinCreated]
  );

  const handleDigit = useCallback(
    (d: string) => {
      if (busy) return;
      setError('');
      let current = digits;
      if (clearTimer.current !== null) {
        window.clearTimeout(clearTimer.current);
        clearTimer.current = null;
        current = '';
      }
      // A full row means the previous attempt is finished: start a new one with this digit.
      const next = current.length >= PIN_LENGTH ? d : current + d;
      setDigits(next);
      if (next.length === PIN_LENGTH) void complete(next);
    },
    [busy, digits, complete]
  );

  const handleBackspace = useCallback(() => setDigits((d) => d.slice(0, -1)), []);

  // Physical keyboard support (desktop)
  useEffect(() => {
    if (showReset) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) handleDigit(e.key);
      else if (e.key === 'Backspace') handleBackspace();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDigit, handleBackspace, showReset]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleBiometric = async () => {
    try {
      if (!window.PublicKeyCredential) {
        setError('Biometric unlock is not supported on this device.');
        return;
      }
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      await navigator.credentials.get({
        publicKey: { challenge, timeout: 30000, userVerification: 'preferred' },
      });
      onUnlock();
    } catch {
      setError('Biometric check canceled. Enter your PIN instead.');
    }
  };

  const keyClass =
    'tally-card tally-press h-14 rounded-2xl text-xl font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)] tabular-nums';

  return (
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-[var(--color-bg)] text-[var(--color-text)]"
      data-testid={isSetup ? 'pin-setup' : 'login-screen'}
    >
      <div className="min-h-full flex flex-col items-center px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-xs flex-1 text-center">
          {/* App identity */}
          <img src="./icon-v2.svg" alt="" className="w-14 h-14 rounded-2xl mx-auto shadow-sm" />
          <p className="mt-3 font-display text-2xl font-extrabold tracking-tight">Tally</p>
          <p className="text-sm font-semibold tally-text-primary">{APP_TAGLINE}</p>

          <div className="mt-6 w-11 h-11 mx-auto rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] flex items-center justify-center">
            {isSetup ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <h1 className="mt-3 text-lg font-semibold">{title}</h1>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{subtitle}</p>

          <div
            className="mt-5 flex items-center justify-center gap-3.5"
            aria-label={`Entered ${digits.length} of ${PIN_LENGTH} digits`}
          >
            {Array.from({ length: PIN_LENGTH }, (_, i) => (
              <span
                key={i}
                className={`w-3.5 h-3.5 rounded-full transition-colors ${
                  i < digits.length ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border)]'
                }`}
              />
            ))}
          </div>

          <p className="mt-3 min-h-[1rem] text-xs font-medium text-[var(--color-danger-text)]" role="alert">
            {error}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
              <button key={n} type="button" onClick={() => handleDigit(n)} className={keyClass}>
                {n}
              </button>
            ))}
            {!isSetup && biometricEnabled ? (
              <button
                type="button"
                onClick={handleBiometric}
                aria-label="Log in with biometrics"
                className="h-14 rounded-2xl flex items-center justify-center tally-text-primary hover:bg-[var(--color-surface)] transition-colors"
              >
                <Fingerprint className="w-6 h-6" />
              </button>
            ) : (
              <span aria-hidden="true" />
            )}
            <button type="button" onClick={() => handleDigit('0')} className={keyClass}>
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Backspace"
              className="h-14 rounded-2xl flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] transition-colors"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          {confirming && (
            <button
              type="button"
              onClick={() => {
                setFirstPin(null);
                setDigits('');
              }}
              className="mt-4 text-xs font-semibold tally-text-primary"
            >
              Start over
            </button>
          )}

          {!isSetup && onResetApp && (
            <button
              type="button"
              onClick={() => setShowReset(true)}
              className="mt-4 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text)] underline underline-offset-2"
            >
              Forgot PIN?
            </button>
          )}

          <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-[var(--color-text-secondary)]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            No online account. Your PIN and data stay on this device.
          </p>

          <div className="mt-4">
            <PWAInstallButton />
          </div>
        </div>

        <DevelopedBy className="mt-6" />
      </div>

      {showReset && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-6 text-start">
            <h2 id="reset-title" className="text-lg font-semibold">
              Forgot your PIN?
            </h2>
            {onResetPinWithGoogle && (
              <div className="mt-3 space-y-2">
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Sign in with the Google account you sync with to set a new PIN. Your data is kept.
                </p>
                <ContinueWithGoogleButton
                  label="Set a new PIN with Google"
                  busy={googleBusy}
                  onClick={async () => {
                    setGoogleBusy(true);
                    setGoogleError('');
                    try {
                      await onResetPinWithGoogle();
                    } catch (e) {
                      setGoogleError(e instanceof Error ? e.message : 'Google sign-in failed.');
                    } finally {
                      setGoogleBusy(false);
                    }
                  }}
                />
                {googleError && <p className="text-xs text-[var(--color-danger-text)]">{googleError}</p>}
                <p className="pt-2 text-xs font-semibold text-[var(--color-text)]">Or erase this device</p>
              </div>
            )}
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Tally has no online account, so the PIN cannot be recovered. You can reset the app,
              which <strong className="text-[var(--color-text)]">permanently erases all Tally data on this device</strong>.
              If you exported a backup, you can import it after the reset.
            </p>
            <label htmlFor="reset-confirm" className="mt-4 block text-xs font-semibold">
              Type RESET to confirm
            </label>
            <input
              id="reset-confirm"
              value={resetText}
              onChange={(e) => setResetText(e.target.value)}
              autoComplete="off"
              className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm font-mono"
            />
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowReset(false);
                  setResetText('');
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-[var(--color-border)] text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetText.trim().toUpperCase() !== 'RESET'}
                onClick={() => onResetApp?.()}
                className="flex-1 min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold disabled:opacity-40"
              >
                Erase &amp; reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
