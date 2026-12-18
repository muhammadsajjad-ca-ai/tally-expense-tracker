import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAccountBalances,
  computeTotalBalance,
  computeMonthlySummary,
  computeBudgetStatuses,
  computeLeftToSpend,
  computeLoggingStreak,
  computeGoalPlan,
  advanceDateByFrequency,
  monthlyEquivalent,
  processAutoPostRecurring,
  suggestCategoryForNote,
  learnSmartRule,
  computeCategoryBreakdown,
  computeWindowSummaries,
  computeDetailedSummary,
  generateInsights,
  exportTransactionsToCSV,
  parseCSVRows,
} from './finance';
import { convertCurrency, isBackupOverdue, isRatesStale } from './fx';
import { migrateAppData, CURRENT_SCHEMA_VERSION } from './migrate';
import { buildWhatsAppSummaryText } from './summaryText';
import { encryptJSON, decryptJSON, hashPin, verifyPin } from './crypto';
import type {
  Account,
  AppData,
  Budget,
  Category,
  RecurringRule,
  SavingsGoal,
  SmartRule,
  Transaction,
} from '../types';

const sampleAccounts: Account[] = [
  { id: 'a1', name: 'Bank', type: 'bank', currency: 'USD', initialBalance: 1000, color: '#0F766E', icon: 'landmark', order: 0, createdAt: 1 },
  { id: 'a2', name: 'Cash', type: 'cash', currency: 'USD', initialBalance: 200, color: '#059669', icon: 'banknote', order: 1, createdAt: 1 },
  // 1 USD = 0.9090909 EUR -> 100 EUR ≈ 110 USD
  { id: 'a3', name: 'Travel EUR', type: 'wallet', currency: 'EUR', initialBalance: 100, color: '#D97706', icon: 'wallet', order: 2, createdAt: 1 },
];

const sampleCategories: Category[] = [
  { id: 'c_food', name: 'Food', kind: 'expense', color: '#EA580C', icon: 'utensils', subcategories: [], order: 0 },
  { id: 'c_groc', name: 'Groceries', kind: 'expense', color: '#65A30D', icon: 'shopping-cart', subcategories: [], order: 1 },
  { id: 'c_bills', name: 'Bills', kind: 'expense', color: '#D97706', icon: 'zap', subcategories: [], order: 2 },
  { id: 'c_sal', name: 'Salary', kind: 'income', color: '#0F766E', icon: 'briefcase', subcategories: [], order: 0 },
];

// Canonical USD rates: units of currency per 1 USD
const usdRates = { USD: 1, EUR: 1 / 1.1, PKR: 278 };

test('transfers update both account balances without affecting income or expense totals', () => {
  const txs: Transaction[] = [
    { id: '1', type: 'income', amount: 500, accountId: 'a1', categoryId: 'c_sal', date: '2026-12-01', note: 'Pay', tags: [], createdAt: 1 },
    { id: '2', type: 'expense', amount: 120, accountId: 'a1', categoryId: 'c_food', date: '2026-12-02', note: 'Lunch', tags: [], createdAt: 2 },
    { id: '3', type: 'transfer', amount: 250, accountId: 'a1', toAccountId: 'a2', date: '2026-12-03', note: 'ATM withdrawal', tags: [], createdAt: 3 },
  ];

  const balances = computeAccountBalances(sampleAccounts, txs);
  assert.equal(balances.a1, 1130); // 1000 + 500 - 120 - 250
  assert.equal(balances.a2, 450);  // 200 + 250

  const summary = computeMonthlySummary('2026-12', txs, sampleAccounts, 'USD', usdRates);
  assert.equal(summary.income, 500);
  assert.equal(summary.expense, 120);
  assert.equal(summary.net, 380);
  assert.equal(summary.savingsRate, 76);

  // Total across USD + EUR (100 * 1.1 = 110)
  const total = computeTotalBalance(sampleAccounts, txs, 'USD', usdRates);
  assert.equal(Math.round(total), 1690);
});

