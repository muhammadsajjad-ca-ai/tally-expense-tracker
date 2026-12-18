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
  getBudgetVisualState,
  monthBounds,
  shiftMonth,
} from '../utils/finance';
import { t } from '../utils/i18n';
import { exportMonthlyPDFReport } from '../utils/pdf';
import { buildWhatsAppSummaryText } from '../utils/summaryText';
import { AmountPair } from './AmountPair';
import { EmptyStateIllustration } from './EmptyStateIllustration';
import { FlagBadge } from './FlagBadge';
import { DEVELOPER_CREDIT, DEVELOPER_DOMAIN } from '../utils/brand';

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
  const [activeTrendIdx, setActiveTrendIdx] = useState<number | null>(null);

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

  const maxCatValue = useMemo(
    () => Math.max(1, ...summary.byCategory.map((c) => c.amount)),
    [summary.byCategory]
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

  const activeTrend = activeTrendIdx !== null ? trendData[activeTrendIdx] : null;

  const expenseDeltaPct =
    lastMonthSummary.expense > 0
      ? Math.round(((summary.expense - lastMonthSummary.expense) / lastMonthSummary.expense) * 100)
      : null;

  // SVG bar chart geometry
  const svgW = 540;
  const svgH = 220;
  const padL = 52;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;
  const groupW = chartW / Math.max(1, trendData.length);
  const barW = Math.min(22, Math.max(8, groupW * 0.3));
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="space-y-5">
      {/* Header + Display currency toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
            {t(lang, 'reports')}
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            {periodLabel} · Transfers excluded from income/expense
          </p>
        </div>

        {enabledCurrencies.length > 1 && (
          <select
            aria-label={t(lang, 'displayCurrency')}
            data-testid="reports-currency-toggle"
            value={cur}
            onChange={(e) => onChangeDisplayCurrency(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-semibold text-[var(--color-text)]"
          >
            {enabledCurrencies.map((code) => (
              <option key={code} value={code}>
                View in {code}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Period selector */}
      <div className="tally-card p-3 flex flex-col gap-3 print:hidden">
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
              className={`tally-press min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                periodMode === opt.id
                  ? 'tally-btn-primary'
                  : 'bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-primary-soft)]/35'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {periodMode === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5 max-w-md">
            <div>
              <label htmlFor="rep-from" className="block text-[11px] text-[var(--color-text-secondary)] mb-1">From</label>
              <input
                id="rep-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-mono text-[var(--color-text)]"
              />
            </div>
            <div>
              <label htmlFor="rep-to" className="block text-[11px] text-[var(--color-text-secondary)] mb-1">To</label>
              <input
                id="rep-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-mono text-[var(--color-text)]"
              />
            </div>
          </div>
        )}

        {periodMode === 'year' && (
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              className="min-h-[36px] px-3 rounded-lg border border-[var(--color-border)] text-xs font-medium text-[var(--color-text)]"
            >
              Prev
            </button>
            <span className="text-sm font-bold font-mono tabular-nums px-2 text-[var(--color-text)]">{year}</span>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              className="min-h-[36px] px-3 rounded-lg border border-[var(--color-border)] text-xs font-medium text-[var(--color-text)]"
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
          className="tally-press min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-semibold text-[var(--color-text)] inline-flex items-center gap-1.5 hover:bg-[var(--color-bg)] whitespace-nowrap"
        >
          <Copy className="w-3.5 h-3.5 tally-text-primary" />
          {t(lang, 'copySummary')}
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="tally-press min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-semibold text-[var(--color-text)] inline-flex items-center gap-1.5 hover:bg-[var(--color-bg)] whitespace-nowrap"
        >
          <Share2 className="w-3.5 h-3.5 tally-text-primary" />
          {t(lang, 'share')}
        </button>
        <button
          type="button"
          onClick={handleExportPDF}
          className="tally-press min-h-[40px] px-3.5 rounded-xl tally-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          {t(lang, 'downloadPdf')}
        </button>
        <button
          type="button"
          onClick={handleExportCSV}
          className="tally-press min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-text)] inline-flex items-center gap-1.5 hover:bg-[var(--color-bg)] whitespace-nowrap"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          {t(lang, 'downloadCsv')}
        </button>
        <button
          type="button"
          onClick={handleExportExcel}
          className="tally-press min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-text)] inline-flex items-center gap-1.5 hover:bg-[var(--color-bg)] whitespace-nowrap"
        >
          <Sheet className="w-3.5 h-3.5" />
          Excel (.xlsx)
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="tally-press min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-text)] inline-flex items-center gap-1.5 hover:bg-[var(--color-bg)] whitespace-nowrap"
        >
          <Printer className="w-3.5 h-3.5" />
          {t(lang, 'print')}
        </button>
      </div>

      {/* KPI Row + Opening / Closing Balance */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          { label: t(lang, 'income'), value: formatMoney(summary.income, cur), accent: 'tally-text-income' },
          { label: t(lang, 'expense'), value: formatMoney(summary.expense, cur), accent: 'tally-text-expense' },
          { label: t(lang, 'netSaved'), value: formatMoney(summary.net, cur), accent: summary.net >= 0 ? 'tally-text-income' : 'tally-text-expense' },
          { label: 'Savings rate', value: `${summary.savingsRate}%`, accent: 'text-[var(--color-text)]' },
          { label: 'Balance at start', value: formatMoney(summary.startBalance, cur), accent: 'text-[var(--color-text)]' },
          { label: 'Balance at end', value: formatMoney(summary.endBalance, cur), accent: 'text-[var(--color-text)]' },
        ].map((k) => (
          <div key={k.label} className="tally-card p-4">
            <span className="text-xs text-[var(--color-text-secondary)]">{k.label}</span>
            <p className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${k.accent}`}>
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Comparison with last month */}
      {periodMode !== 'year' && (
        <div className="tally-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-semibold text-[var(--color-text)]">
              vs. {formatMonthLabel(shiftMonth(comparisonMonthKey, -1))}
            </span>
            <p className="text-[var(--color-text-secondary)] mt-0.5 tabular-nums">
              Prev income {formatMoney(lastMonthSummary.income, cur)} · Prev expenses {formatMoney(lastMonthSummary.expense, cur)}
            </p>
          </div>
          {expenseDeltaPct !== null && (
            <span
              className={`font-semibold font-mono tabular-nums ${
                expenseDeltaPct > 5
                  ? 'tally-text-expense'
                  : expenseDeltaPct < -5
                    ? 'tally-text-income'
                    : 'text-[var(--color-text-secondary)]'
              }`}
            >
              {expenseDeltaPct > 0 ? `+${expenseDeltaPct}%` : `${expenseDeltaPct}%`} spending
            </span>
          )}
        </div>
      )}

      {/* Plain-language highlights */}
      <div className="tally-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="w-4 h-4 text-[var(--color-warning-text)]" />
          <h2 className="text-sm font-semibold text-[var(--color-text)]">
            Plain-language highlights
          </h2>
        </div>
        <ul className="space-y-2 text-sm text-[var(--color-text)] leading-relaxed">
          {insights.map((ins, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="tally-text-primary font-bold select-none">·</span>
              <span>{ins}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Donut chart + rounded horizontal bars: Spending by Category */}
        <div className="lg:col-span-5 tally-card p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-[var(--color-text)] mb-4">
            Spending by category
          </h2>
          {summary.byCategory.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <EmptyStateIllustration kind="reports" className="w-28 h-24 mb-2" />
              <p className="text-xs text-[var(--color-text-secondary)]">
                No expense entries for this period yet.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-5">
              <div className="relative w-48 h-48">
                <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90" role="img" aria-label="Spending by category donut chart">
                  <circle cx="100" cy="100" r="74" fill="none" stroke="var(--color-border)" strokeWidth="24" opacity="0.5" />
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
                  <span className="text-[11px] text-[var(--color-text-secondary)] truncate max-w-[110px]">
                    {activeDonut ? activeDonut.name : 'Total spent'}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-[var(--color-text)]">
                    {formatMoney(activeDonut ? activeDonut.amount : totalExpense, cur, { compact: true })}
                  </span>
                  {activeDonut && (
                    <span className="text-[11px] font-medium text-[var(--color-text-secondary)] tabular-nums">
                      {activeDonut.percent}%
                    </span>
                  )}
                </div>
              </div>

              {/* Interactive rounded horizontal category bars with soft gridline background */}
              <div className="w-full space-y-2.5">
                {summary.byCategory.slice(0, 7).map((item) => {
                  const active = hoveredCatId === item.categoryId;
                  const barPct = Math.max(4, Math.round((item.amount / maxCatValue) * 100));
                  return (
                    <button
                      key={item.categoryId}
                      type="button"
                      onMouseEnter={() => setHoveredCatId(item.categoryId)}
                      onMouseLeave={() => setHoveredCatId(null)}
                      onClick={() => setHoveredCatId((v) => (v === item.categoryId ? null : item.categoryId))}
                      className={`w-full text-start px-2.5 py-2 rounded-xl transition-colors ${
                        active ? 'bg-[var(--color-bg)]' : 'hover:bg-[var(--color-bg)]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} aria-hidden="true" />
                          <span className="text-[var(--color-text)] font-medium truncate">{item.name}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[var(--color-text-secondary)] shrink-0">
                          {formatMoney(item.amount, cur, { compact: true })} · {item.percent}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full tally-bar-track overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${barPct}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Income vs Expense SVG gradient bar chart */}
        <div className="lg:col-span-7 tally-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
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

            {/* Interactive hover/tap detail strip */}
            <div className="min-h-[30px] mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {activeTrend ? (
                <>
                  <span className="font-semibold text-[var(--color-text)]">{activeTrend.label}:</span>
                  <span className="font-mono tabular-nums tally-text-income">
                    +{formatMoney(activeTrend.income, cur)}
                  </span>
                  <span className="font-mono tabular-nums tally-text-expense">
                    −{formatMoney(activeTrend.expense, cur)}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--color-text-secondary)]">
                    Net {formatMoney(activeTrend.net, cur)}
                  </span>
                </>
              ) : (
                <span className="text-[var(--color-text-secondary)] text-[11px]">
                  Hover or tap any month to see exact amounts.
                </span>
              )}
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-56 select-none"
                role="img"
                aria-label="Income versus expense trend bar chart"
              >
                <defs>
                  <linearGradient id="tallyIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-income)" stopOpacity="1" />
                    <stop offset="100%" stopColor="var(--color-income)" stopOpacity="0.6" />
                  </linearGradient>
                  <linearGradient id="tallyExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-expense)" stopOpacity="1" />
                    <stop offset="100%" stopColor="var(--color-expense)" stopOpacity="0.6" />
                  </linearGradient>
                </defs>

                {/* Soft dashed horizontal gridlines + Y ticks */}
                {yTicks.map((tick) => {
                  const y = padT + chartH - tick * chartH;
                  const val = Math.round(maxBarValue * tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={padL}
                        x2={svgW - padR}
                        y1={y}
                        y2={y}
                        stroke="var(--color-border)"
                        strokeDasharray={tick === 0 ? undefined : '4 4'}
                        strokeOpacity={tick === 0 ? 1 : 0.75}
                      />
                      <text
                        x={padL - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        fontSize="10"
                        fill="var(--color-text-secondary)"
                        className="font-mono tabular-nums"
                      >
                        {val === 0 ? '0' : val >= 1000 ? `${(val / 1000).toFixed(val >= 10000 ? 0 : 1)}k` : val}
                      </text>
                    </g>
                  );
                })}

                {/* Bars with rounded top corners & hover/tap highlight */}
                {trendData.map((d, idx) => {
                  const cx = padL + groupW * idx + groupW / 2;
                  const incH = d.income > 0 ? Math.max(5, (d.income / maxBarValue) * chartH) : 0;
                  const expH = d.expense > 0 ? Math.max(5, (d.expense / maxBarValue) * chartH) : 0;
                  const isActive = activeTrendIdx === idx;
                  const baseY = padT + chartH;
                  return (
                    <g
                      key={d.monthKey}
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveTrendIdx(idx)}
                      onMouseLeave={() => setActiveTrendIdx(null)}
                      onClick={() => setActiveTrendIdx((prev) => (prev === idx ? null : idx))}
                    >
                      <rect
                        x={padL + groupW * idx + 2}
                        y={padT}
                        width={Math.max(4, groupW - 4)}
                        height={chartH}
                        rx="8"
                        fill="var(--color-primary-soft)"
                        opacity={isActive ? 0.35 : 0}
                        className="transition-opacity duration-150"
                      />
                      {incH > 0 && (
                        <rect
                          x={cx - barW - 2}
                          y={baseY - incH}
                          width={barW}
                          height={incH}
                          rx="6"
                          ry="6"
                          fill="url(#tallyIncomeGrad)"
                          className="transition-all duration-300"
                        />
                      )}
                      {expH > 0 && (
                        <rect
                          x={cx + 2}
                          y={baseY - expH}
                          width={barW}
                          height={expH}
                          rx="6"
                          ry="6"
                          fill="url(#tallyExpenseGrad)"
                          className="transition-all duration-300"
                        />
                      )}
                      <text
                        x={cx}
                        y={svgH - 8}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isActive ? 700 : 500}
                        fill={isActive ? 'var(--color-text)' : 'var(--color-text-secondary)'}
                      >
                        {d.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {breakdown.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[var(--color-border)]">
              <h3 className="text-xs font-semibold text-[var(--color-text)] mb-2.5">
                Category comparison
              </h3>
              <div className="divide-y divide-[var(--color-border)]">
                {breakdown.slice(0, 5).map((item) => (
                  <div key={item.categoryId} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--color-text)] truncate flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} aria-hidden="true" />
                      {item.name}
                    </span>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      {item.changePercent !== null && (
                        <span
                          className={`font-medium ${
                            item.changePercent > 5
                              ? 'tally-text-expense'
                              : item.changePercent < -5
                                ? 'tally-text-income'
                                : 'text-[var(--color-text-secondary)]'
                          }`}
                        >
                          {item.changePercent > 0 ? `+${item.changePercent}%` : `${item.changePercent}%`}
                        </span>
                      )}
                      <span className="font-mono font-semibold text-[var(--color-text)]">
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
        <section className="tally-card p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3">
            Top 5 expenses
          </h2>
          {summary.topExpenses.length === 0 ? (
            <p className="text-xs text-[var(--color-text-secondary)]">No expenses in this period.</p>
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {summary.topExpenses.map((e) => (
                <div key={e.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--color-text)] truncate">{e.label}</div>
                    <div className="text-[11px] text-[var(--color-text-secondary)] font-mono">{e.date}</div>
                  </div>
                  <AmountPair
                    amount={e.originalAmount}
                    currency={e.currency}
                    displayCurrency={cur}
                    usdRates={usdRates}
                    manualOverrides={overrides}
                    className="font-semibold text-[var(--color-text)] shrink-0"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="tally-card p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3">
            Top income sources
          </h2>
          {summary.topIncomes.length === 0 ? (
            <p className="text-xs text-[var(--color-text-secondary)]">No income entries in this period.</p>
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {summary.topIncomes.map((inc) => (
                <div key={inc.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--color-text)] truncate">{inc.label}</div>
                    <div className="text-[11px] text-[var(--color-text-secondary)] font-mono">{inc.date}</div>
                  </div>
                  <AmountPair
                    amount={inc.originalAmount}
                    currency={inc.currency}
                    displayCurrency={cur}
                    usdRates={usdRates}
                    manualOverrides={overrides}
                    className="font-semibold tally-text-income shrink-0"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Budget vs Actual */}
      {budgetStatuses.length > 0 && (
        <section className="tally-card p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3">
            Budget vs actual ({formatMonthLabel(comparisonMonthKey)})
          </h2>
          <div className="space-y-3.5">
            {budgetStatuses.map((s) => {
              const name =
                s.budget.categoryId === 'overall'
                  ? 'Overall monthly budget'
                  : catMap.get(s.budget.categoryId)?.name ?? 'Category';
              const visual = getBudgetVisualState(s.percent);
              return (
                <div key={s.budget.id}>
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <span className="font-medium text-[var(--color-text)] truncate">{name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-[var(--color-text-secondary)]">
                        {formatMoney(s.spent, cur)} / {formatMoney(s.limit, cur)} ({s.percent}%)
                      </span>
                      <span
                        className="font-semibold px-2 py-0.5 rounded-full text-[10px]"
                        style={{ color: visual.textColor, backgroundColor: visual.softBg }}
                      >
                        {visual.label}
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 rounded-full tally-bar-track overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${Math.min(100, s.percent)}%`,
                        backgroundColor: visual.barColor,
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
        <section className="tally-card p-5 overflow-x-auto">
          <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3">
            Per-account totals
          </h2>
          <div className="divide-y divide-[var(--color-border)]">
            {summary.perAccount.map((a) => (
              <div key={a.accountId} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-[var(--color-text)] truncate">{a.name}</div>
                  <div className="text-[11px] text-[var(--color-text-secondary)] capitalize">
                    {a.type} · In {formatMoney(a.inflow, a.currency, { compact: true })} / Out {formatMoney(a.outflow, a.currency, { compact: true })}
                  </div>
                </div>
                <AmountPair
                  amount={a.endBalanceNative}
                  currency={a.currency}
                  displayCurrency={cur}
                  usdRates={usdRates}
                  manualOverrides={overrides}
                  className="font-semibold text-[var(--color-text)] shrink-0"
                />
              </div>
            ))}
          </div>
        </section>

        <section className="tally-card p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3">
            Per-currency totals
          </h2>
          <div className="divide-y divide-[var(--color-border)]">
            {summary.perCurrencyBalances.map((c) => {
              const meta = getCurrencyMeta(c.currency);
              return (
                <div key={c.currency} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FlagBadge code={c.currency} size="md" />
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--color-text)]">{c.currency}</div>
                      <div className="text-[11px] text-[var(--color-text-secondary)] truncate">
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
                    className="font-semibold text-[var(--color-text)] shrink-0"
                  />
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Credit line on printed reports */}
      <p className="hidden print:block pt-4 mt-6 border-t border-slate-200 text-[10px] text-slate-500">
        Generated by Tally — Expense Tracker · {DEVELOPER_CREDIT} · {DEVELOPER_DOMAIN}
      </p>
    </div>
  );
}
