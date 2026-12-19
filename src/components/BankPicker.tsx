import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { BANKS, COUNTRIES, type BankEntry } from '../data/banks';
import type { AccountType, CurrencyCode } from '../types';
import { FlagBadge } from './FlagBadge';

interface BankPickerProps {
  defaultCountry: string;
  selectedBankId?: string;
  onSelect: (selection: {
    bankId?: string;
    bankLabel?: string;
    name: string;
    color: string;
    type: AccountType;
    countryCode: string;
    currency?: CurrencyCode;
    isCustom: boolean;
  }) => void;
}

export function BankPicker({ defaultCountry, selectedBankId, onSelect }: BankPickerProps) {
  const [query, setQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState<string>('ALL_FIRST');

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = BANKS.filter((b) => {
      if (countryFilter !== 'ALL_FIRST' && countryFilter !== 'ALL' && b.country !== countryFilter) {
        return false;
      }
      if (!q) return true;
      const countryName = COUNTRIES.find((c) => c.code === b.country)?.name ?? '';
      return `${b.name} ${b.type} ${countryName}`.toLowerCase().includes(q);
    });

    const orderedCountries = [...COUNTRIES].sort((a, b) => {
      if (a.code === defaultCountry) return -1;
      if (b.code === defaultCountry) return 1;
      if (a.code === 'GENERIC') return 1;
      if (b.code === 'GENERIC') return -1;
      return a.name.localeCompare(b.name);
    });

    const sections: { code: string; name: string; flag: string; items: BankEntry[] }[] = [];
    for (const c of orderedCountries) {
      const items = matches.filter((b) => b.country === c.code);
      if (items.length > 0) sections.push({ ...c, items });
    }
    return sections;
  }, [query, countryFilter, defaultCountry]);

  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[var(--color-text-secondary)] absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bank or wallet (e.g. HBL, SadaPay, Chase)..."
            aria-label="Search bank or wallet"
            className="w-full min-h-[40px] ps-8 pe-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-xs text-[var(--color-text)]"
          />
        </div>
        <select
          aria-label="Filter banks by country"
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="min-h-[40px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-xs text-[var(--color-text)] max-w-[140px]"
        >
          <option value="ALL_FIRST">All countries</option>
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code === 'GENERIC' ? c.name : `${c.code} · ${c.name}`}
            </option>
          ))}
        </select>
      </div>

      <div className="max-h-[200px] overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2 space-y-3">
        {/* Custom name option */}
        <button
          type="button"
          onClick={() =>
            onSelect({
              bankId: undefined,
              bankLabel: undefined,
              name: '',
              color: '#4F46E5',
              type: 'bank',
              countryCode: defaultCountry,
              isCustom: true,
            })
          }
          className="w-full px-3 py-2 rounded-xl border border-dashed border-[var(--color-primary)]/50 text-xs font-semibold tally-text-primary hover:bg-[var(--color-primary-soft)]/45 text-start transition-colors"
        >
          + Custom name (enter any bank or account)
        </button>

        {grouped.map((section) => (
          <div key={section.code}>
            <div className="px-1.5 mb-1.5 text-[11px] font-semibold text-[var(--color-text-secondary)] flex items-center gap-1.5">
              {section.code !== 'GENERIC' && <FlagBadge code={section.code} kind="country" size="sm" />}
              <span>{section.name}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {section.items.map((bank) => {
                const active = selectedBankId === bank.id;
                return (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() =>
                      onSelect({
                        bankId: bank.id,
                        bankLabel: bank.name,
                        name: bank.name,
                        color: bank.color,
                        type: bank.type,
                        countryCode: bank.country,
                        currency: bank.defaultCurrency,
                        isCustom: false,
                      })
                    }
                    className={`min-h-[42px] px-2.5 py-1.5 rounded-xl border flex items-center gap-2 text-start transition-colors ${
                      active
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/50'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/35'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: bank.color }}
                      aria-hidden="true"
                    >
                      {bank.initials}
                    </span>
                    <span className="text-xs font-medium text-[var(--color-text)] truncate flex-1">
                      {bank.name}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 tally-text-primary shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {grouped.length === 0 && (
          <p className="text-center text-xs text-[var(--color-text-secondary)] py-4">
            No matching bank found. Tap <strong>Custom name</strong> above to add it.
          </p>
        )}
      </div>
    </div>
  );
}
