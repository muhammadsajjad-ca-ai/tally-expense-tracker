import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Check,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Account,
  AccountType,
  AppData,
  Category,
  CurrencyCode,
  RecurringFrequency,
  RecurringRule,
  SmartRule,
} from '../types';
import { COUNTRIES } from '../data/banks';
import { CURRENCIES, formatMoney, getCurrencyMeta } from '../data/currencies';
import { CATEGORY_COLORS, ICON_NAMES } from '../data/icons';
import {
  computeAccountBalances,
  monthlyEquivalent,
  todayISO,
} from '../utils/finance';
import { isRatesStale } from '../utils/fx';
import { AmountPair } from './AmountPair';
import { BankBadge } from './BankBadge';
import { BankPicker } from './BankPicker';
import { CategoryIcon } from './CategoryIcon';
import { EmptyStateIllustration } from './EmptyStateIllustration';
import { FlagBadge } from './FlagBadge';

/* ---------------- ACCOUNTS ---------------- */
export function AccountsManager({
  data,
  onSaveAccount,
  onDeleteAccount,
  onMoveAccount,
  onToggleArchiveAccount,
  onChangeCountry,
}: {
  data: AppData;
  onSaveAccount: (acc: Account) => void;
  onDeleteAccount: (id: string) => void;
  onMoveAccount: (id: string, dir: -1 | 1) => void;
  onToggleArchiveAccount: (id: string) => void;
  onChangeCountry: (code: string) => void;
}) {
  const balances = computeAccountBalances(data.accounts, data.transactions);
  const displayCur = data.settings.displayCurrency || data.settings.defaultCurrency;
  const usdRates = data.settings.usdRates;
  const overrides = data.settings.manualRateOverrides;
  const enabledCurrencies = data.settings.enabledCurrencies?.length
    ? data.settings.enabledCurrencies
    : [displayCur];

  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Partial<Account> | null>(null);
  const [useBankPicker, setUseBankPicker] = useState(true);

  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.accounts
      .filter((a) => (showArchived ? true : !a.archived))
      .filter((a) => {
        if (!q) return true;
        return `${a.name} ${a.bankLabel ?? ''} ${a.type} ${a.currency}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.order - b.order);
  }, [data.accounts, showArchived, query]);

  const archivedCount = data.accounts.filter((a) => a.archived).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim()) return;
    onSaveAccount({
      id: editing.id ?? `acc_${Date.now()}`,
      name: editing.name.trim(),
      bankId: editing.bankId,
      bankLabel: editing.bankLabel,
      countryCode: editing.countryCode ?? data.settings.countryCode,
      type: editing.type ?? 'bank',
      currency: editing.currency ?? displayCur,
      initialBalance: Number(editing.initialBalance) || 0,
      color: editing.color ?? CATEGORY_COLORS[0],
      icon: editing.icon ?? 'building-2',
      archived: Boolean(editing.archived),
      order: editing.order ?? data.accounts.length,
      createdAt: editing.createdAt ?? Date.now(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--color-text)]">Accounts &amp; Banks</h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Searchable banks &amp; wallets by country, multiple accounts per bank, reorder &amp; archive.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setUseBankPicker(true);
            setEditing({
              name: '',
              type: 'bank',
              currency: displayCur,
              initialBalance: 0,
              color: CATEGORY_COLORS[0],
              icon: 'building-2',
              countryCode: data.settings.countryCode,
            });
          }}
          className="min-h-[40px] px-4 rounded-xl tally-btn-primary tally-press text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Add account
        </button>
      </div>

      {/* Country selector for bank grouping */}
      <div className="tally-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[var(--color-text)]">Your country</div>
          <div className="text-xs text-[var(--color-text-secondary)]">
            Shows your local banks &amp; mobile wallets first when adding an account.
          </div>
        </div>
        <select
          aria-label="Select country"
          value={data.settings.countryCode || 'PK'}
          onChange={(e) => onChangeCountry(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm font-medium"
        >
          {COUNTRIES.filter((c) => c.code !== 'GENERIC').map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} · {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Search + archived toggle */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-[var(--color-text-secondary)] absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search accounts or banks..."
            aria-label="Search accounts"
            className="w-full min-h-[42px] ps-9 pe-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs sm:text-sm"
          />
        </div>
        {archivedCount > 0 && (
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-medium transition-colors ${
              showArchived
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]'
            }`}
          >
            {showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
          </button>
        )}
      </div>

      {/* Accounts list */}
      <div className="space-y-2.5">
        {ordered.length === 0 ? (
          <div className="tally-card p-10 text-center space-y-2">
            <EmptyStateIllustration kind="accounts" className="w-24 h-20" />
            <p className="text-xs text-[var(--color-text-secondary)]">
              No matching accounts found.
            </p>
          </div>
        ) : (
          ordered.map((acc, idx) => (
            <div
              key={acc.id}
              className={`tally-card p-4 flex flex-wrap items-center justify-between gap-3 ${
                acc.archived ? 'opacity-65' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <BankBadge bankId={acc.bankId} name={acc.name} color={acc.color} icon={acc.icon} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--color-text)] truncate">
                    {acc.name}
                    {acc.archived ? ' (Archived)' : ''}
                  </div>
                  <div className="text-xs text-[var(--color-text-secondary)] capitalize truncate">
                    {acc.bankLabel && acc.bankLabel !== acc.name ? `${acc.bankLabel} · ` : ''}
                    {acc.type} · {acc.currency}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                <AmountPair
                  amount={balances[acc.id] ?? 0}
                  currency={acc.currency}
                  displayCurrency={displayCur}
                  usdRates={usdRates}
                  manualOverrides={overrides}
                  className="text-sm font-bold text-[var(--color-text)]"
                />
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveAccount(acc.id, -1)}
                    aria-label={`Move ${acc.name} up`}
                    className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-[var(--color-text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-25"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === ordered.length - 1}
                    onClick={() => onMoveAccount(acc.id, 1)}
                    aria-label={`Move ${acc.name} down`}
                    className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-[var(--color-text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-25"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleArchiveAccount(acc.id)}
                    aria-label={acc.archived ? `Restore ${acc.name}` : `Archive ${acc.name}`}
                    className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-[var(--color-text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                  >
                    {acc.archived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUseBankPicker(!acc.id);
                      setEditing(acc);
                    }}
                    className="text-xs font-semibold tally-text-primary hover:underline min-h-[32px] px-1.5"
                  >
                    Edit
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Account Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing.id ? 'Edit account' : 'New account'}
        >
          <form
            onSubmit={submit}
            className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-3.5 shadow-[var(--shadow-elevated)]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                {editing.id ? 'Edit account' : 'New account'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close"
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!editing.id && useBankPicker && (
              <div>
                <span className="block text-xs font-medium text-slate-500 mb-1.5">
                  Choose a bank or wallet
                </span>
                <BankPicker
                  defaultCountry={data.settings.countryCode || 'PK'}
                  selectedBankId={editing.bankId}
                  onSelect={(sel) => {
                    setEditing((a) => ({
                      ...a,
                      bankId: sel.bankId,
                      bankLabel: sel.bankLabel,
                      name: sel.isCustom ? '' : sel.name,
                      color: sel.color,
                      type: sel.type,
                      countryCode: sel.countryCode,
                      currency: sel.currency ?? a?.currency ?? displayCur,
                    }));
                    if (sel.isCustom) setUseBankPicker(false);
                  }}
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="acc-name" className="text-xs font-medium text-slate-500">
                  Account label (e.g. HBL Salary, HBL Savings)
                </label>
                {!editing.id && !useBankPicker && (
                  <button
                    type="button"
                    onClick={() => setUseBankPicker(true)}
                    className="text-[11px] font-semibold tally-text-primary hover:underline"
                  >
                    Pick bank
                  </button>
                )}
              </div>
              <input
                id="acc-name"
                type="text"
                required
                value={editing.name ?? ''}
                onChange={(e) => setEditing((a) => ({ ...a, name: e.target.value }))}
                placeholder="e.g. HBL Salary, Cash Wallet, SadaPay"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="acc-type" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Type
                </label>
                <select
                  id="acc-type"
                  value={editing.type ?? 'bank'}
                  onChange={(e) => {
                    const accType = e.target.value as AccountType;
                    const iconByType: Record<AccountType, string> = {
                      bank: 'building-2',
                      cash: 'banknote',
                      wallet: 'wallet',
                      card: 'credit-card',
                      savings: 'piggy-bank',
                      investment: 'trending-up',
                      crypto: 'coins',
                    };
                    setEditing((a) => ({ ...a, type: accType, icon: iconByType[accType] }));
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm"
                >
                  <option value="bank">Bank</option>
                  <option value="cash">Cash</option>
                  <option value="wallet">Mobile Wallet</option>
                  <option value="card">Credit / Debit Card</option>
                  <option value="savings">Savings</option>
                  <option value="investment">Investment</option>
                  <option value="crypto">Crypto</option>
                </select>
              </div>
              <div>
                <label htmlFor="acc-cur" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Currency
                </label>
                <select
                  id="acc-cur"
                  value={editing.currency ?? displayCur}
                  onChange={(e) => setEditing((a) => ({ ...a, currency: e.target.value }))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm"
                >
                  {Array.from(new Set([...enabledCurrencies, editing.currency ?? displayCur, ...CURRENCIES.slice(0, 20).map((c) => c.code)])).map(
                    (code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="acc-init" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Starting balance
              </label>
              <input
                id="acc-init"
                type="number"
                step="any"
                value={editing.initialBalance ?? 0}
                onChange={(e) =>
                  setEditing((a) => ({ ...a, initialBalance: Number(e.target.value) }))
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm font-mono tabular-nums"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.slice(0, 8).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setEditing((a) => ({ ...a, color: col }))}
                  aria-label={`Color ${col}`}
                  className={`w-7 h-7 rounded-full border-2 ${
                    editing.color === col
                      ? 'border-[var(--color-text)] scale-110'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              {editing.id && data.accounts.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAccount(editing.id!);
                    setEditing(null);
                  }}
                  aria-label="Delete account"
                  className="min-h-[44px] px-3 rounded-xl text-[var(--color-expense-text)] hover:bg-[var(--color-expense-soft)]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl tally-btn-primary tally-press text-sm font-semibold"
              >
                Save account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ---------------- MULTI-CURRENCY & LIVE EXCHANGE RATES ---------------- */
export function CurrenciesManager({
  data,
  onToggleCurrency,
  onChangeDisplayCurrency,
  onRefreshLiveRates,
  onSetManualOverride,
  onRemoveManualOverride,
}: {
  data: AppData;
  onToggleCurrency: (code: CurrencyCode) => void;
  onChangeDisplayCurrency: (code: CurrencyCode) => void;
  onRefreshLiveRates: () => Promise<void>;
  onSetManualOverride: (from: CurrencyCode, to: CurrencyCode, rate: number) => void;
  onRemoveManualOverride: (pairKey: string) => void;
}) {
  const { settings } = data;
  const enabled = settings.enabledCurrencies ?? [settings.defaultCurrency];
  const displayCur = settings.displayCurrency || settings.defaultCurrency;
  const stale = isRatesStale(settings.ratesUpdatedAt);

  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [ovFrom, setOvFrom] = useState<CurrencyCode>(enabled[1] ?? 'EUR');
  const [ovTo, setOvTo] = useState<CurrencyCode>(displayCur);
  const [ovRate, setOvRate] = useState('');

  const filteredCurrencies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CURRENCIES.filter((c) => {
      if (!q) return true;
      return `${c.code} ${c.name} ${c.symbol}`.toLowerCase().includes(q);
    });
  }, [search]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshLiveRates();
    } finally {
      setRefreshing(false);
    }
  };

  const overrideEntries = Object.entries(settings.manualRateOverrides ?? {});

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-[var(--color-text)]">
          Currencies &amp; Exchange Rates
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Enable multiple world currencies ({CURRENCIES.length} available). Live rates cache locally for offline use.
        </p>
      </div>

      {/* Live rate status & refresh */}
      <div className="tally-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-[var(--color-text)]">
              Exchange rate cache
            </div>
            <div className="text-xs text-[var(--color-text-secondary)]">
              {settings.ratesUpdatedAt
                ? `Last updated: ${new Date(settings.ratesUpdatedAt).toLocaleString()} (${settings.ratesSource ?? 'cache'})`
                : 'Using bundled offline default rates'}
            </div>
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            className="min-h-[40px] px-4 rounded-xl tally-btn-primary tally-press disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Updating...' : 'Refresh live rates'}
          </button>
        </div>

        {stale && (
          <div className="flex items-center gap-2 text-xs text-[var(--color-warning-text)] bg-[var(--color-warning-soft)] px-3 py-2 rounded-xl border border-amber-200/70 dark:border-amber-500/20">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Rates are older than 7 days. Refresh when online for current conversions.</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--color-border)]/70">
          <span className="text-xs font-medium text-[var(--color-text)]">
            Active display currency
          </span>
          <select
            aria-label="Active display currency"
            value={displayCur}
            onChange={(e) => onChangeDisplayCurrency(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs font-semibold"
          >
            {enabled.map((code) => {
              const m = getCurrencyMeta(code);
              return (
                <option key={code} value={code}>
                  {code} — {m.name}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Manual Override Editor */}
      <div className="tally-card p-4 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--color-text)]">
            Manual rate overrides
          </h3>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Override any currency pair when your bank uses a custom conversion rate.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = Number.parseFloat(ovRate);
            if (!Number.isFinite(val) || val <= 0 || ovFrom === ovTo) return;
            onSetManualOverride(ovFrom, ovTo, val);
            setOvRate('');
          }}
          className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text)]"
        >
          <span>1</span>
          <select
            aria-label="From currency"
            value={ovFrom}
            onChange={(e) => setOvFrom(e.target.value)}
            className="min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] font-semibold"
          >
            {enabled.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span>=</span>
          <input
            type="number"
            step="any"
            min="0.00001"
            required
            value={ovRate}
            onChange={(e) => setOvRate(e.target.value)}
            placeholder="e.g. 278.5"
            className="w-28 min-h-[38px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] font-mono tabular-nums"
          />
          <select
            aria-label="To currency"
            value={ovTo}
            onChange={(e) => setOvTo(e.target.value)}
            className="min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] font-semibold"
          >
            {enabled.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button
            type="submit"
            className="min-h-[38px] px-3.5 rounded-xl tally-btn-primary tally-press font-semibold"
          >
            Save override
          </button>
        </form>

        {overrideEntries.length > 0 && (
          <div className="divide-y divide-[var(--color-border)]/70 pt-2">
            {overrideEntries.map(([pair, val]) => {
              const [from, to] = pair.split('_');
              return (
                <div key={pair} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-mono font-medium text-[var(--color-text)]">
                    1 {from} = {val} {to}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveManualOverride(pair)}
                    className="text-[var(--color-expense-text)] hover:underline min-h-[28px]"
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Enabled currencies picker (156 currencies) */}
      <div className="tally-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">
            Enabled currencies ({enabled.length})
          </h3>
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[var(--color-text-secondary)] absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 156 currencies..."
              aria-label="Search currencies"
              className="w-full min-h-[38px] ps-8 pe-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto p-0.5">
          {filteredCurrencies.map((c) => {
            const isOn = enabled.includes(c.code);
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => onToggleCurrency(c.code)}
                className={`min-h-[46px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-start transition-colors ${
                  isOn
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/50'
                    : 'border-[var(--color-border)] hover:bg-black/[0.025] dark:hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FlagBadge code={c.code} size="md" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--color-text)]">
                      {c.code} <span className="font-normal text-[var(--color-text-secondary)]">({c.symbol})</span>
                    </div>
                    <div className="text-[11px] text-[var(--color-text-secondary)] truncate">
                      {c.name}
                    </div>
                  </div>
                </div>
                {isOn && <Check className="w-4 h-4 tally-text-primary shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- CATEGORIES & SUBCATEGORIES ---------------- */
export function CategoriesManager({
  data,
  onSaveCategory,
  onDeleteCategory,
  onMoveCategory,
}: {
  data: AppData;
  onSaveCategory: (cat: Category) => void;
  onDeleteCategory: (id: string) => void;
  onMoveCategory: (id: string, dir: -1 | 1) => void;
}) {
  const [kindTab, setKindTab] = useState<'expense' | 'income'>('expense');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<(Partial<Category> & { subText?: string }) | null>(null);

  const q = query.trim().toLowerCase();
  const list = data.categories
    .filter((c) => c.kind === kindTab)
    .filter((c) => (!q ? true : `${c.name} ${c.subcategories.join(' ')}`.toLowerCase().includes(q)))
    .sort((a, b) => a.order - b.order);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim()) return;
    const subs = (editing.subText ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onSaveCategory({
      id: editing.id ?? `cat_${Date.now()}`,
      name: editing.name.trim(),
      kind: editing.kind ?? kindTab,
      color: editing.color ?? CATEGORY_COLORS[0],
      icon: editing.icon ?? 'tag',
      subcategories: subs,
      order: editing.order ?? list.length,
    });
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--color-text)]">Categories &amp; Subcategories</h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Add, edit, reorder, recolor, pick icons, or permanently delete categories.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              name: '',
              kind: kindTab,
              color: CATEGORY_COLORS[0],
              icon: 'tag',
              subText: '',
            })
          }
          className="min-h-[40px] px-4 rounded-xl tally-btn-primary tally-press text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          New category
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex p-1 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]/70">
          {(['expense', 'income'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindTab(k)}
              className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold capitalize ${
                kindTab === k ? 'bg-[var(--color-surface-elevated)] text-[var(--color-text)] shadow-sm' : 'text-[var(--color-text-secondary)]'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[160px]">
          <Search className="w-3.5 h-3.5 text-[var(--color-text-secondary)] absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search categories..."
            aria-label="Search categories"
            className="w-full min-h-[40px] ps-8 pe-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs"
          />
        </div>
      </div>

      <div className="tally-card divide-y divide-[var(--color-border)]/70 overflow-hidden">
        {list.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--color-text-secondary)]">No matching categories.</div>
        ) : (
          list.map((cat, idx) => (
            <div key={cat.id} className="px-4 py-3 flex items-center gap-3">
              <CategoryIcon icon={cat.icon} color={cat.color} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-[var(--color-text)] truncate">{cat.name}</div>
                {cat.subcategories.length > 0 && (
                  <div className="text-[11px] text-[var(--color-text-secondary)] truncate">
                    {cat.subcategories.join(' · ')}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMoveCategory(cat.id, -1)}
                  aria-label={`Move ${cat.name} up`}
                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg text-[var(--color-text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-25"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === list.length - 1}
                  onClick={() => onMoveCategory(cat.id, 1)}
                  aria-label={`Move ${cat.name} down`}
                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg text-[var(--color-text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-25"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ ...cat, subText: cat.subcategories.join(', ') })}
                  className="min-h-[34px] px-2 text-xs font-semibold tally-text-primary hover:underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat.id)}
                  aria-label={`Delete ${cat.name}`}
                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg text-[var(--color-expense-text)] hover:bg-[var(--color-expense-soft)]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Edit category">
          <form onSubmit={submit} className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 shadow-[var(--shadow-elevated)]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                {editing.id ? 'Edit category' : 'New category'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label htmlFor="cat-name" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">Name</label>
              <input
                id="cat-name"
                type="text"
                required
                value={editing.name ?? ''}
                onChange={(e) => setEditing((c) => ({ ...c, name: e.target.value }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm"
              />
            </div>
            <div>
              <label htmlFor="cat-subs" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Subcategories (comma separated)
              </label>
              <input
                id="cat-subs"
                type="text"
                value={editing.subText ?? ''}
                onChange={(e) => setEditing((c) => ({ ...c, subText: e.target.value }))}
                placeholder="e.g. Dining Out, Coffee, Delivery"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm"
              />
            </div>
            <div>
              <span className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">Color</span>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setEditing((c) => ({ ...c, color: col }))}
                    aria-label={`Color ${col}`}
                    className={`w-7 h-7 rounded-full border-2 ${editing.color === col ? 'border-[var(--color-text)] scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>
            <div>
              <span className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">Icon ({ICON_NAMES.length} options)</span>
              <div className="grid grid-cols-8 gap-1.5 max-h-[160px] overflow-y-auto p-1 border border-[var(--color-border)] rounded-xl">
                {ICON_NAMES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setEditing((c) => ({ ...c, icon: name }))}
                    aria-label={`Icon ${name}`}
                    className={`p-1 rounded-lg flex items-center justify-center ${
                      editing.icon === name ? 'bg-[var(--color-primary-soft)] ring-1 ring-[var(--color-primary)]' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <CategoryIcon icon={name} color={editing.color ?? '#0F766E'} size="sm" />
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl tally-btn-primary tally-press text-sm font-semibold">
              Save category
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/* ---------------- RECURRING & SUBSCRIPTIONS ---------------- */
export function RecurringManager({
  data,
  onSaveRule,
  onDeleteRule,
  onPostNow,
}: {
  data: AppData;
  onSaveRule: (rule: RecurringRule) => void;
  onDeleteRule: (id: string) => void;
  onPostNow: (rule: RecurringRule) => void;
}) {
  const cur = data.settings.displayCurrency || data.settings.defaultCurrency;
  const usdRates = data.settings.usdRates;
  const overrides = data.settings.manualRateOverrides;
  const enabledCurrencies = data.settings.enabledCurrencies?.length ? data.settings.enabledCurrencies : [cur];

  const [filterSubs, setFilterSubs] = useState<'all' | 'subscriptions'>('all');
  const [query, setQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [editing, setEditing] = useState<Partial<RecurringRule> | null>(null);

  const catMap = new Map(data.categories.map((c) => [c.id, c]));
  const accMap = new Map(data.accounts.map((a) => [a.id, a]));
  const subs = data.recurring.filter((r) => r.active && r.isSubscription);
  const monthlySubTotal = subs.reduce((s, r) => s + monthlyEquivalent(r.amount, r.frequency), 0);

  const q = query.trim().toLowerCase();
  const shown = data.recurring
    .filter((r) => (filterSubs === 'subscriptions' ? r.isSubscription : true))
    .filter((r) => (dateFrom && r.nextDueDate < dateFrom ? false : true))
    .filter((r) => (dateTo && r.nextDueDate > dateTo ? false : true))
    .filter((r) => (!q ? true : `${r.title} ${r.note} ${catMap.get(r.categoryId)?.name ?? ''}`.toLowerCase().includes(q)))
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim() || !editing.amount) return;
    onSaveRule({
      id: editing.id ?? `rec_${Date.now()}`,
      title: editing.title.trim(),
      type: editing.type ?? 'expense',
      amount: Number(editing.amount),
      currency: editing.currency ?? accMap.get(editing.accountId ?? '')?.currency ?? cur,
      categoryId: editing.categoryId ?? data.categories[0]?.id ?? '',
      accountId: editing.accountId ?? data.accounts[0]?.id ?? '',
      frequency: editing.frequency ?? 'monthly',
      nextDueDate: editing.nextDueDate ?? todayISO(),
      autoPost: Boolean(editing.autoPost),
      reminderDaysBefore: Number(editing.reminderDaysBefore ?? 2),
      isSubscription: Boolean(editing.isSubscription),
      active: editing.active !== false,
      note: editing.note ?? '',
    });
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--color-text)]">Recurring &amp; Subscriptions</h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Monthly subscription estimate:{' '}
            <strong className="font-mono text-[var(--color-text)]">
              {formatMoney(monthlySubTotal, cur)}
            </strong>{' '}
            across {subs.length} active plans
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              title: '',
              type: 'expense',
              amount: 0,
              currency: cur,
              frequency: 'monthly',
              nextDueDate: todayISO(),
              autoPost: false,
              reminderDaysBefore: 2,
              isSubscription: filterSubs === 'subscriptions',
              active: true,
              accountId: data.accounts[0]?.id,
              categoryId: data.categories.find((c) => c.kind === 'expense')?.id,
            })
          }
          className="min-h-[40px] px-4 rounded-xl tally-btn-primary tally-press text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Add recurring
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex p-1 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]/70">
          <button
            type="button"
            onClick={() => setFilterSubs('all')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold ${
              filterSubs === 'all' ? 'bg-[var(--color-surface-elevated)] text-[var(--color-text)] shadow-sm' : 'text-[var(--color-text-secondary)]'
            }`}
          >
            All ({data.recurring.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterSubs('subscriptions')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold ${
              filterSubs === 'subscriptions' ? 'bg-[var(--color-surface-elevated)] text-[var(--color-text)] shadow-sm' : 'text-[var(--color-text-secondary)]'
            }`}
          >
            Subscriptions ({subs.length})
          </button>
        </div>
        <div className="relative flex-1 min-w-[150px]">
          <Search className="w-3.5 h-3.5 text-[var(--color-text-secondary)] absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bills or subscriptions..."
            aria-label="Search recurring"
            className="w-full min-h-[40px] ps-8 pe-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-1.5 w-full sm:w-auto">
          <input type="date" aria-label="Due from" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="min-h-[40px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs font-mono" />
          <input type="date" aria-label="Due to" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="min-h-[40px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs font-mono" />
        </div>
      </div>

      <div className="tally-card divide-y divide-[var(--color-border)]/70 overflow-hidden">
        {shown.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <EmptyStateIllustration kind="recurring" className="w-24 h-20" />
            <p className="text-xs text-[var(--color-text-secondary)]">
              No matching recurring entries. Add salary, rent, or streaming subscriptions.
            </p>
          </div>
        ) : (
          shown.map((r) => {
            const cat = catMap.get(r.categoryId);
            const rCur = r.currency ?? accMap.get(r.accountId)?.currency ?? cur;
            return (
              <div key={r.id} className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CategoryIcon icon={cat?.icon ?? 'repeat'} color={cat?.color ?? '#64748B'} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--color-text)] truncate">{r.title}</div>
                    <div className="text-[11px] text-[var(--color-text-secondary)]">
                      Next due {r.nextDueDate} · {r.frequency}
                      {r.autoPost ? ' · Auto-post' : ' · Reminder'}
                      {r.isSubscription ? ' · Subscription' : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <AmountPair
                    amount={r.amount}
                    currency={rCur}
                    displayCurrency={cur}
                    usdRates={usdRates}
                    manualOverrides={overrides}
                    prefix={r.type === 'income' ? '+' : '−'}
                    className={`text-sm font-bold ${
                      r.type === 'income' ? 'tally-text-income' : 'text-[var(--color-text)]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => onPostNow(r)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-[11px] font-semibold text-[var(--color-text)] hover:border-[var(--color-primary)]/40"
                  >
                    Post now
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(r)}
                    className="min-h-[34px] px-2 text-xs font-semibold tally-text-primary hover:underline"
                  >
                    Edit
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Edit recurring transaction">
          <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-3 shadow-[var(--shadow-elevated)]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                {editing.id ? 'Edit recurring' : 'New recurring entry'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Title (e.g. Rent, Netflix, Salary)"
              value={editing.title ?? ''}
              onChange={(e) => setEditing((r) => ({ ...r, title: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={editing.type ?? 'expense'}
                onChange={(e) => setEditing((r) => ({ ...r, type: e.target.value as 'expense' | 'income' }))}
                className="min-h-[42px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                placeholder="Amount"
                value={editing.amount || ''}
                onChange={(e) => setEditing((r) => ({ ...r, amount: Number(e.target.value) }))}
                className="min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm font-mono tabular-nums"
              />
              <select
                value={editing.currency ?? cur}
                onChange={(e) => setEditing((r) => ({ ...r, currency: e.target.value }))}
                className="min-h-[42px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs font-semibold"
              >
                {enabledCurrencies.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={editing.frequency ?? 'monthly'}
                onChange={(e) => setEditing((r) => ({ ...r, frequency: e.target.value as RecurringFrequency }))}
                className="min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs"
              >
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <input
                type="date"
                value={editing.nextDueDate ?? todayISO()}
                onChange={(e) => setEditing((r) => ({ ...r, nextDueDate: e.target.value }))}
                className="min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={editing.categoryId ?? ''}
                onChange={(e) => setEditing((r) => ({ ...r, categoryId: e.target.value }))}
                className="min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs"
              >
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={editing.accountId ?? ''}
                onChange={(e) => setEditing((r) => ({ ...r, accountId: e.target.value }))}
                className="min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs"
              >
                {data.accounts.filter((a) => !a.archived).map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={Boolean(editing.autoPost)}
                onChange={(e) => setEditing((r) => ({ ...r, autoPost: e.target.checked }))}
                className="accent-[var(--color-primary)] w-4 h-4"
              />
              Auto-post automatically on due date
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={Boolean(editing.isSubscription)}
                onChange={(e) => setEditing((r) => ({ ...r, isSubscription: e.target.checked }))}
                className="accent-[var(--color-primary)] w-4 h-4"
              />
              Track in Subscriptions view
            </label>
            <div className="flex items-center gap-2 pt-1">
              {editing.id && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteRule(editing.id!);
                    setEditing(null);
                  }}
                  aria-label="Delete recurring entry"
                  className="min-h-[42px] px-3 rounded-xl text-[var(--color-expense-text)] hover:bg-[var(--color-expense-soft)]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button type="submit" className="flex-1 min-h-[42px] rounded-xl tally-btn-primary tally-press text-sm font-semibold">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ---------------- SMART AUTO-CATEGORIZE RULES ---------------- */
export function SmartRulesManager({
  data,
  onAddRule,
  onDeleteRule,
}: {
  data: AppData;
  onAddRule: (rule: SmartRule) => void;
  onDeleteRule: (id: string) => void;
}) {
  const [keyword, setKeyword] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [categoryId, setCategoryId] = useState(
    data.categories.find((c) => c.kind === 'expense')?.id ?? ''
  );
  const catMap = new Map(data.categories.map((c) => [c.id, c]));

  const q = search.trim().toLowerCase();
  const filtered = data.smartRules
    .filter((r) => (!q ? true : `${r.keyword} ${catMap.get(r.categoryId)?.name ?? ''}`.toLowerCase().includes(q)))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim() || !categoryId) return;
    onAddRule({
      id: `sr_user_${Date.now()}`,
      keyword: keyword.trim().toLowerCase(),
      categoryId,
      type,
      hits: 1,
      source: 'user',
      updatedAt: Date.now(),
    });
    setKeyword('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-[var(--color-text)]">Smart entry rules</h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          When you type a note or merchant, Tally suggests a category transparently using rules learned from your own choices.
        </p>
      </div>

      <form onSubmit={add} className="tally-card p-4 flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          required
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Keyword (e.g. trader, careem)"
          className="flex-1 min-h-[42px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm"
        />
        <select
          value={type}
          onChange={(e) => {
            const kind = e.target.value as 'expense' | 'income';
            setType(kind);
            const first = data.categories.find((c) => c.kind === kind);
            if (first) setCategoryId(first.id);
          }}
          className="min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs"
        >
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs"
        >
          {data.categories.filter((c) => c.kind === type).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button type="submit" className="min-h-[42px] px-4 rounded-xl tally-btn-primary tally-press text-xs font-semibold">
          Add rule
        </button>
      </form>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[var(--color-text-secondary)] absolute start-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search smart rules..."
          aria-label="Search smart rules"
          className="w-full min-h-[40px] ps-8 pe-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs"
        />
      </div>

      <div className="tally-card divide-y divide-[var(--color-border)]/70 max-h-[420px] overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--color-text-secondary)]">
            <Sparkles className="w-7 h-7 mx-auto text-[var(--color-text-secondary)] opacity-60 mb-2" />
            No matching rules. Tally learns automatically as you log notes.
          </div>
        ) : (
          filtered.map((rule) => (
            <div key={rule.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="font-mono font-semibold text-[var(--color-text)]">“{rule.keyword}”</span>
                <span className="text-[var(--color-text-secondary)]">
                  {' '}→ {catMap.get(rule.categoryId)?.name ?? 'Removed category'} · {rule.type} · {rule.source}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDeleteRule(rule.id)}
                aria-label={`Delete rule ${rule.keyword}`}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg text-[var(--color-expense-text)] hover:bg-[var(--color-expense-soft)]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
