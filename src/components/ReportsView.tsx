import { useMemo, useState } from 'react';
import {
  Copy,
  FileSpreadsheet,
  FileText,
  Lightbulb,
  Printer,
  Share2,
  Sheet,
} from 'lucide-react';
import type { AppData, CurrencyCode } from '../types';
import { formatMoney, getCurrencyMeta } from '../data/currencies';
import { exportSummaryToExcel } from '../utils/excel';
import {
  computeBudgetStatuses,
  computeCategoryBreakdown,
  computeDetailedSummary,
  computeMonthlySummary,
  currentMonthKey,
  exportTransactionsToCSV,
  formatMonthLabel,
  generateInsights,
  monthBounds,
  shiftMonth,
} from '../utils/finance';
import { t } from '../utils/i18n';
import { exportMonthlyPDFReport } from '../utils/pdf';
import { buildWhatsAppSummaryText } from '../utils/summaryText';
import { AmountPair } from './AmountPair';

interface ReportsViewProps {
  data: AppData;
  onChangeDisplayCurrency: (code: CurrencyCode) => void;
  onNotify: (msg: string) => void;
}

type PeriodMode = 'this_month' | 'last_month' | 'custom' | 'year';

export function ReportsView({
  data,
  onChangeDisplayCurrency,
  onNotify,
}: ReportsViewProps) {
  const { transactions, accounts, categories, budgets, settings } = data;
  const lang = settings.language;
  const cur = settings.displayCurrency || settings.defaultCurrency;
  const usdRates = settings.usdRates;
  const overrides = settings.manualRateOverrides;
  const enabledCurrencies = settings.enabledCurrencies?.length
    ? settings.enabledCurrencies
    : [cur];

  const defaultMonth = currentMonthKey();
  const [periodMode, setPeriodMode] = useState<PeriodMode>('this_month');
  const [year, setYear] = useState(() => Number(defaultMonth.slice(0, 4)));
  const [customFrom, setCustomFrom] = useState(() => monthBounds(defaultMonth).startDate);
  const [customTo, setCustomTo] = useState(() => monthBounds(defaultMonth).endDate);
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);

  const { startDate, endDate, periodLabel, comparisonMonthKey, periodPrefix } = useMemo(() => {
    if (periodMode === 'last_month') {
      const mk = shiftMonth(defaultMonth, -1);
      const b = monthBounds(mk);
      return {
        startDate: b.startDate,
        endDate: b.endDate,
        periodLabel: formatMonthLabel(mk),
        comparisonMonthKey: mk,
        periodPrefix: mk,
      };
    }
    if (periodMode === 'year') {
      return {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
        periodLabel: `Full Year ${year}`,
        comparisonMonthKey: defaultMonth,
        periodPrefix: String(year),
      };
    }
    if (periodMode === 'custom') {
      const from = customFrom <= customTo ? customFrom : customTo;
      const to = customFrom <= customTo ? customTo : customFrom;
      return {
        startDate: from,
        endDate: to,
        periodLabel: `${from} to ${to}`,
        comparisonMonthKey: to.slice(0, 7),
        periodPrefix: from.slice(0, 7),
      };
    }
    const b = monthBounds(defaultMonth);
    return {
      startDate: b.startDate,
      endDate: b.endDate,
      periodLabel: formatMonthLabel(defaultMonth),
      comparisonMonthKey: defaultMonth,
      periodPrefix: defaultMonth,
    };
  }, [periodMode, defaultMonth, year, customFrom, customTo]);

  const summary = useMemo(
    () =>
      computeDetailedSummary({
        startDate,
        endDate,
        transactions,
        accounts,
        categories,
        displayCurrency: cur,
        usdRates,
        manualOverrides: overrides,
      }),
    [startDate, endDate, transactions, accounts, categories, cur, usdRates, overrides]
  );

  const lastMonthSummary = useMemo(
    () =>
      computeMonthlySummary(
        shiftMonth(comparisonMonthKey, -1),
        transactions,
        accounts,
        cur,
        usdRates,
        overrides
      ),
    [comparisonMonthKey, transactions, accounts, cur, usdRates, overrides]
  );

  const breakdown = useMemo(
    () =>
      periodMode === 'custom'
        ? summary.byCategory.map((c) => ({
            ...c,
            previousAmount: 0,
            changePercent: null as number | null,
          }))
        : computeCategoryBreakdown(
            periodPrefix,
            'expense',
            transactions,
            categories,
            accounts,
            cur,
            usdRates,
            overrides
          ),
    [periodMode, summary.byCategory, periodPrefix, transactions, categories, accounts, cur, usdRates, overrides]
  );

  const budgetStatuses = useMemo(
    () =>
      computeBudgetStatuses(
        comparisonMonthKey,
        budgets,
        transactions,
        accounts,
        cur,
        usdRates,
        overrides
      ),
    [comparisonMonthKey, budgets, transactions, accounts, cur, usdRates, overrides]
  );

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const trendMonths = useMemo(() => {
    if (periodMode === 'year') {
      return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
    }
    return Array.from({ length: 6 }, (_, i) => shiftMonth(comparisonMonthKey, i - 5));
  }, [periodMode, year, comparisonMonthKey]);

  const trendData = useMemo(() => {
    return trendMonths.map((mk) => {
      const s = computeMonthlySummary(mk, transactions, accounts, cur, usdRates, overrides);
      const short = new Date(Number(mk.slice(0, 4)), Number(mk.slice(5, 7)) - 1, 1).toLocaleDateString('en-US', {
        month: 'short',
      });
      return { ...s, label: short };
    });
  }, [trendMonths, transactions, accounts, cur, usdRates, overrides]);

  const maxBarValue = useMemo(
    () => Math.max(1, ...trendData.flatMap((d) => [d.income, d.expense])),
    [trendData]
  );

  const insights = useMemo(
    () =>
      generateInsights(
        comparisonMonthKey,
        transactions,
        categories,
        accounts,
        cur,
        usdRates,
        (v) => formatMoney(v, cur),
        overrides
      ),
    [comparisonMonthKey, transactions, categories, accounts, cur, usdRates, overrides]
  );

  const totalExpense = summary.expense;
  const donutSegments = useMemo(() => {
    const r = 74;
    const circumference = 2 * Math.PI * r;
    let offset = 0;
    return summary.byCategory.map((item) => {
      const fraction = totalExpense > 0 ? item.amount / totalExpense : 0;
      const length = fraction * circumference;
      const seg = {
        ...item,
        dashArray: `${length} ${circumference - length}`,
        dashOffset: -offset,
      };
      offset += length;
      return seg;
    });
  }, [summary.byCategory, totalExpense]);

  const handleCopySummary = async () => {
    const text = buildWhatsAppSummaryText(periodLabel, summary, cur);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Summary copied — ready to paste in WhatsApp or email.');
    } catch {
      onNotify('Could not copy automatically. Please try Share or Download.');
    }
  };

  const handleShare = async () => {
    const text = buildWhatsAppSummaryText(periodLabel, summary, cur);
    if (navigator.share) {
      try {
        await navigator.share({ title: `Tally — ${periodLabel}`, text });
        return;
      } catch {
        // User cancelled or share failed; fall back silently if cancelled
        return;
      }
    }
    await handleCopySummary();
  };

  const handleExportCSV = () => {
    const csv = exportTransactionsToCSV(summary.periodTransactions, accounts, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tally-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported CSV for ${periodLabel}`);
  };

  const handleExportExcel = () => {
    exportSummaryToExcel({
      title: periodLabel,
      startDate,
      endDate,
      transactions,
      accounts,
      categories,
      displayCurrency: cur,
      usdRates,
      manualOverrides: overrides,
    });
    onNotify(`Downloaded Excel workbook (.xlsx) for ${periodLabel}`);
  };

  const handleExportPDF = () => {
    exportMonthlyPDFReport({
      periodLabel,
      startDate,
      endDate,
      transactions,
      accounts,
      categories,
      budgets,
      displayCurrency: cur,
      usdRates,
      manualOverrides: overrides,
    });
    onNotify(`Generated PDF report for ${periodLabel}`);
  };

  const activeDonut = hoveredCatId
    ? summary.byCategory.find((b) => b.categoryId === hoveredCatId)
    : null;

  const expenseDeltaPct =
    lastMonthSummary.expense > 0
      ? Math.round(((summary.expense - lastMonthSummary.expense) / lastMonthSummary.expense) * 100)
      : null;

  return (
    <div className="space-y-5">
      {/* Header + Display currency toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t(lang, 'reports')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {periodLabel} · Transfers excluded from income/expense
          </p>
        </div>

        {enabledCurrencies.length > 1 && (
          <select
            aria-label={t(lang, 'displayCurrency')}
            data-testid="reports-currency-toggle"
            value={cur}
            onChange={(e) => onChangeDisplayCurrency(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            {enabledCurrencies.map((code) => (
              <option key={code} value={code}>
                {getCurrencyMeta(code).flag} View in {code}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Period selector */}
      <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'this_month' as const, label: 'This month' },
            { id: 'last_month' as const, label: 'Last month' },
            { id: 'custom' as const, label: 'Custom range' },
            { id: 'year' as const, label: 'Full year' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriodMode(opt.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                periodMode === opt.id
                  ? 'tally-btn-primary'
                  : 'bg-slate-100 dark:bg-slate-800 text-[var(--color-text)] hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {periodMode === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5 max-w-md">
            <div>
              <label htmlFor="rep-from" className="block text-[11px] text-slate-500 mb-1">From</label>
              <input
                id="rep-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="rep-to" className="block text-[11px] text-slate-500 mb-1">To</label>
              <input
                id="rep-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono"
              />
            </div>
          </div>
        )}

        {periodMode === 'year' && (
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              Prev
            </button>
            <span className="text-sm font-bold font-mono tabular-nums px-2">{year}</span>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Summary Action Buttons */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <button
          type="button"
          onClick={handleCopySummary}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Copy className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
          {t(lang, 'copySummary')}
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Share2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
          {t(lang, 'share')}
        </button>
        <button
          type="button"
          onClick={handleExportPDF}
          className="min-h-[40px] px-3.5 rounded-xl tally-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          {t(lang, 'downloadPdf')}
        </button>
        <button
          type="button"
          onClick={handleExportCSV}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          {t(lang, 'downloadCsv')}
        </button>
        <button
          type="button"
          onClick={handleExportExcel}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Sheet className="w-3.5 h-3.5" />
          Excel (.xlsx)
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Printer className="w-3.5 h-3.5" />
          {t(lang, 'print')}
        </button>
      </div>

      {/* KPI Row + Opening / Closing Balance */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          { label: t(lang, 'income'), value: formatMoney(summary.income, cur), accent: 'text-[var(--color-income)]' },
          { label: t(lang, 'expense'), value: formatMoney(summary.expense, cur), accent: 'text-[var(--color-expense)]' },
          { label: t(lang, 'netSaved'), value: formatMoney(summary.net, cur), accent: summary.net >= 0 ? 'text-[var(--color-income)]' : 'text-[var(--color-expense)]' },
          { label: 'Savings rate', value: `${summary.savingsRate}%`, accent: 'text-[var(--color-text)]' },
          { label: 'Balance at start', value: formatMoney(summary.startBalance, cur), accent: 'text-[var(--color-text)]' },
          { label: 'Balance at end', value: formatMoney(summary.endBalance, cur), accent: 'text-[var(--color-text)]' },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-4">
            <span className="text-xs text-slate-500 dark:text-slate-400">{k.label}</span>
            <p className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${k.accent}`}>
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Comparison with last month */}
      {periodMode !== 'year' && (
        <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              vs. {formatMonthLabel(shiftMonth(comparisonMonthKey, -1))}
            </span>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Prev income {formatMoney(lastMonthSummary.income, cur)} · Prev expenses {formatMoney(lastMonthSummary.expense, cur)}
            </p>
          </div>
          {expenseDeltaPct !== null && (
            <span
              className={`font-semibold font-mono tabular-nums ${
                expenseDeltaPct > 5
                  ? 'text-rose-700 dark:text-rose-400'
                  : expenseDeltaPct < -5
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {expenseDeltaPct > 0 ? `+${expenseDeltaPct}%` : `${expenseDeltaPct}%`} spending
            </span>
          )}
        </div>
      )}

      {/* Plain-language highlights */}
      <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Plain-language highlights
          </h2>
        </div>
        <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {insights.map((ins, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="text-teal-700 dark:text-teal-400 font-bold select-none">·</span>
              <span>{ins}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Donut chart: Spending by Category */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Spending by category
          </h2>
          {summary.byCategory.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-500">
              No expense entries for this period yet.
            </div>
          ) : (
            <div className="flex flex-col items-center gap-5">
              <div className="relative w-48 h-48">
                <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90" role="img" aria-label="Spending by category donut chart">
                  <circle cx="100" cy="100" r="74" fill="none" stroke="currentColor" strokeWidth="24" className="text-slate-100 dark:text-slate-800" />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.categoryId}
                      cx="100"
                      cy="100"
                      r="74"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={hoveredCatId === seg.categoryId ? 28 : 24}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      className="transition-all duration-150 cursor-pointer"
                      onMouseEnter={() => setHoveredCatId(seg.categoryId)}
                      onMouseLeave={() => setHoveredCatId(null)}
                      onClick={() => setHoveredCatId((v) => (v === seg.categoryId ? null : seg.categoryId))}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[110px]">
                    {activeDonut ? activeDonut.name : 'Total spent'}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatMoney(activeDonut ? activeDonut.amount : totalExpense, cur, { compact: true })}
                  </span>
                  {activeDonut && (
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                      {activeDonut.percent}%
                    </span>
                  )}
                </div>
              </div>

              <div className="w-full space-y-2">
                {summary.byCategory.slice(0, 7).map((item) => (
                  <button
                    key={item.categoryId}
                    type="button"
                    onMouseEnter={() => setHoveredCatId(item.categoryId)}
                    onMouseLeave={() => setHoveredCatId(null)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                      hoveredCatId === item.categoryId ? 'bg-slate-100 dark:bg-slate-800' : ''
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} aria-hidden="true" />
                      <span className="text-slate-800 dark:text-slate-200 truncate">{item.name}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      {formatMoney(item.amount, cur, { compact: true })} · {item.percent}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Income vs Expense trend */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Income vs expense trend
              </h2>
              <div className="flex items-center gap-3 text-[11px] text-[var(--color-text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--color-income)' }} />
                  Income
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--color-expense)' }} />
                  Expense
                </span>
              </div>
            </div>

            <div className="h-56 flex items-end gap-1.5 sm:gap-3 pt-4 border-b border-[var(--color-border)]/70">
              {trendData.map((d) => {
                const incH = Math.max(d.income > 0 ? 4 : 0, (d.income / maxBarValue) * 100);
                const expH = Math.max(d.expense > 0 ? 4 : 0, (d.expense / maxBarValue) * 100);
                return (
                  <div
                    key={d.monthKey}
                    className="flex-1 h-full flex flex-col justify-end items-center gap-1.5"
                    title={`${d.label}: Income ${formatMoney(d.income, cur)} / Expense ${formatMoney(d.expense, cur)}`}
                  >
                    <div className="w-full h-full flex items-end justify-center gap-1">
                      <div
                        className="w-1/2 max-w-[20px] rounded-t-md transition-all duration-300"
                        style={{ height: `${incH}%`, backgroundColor: 'var(--color-income)' }}
                      />
                      <div
                        className="w-1/2 max-w-[20px] rounded-t-md transition-all duration-300"
                        style={{ height: `${expH}%`, backgroundColor: 'var(--color-expense)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5 sm:gap-3 mt-2">
              {trendData.map((d) => (
                <div key={d.monthKey} className="flex-1 text-center text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {d.label}
                </div>
              ))}
            </div>
          </div>

          {breakdown.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                Category comparison
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {breakdown.slice(0, 5).map((item) => (
                  <div key={item.categoryId} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {item.name}
                    </span>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      {item.changePercent !== null && (
                        <span
                          className={`font-medium ${
                            item.changePercent > 5
                              ? 'text-rose-700 dark:text-rose-400'
                              : item.changePercent < -5
                                ? 'text-teal-700 dark:text-teal-400'
                                : 'text-slate-500'
                          }`}
                        >
                          {item.changePercent > 0 ? `+${item.changePercent}%` : `${item.changePercent}%`}
                        </span>
                      )}
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {formatMoney(item.amount, cur)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top 5 Expenses & Top Income Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Top 5 expenses
          </h2>
          {summary.topExpenses.length === 0 ? (
            <p className="text-xs text-slate-500">No expenses in this period.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {summary.topExpenses.map((e) => (
                <div key={e.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-white truncate">{e.label}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{e.date}</div>
                  </div>
                  <AmountPair
                    amount={e.originalAmount}
                    currency={e.currency}
                    displayCurrency={cur}
                    usdRates={usdRates}
                    manualOverrides={overrides}
                    className="font-semibold text-slate-900 dark:text-white shrink-0"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Top income sources
          </h2>
          {summary.topIncomes.length === 0 ? (
            <p className="text-xs text-slate-500">No income entries in this period.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {summary.topIncomes.map((inc) => (
                <div key={inc.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-white truncate">{inc.label}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{inc.date}</div>
                  </div>
                  <AmountPair
                    amount={inc.originalAmount}
                    currency={inc.currency}
                    displayCurrency={cur}
                    usdRates={usdRates}
                    manualOverrides={overrides}
                    className="font-semibold text-teal-700 dark:text-teal-400 shrink-0"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Budget vs Actual */}
      {budgetStatuses.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Budget vs actual ({formatMonthLabel(comparisonMonthKey)})
          </h2>
          <div className="space-y-3">
            {budgetStatuses.map((s) => {
              const name =
                s.budget.categoryId === 'overall'
                  ? 'Overall monthly budget'
                  : catMap.get(s.budget.categoryId)?.name ?? 'Category';
              return (
                <div key={s.budget.id}>
                  <div className="flex items-center justify-between text-xs mb-1 gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{name}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      {formatMoney(s.spent, cur)} / {formatMoney(s.limit, cur)} ({s.percent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, s.percent)}%`,
                        backgroundColor:
                          s.state === 'over'
                            ? 'var(--color-danger)'
                            : s.state === 'warning'
                              ? 'var(--color-warning)'
                              : 'var(--color-primary)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Per-account & Per-currency Totals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 overflow-x-auto">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Per-account totals
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {summary.perAccount.map((a) => (
              <div key={a.accountId} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-white truncate">{a.name}</div>
                  <div className="text-[11px] text-slate-400 capitalize">
                    {a.type} · In {formatMoney(a.inflow, a.currency, { compact: true })} / Out {formatMoney(a.outflow, a.currency, { compact: true })}
                  </div>
                </div>
                <AmountPair
                  amount={a.endBalanceNative}
                  currency={a.currency}
                  displayCurrency={cur}
                  usdRates={usdRates}
                  manualOverrides={overrides}
                  className="font-semibold text-slate-900 dark:text-white shrink-0"
                />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Per-currency totals
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {summary.perCurrencyBalances.map((c) => {
              const meta = getCurrencyMeta(c.currency);
              return (
                <div key={c.currency} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base">{meta.flag}</span>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white">{c.currency}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {meta.name} · {c.accountCount} {c.accountCount === 1 ? 'account' : 'accounts'}
                      </div>
                    </div>
                  </div>
                  <AmountPair
                    amount={c.nativeAmount}
                    currency={c.currency}
                    displayCurrency={cur}
                    usdRates={usdRates}
                    manualOverrides={overrides}
                    className="font-semibold text-slate-900 dark:text-white shrink-0"
                  />
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