test('budgets compute rollover, 80% warning, and 100% overspend states accurately', () => {
  const txs: Transaction[] = [
    { id: '1', type: 'expense', amount: 60, accountId: 'a1', categoryId: 'c_food', date: '2026-11-10', note: '', tags: [], createdAt: 1 },
    { id: '2', type: 'expense', amount: 120, accountId: 'a1', categoryId: 'c_food', date: '2026-12-05', note: '', tags: [], createdAt: 2 },
    { id: '3', type: 'expense', amount: 105, accountId: 'a1', categoryId: 'c_bills', date: '2026-12-06', note: '', tags: [], createdAt: 3 },
  ];
  const budgets: Budget[] = [
    { id: 'b1', categoryId: 'c_food', amount: 100, rollover: true },
    { id: 'b2', categoryId: 'c_bills', amount: 100, rollover: false },
  ];

  const statuses = computeBudgetStatuses('2026-12', budgets, txs, sampleAccounts, 'USD', usdRates);
  assert.equal(statuses[0].rolloverDelta, 40);
  assert.equal(statuses[0].limit, 140);
  assert.equal(statuses[0].remaining, 20);
  assert.equal(statuses[0].state, 'warning');
  assert.equal(statuses[1].state, 'over');
  assert.equal(statuses[1].remaining, -5);

  const left = computeLeftToSpend('2026-12', [{ id: 'bo', categoryId: 'overall', amount: 500, rollover: false }], txs, sampleAccounts, 'USD', usdRates);
  assert.equal(left.basis, 'budget');
  assert.equal(left.amount, 275);
});

test('split expenses attribute amounts accurately across categories and budgets', () => {
  const txs: Transaction[] = [
    {
      id: 's1',
      type: 'expense',
      amount: 100,
      currency: 'USD',
      accountId: 'a1',
      categoryId: 'c_food',
      splits: [
        { id: 'p1', categoryId: 'c_food', amount: 40 },
        { id: 'p2', categoryId: 'c_groc', amount: 60 },
      ],
      date: '2026-12-10',
      note: 'Costco split',
      tags: [],
      createdAt: 1,
    },
  ];
  const br = computeCategoryBreakdown('2026-12', 'expense', txs, sampleCategories, sampleAccounts, 'USD', usdRates);
  const food = br.find((b) => b.categoryId === 'c_food');
  const groc = br.find((b) => b.categoryId === 'c_groc');
  assert.equal(food?.amount, 40);
  assert.equal(groc?.amount, 60);
});

test('convertCurrency honors manual pair overrides and historical rate snapshots', () => {
  // Normal rate: 1 EUR = 1.1 USD
  assert.equal(Math.round(convertCurrency(100, 'EUR', 'USD', usdRates)), 110);
  // Historical snapshot: EUR was 0.8 per USD -> 100 EUR = 125 USD
  assert.equal(Math.round(convertCurrency(100, 'EUR', 'USD', usdRates, undefined, 0.8)), 125);
  // Manual override wins over both: 1 EUR = 1.2 USD
  assert.equal(Math.round(convertCurrency(100, 'EUR', 'USD', usdRates, { EUR_USD: 1.2 }, 0.8)), 120);
  // Inverse manual override
  assert.equal(Math.round(convertCurrency(280, 'PKR', 'USD', usdRates, { USD_PKR: 280 })), 1);
});

