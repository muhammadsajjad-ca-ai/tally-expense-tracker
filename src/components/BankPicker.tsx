import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { BANKS, COUNTRIES, type BankEntry } from '../data/banks';
import type { AccountType, CurrencyCode } from '../types';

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
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bank or wallet (e.g. HBL, SadaPay, Chase)..."
            aria-label="Search bank or wallet"
            className="w-full min-h-[40px] pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
          />
        </div>
        <select
          aria-label="Filter banks by country"
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs max-w-[130px]"
        >
          <option value="ALL_FIRST">All countries</option>
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="max-h-[200px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-[#0D1117]/60 p-2 space-y-3">
        {/* Custom name option */}
        <button
          type="button"
          onClick={() =>
            onSelect({
              bankId: undefined,
              bankLabel: undefined,
              name: '',
              color: '#0F766E',
              type: 'bank',
              countryCode: defaultCountry,
              isCustom: true,
            })
          }
          className="w-full px-3 py-2 rounded-lg border border-dashed border-teal-600/50 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50/60 dark:hover:bg-teal-500/10 text-left"
        >
          + Custom name (enter any bank or account)
        </button>

        {grouped.map((section) => (
          <div key={section.code}>
            <div className="px-1.5 mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {section.flag} {section.name}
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
                    className={`min-h-[42px] px-2.5 py-1.5 rounded-lg border flex items-center gap-2 text-left transition-colors ${
                      active
                        ? 'border-teal-700 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-500/15'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#161B22] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: bank.color }}
                      aria-hidden="true"
                    >
                      {bank.initials}
                    </span>
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate flex-1">
                      {bank.name}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {grouped.length === 0 && (
          <p className="text-center text-xs text-slate-500 py-4">
            No matching bank found. Tap <strong>Custom name</strong> above to add it.
          </p>
        )}
      </div>
    </div>
  );
}
