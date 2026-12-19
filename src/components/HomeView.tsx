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
  Sparkles,
} from 'lucide-react';
import type { AppData, CurrencyCode, Transaction, TransactionType } from '../types';
import { formatMoney } from '../data/currencies';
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
  getBudgetVisualState,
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
import { EmptyStateIllustration } from './EmptyStateIllustration';
import { FlagBadge } from './FlagBadge';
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
  /** Shown right below the greeting (Google Drive sync card). */
  belowGreeting?: React.ReactNode;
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
  belowGreeting,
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

  const leftVisual = getBudgetVisualState(leftToSpend.percent);
  const progressClamped = Math.min(100, Math.max(0, leftToSpend.percent));

  const showStaleRates =
    perCurrency.length > 1 && isRatesStale(settings.ratesUpdatedAt);
  const showBackupReminder = false;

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
          className="flex items-center gap-3 text-start group min-w-0 rounded-2xl py-1 pe-2 hover:bg-[var(--color-primary-soft)]/40 transition-colors"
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

      {belowGreeting}

      {/* Sample data notice */}
      {settings.isSampleData && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[var(--color-primary-soft)]/55 border border-[var(--color-primary)]/25">
          <div className="flex items-center gap-2 text-xs text-[var(--color-primary-text)] font-medium">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'sampleBanner')}</span>
          </div>
          <button
            type="button"
            onClick={onClearSampleData}
            className="text-xs font-semibold text-[var(--color-primary-text)] hover:underline whitespace-nowrap text-start sm:text-end min-h-[32px]"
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
              className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[var(--color-warning-soft)] border border-[var(--color-warning)]/30 text-start text-xs text-[var(--color-warning-text)] hover:opacity-90 transition-opacity"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="flex-1">{t(lang, 'ratesStaleWarning')}</span>
              <ChevronRight className="w-4 h-4 shrink-0 opacity-70 rtl:rotate-180" />
            </button>
          )}
          {showBackupReminder && (
            <button
              type="button"
              onClick={onNavigateBackup}
              className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] text-start text-xs text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)] transition-colors"
            >
              <HardDriveDownload className="w-4 h-4 shrink-0 tally-text-primary" />
              <span className="flex-1">{t(lang, 'backupReminder')}</span>
              <ChevronRight className="w-4 h-4 shrink-0 opacity-70 rtl:rotate-180" />
            </button>
          )}
        </div>
      )}

      {/* Primary Hero Net Worth + Left to Spend Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* Gradient Hero Net Worth Card */}
          <div className="tally-hero-card p-5 sm:p-6 flex-1 flex flex-col justify-between">
            {/* Subtle contrast scrim for WCAG AA white text readability */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{ backgroundImage: 'var(--hero-scrim)' }}
              aria-hidden="true"
            />
            {/* Soft decorative circular pattern */}
            <svg
              viewBox="0 0 360 220"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
              preserveAspectRatio="xMaxYMid slice"
              aria-hidden="true"
            >
              <circle cx="325" cy="36" r="92" fill="#FFFFFF" fillOpacity="0.16" />
              <circle cx="295" cy="186" r="70" fill="#FFFFFF" fillOpacity="0.12" />
              <circle cx="340" cy="110" r="140" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.28" />
              <circle cx="325" cy="36" r="54" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.24" />
            </svg>

            <div className="relative z-10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-white/90">
                  {t(lang, 'netWorth')} · {activeAccounts.length}{' '}
                  {activeAccounts.length === 1 ? 'account' : 'accounts'}
                </span>
                <div className="flex items-center gap-2">
                  {streak > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 text-xs font-medium text-amber-200">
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
                        className="min-h-[34px] px-2.5 rounded-lg border border-white/25 bg-black/25 backdrop-blur-sm text-xs font-semibold text-white cursor-pointer"
                      >
                        {enabledCurrencies.map((code) => (
                          <option key={code} value={code} className="text-slate-900 bg-white">
                            {code}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              </div>

              <div
                data-testid="running-balance"
                className="mt-2.5 text-3xl sm:text-5xl font-bold font-display tracking-tight text-white tabular-nums break-words drop-shadow-sm"
              >
                {formatMoney(totalBalance, cur)}
              </div>

              {/* Per-currency breakdown strip */}
              {perCurrency.length > 1 && (
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-white/90">
                  {perCurrency.map((item) => (
                    <div key={item.currency} className="inline-flex items-center gap-1.5">
                      <FlagBadge code={item.currency} size="sm" className="border-white/30" />
                      <span className="[&_span]:!text-white/95">
                        <AmountPair
                          amount={item.nativeAmount}
                          currency={item.currency}
                          displayCurrency={cur}
                          usdRates={usdRates}
                          manualOverrides={overrides}
                          inline
                          compact
                        />
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="relative z-10 mt-5 grid grid-cols-3 gap-2.5 sm:gap-4 pt-4 border-t border-white/20">
              <div className="min-w-0">
                <span className="flex items-center gap-1 text-xs text-white/85">
                  <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                  <span className="truncate">{t(lang, 'income')}</span>
                </span>
                <p
                  data-testid="month-income"
                  className="mt-1 text-sm sm:text-lg font-semibold font-mono text-white tabular-nums truncate"
                >
                  {formatMoney(monthly.income, cur)}
                </p>
              </div>
              <div className="min-w-0">
                <span className="flex items-center gap-1 text-xs text-white/85">
                  <ArrowUpRight className="w-3.5 h-3.5 text-rose-200 shrink-0" />
                  <span className="truncate">{t(lang, 'expense')}</span>
                </span>
                <p
                  data-testid="month-expense"
                  className="mt-1 text-sm sm:text-lg font-semibold font-mono text-white tabular-nums truncate"
                >
                  {formatMoney(monthly.expense, cur)}
                </p>
              </div>
              <div className="min-w-0">
                <span className="text-xs text-white/85 truncate block">
                  {t(lang, 'netSaved')}
                </span>
                <p className="mt-1 text-sm sm:text-lg font-semibold font-mono text-white tabular-nums truncate">
                  {formatMoney(monthly.net, cur)}
                </p>
              </div>
            </div>
          </div>

          {/* Colored 1-tap quick action row: Expense (rose), Income (green), Transfer (indigo) */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => onQuickAdd('expense')}
              className="tally-press min-h-[48px] px-2.5 sm:px-4 rounded-2xl bg-[var(--color-expense-soft)] border border-[var(--color-expense)]/25 text-[var(--color-expense-text)] hover:brightness-95 dark:hover:brightness-110 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" strokeWidth={2.4} />
              {t(lang, 'expense')}
            </button>
            <button
              type="button"
              onClick={() => onQuickAdd('income')}
              className="tally-press min-h-[48px] px-2.5 sm:px-4 rounded-2xl bg-[var(--color-income-soft)] border border-[var(--color-income)]/25 text-[var(--color-income-text)] hover:brightness-95 dark:hover:brightness-110 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <ArrowDownLeft className="w-4 h-4 shrink-0" strokeWidth={2.4} />
              {t(lang, 'income')}
            </button>
            <button
              type="button"
              onClick={() => onQuickAdd('transfer')}
              className="tally-press min-h-[48px] px-2.5 sm:px-4 rounded-2xl bg-[var(--color-transfer-soft)] border border-[var(--color-transfer)]/25 text-[var(--color-transfer-text)] hover:brightness-95 dark:hover:brightness-110 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4 shrink-0" strokeWidth={2.2} />
              {t(lang, 'transfer')}
            </button>
          </div>
        </div>

        {/* Left to spend this month */}
        <div className="lg:col-span-5 tally-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                {t(lang, 'leftToSpend')} · {formatMonthLabel(monthKey)}
              </span>
              <button
                type="button"
                onClick={onNavigateBudgets}
                className="text-xs font-semibold tally-text-primary hover:underline whitespace-nowrap"
              >
                {t(lang, 'budgets')}
              </button>
            </div>

            <div
              data-testid="left-to-spend"
              className="mt-2.5 text-3xl sm:text-4xl font-bold font-display tracking-tight tabular-nums"
              style={{
                color:
                  leftToSpend.limit > 0 && leftToSpend.amount < 0
                    ? 'var(--color-danger-text)'
                    : 'var(--color-text)',
              }}
            >
              {formatMoney(leftToSpend.amount, cur)}
            </div>

            <p className="mt-1.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
              {leftToSpend.limit > 0 ? (
                <>
                  Spent {formatMoney(leftToSpend.spent, cur)} of {formatMoney(leftToSpend.limit, cur)}{' '}
                  {leftToSpend.basis === 'budget' ? 'monthly budget' : 'monthly income'}
                </>
              ) : (
                'Set a monthly budget or log income to track safe daily spending.'
              )}
            </p>

            {/* Progress bar with 60/90 thresholds & text label */}
            <div className="mt-4 h-3 w-full rounded-full tally-bar-track overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${progressClamped}%`,
                  backgroundColor: leftVisual.barColor,
                }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs tabular-nums gap-2">
              <span className="text-[var(--color-text-secondary)]">
                {leftToSpend.percent}% used
              </span>
              <span
                className="font-semibold px-2 py-0.5 rounded-full text-[11px]"
                style={{
                  color: leftVisual.textColor,
                  backgroundColor: leftVisual.softBg,
                }}
              >
                {leftVisual.label}
              </span>
            </div>
          </div>

          {upcomingRecurring.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[var(--color-border)]">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
                  <CalendarClock className="w-3.5 h-3.5" />
                  {t(lang, 'upcomingBills')}
                </span>
                <button
                  type="button"
                  onClick={onNavigateRecurring}
                  className="text-xs font-semibold tally-text-primary hover:underline"
                >
                  {t(lang, 'viewAll')}
                </button>
              </div>
              <div className="space-y-1.5">
                {upcomingRecurring.map((r) => {
                  const rCur = r.currency ?? accMap.get(r.accountId)?.currency ?? cur;
                  return (
                    <div key={r.id} className="flex items-center justify-between text-xs gap-2">
                      <span className="text-[var(--color-text)] truncate">
                        {r.title} <span className="text-[var(--color-text-secondary)]">· {r.nextDueDate.slice(5)}</span>
                      </span>
                      <AmountPair
                        amount={r.amount}
                        currency={rCur}
                        displayCurrency={cur}
                        usdRates={usdRates}
                        manualOverrides={overrides}
                        inline
                        className="font-medium text-[var(--color-text)] shrink-0"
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
      <section data-testid="window-summary-card" className="tally-card p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-[var(--color-border)]">
          {[
            { key: 'today', label: t(lang, 'today'), data: windows.today },
            { key: 'week', label: t(lang, 'thisWeek'), data: windows.week },
            { key: 'month', label: t(lang, 'thisMonth'), data: windows.month },
          ].map((w, idx) => (
            <div
              key={w.key}
              className={`${idx === 0 ? 'pb-3 sm:pb-0 sm:pe-4' : idx === 1 ? 'py-3 sm:py-0 sm:px-4' : 'pt-3 sm:pt-0 sm:ps-4'}`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
                <span className="font-semibold text-[var(--color-text)] whitespace-nowrap">{w.label}</span>
                <span className="tabular-nums whitespace-nowrap">
                  {w.data.count} {w.data.count === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                <span
                  dir="ltr"
                  className="tally-text-income font-mono font-semibold tabular-nums whitespace-nowrap"
                >
                  +{formatMoney(w.data.income, cur, { compact: true })}
                </span>
                <span
                  dir="ltr"
                  className="tally-text-expense font-mono font-semibold tabular-nums whitespace-nowrap"
                >
                  −{formatMoney(w.data.expense, cur, { compact: true })}
                </span>
              </div>
              <div className="mt-1 text-xs text-[var(--color-text-secondary)] font-mono tabular-nums">
                Net:{' '}
                <span dir="ltr" className="text-[var(--color-text)] font-semibold whitespace-nowrap inline-block">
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
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            {t(lang, 'accounts')}
          </h2>
          <button
            type="button"
            onClick={onNavigateAccounts}
            className="text-xs font-semibold tally-text-primary hover:underline inline-flex items-center gap-0.5 min-h-[32px]"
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
                className="tally-card tally-press min-w-[184px] sm:min-w-[208px] p-4 hover:border-[var(--color-primary)]/45 text-start shrink-0"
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
                    <div className="text-xs font-semibold text-[var(--color-text)] truncate">
                      {acc.name}
                    </div>
                    <div className="text-[11px] text-[var(--color-text-secondary)] capitalize truncate inline-flex items-center gap-1">
                      <FlagBadge code={acc.currency} size="sm" />
                      <span>{acc.type} · {acc.currency}</span>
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
                    className="items-start text-base font-bold text-[var(--color-text)]"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="tally-card overflow-hidden">
        <div className="px-5 py-4 flex items-center justify-between border-b border-[var(--color-border)]">
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            {t(lang, 'recentActivity')}
          </h2>
          <button
            type="button"
            onClick={onNavigateTransactions}
            className="text-xs font-semibold tally-text-primary hover:underline inline-flex items-center gap-0.5 min-h-[32px]"
          >
            {t(lang, 'seeAll')} <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
        </div>

        {recentTxs.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <EmptyStateIllustration kind="transactions" className="w-28 h-24 mb-2" />
            <p className="text-sm font-semibold text-[var(--color-text)]">
              {t(lang, 'noTransactions')}
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)] max-w-xs mx-auto">
              Tap one of the quick action buttons above to log your first entry in under 5 seconds.
            </p>
            <button
              type="button"
              onClick={() => onQuickAdd('expense')}
              className="mt-4 min-h-[44px] px-5 rounded-xl tally-btn-primary tally-press text-sm font-semibold"
            >
              Add first transaction
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--color-border)]">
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
                  ? `Transfer · ${acc?.name ?? ''} → ${toAcc?.name ?? ''}`
                  : `${splitLabel ?? cat?.name ?? 'Other'} · ${acc?.name ?? ''}`,
                tx.date,
              ].filter(Boolean);

              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="w-full px-4 sm:px-5 py-3.5 min-h-[64px] flex items-center gap-3 hover:bg-[var(--color-bg)] text-start transition-colors"
                  >
                    {tx.type === 'transfer' ? (
                      <CategoryIcon icon="repeat" color="#6366F1" />
                    ) : (
                      <CategoryIcon
                        icon={cat?.icon ?? 'tag'}
                        color={cat?.color ?? '#64748B'}
                      />
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-[var(--color-text)] truncate">
                        {displayTitle}
                      </div>
                      <div className="text-xs text-[var(--color-text-secondary)] truncate mt-0.5">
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
                          ? 'tally-text-income'
                          : tx.type === 'transfer'
                            ? 'tally-text-transfer'
                            : 'text-[var(--color-text)]'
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