test('computeWindowSummaries and computeDetailedSummary compute start/end balances and windows', () => {
  const txs: Transaction[] = [
    { id: '1', type: 'income', amount: 500, currency: 'USD', accountId: 'a1', categoryId: 'c_sal', date: '2026-12-01', note: 'Salary', tags: [], createdAt: 1 },
    { id: '2', type: 'expense', amount: 100, currency: 'USD', accountId: 'a1', categoryId: 'c_food', date: '2026-12-16', note: 'Dinner', tags: [], createdAt: 2 },
    { id: '3', type: 'expense', amount: 50, currency: 'USD', accountId: 'a1', categoryId: 'c_food', date: '2026-12-18', note: 'Cafe', tags: [], createdAt: 3 },
  ];
  const wins = computeWindowSummaries(txs, sampleAccounts, 'USD', usdRates, undefined, '2026-12-18');
  assert.equal(wins.today.expense, 50);
  assert.equal(wins.week.expense, 150);
  assert.equal(wins.month.income, 500);

  const det = computeDetailedSummary({
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    transactions: txs,
    accounts: sampleAccounts,
    categories: sampleCategories,
    displayCurrency: 'USD',
    usdRates,
  });
  assert.equal(Math.round(det.startBalance), 1310); // 1000 + 200 + 110
  assert.equal(Math.round(det.endBalance), 1660);   // 1310 + 500 - 150
  assert.equal(det.topExpenses[0].label, 'Dinner');

  const wa = buildWhatsAppSummaryText('December 2026', det, 'USD');
  assert.ok(wa.includes('*Tally — December 2026*'));
  assert.ok(wa.includes('Dinner'));
});

