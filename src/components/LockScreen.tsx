import { useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import { verifyPin } from '../utils/crypto';

interface LockScreenProps {
  pinHash?: string;
  pinSalt?: string;
  biometricEnabled: boolean;
  onUnlock: () => void;
}

export function LockScreen({ pinHash, pinSalt, biometricEnabled, onUnlock }: LockScreenProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');

  const handleDigit = async (d: string) => {
    setError('');
    if (digits.length >= 6) return;
    const next = digits + d;
    setDigits(next);
    if (next.length === 4 && pinHash && pinSalt) {
      const ok = await verifyPin(next, pinHash, pinSalt);
      if (ok) {
        onUnlock();
      } else {
        setError('Incorrect PIN. Try again.');
        setTimeout(() => setDigits(''), 220);
      }
    }
  };

  const handleBiometric = async () => {
    try {
      if (!window.PublicKeyCredential) {
        setError('Biometric unlock is not supported on this device.');
        return;
      }
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      await navigator.credentials.get({
        publicKey: {
          challenge,
          timeout: 30000,
          userVerification: 'preferred',
        },
      });
      onUnlock();
    } catch {
      setError('Biometric check canceled. Enter your PIN instead.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D1117] flex items-center justify-center p-4">
      <div className="w-full max-w-xs text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-teal-700/10 text-teal-700 dark:bg-teal-500/15 dark:text-teal-400 flex items-center justify-center mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Tally is locked</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Enter your 4-digit PIN to continue
        </p>

        <div className="mt-6 flex items-center justify-center gap-3.5" aria-label={`Entered ${digits.length} of 4 digits`}>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`w-3.5 h-3.5 rounded-full transition-colors ${
                i < digits.length
                  ? 'bg-teal-700 dark:bg-teal-400'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}

        <div className="mt-8 grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => handleDigit(n)}
              className="h-14 rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 text-xl font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.97] transition-all tabular-nums"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={handleBiometric}
            disabled={!biometricEnabled}
            aria-label="Unlock with biometrics"
            className="h-14 rounded-2xl flex items-center justify-center text-teal-700 dark:text-teal-400 disabled:opacity-25 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
          >
            <Fingerprint className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 text-xl font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.97] transition-all tabular-nums"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setDigits((d) => d.slice(0, -1))}
            aria-label="Backspace"
            className="h-14 rounded-2xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
