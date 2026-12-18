import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  Flame,
  HardDriveDownload,
  Plus,
  ReceiptText,
  Sparkles,
} from 'lucide-react';
import type { AppData, CurrencyCode, Transaction, TransactionType } from '../types';
import { formatMoney, getCurrencyMeta } from '../data/currencies';
import {
  computeAccountBalances,
  computeLeftToSpend,
  computeLoggingStreak,
  computeMonthlySummary,
  computePerCurrencyBalances,
  computeTotalBalance,
  computeWindowSummaries,
  currentMonthKey,
  formatMonthLabel,
  todayISO,
} from '../utils/finance';
import { isBackupOverdue, isRatesStale } from '../utils/fx';
import { t } from '../utils/i18n';
import { getGreeting } from '../utils/messages';
import { getProfileDisplayName } from '../utils/profile';
import { getGoalTip } from '../data/theme';
import { AmountPair } from './AmountPair';
import { BankBadge } from './BankBadge';
import { CategoryIcon } from './CategoryIcon';
import { ProfileAvatar } from './ProfileAvatar';

interface HomeViewProps {
  data: AppData;
  onQuickAdd: (type: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onChangeDisplayCurrency: (code: CurrencyCode) => void;
  onNavigateTransactions: () => void;
  onNavigateBudgets: () => void;
  onNavigateAccounts: () => void;
  onNavigateRecurring: () => void;
  onNavigateCurrencies: () => void;
  onNavigateBackup: () => void;
  onNavigateProfile: () => void;
  onClearSampleData: () => void;
}

export function HomeView({
  data,
  onQuickAdd,
  onEditTransaction,
  onChangeDisplayCurrency,
  onNavigateTransactions,
  onNavigateBudgets,
  onNavigateAccounts,
  onNavigateRecurring,
  onNavigateCurrencies,
  onNavigateBackup,
  onNavigateProfile,
  onClearSampleData,
}: HomeViewProps) {
  const { accounts, categories, transactions, budgets, recurring, settings } = data;
  const lang = settings.language;
  const cur = settings.displayCurrency || settings.defaultCurrency;
  const usdRates = settings.usdRates;
  const overrides = settings.manualRateOverrides;
  const enabledCurrencies = settings.enabledCurrencies?.length
    ? settings.enabledCurrencies
    : [cur];
  const monthKey = currentMonthKey();
  const today = todayISO();

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.archived).sort((a, b) => a.order - b.order),
    [accounts]
  );

  const totalBalance = useMemo(
    () => computeTotalBalance(accounts, transactions, cur, usdRates, overrides, false),
    [accounts, transactions, cur, usdRates, overrides]
  );
  const perCurrency = useMemo(
    () => computePerCurrencyBalances(accounts, transactions, cur, usdRates, overrides),
    [accounts, transactions, cur, usdRates, overrides]
  );
  const perAccount = useMemo(
    () => computeAccountBalances(accounts, transactions),
    [accounts, transactions]
  );
  const monthly = useMemo(
    () => computeMonthlySummary(monthKey, transactions, accounts, cur, usdRates, overrides),
    [monthKey, transactions, accounts, cur, usdRates, overrides]
  );
  const windows = useMemo(
    () => computeWindowSummaries(transactions, accounts, cur, usdRates, overrides, today),
    [transactions, accounts, cur, usdRates, overrides, today]
  );
  const leftToSpend = useMemo(
    () => computeLeftToSpend(monthKey, budgets, transactions, accounts, cur, usdRates, overrides),
    [monthKey, budgets, transactions, accounts, cur, usdRates, overrides]
  );
  const streak = useMemo(
    () => computeLoggingStreak(transactions, today),
    [transactions, today]
  );

  const upcomingRecurring = useMemo(() => {
    const horizon = new Date();
    horizon.setDate(horizon.getDate() + 30);
    const hIso = todayISO(horizon);
    return recurring
      .filter((r) => r.active && r.type === 'expense' && r.nextDueDate <= hIso)
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
      .slice(0, 3);
  }, [recurring]);

  const recentTxs = useMemo(() => {
    return transactions
      .slice()
      .sort(
        (a, b) =>
          (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')) ||
          b.createdAt - a.createdAt
      )
      .slice(0, 8);
  }, [transactions]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const isOver = leftToSpend.limit > 0 && leftToSpend.amount < 0;
  const isNear = leftToSpend.limit > 0 && leftToSpend.percent >= 80 && !isOver;
  const progressClamped = Math.min(100, Math.max(0, leftToSpend.percent));

  const showStaleRates =
    perCurrency.length > 1 && isRatesStale(settings.ratesUpdatedAt);
  const showBackupReminder =
    !settings.isSampleData &&
    transactions.length > 0 &&
    isBackupOverdue(settings.lastManualBackupAt);

  const displayName = getProfileDisplayName(settings);
  const greeting = getGreeting(
    displayName,
    lang,
    new Date().getHours(),
    streak,
    settings.profileGoal
  );
  const goalTip = getGoalTip(settings.profileGoal, lang);

  return (
    <div className="space-y-5">
      {/* Personal Greeting Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onNavigateProfile}
          data-testid="home-greeting-profile"
          className="flex items-center gap-3 text-start group min-w-0 rounded-2xl py-1 pe-2 hover:bg-[var(--color-primary-soft)]/30 transition-colors"
        >
          <ProfileAvatar
            name={settings.profileName}
            nickname={settings.profileNickname}
            photoDataUrl={settings.profilePhotoDataUrl}
            size="md"
          />
          <div className="min-w-0">
            <h1
              data-testid="home-greeting"
              className="text-base sm:text-xl font-bold tracking-tight text-[var(--color-text)] leading-snug"
            >
              {greeting}
            </h1>
            {goalTip ? (
              <p className="text-xs text-[var(--color-text-secondary)] line-clamp-2 sm:truncate max-w-[38ch] sm:max-w-[60ch]">
                {goalTip}
              </p>
            ) : (
              <p className="text-xs text-[var(--color-text-secondary)] truncate">
                {formatMonthLabel(monthKey)}
              </p>
            )}
          </div>
        </button>
      </div>
      {/* Sample data notice */}
      {settings.isSampleData && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-teal-50/80 dark:bg-teal-500/10 border border-teal-200/70 dark:border-teal-500/20">
          <div className="flex items-center gap-2 text-xs text-teal-900 dark:text-teal-200">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'sampleBanner')}</span>
          </div>
          <button
            type="button"
            onClick={onClearSampleData}
            className="text-xs font-semibold text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap text-start sm:text-end min-h-[32px]"
          >
            {t(lang, 'clearSample')}
          </button>
        </div>
      )}

      {/* Maintenance reminders */}
      {(showStaleRates || showBackupReminder) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {showStaleRates && (
            <button
              type="button"
              onClick={onNavigateCurrencies}
              className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 text-start text-xs text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-500/15 transition-colors"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <span className="flex-1">{t(lang, 'ratesStaleWarning')}</span>
              <ChevronRight className="w-4 h-4 shrink-0 opacity-70 rtl:rotate-180" />
            </button>
          )}
          {showBackupReminder && (
            <button
              type="button"
              onClick={onNavigateBackup}
              className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-start text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <HardDriveDownload className="w-4 h-4 shrink-0 text-teal-700 dark:text-teal-400" />
              <span className="flex-1">{t(lang, 'backupReminder')}</span>
              <ChevronRight className="w-4 h-4 shrink-0 opacity-70 rtl:rotate-180" />
            </button>
          )}
        </div>
      )}

      {/* Primary Balance + Left to Spend Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Dominant focal anchor: Total Net Worth & Display Currency Toggle */}
        <div className="lg:col-span-7 tally-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(lang, 'netWorth')} · {activeAccounts.length}{' '}
                {activeAccounts.length === 1 ? 'account' : 'accounts'}
              </span>
              <div className="flex items-center gap-2">
                {streak > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{streak}d</span>
                  </span>
                )}
                {enabledCurrencies.length > 1 && (
                  <label className="inline-flex items-center">
                    <span className="sr-only">{t(lang, 'displayCurrency')}</span>
                    <select
                      aria-label={t(lang, 'displayCurrency')}
                      data-testid="home-currency-toggle"
                      value={cur}
                      onChange={(e) => onChangeDisplayCurrency(e.target.value)}
                      className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {enabledCurrencies.map((code) => {
                        const meta = getCurrencyMeta(code);
                        return (
                          <option key={code} value={code}>
                            {meta.flag} {code}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                )}
              </div>
            </div>

            <div
              data-testid="running-balance"
              className="mt-2 text-3xl sm:text-5xl font-bold font-display tracking-tight text-slate-900 dark:text-white tabular-nums break-words"
            >
              {formatMoney(totalBalance, cur)}
            </div>

            {/* Per-currency breakdown strip */}
            {perCurrency.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {perCurrency.map((item) => {
                  const meta = getCurrencyMeta(item.currency);
                  return (
                    <div key={item.currency} className="inline-flex items-baseline gap-1">
                      <span className="text-slate-400">{meta.flag}</span>
                      <AmountPair
                        amount={item.nativeAmount}
                        currency={item.currency}
                        displayCurrency={cur}
                        usdRates={usdRates}
                        manualOverrides={overrides}
                        inline
                        compact
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-3 sm:gap-4 pt-4 border-t border-[var(--color-border)]/70">
              <div className="min-w-0">
                <span className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
                  <ArrowDownLeft className="w-3.5 h-3.5 text-[var(--color-income)] shrink-0" />
                  <span className="truncate">{t(lang, 'income')}</span>
                </span>
                <p
                  data-testid="month-income"
                  className="mt-1 text-sm sm:text-lg font-semibold font-mono text-[var(--color-income)] tabular-nums truncate"
                >
                  {formatMoney(monthly.income, cur)}
                </p>
              </div>
              <div className="min-w-0">
                <span className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-expense)] shrink-0" />
                  <span className="truncate">{t(lang, 'expense')}</span>
                </span>
                <p
                  data-testid="month-expense"
                  className="mt-1 text-sm sm:text-lg font-semibold font-mono text-[var(--color-expense)] tabular-nums truncate"
                >
                  {formatMoney(monthly.expense, cur)}
                </p>
              </div>
              <div className="min-w-0">
                <span className="text-xs text-[var(--color-text-secondary)] truncate block">
                  {t(lang, 'netSaved')}
                </span>
                <p className="mt-1 text-sm sm:text-lg font-semibold font-mono text-[var(--color-text)] tabular-nums truncate">
                  {formatMoney(monthly.net, cur)}
                </p>
              </div>
            </div>
          </div>

          {/* 1-tap quick actions */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onQuickAdd('expense')}
              className="min-h-[44px] px-2 sm:px-4 rounded-xl tally-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              {t(lang, 'expense')}
            </button>
            <button
              type="button"
              onClick={() => onQuickAdd('income')}
              className="min-h-[44px] px-2 sm:px-4 rounded-xl border border-[var(--color-border)] text-[var(--color-text)] hover:bg-slate-50 dark:hover:bg-[var(--color-surface-elevated)] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ArrowDownLeft className="w-4 h-4 shrink-0 text-[var(--color-income)]" />
              {t(lang, 'income')}
            </button>
            <button
              type="button"
              onClick={() => onQuickAdd('transfer')}
              className="min-h-[44px] px-2 sm:px-4 rounded-xl border border-[var(--color-border)] text-[var(--color-text)] hover:bg-slate-50 dark:hover:bg-[var(--color-surface-elevated)] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4 shrink-0 text-[var(--color-transfer)]" />
              {t(lang, 'transfer')}
            </button>
          </div>
        </div>

        {/* Left to spend this month */}
        <div className="lg:col-span-5 tally-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(lang, 'leftToSpend')} · {formatMonthLabel(monthKey)}
              </span>
              <button
                type="button"
                onClick={onNavigateBudgets}
                className="text-xs font-medium tally-text-primary hover:underline whitespace-nowrap"
              >
                {t(lang, 'budgets')}
              </button>
            </div>

            <div
              data-testid="left-to-spend"
              className={`mt-2 text-3xl sm:text-4xl font-bold font-display tracking-tight tabular-nums ${
                isOver
                  ? 'text-rose-700 dark:text-rose-400'
                  : isNear
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatMoney(leftToSpend.amount, cur)}
            </div>

            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {leftToSpend.limit > 0 ? (
                <>
                  Spent {formatMoney(leftToSpend.spent, cur)} of {formatMoney(leftToSpend.limit, cur)}{' '}
                  {leftToSpend.basis === 'budget' ? 'monthly budget' : 'monthly income'}
                  {isOver
                    ? ' — slightly over budget'
                    : isNear
                      ? ' — approaching limit'
                      : ''}
                </>
              ) : (
                'Set a monthly budget or log income to track safe daily spending.'
              )}
            </p>

            {/* Progress bar */}
            <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressClamped}%`,
                  backgroundColor: isOver
                    ? 'var(--color-danger)'
                    : isNear
                      ? 'var(--color-warning)'
                      : 'var(--color-primary)',
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{leftToSpend.percent}% used</span>
              <span>
                {monthly.savingsRate > 0
                  ? `Saving ${monthly.savingsRate}% of income`
                  : 'Small steady steps'}
              </span>
            </div>
          </div>

          {upcomingRecurring.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                  {t(lang, 'upcomingBills')}
                </span>
                <button
                  type="button"
                  onClick={onNavigateRecurring}
                  className="text-xs font-medium tally-text-primary hover:underline"
                >
                  {t(lang, 'viewAll')}
                </button>
              </div>
              <div className="space-y-1.5">
                {upcomingRecurring.map((r) => {
                  const rCur = r.currency ?? accMap.get(r.accountId)?.currency ?? cur;
                  return (
                    <div key={r.id} className="flex items-center justify-between text-xs gap-2">
                      <span className="text-slate-700 dark:text-slate-300 truncate">
                        {r.title} <span className="text-slate-400">· {r.nextDueDate.slice(5)}</span>
                      </span>
                      <AmountPair
                        amount={r.amount}
                        currency={rCur}
                        displayCurrency={cur}
                        usdRates={usdRates}
                        manualOverrides={overrides}
                        inline
                        className="font-medium text-slate-900 dark:text-slate-100 shrink-0"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Today / This week / This month summary card */}
      <section
        data-testid="window-summary-card"
        className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-slate-100 dark:divide-slate-800">
          {[
            { key: 'today', label: t(lang, 'today'), data: windows.today },
            { key: 'week', label: t(lang, 'thisWeek'), data: windows.week },
            { key: 'month', label: t(lang, 'thisMonth'), data: windows.month },
          ].map((w, idx) => (
            <div
              key={w.key}
              className={`${idx === 0 ? 'pb-3 sm:pb-0 sm:pe-4' : idx === 1 ? 'py-3 sm:py-0 sm:px-4' : 'pt-3 sm:pt-0 sm:ps-4'}`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">{w.label}</span>
                <span className="tabular-nums whitespace-nowrap">
                  {w.data.count} {w.data.count === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                <span
                  dir="ltr"
                  className="text-teal-700 dark:text-teal-400 font-mono font-semibold tabular-nums whitespace-nowrap"
                >
                  +{formatMoney(w.data.income, cur, { compact: true })}
                </span>
                <span
                  dir="ltr"
                  className="text-rose-700 dark:text-rose-400 font-mono font-semibold tabular-nums whitespace-nowrap"
                >
                  −{formatMoney(w.data.expense, cur, { compact: true })}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Net:{' '}
                <span dir="ltr" className="text-slate-900 dark:text-white font-semibold whitespace-nowrap inline-block">
                  {formatMoney(w.data.net, cur)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Accounts strip */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {t(lang, 'accounts')}
          </h2>
          <button
            type="button"
            onClick={onNavigateAccounts}
            className="text-xs font-medium tally-text-primary hover:underline inline-flex items-center gap-0.5 min-h-[32px]"
          >
            {t(lang, 'manage')} <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1">
          {activeAccounts.map((acc) => {
            const bal = perAccount[acc.id] ?? 0;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={onNavigateAccounts}
                className="min-w-[180px] sm:min-w-[205px] p-4 rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 hover:border-teal-600/50 dark:hover:border-teal-500/40 text-start transition-colors shrink-0"
              >
                <div className="flex items-center gap-2.5">
                  <BankBadge
                    bankId={acc.bankId}
                    name={acc.name}
                    color={acc.color}
                    icon={acc.icon}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {acc.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize truncate">
                      {acc.type} · {acc.currency}
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <AmountPair
                    amount={bal}
                    currency={acc.currency}
                    displayCurrency={cur}
                    usdRates={usdRates}
                    manualOverrides={overrides}
                    className="items-start text-base font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {t(lang, 'recentActivity')}
          </h2>
          <button
            type="button"
            onClick={onNavigateTransactions}
            className="text-xs font-medium tally-text-primary hover:underline inline-flex items-center gap-0.5 min-h-[32px]"
          >
            {t(lang, 'seeAll')} <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
        </div>

        {recentTxs.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <ReceiptText className="w-9 h-9 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {t(lang, 'noTransactions')}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tap the + button below to log your first expense or income in under 5 seconds.
            </p>
            <button
              type="button"
              onClick={() => onQuickAdd('expense')}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors"
            >
              Add first transaction
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recentTxs.map((tx) => {
              const acc = accMap.get(tx.accountId);
              const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined;
              const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
              const txCur = tx.currency ?? acc?.currency ?? cur;
              const splitLabel =
                tx.splits && tx.splits.length > 0
                  ? `Split: ${tx.splits.map((s) => catMap.get(s.categoryId)?.name ?? 'Other').join(' + ')}`
                  : null;
              const displayTitle =
                tx.note ||
                (tx.type === 'transfer'
                  ? `Transfer to ${toAcc?.name ?? 'account'}`
                  : splitLabel ?? cat?.name ?? 'Uncategorized');
              const metaParts = [
                tx.type === 'transfer'
                  ? `${acc?.name ?? ''} → ${toAcc?.name ?? ''}`
                  : `${splitLabel ?? cat?.name ?? 'Other'} · ${acc?.name ?? ''}`,
                tx.date,
              ].filter(Boolean);

              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="w-full px-4 sm:px-5 py-3.5 min-h-[64px] flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-start transition-colors"
                  >
                    {tx.type === 'transfer' ? (
                      <CategoryIcon icon="repeat" color="#475569" />
                    ) : (
                      <CategoryIcon
                        icon={cat?.icon ?? 'tag'}
                        color={cat?.color ?? '#64748B'}
                      />
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {displayTitle}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {metaParts.join(' · ')}
                      </div>
                    </div>

                    <AmountPair
                      amount={tx.amount}
                      currency={txCur}
                      displayCurrency={cur}
                      usdRates={usdRates}
                      manualOverrides={overrides}
                      historicalFromUsdRate={tx.exchangeRateToUsd}
                      prefix={tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : '⇄ '}
                      className={`text-sm font-semibold shrink-0 ${
                        tx.type === 'income'
                          ? 'text-teal-700 dark:text-teal-400'
                          : tx.type === 'transfer'
                            ? 'text-slate-600 dark:text-slate-300'
                            : 'text-slate-900 dark:text-white'
                      }`}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
