import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Calculator, Copy, Delete, Globe2, Loader2, RefreshCw, X } from 'lucide-react';
import type { CurrencyCode } from '../types';
import { CURRENCIES, getCurrencyMeta } from '../data/currencies';
import { fetchLiveUsdRates, getConversionRate, type FetchRatesResult } from '../utils/fx';
import { evaluateExpression } from '../utils/calc';

/** Bottom sheet shell used by both tools. */
function Sheet({ title, icon, onClose, children, testId }: {
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  testId: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      data-testid={testId}
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        style={{ boxShadow: 'var(--shadow-elevated)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-[var(--color-text)] inline-flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[var(--color-primary-soft)] tally-text-primary grid place-items-center">{icon}</span>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] rounded-xl inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function fmtNumber(n: number, maxDecimals = 4): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: maxDecimals });
}

// ---------------- Calculator ----------------
export function CalculatorSheet({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState('');
  const [copied, setCopied] = useState(false);
  const preview = useMemo(() => evaluateExpression(expr), [expr]);

  const press = (k: string) => {
    setCopied(false);
    if (k === 'C') return setExpr('');
    if (k === '⌫') return setExpr((e) => e.slice(0, -1));
    if (k === '=') {
      if (preview !== null) setExpr(String(preview));
      return;
    }
    setExpr((e) => {
      const last = e.slice(-1);
      const isOp = (c: string) => ['+', '-', '×', '÷'].includes(c);
      if (isOp(k)) {
        if (e === '' && k !== '-') return e;
        if (isOp(last)) return k === '-' && last !== '-' ? e + k : e.slice(0, -1) + k;
      }
      if (k === '.') {
        const current = e.split(/[+\-×÷]/).pop() ?? '';
        if (current.includes('.')) return e;
        if (current === '') return e + '0.';
      }
      if (k === '%' && (e === '' || isOp(last) || last === '%')) return e;
      return (e + k).slice(0, 60);
    });
  };

  // Physical keyboard support
  useEffect(() => {
    const map: Record<string, string> = { '*': '×', x: '×', '/': '÷', Enter: '=', '=': '=', Backspace: '⌫', Escape: '', Delete: 'C' };
    const onKey = (e: KeyboardEvent) => {
      const k = map[e.key] ?? e.key;
      if (/^[0-9.+\-×÷%=⌫C]$/.test(k)) {
        e.preventDefault();
        press(k);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const keys = ['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '00', '0', '.', '='];
  const keyClass = (k: string) =>
    k === '='
      ? 'tally-btn-primary'
      : ['÷', '×', '-', '+', '%'].includes(k)
        ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
        : ['C', '⌫'].includes(k)
          ? 'bg-[var(--color-bg)] text-[var(--color-text-secondary)]'
          : 'bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)]';

  return (
    <Sheet title="Calculator" icon={<Calculator className="w-4 h-4" />} onClose={onClose} testId="calculator-sheet">
      <div className="rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] px-4 py-3 text-end">
        <div className="min-h-[24px] text-sm font-mono text-[var(--color-text-secondary)] break-all" data-testid="calc-expr">
          {expr || '0'}
        </div>
        <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[var(--color-text)] break-all" data-testid="calc-result">
          {preview !== null ? fmtNumber(preview, 8) : expr ? '…' : '0'}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            aria-label={k === '⌫' ? 'Backspace' : k === 'C' ? 'Clear' : undefined}
            className={`h-14 rounded-2xl text-xl font-semibold font-mono active:scale-[0.97] transition-transform ${keyClass(k)}`}
          >
            {k === '⌫' ? <Delete className="w-5 h-5 mx-auto" /> : k === '-' ? '−' : k}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={preview === null}
        onClick={async () => {
          if (preview === null) return;
          try {
            await navigator.clipboard.writeText(String(preview));
            setCopied(true);
          } catch {}
        }}
        className="mt-3 w-full min-h-[42px] rounded-xl border border-[var(--color-border)] text-sm font-medium text-[var(--color-text)] inline-flex items-center justify-center gap-2 disabled:opacity-40"
      >
        <Copy className="w-4 h-4" />
        {copied ? 'Copied' : 'Copy result'}
      </button>
    </Sheet>
  );
}

// ---------------- Currency converter ----------------
const POPULAR: CurrencyCode[] = ['USD', 'PKR', 'EUR', 'GBP', 'AED', 'SAR', 'JPY', 'CNY', 'CAD', 'INR'] as CurrencyCode[];

function CurrencySelect({ id, value, onChange, label }: { id: string; value: CurrencyCode; onChange: (c: CurrencyCode) => void; label: string }) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as CurrencyCode)}
      className="min-h-[46px] w-[44%] max-w-[180px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-sm font-semibold"
    >
      {CURRENCIES.map((c) => (
        <option key={c.code} value={c.code}>
          {c.flag} {c.code} · {c.name}
        </option>
      ))}
    </select>
  );
}

export function CurrencyConverterSheet({
  usdRates,
  ratesUpdatedAt,
  defaultTo,
  onClose,
  onRatesFetched,
}: {
  usdRates: Record<string, number>;
  ratesUpdatedAt?: number;
  defaultTo: CurrencyCode;
  onClose: () => void;
  onRatesFetched: (r: FetchRatesResult) => void;
}) {
  const [amount, setAmount] = useState('1');
  const [from, setFrom] = useState<CurrencyCode>((defaultTo === 'USD' ? 'EUR' : 'USD') as CurrencyCode);
  const [to, setTo] = useState<CurrencyCode>(defaultTo);
  const [rates, setRates] = useState(usdRates);
  const [updatedAt, setUpdatedAt] = useState<number | undefined>(ratesUpdatedAt);
  const [state, setState] = useState<'idle' | 'loading' | 'live' | 'offline'>('idle');

  const refresh = async () => {
    setState('loading');
    try {
      const r = await fetchLiveUsdRates();
      setRates(r.usdRates);
      setUpdatedAt(r.updatedAt);
      setState('live');
      onRatesFetched(r);
    } catch {
      setState('offline');
    }
  };

  // Get today's rates when opened (if they are older than 1 hour)
  useEffect(() => {
    if (!ratesUpdatedAt || Date.now() - ratesUpdatedAt > 60 * 60 * 1000) void refresh();
    else setState('live');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = Number.parseFloat(amount.replace(/,/g, ''));
  const rate = getConversionRate(from, to, rates);
  const result = Number.isFinite(value) ? value * rate : NaN;
  const toMeta = getCurrencyMeta(to);
  const fromMeta = getCurrencyMeta(from);

  return (
    <Sheet title="Currency converter" icon={<Globe2 className="w-4 h-4" />} onClose={onClose} testId="converter-sheet">
      <label htmlFor="fx-amount" className="text-xs font-semibold text-[var(--color-text-secondary)]">Amount</label>
      <div className="mt-1 flex gap-2">
        <input
          id="fx-amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
          className="flex-1 min-w-0 min-h-[46px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-lg font-mono font-semibold"
          data-testid="fx-amount"
        />
        <CurrencySelect id="fx-from" label="From currency" value={from} onChange={setFrom} />
      </div>

      <div className="my-2 flex items-center gap-2">
        <span className="h-px flex-1 bg-[var(--color-border)]" />
        <button
          type="button"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
          aria-label="Swap currencies"
          className="w-10 h-10 rounded-full tally-btn-primary grid place-items-center"
          data-testid="fx-swap"
        >
          <ArrowDownUp className="w-4 h-4" />
        </button>
        <span className="h-px flex-1 bg-[var(--color-border)]" />
      </div>

      <div className="flex gap-2 items-stretch">
        <div
          className="flex-1 min-w-0 min-h-[46px] px-3 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] text-lg font-mono font-bold flex items-center break-all"
          data-testid="fx-result"
        >
          {Number.isFinite(result) ? fmtNumber(result, toMeta.decimals > 0 ? Math.max(2, toMeta.decimals) : 2) : '—'}
        </div>
        <CurrencySelect id="fx-to" label="To currency" value={to} onChange={setTo} />
      </div>

      <p className="mt-3 text-sm text-[var(--color-text)] font-medium" data-testid="fx-rate">
        1 {fromMeta.code} = {fmtNumber(rate, 4)} {toMeta.code}
        <span className="text-[var(--color-text-secondary)]"> · 1 {toMeta.code} = {fmtNumber(rate ? 1 / rate : 0, 6)} {fromMeta.code}</span>
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Popular currencies">
        {POPULAR.filter((c) => c !== from).slice(0, 8).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setTo(c)}
            aria-pressed={to === c}
            className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold ${
              to === c ? 'tally-btn-primary' : 'border border-[var(--color-border)] text-[var(--color-text-secondary)]'
            }`}
          >
            {getCurrencyMeta(c).flag} {c}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 text-[11px] text-[var(--color-text-secondary)]">
        <span data-testid="fx-status">
          {state === 'loading'
            ? 'Getting today’s rates…'
            : state === 'offline'
              ? `Offline: using saved rates${updatedAt ? ` from ${new Date(updatedAt).toLocaleString()}` : ''}`
              : `Live market rates · updated ${updatedAt ? new Date(updatedAt).toLocaleString() : 'just now'}`}
        </span>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={state === 'loading'}
          className="min-h-[32px] px-2.5 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] inline-flex items-center gap-1.5 font-semibold disabled:opacity-50"
        >
          {state === 'loading' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Refresh
        </button>
      </div>
      <p className="mt-2 text-[10px] text-[var(--color-text-secondary)]">
        Mid-market rates for reference. Banks and exchange shops usually charge a little more.
      </p>
    </Sheet>
  );
}

/** Two buttons shown on Home. */
export function HomeToolsRow({ onCalculator, onConverter }: { onCalculator: () => void; onConverter: () => void }) {
  const btn =
    'tally-card tally-press min-h-[56px] px-3 rounded-2xl flex items-center gap-2.5 text-start hover:bg-[var(--color-surface-elevated)]';
  return (
    <div className="grid grid-cols-2 gap-2.5" data-testid="home-tools">
      <button type="button" onClick={onCalculator} className={btn} data-testid="open-calculator">
        <span className="w-9 h-9 rounded-xl bg-[var(--color-primary-soft)] tally-text-primary grid place-items-center shrink-0">
          <Calculator className="w-[18px] h-[18px]" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[var(--color-text)]">Calculator</span>
          <span className="block text-[11px] text-[var(--color-text-secondary)] truncate">Quick sums</span>
        </span>
      </button>
      <button type="button" onClick={onConverter} className={btn} data-testid="open-converter">
        <span className="w-9 h-9 rounded-xl bg-[var(--color-transfer-soft)] text-[var(--color-transfer-text)] grid place-items-center shrink-0">
          <Globe2 className="w-[18px] h-[18px]" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[var(--color-text)]">Currency</span>
          <span className="block text-[11px] text-[var(--color-text-secondary)] truncate">Today&apos;s rates</span>
        </span>
      </button>
    </div>
  );
}