test('migrateAppData upgrades v1 data non-destructively', () => {
  const legacyV1 = {
    accounts: [{ id: 'acc1', name: 'Old Bank', type: 'bank', currency: 'PKR', initialBalance: 50000, color: '#0F766E', icon: 'landmark', order: 0, createdAt: 1 }],
    categories: sampleCategories,
    transactions: [{ id: 'tx1', type: 'expense', amount: 1200, accountId: 'acc1', categoryId: 'c_food', date: '2026-12-01', note: 'Biryani', tags: ['food'], createdAt: 1 }],
    budgets: [],
    recurring: [],
    goals: [],
    smartRules: [],
    settings: {
      defaultCurrency: 'PKR',
      exchangeRates: { PKR: 1, USD: 278 },
      theme: 'dark',
      hasCompletedOnboarding: true,
      isSampleData: false,
      lockEnabled: false,
      recentExpenseCategories: ['c_food'],
      recentIncomeCategories: [],
      recentAmounts: [1200],
    },
  } as unknown as AppData;

  const migrated = migrateAppData(legacyV1);
  assert.equal(migrated.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(migrated.accounts.length, 1);
  assert.equal(migrated.transactions[0].currency, 'PKR');
  assert.equal(migrated.transactions[0].note, 'Biryani');
  assert.ok(migrated.settings.enabledCurrencies.includes('PKR'));
  assert.equal(migrated.settings.language, 'en');
  assert.deepEqual(migrated.debts, []);
});

test('isRatesStale and isBackupOverdue enforce 7-day and 14-day thresholds', () => {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  assert.equal(isRatesStale(now - 3 * day, now), false);
  assert.equal(isRatesStale(now - 8 * day, now), true);
  assert.equal(isBackupOverdue(now - 10 * day, now), false);
  assert.equal(isBackupOverdue(now - 15 * day, now), true);
});

test('logging streak counts consecutive days ending today or yesterday', () => {
  const mkTx = (date: string): Transaction => ({
    id: date,
    type: 'expense',
    amount: 10,
    accountId: 'a1',
    categoryId: 'c_food',
    date,
    note: '',
    tags: [],
    createdAt: 1,
  });
  assert.equal(computeLoggingStreak([mkTx('2026-12-18'), mkTx('2026-12-17'), mkTx('2026-12-16')], '2026-12-18'), 3);
  assert.equal(computeLoggingStreak([mkTx('2026-12-17'), mkTx('2026-12-16')], '2026-12-18'), 2);
  assert.equal(computeLoggingStreak([mkTx('2026-12-15')], '2026-12-18'), 0);
});

test('savings goal computes monthly contribution required', () => {
  const goal: SavingsGoal = {
    id: 'g1',
    name: 'Laptop',
    targetAmount: 1200,
    currentAmount: 600,
    deadline: '2027-06-18',
    color: '#0F766E',
    icon: 'laptop',
  };
  const plan = computeGoalPlan(goal, '2026-12-18');
  assert.equal(plan.remaining, 600);
  assert.equal(plan.percent, 50);
  assert.equal(plan.monthsLeft, 6);
  assert.equal(Math.round(plan.monthlyNeeded), 100);
});

test('recurring rules advance dates and auto-post due entries', () => {
  assert.equal(advanceDateByFrequency('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(monthlyEquivalent(120, 'yearly'), 10);

  const rules: RecurringRule[] = [
    {
      id: 'r1',
      title: 'Music',
      type: 'expense',
      amount: 10,
      categoryId: 'c_bills',
      accountId: 'a1',
      frequency: 'monthly',
      nextDueDate: '2026-12-01',
      autoPost: true,
      reminderDaysBefore: 1,
      isSubscription: true,
      active: true,
      note: '',
    },
  ];
  const { updatedRules, generatedTransactions } = processAutoPostRecurring(rules, '2026-12-18');
  assert.equal(generatedTransactions.length, 1);
  assert.equal(generatedTransactions[0].date, '2026-12-01');
  assert.equal(updatedRules[0].nextDueDate, '2027-01-01');
});

test('smart entry suggests categories and learns from user overrides', () => {
  let rules: SmartRule[] = [
    { id: 's1', keyword: 'coffee', categoryId: 'c_food', type: 'expense', hits: 1, source: 'learned', updatedAt: 1 },
  ];
  const valid = new Set(['c_food', 'c_bills']);
  const hit = suggestCategoryForNote('Morning Coffee Shop', 'expense', rules, valid);
  assert.equal(hit?.categoryId, 'c_food');

  rules = learnSmartRule(rules, 'Apex Fiber Internet', 'c_bills', 'expense');
  const learned = suggestCategoryForNote('Apex monthly charge', 'expense', rules, valid);
  assert.equal(learned?.categoryId, 'c_bills');
});

test('category breakdown and plain-language insights detect MoM changes', () => {
  const txs: Transaction[] = [
    { id: '1', type: 'expense', amount: 100, accountId: 'a1', categoryId: 'c_food', date: '2026-11-10', note: '', tags: [], createdAt: 1 },
    { id: '2', type: 'expense', amount: 120, accountId: 'a1', categoryId: 'c_food', date: '2026-12-10', note: '', tags: [], createdAt: 2 },
  ];
  const br = computeCategoryBreakdown('2026-12', 'expense', txs, sampleCategories, sampleAccounts, 'USD', usdRates);
  assert.equal(br[0].changePercent, 20);
  const insights = generateInsights('2026-12', txs, sampleCategories, sampleAccounts, 'USD', usdRates, (v) => `$${v}`);
  assert.ok(insights.some((i) => i.includes('20% more on Food')));
});

test('CSV export and parse preserve quoted notes and tags', () => {
  const txs: Transaction[] = [
    { id: '1', type: 'expense', amount: 42.5, currency: 'USD', accountId: 'a1', categoryId: 'c_food', date: '2026-12-10', time: '12:00', note: 'Burgers, fries & "shake"', tags: ['lunch', 'treat'], createdAt: 1 },
  ];
  const csv = exportTransactionsToCSV(txs, sampleAccounts, sampleCategories);
  const rows = parseCSVRows(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[1][9], 'Burgers, fries & "shake"');
  assert.equal(rows[1][10], 'lunch;treat');
});

test('encrypted backup roundtrip and PIN verification work via Web Crypto', async () => {
  const original = JSON.stringify({ hello: 'tally', balance: 1234.5 });
  const encrypted = await encryptJSON(original, 'strong-passphrase');
  assert.ok(!encrypted.includes('1234.5'));
  const decrypted = await decryptJSON(encrypted, 'strong-passphrase');
  assert.equal(decrypted, original);

  const { hash, salt } = await hashPin('4829');
  assert.equal(await verifyPin('4829', hash, salt), true);
  assert.equal(await verifyPin('0000', hash, salt), false);
});
