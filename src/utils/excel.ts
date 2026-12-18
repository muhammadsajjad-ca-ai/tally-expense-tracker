import * as XLSX from 'xlsx';
import type { Account, Category, CurrencyCode, Transaction } from '../types';
import { formatMoney } from '../data/currencies';
import { computeDetailedSummary } from './finance';

export function exportSummaryToExcel(params: {
  title: string;
  startDate: string;
  endDate: string;
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  displayCurrency: CurrencyCode;
  usdRates: Record<string, number>;
  manualOverrides?: Record<string, number>;
}): void {
  const { title, startDate, endDate, transactions, accounts, categories, displayCurrency, usdRates, manualOverrides } = params;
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

  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summaryRows: (string | number)[][] = [
    ['Tally Monthly Summary Report'],
    ['Period', `${startDate} to ${endDate}`],
    ['Display Currency', displayCurrency],
    [],
    ['Metric', 'Value'],
    ['Starting Balance', Number(summary.startBalance.toFixed(2))],
    ['Ending Balance', Number(summary.endBalance.toFixed(2))],
    ['Total Income', Number(summary.income.toFixed(2))],
    ['Total Expenses', Number(summary.expense.toFixed(2))],
    ['Net Saved', Number(summary.net.toFixed(2))],
    ['Savings Rate (%)', summary.savingsRate],
    [],
    ['Per-Currency Balances', 'Native Amount', `Converted (${displayCurrency})`],
    ...summary.perCurrencyBalances.map((c) => [
      c.currency,
      Number(c.nativeAmount.toFixed(2)),
      Number(c.convertedAmount.toFixed(2)),
    ]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // Sheet 2: Transactions
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const txRows: (string | number)[][] = [
    ['Date', 'Time', 'Type', 'Amount', 'Currency', `Converted (${displayCurrency})`, 'Account', 'To Account', 'Category', 'Note', 'Tags'],
    ...summary.periodTransactions
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((tx) => {
        const acc = accMap.get(tx.accountId);
        const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined;
        const catLabel =
          tx.splits && tx.splits.length > 0
            ? tx.splits.map((s) => `${catMap.get(s.categoryId)?.name ?? 'Other'} (${formatMoney(s.amount, tx.currency ?? acc?.currency ?? displayCurrency)})`).join(' + ')
            : tx.type === 'transfer'
              ? 'Transfer'
              : catMap.get(tx.categoryId ?? '')?.name ?? 'Other';
        return [
          tx.date,
          tx.time ?? '',
          tx.type,
          tx.amount,
          tx.currency ?? acc?.currency ?? displayCurrency,
          Number(summary.txConvertedMap.get(tx.id)?.toFixed(2) ?? tx.amount.toFixed(2)),
          acc?.name ?? '',
          toAcc?.name ?? '',
          catLabel,
          tx.note,
          tx.tags.join('; '),
        ];
      }),
  ];
  const wsTx = XLSX.utils.aoa_to_sheet(txRows);
  XLSX.utils.book_append_sheet(wb, wsTx, 'Transactions');

  // Sheet 3: Categories
  const catRows: (string | number)[][] = [
    ['Category', `Amount (${displayCurrency})`, 'Share (%)'],
    ...summary.byCategory.map((c) => [c.name, Number(c.amount.toFixed(2)), c.percent]),
  ];
  const wsCat = XLSX.utils.aoa_to_sheet(catRows);
  XLSX.utils.book_append_sheet(wb, wsCat, 'Categories');

  // Sheet 4: Accounts
  const accRows: (string | number)[][] = [
    ['Account', 'Type', 'Currency', 'Period Inflow', 'Period Outflow', 'Ending Balance (Native)', `Ending Balance (${displayCurrency})`],
    ...summary.perAccount.map((a) => [
      a.name,
      a.type,
      a.currency,
      Number(a.inflow.toFixed(2)),
      Number(a.outflow.toFixed(2)),
      Number(a.endBalanceNative.toFixed(2)),
      Number(a.endBalanceConverted.toFixed(2)),
    ]),
  ];
  const wsAcc = XLSX.utils.aoa_to_sheet(accRows);
  XLSX.utils.book_append_sheet(wb, wsAcc, 'Accounts');

  const safeTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  XLSX.writeFile(wb, `tally-${safeTitle || startDate}.xlsx`);
}
