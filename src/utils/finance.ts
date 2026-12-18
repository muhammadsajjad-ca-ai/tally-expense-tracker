import type {
  Account,
  Budget,
  Category,
  CurrencyCode,
  RecurringFrequency,
  RecurringRule,
  SavingsGoal,
  SmartRule,
  Transaction,
} from '../types';
import { convertCurrency } from './fx';

export function todayISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(now = new Date()): string {
  return todayISO(now).slice(0, 7);
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthBounds(monthKey: string): { startDate: string; endDate: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    startDate: `${monthKey}-01`,
    endDate: `${monthKey}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function weekStartISO(now = new Date()): string {
  const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = dt.getDay(); // 0 = Sun
  const diff = day === 0 ? 6 : day - 1; // Monday start
  dt.setDate(dt.getDate() - diff);
  return todayISO(dt);
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function convertTxAmount(
  tx: Transaction,
  targetCurrency: CurrencyCode,
  accMap: Map<string, Account>,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>
): number {
  const fromCur = tx.currency ?? accMap.get(tx.accountId)?.currency ?? targetCurrency;
  return convertCurrency(
    tx.amount,
    fromCur,
    targetCurrency,
    usdRates,
    manualOverrides,
    tx.exchangeRateToUsd
  );
}

/**
 * Legacy helper kept for compatibility with existing tests and call sites.
 */
export function convertAmount(
  amount: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  ratesInDefault: Record<string, number>,
  defaultCurrency: CurrencyCode
): number {
  if (fromCurrency === toCurrency) return amount;
  const fromToDefault =
    fromCurrency === defaultCurrency ? 1 : ratesInDefault[fromCurrency] || 1;
  const toToDefault =
    toCurrency === defaultCurrency ? 1 : ratesInDefault[toCurrency] || 1;
  return (amount * fromToDefault) / toToDefault;
}

/**
 * Computes per-account balances in each account's own currency.
 * Transfers properly debit source account and credit destination account.
 */
export function computeAccountBalances(
  accounts: Account[],
  transactions: Transaction[],
  upToDate?: string
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const acc of accounts) {
    balances[acc.id] = acc.initialBalance;
  }

  for (const tx of transactions) {
    if (upToDate && tx.date > upToDate) continue;
    if (tx.type === 'income') {
      if (tx.accountId in balances) balances[tx.accountId] += tx.amount;
    } else if (tx.type === 'expense') {
      if (tx.accountId in balances) balances[tx.accountId] -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.accountId in balances) balances[tx.accountId] -= tx.amount;
      if (tx.toAccountId && tx.toAccountId in balances) {
        balances[tx.toAccountId] += tx.toAmount ?? tx.amount;
      }
    }
  }
  return balances;
}

export function computeTotalBalance(
  accounts: Account[],
  transactions: Transaction[],
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>,
  includeArchived = false
): number {
  const perAccount = computeAccountBalances(accounts, transactions);
  let total = 0;
  for (const acc of accounts) {
    if (!includeArchived && acc.archived) continue;
    const native = perAccount[acc.id] ?? 0;
    total += convertCurrency(native, acc.currency, displayCurrency, usdRates, manualOverrides);
  }
  return total;
}

export function computePerCurrencyBalances(
  accounts: Account[],
  transactions: Transaction[],
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>
): { currency: CurrencyCode; nativeAmount: number; convertedAmount: number; accountCount: number }[] {
  const perAccount = computeAccountBalances(accounts, transactions);
  const grouped = new Map<CurrencyCode, { nativeAmount: number; accountCount: number }>();

  for (const acc of accounts) {
    if (acc.archived) continue;
    const bal = perAccount[acc.id] ?? 0;
    const cur = grouped.get(acc.currency) ?? { nativeAmount: 0, accountCount: 0 };
    grouped.set(acc.currency, {
      nativeAmount: cur.nativeAmount + bal,
      accountCount: cur.accountCount + 1,
    });
  }

  return Array.from(grouped.entries())
    .map(([currency, info]) => ({
      currency,
      nativeAmount: info.nativeAmount,
      convertedAmount: convertCurrency(
        info.nativeAmount,
        currency,
        displayCurrency,
        usdRates,
        manualOverrides
      ),
      accountCount: info.accountCount,
    }))
    .sort((a, b) => Math.abs(b.convertedAmount) - Math.abs(a.convertedAmount));
}

export interface MonthlySummary {
  monthKey: string;
  income: number;
  expense: number;
  net: number;
  savingsRate: number;
  transactionCount: number;
}

export function computeMonthlySummary(
  monthKey: string,
  transactions: Transaction[],
  accounts: Account[],
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>
): MonthlySummary {
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  let income = 0;
  let expense = 0;
  let count = 0;

  for (const tx of transactions) {
    if (!tx.date.startsWith(monthKey)) continue;
    count += 1;
    if (tx.type === 'transfer') continue;
    const val = convertTxAmount(tx, displayCurrency, accMap, usdRates, manualOverrides);
    if (tx.type === 'income') income += val;
    else if (tx.type === 'expense') expense += val;
  }

  const net = income - expense;
  const savingsRate = income > 0 ? Math.max(0, Math.round((net / income) * 100)) : 0;
  return { monthKey, income, expense, net, savingsRate, transactionCount: count };
}

export interface WindowSummary {
  income: number;
  expense: number;
  net: number;
  count: number;
}

export function computeWindowSummaries(
  transactions: Transaction[],
  accounts: Account[],
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>,
  today = todayISO()
): { today: WindowSummary; week: WindowSummary; month: WindowSummary } {
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const weekStart = weekStartISO(new Date(`${today}T12:00:00`));
  const monthPrefix = today.slice(0, 7);

  const init = (): WindowSummary => ({ income: 0, expense: 0, net: 0, count: 0 });
  const t = init();
  const w = init();
  const m = init();

  const apply = (win: WindowSummary, type: Transaction['type'], val: number) => {
    win.count += 1;
    if (type === 'income') win.income += val;
    else if (type === 'expense') win.expense += val;
    win.net = win.income - win.expense;
  };

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    const val = convertTxAmount(tx, displayCurrency, accMap, usdRates, manualOverrides);
    if (tx.date === today) apply(t, tx.type, val);
    if (tx.date >= weekStart && tx.date <= today) apply(w, tx.type, val);
    if (tx.date.startsWith(monthPrefix)) apply(m, tx.type, val);
  }

  return { today: t, week: w, month: m };
}

/**
 * Computes expense amount attributed to a category inside a transaction,
 * supporting split transactions cleanly.
 */
function expensePortionForCategory(
  tx: Transaction,
  categoryId: string,
  accMap: Map<string, Account>,
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>
): number {
  if (tx.type !== 'expense') return 0;
  const fromCur = tx.currency ?? accMap.get(tx.accountId)?.currency ?? displayCurrency;
  if (categoryId === 'overall') {
    return convertCurrency(tx.amount, fromCur, displayCurrency, usdRates, manualOverrides, tx.exchangeRateToUsd);
  }
  if (tx.splits && tx.splits.length > 0) {
    const sum = tx.splits
      .filter((s) => s.categoryId === categoryId)
      .reduce((acc, s) => acc + s.amount, 0);
    return convertCurrency(sum, fromCur, displayCurrency, usdRates, manualOverrides, tx.exchangeRateToUsd);
  }
  if (tx.categoryId === categoryId) {
    return convertCurrency(tx.amount, fromCur, displayCurrency, usdRates, manualOverrides, tx.exchangeRateToUsd);
  }
  return 0;
}

export interface BudgetStatus {
  budget: Budget;
  limit: number;
  baseLimit: number;
  rolloverDelta: number;
  spent: number;
  remaining: number;
  percent: number;
  state: 'ok' | 'warning' | 'over';
}

export function computeBudgetStatuses(
  monthKey: string,
  budgets: Budget[],
  transactions: Transaction[],
  accounts: Account[],
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>
): BudgetStatus[] {
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const prevMonth = shiftMonth(monthKey, -1);

  const spendForMonth = (mKey: string, categoryId: string): number => {
    let total = 0;
    for (const tx of transactions) {
      if (tx.type !== 'expense' || !tx.date.startsWith(mKey)) continue;
      total += expensePortionForCategory(
        tx,
        categoryId,
        accMap,
        displayCurrency,
        usdRates,
        manualOverrides
      );
    }
    return total;
  };

  return budgets.map((b) => {
    const spent = spendForMonth(monthKey, b.categoryId);
    let rolloverDelta = 0;
    if (b.rollover) {
      const prevSpent = spendForMonth(prevMonth, b.categoryId);
      const hasPrevTx = transactions.some((t) => t.type === 'expense' && t.date.startsWith(prevMonth));
      if (hasPrevTx) rolloverDelta = Math.max(0, b.amount - prevSpent);
    }
    const limit = b.amount + rolloverDelta;
    const remaining = limit - spent;
    const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    const state: 'ok' | 'warning' | 'over' =
      percent >= 100 ? 'over' : percent >= 80 ? 'warning' : 'ok';

    return { budget: b, limit, baseLimit: b.amount, rolloverDelta, spent, remaining, percent, state };
  });
}

export interface BudgetVisualState {
  level: 'ok' | 'warning' | 'over';
  label: 'On track' | 'Almost there' | 'Over';
  barColor: string;
  textColor: string;
  softBg: string;
}

/**
 * Maps a budget usage percentage to its visual progress color & accessible text label:
 * - under 60%: green ("On track")
 * - 60% to 90%: amber ("Almost there")
 * - above 90%: red ("Over")
 */
export function getBudgetVisualState(percent: number): BudgetVisualState {
  if (percent > 90) {
    return {
      level: 'over',
      label: 'Over',
      barColor: 'var(--color-danger)',
      textColor: 'var(--color-danger-text)',
      softBg: 'var(--color-danger-soft)',
    };
  }
  if (percent >= 60) {
    return {
      level: 'warning',
      label: 'Almost there',
      barColor: 'var(--color-warning)',
      textColor: 'var(--color-warning-text)',
      softBg: 'var(--color-warning-soft)',
    };
  }
  return {
    level: 'ok',
    label: 'On track',
    barColor: 'var(--color-income)',
    textColor: 'var(--color-income-text)',
    softBg: 'var(--color-income-soft)',
  };
}

export function computeLeftToSpend(
  monthKey: string,
  budgets: Budget[],
  transactions: Transaction[],
  accounts: Account[],
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>
): { amount: number; basis: 'budget' | 'income'; limit: number; spent: number; percent: number } {
  const summary = computeMonthlySummary(monthKey, transactions, accounts, displayCurrency, usdRates, manualOverrides);
  const overallBudget = budgets.find((b) => b.categoryId === 'overall');

  if (overallBudget && overallBudget.amount > 0) {
    const [status] = computeBudgetStatuses(
      monthKey,
      [overallBudget],
      transactions,
      accounts,
      displayCurrency,
      usdRates,
      manualOverrides
    );
    return {
      amount: status.remaining,
      basis: 'budget',
      limit: status.limit,
      spent: status.spent,
      percent: status.percent,
    };
  }

  const limit = summary.income;
  const amount = limit - summary.expense;
  const percent = limit > 0 ? Math.round((summary.expense / limit) * 100) : 0;
  return { amount, basis: 'income', limit, spent: summary.expense, percent };
}

export function computeLoggingStreak(transactions: Transaction[], today = todayISO()): number {
  const dates = new Set(transactions.map((t) => t.date));
  if (dates.size === 0) return 0;

  const parse = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const toISO = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

  const cursor = parse(today);
  if (!dates.has(toISO(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!dates.has(toISO(cursor))) return 0;
  }

  let streak = 0;
  while (dates.has(toISO(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface GoalPlan {
  remaining: number;
  monthsLeft: number;
  monthlyNeeded: number;
  percent: number;
  isComplete: boolean;
  isPastDeadline: boolean;
}

export function computeGoalPlan(goal: SavingsGoal, today = todayISO()): GoalPlan {
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const percent =
    goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;
  const isComplete = remaining <= 0 && goal.targetAmount > 0;

  const [ty, tm, td] = today.split('-').map(Number);
  const [dy, dm, dd] = goal.deadline.split('-').map(Number);
  const nowDate = new Date(ty, tm - 1, td);
  const dueDate = new Date(dy, dm - 1, dd);
  const daysLeft = Math.ceil((dueDate.getTime() - nowDate.getTime()) / (1000 * 60 * 60 * 24));
  const isPastDeadline = daysLeft < 0 && !isComplete;
  const monthsLeft = Math.max(1, Math.ceil(Math.max(daysLeft, 1) / 30.4375));
  const monthlyNeeded = isComplete ? 0 : remaining / monthsLeft;

  return { remaining, monthsLeft, monthlyNeeded, percent, isComplete, isPastDeadline };
}

export function advanceDateByFrequency(isoDate: string, freq: RecurringFrequency): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (freq === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (freq === 'biweekly') dt.setDate(dt.getDate() + 14);
  else if (freq === 'monthly') {
    const targetMonth = dt.getMonth() + 1;
    dt.setDate(1);
    dt.setMonth(targetMonth);
    const maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    dt.setDate(Math.min(d, maxDay));
  } else if (freq === 'yearly') {
    dt.setFullYear(dt.getFullYear() + 1);
  }
  return todayISO(dt);
}

export function monthlyEquivalent(amount: number, freq: RecurringFrequency): number {
  if (freq === 'weekly') return (amount * 52) / 12;
  if (freq === 'biweekly') return (amount * 26) / 12;
  if (freq === 'yearly') return amount / 12;
  return amount;
}

export function processAutoPostRecurring(
  rules: RecurringRule[],
  today = todayISO()
): { updatedRules: RecurringRule[]; generatedTransactions: Transaction[] } {
  const generatedTransactions: Transaction[] = [];
  const updatedRules = rules.map((rule) => {
    if (!rule.active || !rule.autoPost) return rule;
    let nextDue = rule.nextDueDate;
    let guard = 0;
    while (nextDue <= today && guard < 12) {
      generatedTransactions.push({
        id: `rec_${rule.id}_${nextDue}`,
        type: rule.type,
        amount: rule.amount,
        currency: rule.currency,
        accountId: rule.accountId,
        categoryId: rule.categoryId,
        date: nextDue,
        time: '09:00',
        note: rule.title,
        tags: rule.isSubscription ? ['subscription', 'recurring'] : ['recurring'],
        recurringId: rule.id,
        createdAt: Date.now() + guard,
      });
      nextDue = advanceDateByFrequency(nextDue, rule.frequency);
      guard += 1;
    }
    return nextDue === rule.nextDueDate ? rule : { ...rule, nextDueDate: nextDue };
  });

  return { updatedRules, generatedTransactions };
}

export function suggestCategoryForNote(
  note: string,
  type: 'expense' | 'income',
  rules: SmartRule[],
  validCategoryIds: Set<string>
): { categoryId: string; keyword: string; source: SmartRule['source'] } | null {
  const clean = note.trim().toLowerCase();
  if (clean.length < 2) return null;

  const candidates = rules
    .filter((r) => r.type === type && validCategoryIds.has(r.categoryId))
    .filter((r) => clean.includes(r.keyword.toLowerCase()))
    .sort((a, b) => {
      const srcRank = (s: SmartRule['source']) => (s === 'user' ? 3 : s === 'learned' ? 2 : 1);
      const rankDiff = srcRank(b.source) - srcRank(a.source);
      if (rankDiff !== 0) return rankDiff;
      const lenDiff = b.keyword.length - a.keyword.length;
      if (lenDiff !== 0) return lenDiff;
      return b.hits - a.hits;
    });

  if (candidates.length === 0) return null;
  const top = candidates[0];
  return { categoryId: top.categoryId, keyword: top.keyword, source: top.source };
}

export function learnSmartRule(
  rules: SmartRule[],
  note: string,
  categoryId: string,
  type: 'expense' | 'income'
): SmartRule[] {
  const stopWords = new Set(['the', 'and', 'for', 'with', 'from', 'paid', 'buy', 'at', 'to', 'on', 'in', 'a', 'an']);
  const tokens = note
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));

  if (tokens.length === 0) return rules;
  const keyword = tokens[0];
  const existingIdx = rules.findIndex(
    (r) => r.keyword.toLowerCase() === keyword && r.type === type
  );

  if (existingIdx >= 0) {
    const existing = rules[existingIdx];
    const next = [...rules];
    next[existingIdx] = {
      ...existing,
      categoryId,
      hits: existing.categoryId === categoryId ? existing.hits + 1 : 1,
      source: existing.source === 'user' ? 'user' : 'learned',
      updatedAt: Date.now(),
    };
    return next;
  }

  return [
    ...rules,
    {
      id: `sr_${Date.now()}_${keyword}`,
      keyword,
      categoryId,
      type,
      hits: 1,
      source: 'learned',
      updatedAt: Date.now(),
    },
  ];
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  amount: number;
  percent: number;
  previousAmount: number;
  changePercent: number | null;
}

export function computeCategoryBreakdown(
  periodPrefix: string,
  type: 'expense' | 'income',
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[],
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>
): CategoryBreakdownItem[] {
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();

  const prevPrefix =
    periodPrefix.length === 7 ? shiftMonth(periodPrefix, -1) : String(Number(periodPrefix) - 1);
  const prevTotals = new Map<string, number>();

  let grandTotal = 0;

  const addEntry = (map: Map<string, number>, cid: string, val: number, isCur: boolean) => {
    map.set(cid, (map.get(cid) ?? 0) + val);
    if (isCur) grandTotal += val;
  };

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const isCur = tx.date.startsWith(periodPrefix);
    const isPrev = tx.date.startsWith(prevPrefix);
    if (!isCur && !isPrev) continue;
    const targetMap = isCur ? totals : prevTotals;
    const fromCur = tx.currency ?? accMap.get(tx.accountId)?.currency ?? displayCurrency;

    if (tx.splits && tx.splits.length > 0) {
      for (const s of tx.splits) {
        const val = convertCurrency(
          s.amount,
          fromCur,
          displayCurrency,
          usdRates,
          manualOverrides,
          tx.exchangeRateToUsd
        );
        addEntry(targetMap, s.categoryId || 'uncategorized', val, isCur);
      }
    } else {
      const val = convertCurrency(
        tx.amount,
        fromCur,
        displayCurrency,
        usdRates,
        manualOverrides,
        tx.exchangeRateToUsd
      );
      addEntry(targetMap, tx.categoryId || 'uncategorized', val, isCur);
    }
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [categoryId, amount] of totals.entries()) {
    const cat = catMap.get(categoryId);
    const prev = prevTotals.get(categoryId) ?? 0;
    const changePercent = prev > 0 ? Math.round(((amount - prev) / prev) * 100) : null;
    items.push({
      categoryId,
      name: cat?.name ?? 'Other',
      color: cat?.color ?? '#64748B',
      amount,
      percent: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
      previousAmount: prev,
      changePercent,
    });
  }

  return items.sort((a, b) => b.amount - a.amount);
}

export interface DetailedSummary {
  startDate: string;
  endDate: string;
  income: number;
  expense: number;
  net: number;
  savingsRate: number;
  startBalance: number;
  endBalance: number;
  byCategory: { categoryId: string; name: string; color: string; amount: number; percent: number }[];
  topExpenses: { id: string; date: string; label: string; convertedAmount: number; originalAmount: number; currency: CurrencyCode }[];
  topIncomes: { id: string; date: string; label: string; convertedAmount: number; originalAmount: number; currency: CurrencyCode }[];
  perAccount: {
    accountId: string;
    name: string;
    type: Account['type'];
    currency: CurrencyCode;
    inflow: number;
    outflow: number;
    endBalanceNative: number;
    endBalanceConverted: number;
  }[];
  perCurrencyBalances: { currency: CurrencyCode; nativeAmount: number; convertedAmount: number; accountCount: number }[];
  periodTransactions: Transaction[];
  txConvertedMap: Map<string, number>;
}

export function computeDetailedSummary(params: {
  startDate: string;
  endDate: string;
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  displayCurrency: CurrencyCode;
  usdRates: Record<string, number>;
  manualOverrides?: Record<string, number>;
}): DetailedSummary {
  const { startDate, endDate, transactions, accounts, categories, displayCurrency, usdRates, manualOverrides } = params;
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const dayBeforeStart = (() => {
    const [y, m, d] = startDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - 1);
    return todayISO(dt);
  })();

  const startBalPerAcc = computeAccountBalances(accounts, transactions, dayBeforeStart);
  const endBalPerAcc = computeAccountBalances(accounts, transactions, endDate);

  let startBalance = 0;
  let endBalance = 0;
  for (const acc of accounts) {
    startBalance += convertCurrency(startBalPerAcc[acc.id] ?? 0, acc.currency, displayCurrency, usdRates, manualOverrides);
    endBalance += convertCurrency(endBalPerAcc[acc.id] ?? 0, acc.currency, displayCurrency, usdRates, manualOverrides);
  }

  const periodTransactions = transactions.filter((tx) => tx.date >= startDate && tx.date <= endDate);
  const txConvertedMap = new Map<string, number>();
  let income = 0;
  let expense = 0;
  const catTotals = new Map<string, number>();
  const topExpenses: DetailedSummary['topExpenses'] = [];
  const topIncomes: DetailedSummary['topIncomes'] = [];
  const accFlow = new Map<string, { inflow: number; outflow: number }>();

  for (const tx of periodTransactions) {
    const fromCur = tx.currency ?? accMap.get(tx.accountId)?.currency ?? displayCurrency;
    const conv = convertCurrency(tx.amount, fromCur, displayCurrency, usdRates, manualOverrides, tx.exchangeRateToUsd);
    txConvertedMap.set(tx.id, conv);

    if (tx.type === 'transfer') {
      const f = accFlow.get(tx.accountId) ?? { inflow: 0, outflow: 0 };
      f.outflow += tx.amount;
      accFlow.set(tx.accountId, f);
      if (tx.toAccountId) {
        const tf = accFlow.get(tx.toAccountId) ?? { inflow: 0, outflow: 0 };
        tf.inflow += tx.toAmount ?? tx.amount;
        accFlow.set(tx.toAccountId, tf);
      }
      continue;
    }

    const f = accFlow.get(tx.accountId) ?? { inflow: 0, outflow: 0 };
    if (tx.type === 'income') {
      income += conv;
      f.inflow += tx.amount;
      topIncomes.push({
        id: tx.id,
        date: tx.date,
        label: tx.note || catMap.get(tx.categoryId ?? '')?.name || 'Income',
        convertedAmount: conv,
        originalAmount: tx.amount,
        currency: fromCur,
      });
    } else if (tx.type === 'expense') {
      expense += conv;
      f.outflow += tx.amount;
      if (tx.splits && tx.splits.length > 0) {
        for (const s of tx.splits) {
          const sConv = convertCurrency(s.amount, fromCur, displayCurrency, usdRates, manualOverrides, tx.exchangeRateToUsd);
          catTotals.set(s.categoryId, (catTotals.get(s.categoryId) ?? 0) + sConv);
        }
      } else {
        const cid = tx.categoryId ?? 'uncategorized';
        catTotals.set(cid, (catTotals.get(cid) ?? 0) + conv);
      }
      topExpenses.push({
        id: tx.id,
        date: tx.date,
        label: tx.note || catMap.get(tx.categoryId ?? '')?.name || 'Expense',
        convertedAmount: conv,
        originalAmount: tx.amount,
        currency: fromCur,
      });
    }
    accFlow.set(tx.accountId, f);
  }

  const byCategory = Array.from(catTotals.entries())
    .map(([categoryId, amount]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? 'Other',
        color: cat?.color ?? '#64748B',
        amount,
        percent: expense > 0 ? Math.round((amount / expense) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  topExpenses.sort((a, b) => b.convertedAmount - a.convertedAmount);
  topIncomes.sort((a, b) => b.convertedAmount - a.convertedAmount);

  const perAccount = accounts.map((acc) => {
    const fl = accFlow.get(acc.id) ?? { inflow: 0, outflow: 0 };
    const endNative = endBalPerAcc[acc.id] ?? 0;
    return {
      accountId: acc.id,
      name: acc.name,
      type: acc.type,
      currency: acc.currency,
      inflow: fl.inflow,
      outflow: fl.outflow,
      endBalanceNative: endNative,
      endBalanceConverted: convertCurrency(endNative, acc.currency, displayCurrency, usdRates, manualOverrides),
    };
  });

  const curMap = new Map<CurrencyCode, { nativeAmount: number; accountCount: number }>();
  for (const a of perAccount) {
    const cur = curMap.get(a.currency) ?? { nativeAmount: 0, accountCount: 0 };
    curMap.set(a.currency, {
      nativeAmount: cur.nativeAmount + a.endBalanceNative,
      accountCount: cur.accountCount + 1,
    });
  }
  const perCurrencyBalances = Array.from(curMap.entries())
    .map(([currency, info]) => ({
      currency,
      nativeAmount: info.nativeAmount,
      convertedAmount: convertCurrency(info.nativeAmount, currency, displayCurrency, usdRates, manualOverrides),
      accountCount: info.accountCount,
    }))
    .sort((a, b) => Math.abs(b.convertedAmount) - Math.abs(a.convertedAmount));

  const net = income - expense;
  const savingsRate = income > 0 ? Math.max(0, Math.round((net / income) * 100)) : 0;

  return {
    startDate,
    endDate,
    income,
    expense,
    net,
    savingsRate,
    startBalance,
    endBalance,
    byCategory,
    topExpenses: topExpenses.slice(0, 5),
    topIncomes: topIncomes.slice(0, 5),
    perAccount,
    perCurrencyBalances,
    periodTransactions,
    txConvertedMap,
  };
}

export function generateInsights(
  monthKey: string,
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[],
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>,
  formatCurrency: (val: number) => string,
  manualOverrides?: Record<string, number>
): string[] {
  const insights: string[] = [];
  const cur = computeMonthlySummary(monthKey, transactions, accounts, displayCurrency, usdRates, manualOverrides);
  const prev = computeMonthlySummary(shiftMonth(monthKey, -1), transactions, accounts, displayCurrency, usdRates, manualOverrides);

  const breakdown = computeCategoryBreakdown(
    monthKey,
    'expense',
    transactions,
    categories,
    accounts,
    displayCurrency,
    usdRates,
    manualOverrides
  );

  const meaningfulShift = breakdown
    .filter((b) => b.previousAmount > 0 && b.changePercent !== null && Math.abs(b.changePercent) >= 10)
    .sort((a, b) => Math.abs(b.amount - b.previousAmount) - Math.abs(a.amount - a.previousAmount))[0];

  if (meaningfulShift && meaningfulShift.changePercent !== null) {
    const dir = meaningfulShift.changePercent > 0 ? 'more' : 'less';
    insights.push(
      `You spent ${Math.abs(meaningfulShift.changePercent)}% ${dir} on ${meaningfulShift.name} than last month (${formatCurrency(meaningfulShift.amount)} vs ${formatCurrency(meaningfulShift.previousAmount)}).`
    );
  }

  if (prev.expense > 0 && cur.expense > 0) {
    const diffPct = Math.round(((cur.expense - prev.expense) / prev.expense) * 100);
    if (diffPct <= -5) {
      insights.push(`Overall spending is down ${Math.abs(diffPct)}% compared to last month — nice breathing room.`);
    } else if (diffPct >= 10) {
      insights.push(`Total spending is ${diffPct}% higher than last month so far.`);
    } else {
      insights.push(`Your spending pace is steady and close to last month.`);
    }
  }

  if (breakdown.length > 0 && breakdown[0].percent >= 25) {
    insights.push(`${breakdown[0].name} is your largest expense category at ${breakdown[0].percent}% of monthly spending.`);
  }

  if (cur.income > 0 && cur.net > 0) {
    insights.push(`You have saved ${formatCurrency(cur.net)} (${cur.savingsRate}% of income) this month.`);
  }

  if (insights.length === 0) {
    insights.push('Log a few more expenses this month to unlock month-over-month insights.');
  }

  return insights.slice(0, 4);
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[]
): string {
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const esc = (v: string | number | undefined): string => {
    const s = String(v ?? '');
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const header = ['Date', 'Time', 'Type', 'Amount', 'Currency', 'Account', 'To Account', 'Category', 'Subcategory', 'Note', 'Tags'];

  const rows = transactions
    .slice()
    .sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')))
    .map((tx) => {
      const acc = accMap.get(tx.accountId);
      const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined;
      const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
      const catLabel =
        tx.splits && tx.splits.length > 0
          ? tx.splits.map((s) => `${catMap.get(s.categoryId)?.name ?? 'Other'}:${s.amount}`).join(' | ')
          : cat?.name ?? (tx.type === 'transfer' ? 'Transfer' : '');
      return [
        tx.date,
        tx.time ?? '',
        tx.type,
        tx.amount,
        tx.currency ?? acc?.currency ?? '',
        acc?.name ?? '',
        toAcc?.name ?? '',
        catLabel,
        tx.subcategory ?? '',
        tx.note,
        tx.tags.join(';'),
      ]
        .map(esc)
        .join(',');
    });

  return [header.join(','), ...rows].join('\n');
}

export function parseCSVRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && next === '\n') i += 1;
        row.push(cell);
        if (row.some((v) => v.trim().length > 0)) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell);
  if (row.some((v) => v.trim().length > 0)) rows.push(row);
  return rows;
}
