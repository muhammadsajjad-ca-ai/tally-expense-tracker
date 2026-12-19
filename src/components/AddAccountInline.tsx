import { useState } from 'react';
import { Banknote, Check, X } from 'lucide-react';
import type { AccountType, CurrencyCode } from '../types';
import { CURRENCIES } from '../data/currencies';
import { BankPicker } from './BankPicker';

export interface NewAccountInput {
  name: string;
  type: AccountType;
  bankId?: string;
  bankLabel?: string;
  color: string;
  countryCode: string;
  currency: CurrencyCode;
  startingBalance: number;
}

interface AddAccountInlineProps {
  defaultCountry: string;
  defaultCurrency: CurrencyCode;
  onAdd: (acc: NewAccountInput) => void;
  onCancel: () => void;
}

/** Small "add a bank or cash account" form shown inside the Add expense/income sheet. */
export function AddAccountInline({ defaultCountry, defaultCurrency, onAdd, onCancel }: AddAccountInlineProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [bankId, setBankId] = useState<string | undefined>();
  const [bankLabel, setBankLabel] = useState<string | undefined>();
  const [color, setColor] = useState('#4F46E5');
  const [countryCode, setCountryCode] = useState(defaultCountry);
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [balance, setBalance] = useState('');
  const [error, setError] = useState('');

  const pickCash = () => {
    setName('Cash');
    setType('cash');
    setBankId(undefined);
    setBankLabel(undefined);
    setColor('#16A34A');
    setError('');
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Pick a bank, tap Cash, or type a name.');
      return;
    }
    const parsed = Number.parseFloat(balance.replace(/,/g, ''));
    onAdd({
      name: trimmed.slice(0, 60),
      type,
      bankId,
      bankLabel,
      color,
      countryCode,
      currency,
      startingBalance: Number.isFinite(parsed) ? parsed : 0,
    });
  };

  return (
    <div className="rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-bg)] p-2.5 space-y-2.5" data-testid="add-account-inline">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[var(--color-text)]">Add a new bank or cash</p>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel adding account"
          className="min-w-[32px] min-h-[32px] rounded-lg inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={pickCash}
        aria-pressed={type === 'cash'}
        data-testid="add-account-cash"
        className={`w-full min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-2 ${
          type === 'cash'
            ? 'tally-btn-primary'
            : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
        }`}
      >
        <Banknote className="w-4 h-4" />
        Cash (money in hand)
      </button>

      <BankPicker
        defaultCountry={defaultCountry}
        selectedBankId={bankId}
        onSelect={(sel) => {
          setBankId(sel.bankId);
          setBankLabel(sel.bankLabel);
          setType(sel.type);
          setColor(sel.color);
          setCountryCode(sel.countryCode);
          if (sel.currency) setCurrency(sel.currency);
          setName(sel.isCustom ? '' : sel.name);
          setError('');
        }}
      />

      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <label htmlFor="na-name" className="block text-[11px] font-medium text-[var(--color-text-secondary)] mb-1">
            Name
          </label>
          <input
            id="na-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            placeholder="e.g. Meezan Savings, Cash, JazzCash"
            className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-sm"
          />
        </div>
        <div>
          <label htmlFor="na-balance" className="block text-[11px] font-medium text-[var(--color-text-secondary)] mb-1">
            Current balance
          </label>
          <input
            id="na-balance"
            type="number"
            inputMode="decimal"
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            placeholder="0"
            className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-sm font-mono"
          />
        </div>
        <div>
          <label htmlFor="na-currency" className="block text-[11px] font-medium text-[var(--color-text-secondary)] mb-1">
            Currency
          </label>
          <select
            id="na-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="w-full min-h-[40px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-sm font-semibold"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="text-xs text-[var(--color-danger-text)]" role="alert">{error}</p>}

      <button
        type="button"
        onClick={submit}
        data-testid="add-account-save"
        className="w-full min-h-[42px] rounded-xl tally-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2"
      >
        <Check className="w-4 h-4" />
        Add &amp; use for this entry
      </button>
    </div>
  );
}
