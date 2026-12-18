import { DEVELOPER_CREDIT, DEVELOPER_URL } from './brand';
import type { CurrencyCode } from '../types';
import { formatMoney } from '../data/currencies';
import type { DetailedSummary } from './finance';

export function buildWhatsAppSummaryText(
  periodLabel: string,
  summary: DetailedSummary,
  displayCurrency: CurrencyCode
): string {
  const fm = (v: number) => formatMoney(v, displayCurrency);
  const lines: string[] = [
    `*Tally — ${periodLabel}*`,
    ``,
    `Income: ${fm(summary.income)}`,
    `Expenses: ${fm(summary.expense)}`,
    `Net Saved: ${fm(summary.net)} (${summary.savingsRate}%)`,
    `Balance: ${fm(summary.startBalance)} → ${fm(summary.endBalance)}`,
  ];

  if (summary.byCategory.length > 0) {
    lines.push(``, `*Spending by Category*`);
    for (const c of summary.byCategory.slice(0, 6)) {
      lines.push(`• ${c.name}: ${fm(c.amount)} (${c.percent}%)`);
    }
  }

  if (summary.topExpenses.length > 0) {
    lines.push(``, `*Top Expenses*`);
    for (const e of summary.topExpenses.slice(0, 5)) {
      lines.push(`• ${e.label}: ${fm(e.convertedAmount)}`);
    }
  }

  if (summary.perCurrencyBalances.length > 1) {
    lines.push(``, `*By Currency*`);
    for (const c of summary.perCurrencyBalances) {
      const orig = formatMoney(c.nativeAmount, c.currency);
      if (c.currency === displayCurrency) {
        lines.push(`• ${c.currency}: ${orig}`);
      } else {
        lines.push(`• ${c.currency}: ${orig} ≈ ${fm(c.convertedAmount)}`);
      }
    }
  }

  lines.push(``, `_Tracked privately with Tally_`, `_${DEVELOPER_CREDIT} · ${DEVELOPER_URL}_`);
  return lines.join('\n');
}
