import { DEVELOPER_CREDIT, DEVELOPER_DOMAIN, DEVELOPER_NAME, DEVELOPER_URL } from './brand';
import { jsPDF } from 'jspdf';
import type { Account, Budget, Category, CurrencyCode, Transaction } from '../types';
import { formatMoney } from '../data/currencies';
import { computeBudgetStatuses, computeDetailedSummary, generateInsights } from './finance';

export function exportMonthlyPDFReport(params: {
  periodLabel: string;
  startDate: string;
  endDate: string;
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  budgets?: Budget[];
  displayCurrency: CurrencyCode;
  usdRates: Record<string, number>;
  manualOverrides?: Record<string, number>;
}): void {
  const {
    periodLabel,
    startDate,
    endDate,
    transactions,
    accounts,
    categories,
    budgets = [],
    displayCurrency,
    usdRates,
    manualOverrides,
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const summary = computeDetailedSummary({
    startDate,
    endDate,
    transactions,
    accounts,
    categories,
    displayCurrency,
    usdRates,
    manualOverrides,
  });
  const monthKey = startDate.slice(0, 7);
  const insights = generateInsights(
    monthKey,
    transactions,
    categories,
    accounts,
    displayCurrency,
    usdRates,
    (v) => formatMoney(v, displayCurrency),
    manualOverrides
  );
  const fm = (v: number) => formatMoney(v, displayCurrency);

  // Header band
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('Tally — Monthly Summary Report', 15, 13.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(`${periodLabel} (${startDate} to ${endDate})  ·  Currency: ${displayCurrency}`, 15, 22);

  // KPI cards
  let y = 40;
  const kpis = [
    { label: 'Total Income', value: fm(summary.income), color: [22, 163, 74] as const },
    { label: 'Total Expenses', value: fm(summary.expense), color: [225, 29, 72] as const },
    { label: 'Net Saved', value: fm(summary.net), color: [15, 23, 42] as const },
    { label: 'Savings Rate', value: `${summary.savingsRate}%`, color: [15, 23, 42] as const },
  ];
  kpis.forEach((k, i) => {
    const x = 15 + i * 45.5;
    doc.setDrawColor(229, 231, 235);
    doc.setFillColor(247, 249, 250);
    doc.roundedRect(x, y, 43, 19, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 3, y + 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(k.color[0], k.color[1], k.color[2]);
    doc.text(k.value, x + 3, y + 14);
  });

  // Start -> End Balance Strip
  y += 24;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Opening Balance: ${fm(summary.startBalance)}    →    Closing Balance: ${fm(summary.endBalance)}`, 15, y);

  // Vector Bar Chart: Income vs Expense
  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Income vs Expenses', 15, y);
  y += 5;
  const maxIE = Math.max(1, summary.income, summary.expense);
  const barMaxW = 140;
  doc.setFillColor(22, 163, 74);
  doc.roundedRect(35, y, Math.max(3, (summary.income / maxIE) * barMaxW), 6, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Income', 15, y + 4.5);
  doc.text(fm(summary.income), 37 + Math.max(3, (summary.income / maxIE) * barMaxW), y + 4.5);
  y += 9;
  doc.setFillColor(225, 29, 72);
  doc.roundedRect(35, y, Math.max(3, (summary.expense / maxIE) * barMaxW), 6, 1.5, 1.5, 'F');
  doc.text('Expense', 15, y + 4.5);
  doc.text(fm(summary.expense), 37 + Math.max(3, (summary.expense / maxIE) * barMaxW), y + 4.5);

  // Horizontal Category Spending Chart
  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Spending by Category', 15, y);
  y += 6;
  const topCats = summary.byCategory.slice(0, 7);
  const maxCat = Math.max(1, ...topCats.map((c) => c.amount));
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (const c of topCats) {
    doc.setTextColor(51, 65, 85);
    doc.text(c.name.slice(0, 22), 15, y + 3.5);
    const hex = c.color.replace('#', '');
    const r = Number.parseInt(hex.slice(0, 2), 16) || 15;
    const g = Number.parseInt(hex.slice(2, 4), 16) || 118;
    const b = Number.parseInt(hex.slice(4, 6), 16) || 110;
    doc.setFillColor(r, g, b);
    const bw = Math.max(3, (c.amount / maxCat) * 95);
    doc.roundedRect(58, y, bw, 4.5, 1.5, 1.5, 'F');
    doc.setTextColor(15, 23, 42);
    doc.text(`${fm(c.amount)} (${c.percent}%)`, 195, y + 3.5, { align: 'right' });
    y += 7;
  }

  // Highlights
  if (insights.length > 0) {
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Key Highlights', 15, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    for (const ins of insights.slice(0, 4)) {
      const lines = doc.splitTextToSize(`• ${ins}`, 180);
      doc.text(lines, 15, y);
      y += lines.length * 4.4;
    }
  }

  // Top 5 Expenses & Budget vs Actual on page 2 if needed
  if (y > 210) {
    doc.addPage();
    y = 20;
  } else {
    y += 7;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Top 5 Expenses', 15, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (const e of summary.topExpenses.slice(0, 5)) {
    doc.text(`${e.date}  ·  ${e.label.slice(0, 42)}`, 15, y);
    doc.text(fm(e.convertedAmount), 195, y, { align: 'right' });
    y += 5.5;
  }

  // Budget vs Actual
  if (budgets.length > 0) {
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Budget vs Actual', 15, y);
    y += 6;
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const statuses = computeBudgetStatuses(
      monthKey,
      budgets,
      transactions,
      accounts,
      displayCurrency,
      usdRates,
      manualOverrides
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    for (const s of statuses) {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      const name = s.budget.categoryId === 'overall' ? 'Overall Monthly' : catMap.get(s.budget.categoryId) ?? 'Category';
      doc.text(name, 15, y);
      doc.text(`${fm(s.spent)} / ${fm(s.limit)} (${s.percent}%)`, 195, y, { align: 'right' });
      y += 5.5;
    }
  }

  // Per-account totals table
  if (y > 220) {
    doc.addPage();
    y = 20;
  } else {
    y += 6;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Accounts Breakdown', 15, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (const a of summary.perAccount) {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    const native = formatMoney(a.endBalanceNative, a.currency);
    const valText = a.currency === displayCurrency ? native : `${native} ≈ ${fm(a.endBalanceConverted)}`;
    doc.text(`${a.name} (${a.currency})`, 15, y);
    doc.text(valText, 195, y, { align: 'right' });
    y += 5.5;
  }

  // Footer on every page: app line (left), developer credit with link (right), page number
  doc.setProperties({ creator: `Tally — ${DEVELOPER_CREDIT}`, author: DEVELOPER_NAME });
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(15, 285, 195, 285);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generated offline by Tally — Expense Tracker  ·  Page ${p} of ${pageCount}`, 15, 290);
    const credit = `${DEVELOPER_CREDIT}  ·  ${DEVELOPER_DOMAIN}`;
    doc.setTextColor(15, 118, 110);
    const w = doc.getTextWidth(credit);
    doc.textWithLink(credit, 195 - w, 290, { url: DEVELOPER_URL });
  }

  const safeName = periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`tally-summary-${safeName}.pdf`);
}
