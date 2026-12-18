import type {
  Account,
  AppData,
  AppLanguage,
  Budget,
  Category,
  CurrencyCode,
  DebtRecord,
  RecurringRule,
  SavingsGoal,
  SmartRule,
  Transaction,
} from '../types';
import {
  buildDefaultExchangeRates,
  buildDefaultUsdRates,
  CURRENCY_MAP,
} from './currencies';
import { CURRENT_SCHEMA_VERSION } from '../utils/migrate';
import { todayISO, shiftMonth } from '../utils/finance';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat_food', name: 'Food & Drink', kind: 'expense', color: '#F97316', icon: 'utensils', subcategories: ['Groceries', 'Dining Out', 'Coffee', 'Delivery'], order: 0 },
  { id: 'cat_groceries', name: 'Groceries', kind: 'expense', color: '#84CC16', icon: 'shopping-cart', subcategories: ['Produce', 'Pantry', 'Household'], order: 1 },
  { id: 'cat_transport', name: 'Transport', kind: 'expense', color: '#0EA5E9', icon: 'car', subcategories: ['Fuel', 'Rideshare', 'Transit', 'Parking'], order: 2 },
  { id: 'cat_housing', name: 'Housing', kind: 'expense', color: '#6366F1', icon: 'home', subcategories: ['Rent', 'Maintenance', 'Furniture'], order: 3 },
  { id: 'cat_bills', name: 'Bills & Utilities', kind: 'expense', color: '#F59E0B', icon: 'zap', subcategories: ['Electricity', 'Internet', 'Mobile', 'Water'], order: 4 },
  { id: 'cat_shopping', name: 'Shopping', kind: 'expense', color: '#D946EF', icon: 'shopping-bag', subcategories: ['Clothing', 'Electronics', 'Home Goods'], order: 5 },
  { id: 'cat_health', name: 'Health', kind: 'expense', color: '#E11D48', icon: 'heart-pulse', subcategories: ['Pharmacy', 'Clinic', 'Fitness'], order: 6 },
  { id: 'cat_entertainment', name: 'Entertainment', kind: 'expense', color: '#14B8A6', icon: 'film', subcategories: ['Streaming', 'Movies', 'Games', 'Music'], order: 7 },
  { id: 'cat_education', name: 'Education', kind: 'expense', color: '#0EA5E9', icon: 'graduation-cap', subcategories: ['Books', 'Courses', 'Tuition'], order: 8 },
  { id: 'cat_travel', name: 'Travel', kind: 'expense', color: '#0F766E', icon: 'plane', subcategories: ['Flights', 'Hotels', 'Activities'], order: 9 },
  { id: 'cat_gifts', name: 'Gifts & Family', kind: 'expense', color: '#64748B', icon: 'gift', subcategories: ['Gifts', 'Charity', 'Family Support'], order: 10 },
  { id: 'cat_salary', name: 'Salary', kind: 'income', color: '#0F766E', icon: 'briefcase', subcategories: ['Primary Job', 'Bonus'], order: 0 },
  { id: 'cat_freelance', name: 'Freelance', kind: 'income', color: '#14B8A6', icon: 'laptop', subcategories: ['Client Work', 'Consulting'], order: 1 },
  { id: 'cat_investments', name: 'Investments', kind: 'income', color: '#6366F1', icon: 'trending-up', subcategories: ['Dividends', 'Interest'], order: 2 },
  { id: 'cat_other_income', name: 'Other Income', kind: 'income', color: '#64748B', icon: 'coins', subcategories: ['Refunds', 'Gift', 'Cashback'], order: 3 },
];

export const DEFAULT_SMART_RULES: SmartRule[] = [
  { id: 'sr_d1', keyword: 'coffee', categoryId: 'cat_food', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d2', keyword: 'starbucks', categoryId: 'cat_food', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d3', keyword: 'cafe', categoryId: 'cat_food', type: 'expense', hits: 2, source: 'default', updatedAt: 1 },
  { id: 'sr_d4', keyword: 'restaurant', categoryId: 'cat_food', type: 'expense', hits: 2, source: 'default', updatedAt: 1 },
  { id: 'sr_d5', keyword: 'grocery', categoryId: 'cat_groceries', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d6', keyword: 'market', categoryId: 'cat_groceries', type: 'expense', hits: 2, source: 'default', updatedAt: 1 },
  { id: 'sr_d7', keyword: 'uber', categoryId: 'cat_transport', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d8', keyword: 'careem', categoryId: 'cat_transport', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d9', keyword: 'fuel', categoryId: 'cat_transport', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d10', keyword: 'petrol', categoryId: 'cat_transport', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d11', keyword: 'rent', categoryId: 'cat_housing', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d12', keyword: 'electric', categoryId: 'cat_bills', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d13', keyword: 'internet', categoryId: 'cat_bills', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d14', keyword: 'netflix', categoryId: 'cat_entertainment', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d15', keyword: 'spotify', categoryId: 'cat_entertainment', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d16', keyword: 'pharmacy', categoryId: 'cat_health', type: 'expense', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d17', keyword: 'gym', categoryId: 'cat_health', type: 'expense', hits: 2, source: 'default', updatedAt: 1 },
  { id: 'sr_d18', keyword: 'amazon', categoryId: 'cat_shopping', type: 'expense', hits: 2, source: 'default', updatedAt: 1 },
  { id: 'sr_d19', keyword: 'salary', categoryId: 'cat_salary', type: 'income', hits: 4, source: 'default', updatedAt: 1 },
  { id: 'sr_d20', keyword: 'payroll', categoryId: 'cat_salary', type: 'income', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d21', keyword: 'invoice', categoryId: 'cat_freelance', type: 'income', hits: 3, source: 'default', updatedAt: 1 },
  { id: 'sr_d22', keyword: 'dividend', categoryId: 'cat_investments', type: 'income', hits: 3, source: 'default', updatedAt: 1 },
];

export function createEmptyAppData(currency: CurrencyCode = 'USD', language: AppLanguage = 'en', countryCode = 'US'): AppData {
  const usdRates = buildDefaultUsdRates();
  const enabled = Array.from(new Set([currency, currency === 'USD' ? 'PKR' : 'USD', 'EUR']));
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    accounts: [],
    categories: DEFAULT_CATEGORIES,
    transactions: [],
    budgets: [],
    recurring: [],
    goals: [],
    debts: [],
    smartRules: DEFAULT_SMART_RULES,
    settings: {
      defaultCurrency: currency,
      displayCurrency: currency,
      enabledCurrencies: enabled,
      countryCode,
      language,
      exchangeRates: buildDefaultExchangeRates(currency, usdRates),
      usdRates,
      manualRateOverrides: {},
      ratesSource: 'default',
      theme: 'system',
      accentColor: 'teal',
      hasCompletedOnboarding: false,
      isSampleData: false,
      lockEnabled: false,
      recentExpenseCategories: ['cat_food', 'cat_groceries', 'cat_transport', 'cat_bills'],
      recentIncomeCategories: ['cat_salary', 'cat_freelance'],
      recentAmounts: [10, 25, 50, 100],
      dailyReminderEnabled: false,
      dailyReminderTime: '20:00',
      billRemindersEnabled: true,
      profileName: '',
      profileNickname: '',
      profileAddressBy: 'first_name',
      profileGoal: '',
      personalMessagesEnabled: true,
      messageTone: 'friendly',
      settingsUpdatedAt: Date.now(),
    },
  };
}

function scaled(usdAmount: number, currency: CurrencyCode): number {
  const rate = CURRENCY_MAP[currency]?.usdRate ?? 1;
  const raw = usdAmount * rate;
  const decimals = CURRENCY_MAP[currency]?.decimals ?? 2;
  if (decimals === 0) return Math.round(raw / 10) * 10;
  return Math.round(raw);
}

function dateOnDay(monthKey: string, day: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const clamped = Math.max(1, Math.min(day, maxDay));
  return `${monthKey}-${String(clamped).padStart(2, '0')}`;
}

export function createSampleAppData(currency: CurrencyCode = 'USD', now = new Date(), language: AppLanguage = 'en', countryCode = 'PK'): AppData {
  const today = todayISO(now);
  const currentMonth = today.slice(0, 7);
  const curDay = now.getDate();
  const usdRates = buildDefaultUsdRates();
  const secondaryCur: CurrencyCode = currency === 'USD' ? 'EUR' : 'USD';

  const accounts: Account[] = [
    {
      id: 'acc_checking',
      name: countryCode === 'PK' ? 'HBL Salary' : 'Main Bank',
      bankId: countryCode === 'PK' ? 'pk_hbl' : 'us_chase',
      bankLabel: countryCode === 'PK' ? 'HBL' : 'Chase',
      countryCode,
      type: 'bank',
      currency,
      initialBalance: scaled(4200, currency),
      color: '#008269',
      icon: 'landmark',
      archived: false,
      order: 0,
      createdAt: Date.now() - 86400000 * 180,
    },
    {
      id: 'acc_cash',
      name: 'Cash Wallet',
      bankId: 'gen_cash',
      bankLabel: 'Cash',
      countryCode: 'GENERIC',
      type: 'cash',
      currency,
      initialBalance: scaled(340, currency),
      color: '#059669',
      icon: 'banknote',
      archived: false,
      order: 1,
      createdAt: Date.now() - 86400000 * 180,
    },
    {
      id: 'acc_card',
      name: countryCode === 'PK' ? 'SadaPay Card' : 'Everyday Card',
      bankId: countryCode === 'PK' ? 'pk_sadapay' : 'us_amex',
      bankLabel: countryCode === 'PK' ? 'SadaPay' : 'American Express',
      countryCode,
      type: 'card',
      currency,
      initialBalance: scaled(1450, currency),
      color: '#0284C7',
      icon: 'credit-card',
      archived: false,
      order: 2,
      createdAt: Date.now() - 86400000 * 180,
    },
    {
      id: 'acc_savings',
      name: countryCode === 'PK' ? 'Meezan Savings' : 'Reserve Savings',
      bankId: countryCode === 'PK' ? 'pk_meezan' : 'gen_savings',
      bankLabel: countryCode === 'PK' ? 'Meezan Bank' : 'Savings',
      countryCode: countryCode === 'PK' ? 'PK' : 'GENERIC',
      type: 'savings',
      currency,
      initialBalance: scaled(8500, currency),
      color: '#582C83',
      icon: 'piggy-bank',
      archived: false,
      order: 3,
      createdAt: Date.now() - 86400000 * 180,
    },
    {
      id: 'acc_travel',
      name: `Travel Wallet (${secondaryCur})`,
      bankId: 'gen_wallet',
      bankLabel: 'Wallet',
      countryCode: 'GENERIC',
      type: 'wallet',
      currency: secondaryCur,
      initialBalance: scaled(480, secondaryCur),
      color: '#D97706',
      icon: 'wallet',
      archived: false,
      order: 4,
      createdAt: Date.now() - 86400000 * 90,
    },
  ];

  const txs: Transaction[] = [];
  let seq = 1;
  const push = (
    type: Transaction['type'],
    usdAmt: number,
    accountId: string,
    date: string,
    time: string,
    note: string,
    categoryId?: string,
    subcategory?: string,
    tags: string[] = [],
    toAccountId?: string
  ) => {
    if (date > today) return;
    const accCur = accounts.find((a) => a.id === accountId)?.currency ?? currency;
    txs.push({
      id: `tx_seed_${seq++}`,
      type,
      amount: scaled(usdAmt, accCur),
      currency: accCur,
      exchangeRateToUsd: usdRates[accCur] ?? 1,
      accountId,
      toAccountId,
      categoryId,
      subcategory,
      date,
      time,
      note,
      tags,
      createdAt: Date.now() - seq * 60000,
    });
  };

  for (const offset of [-5, -4, -3, -2, -1, 0]) {
    const mk = shiftMonth(currentMonth, offset);
    const isCur = offset === 0;
    const isPrev = offset === -1;

    push('income', 3850, 'acc_checking', dateOnDay(mk, 1), '09:00', 'Monthly salary', 'cat_salary', 'Primary Job', ['income']);
    if (offset === -4 || offset === -2 || offset === 0) {
      push('income', isCur ? 620 : 540, 'acc_checking', dateOnDay(mk, Math.min(10, curDay)), '14:20', 'Design client invoice', 'cat_freelance', 'Client Work', ['side-income']);
    }
    if (offset === -3 || offset === -1) {
      push('income', 110, 'acc_savings', dateOnDay(mk, 26), '10:00', 'Savings interest', 'cat_investments', 'Interest', ['passive']);
    }

    push('expense', 1250, 'acc_checking', dateOnDay(mk, 2), '08:30', 'Apartment rent', 'cat_housing', 'Rent', ['fixed']);
    push('expense', 118 + (offset % 2) * 14, 'acc_checking', dateOnDay(mk, 5), '11:15', 'Electricity bill', 'cat_bills', 'Electricity', ['utility']);
    push('expense', 55, 'acc_card', dateOnDay(mk, 6), '09:45', 'Fiber internet', 'cat_bills', 'Internet', ['subscription']);
    push('expense', 32, 'acc_card', dateOnDay(mk, 7), '10:00', 'Mobile phone plan', 'cat_bills', 'Mobile', ['utility']);
    push('expense', 16, 'acc_card', dateOnDay(mk, 8), '06:00', 'Netflix subscription', 'cat_entertainment', 'Streaming', ['subscription']);
    push('expense', 11, 'acc_card', dateOnDay(mk, 11), '06:00', 'Spotify Duo', 'cat_entertainment', 'Music', ['subscription']);

    push('transfer', 500, 'acc_checking', dateOnDay(mk, 3), '12:00', 'Monthly savings transfer', undefined, undefined, ['transfer'], 'acc_savings');
    push('transfer', 180, 'acc_checking', dateOnDay(mk, 4), '10:30', 'ATM cash withdrawal', undefined, undefined, ['transfer'], 'acc_cash');
    push('transfer', 820, 'acc_checking', dateOnDay(mk, 18), '11:00', 'Card payoff transfer', undefined, undefined, ['transfer'], 'acc_card');

    const foodBoost = isCur ? 1.18 : isPrev ? 1.0 : 0.96;
    push('expense', 142 * foodBoost, 'acc_card', dateOnDay(mk, 4), '17:40', 'Fresh Market groceries', 'cat_groceries', 'Produce', ['weekly']);
    push('expense', 128 * foodBoost, 'acc_card', dateOnDay(mk, 12), '18:10', 'Green Valley Market', 'cat_groceries', 'Pantry', ['weekly']);
    push('expense', 48 * foodBoost, 'acc_cash', dateOnDay(mk, 9), '13:15', 'Lunch at Olive Kitchen', 'cat_food', 'Dining Out', ['lunch']);
    push('expense', 64 * foodBoost, 'acc_card', dateOnDay(mk, 14), '20:05', 'Weekend dinner', 'cat_food', 'Dining Out', ['dinner']);
    push('expense', 46, 'acc_card', dateOnDay(mk, 10), '16:20', 'Fuel station refill', 'cat_transport', 'Fuel', ['commute']);
    push('expense', 24, 'acc_card', dateOnDay(mk, 13), '08:50', 'Uber ride downtown', 'cat_transport', 'Rideshare', ['commute']);
    push('expense', 85, 'acc_card', dateOnDay(mk, 15), '15:30', 'Pharmacy & vitamins', 'cat_health', 'Pharmacy', []);
    push('expense', 42, 'acc_card', dateOnDay(mk, 16), '07:00', 'City Fitness gym', 'cat_health', 'Fitness', ['subscription']);

    if (!isCur) {
      push('expense', 112, 'acc_card', dateOnDay(mk, 19), '14:15', 'Household essentials', 'cat_groceries', 'Household', []);
      push('expense', 78, 'acc_card', dateOnDay(mk, 21), '19:30', 'Running shoes & apparel', 'cat_shopping', 'Clothing', []);
      push('expense', 34, 'acc_cash', dateOnDay(mk, 23), '12:40', 'Bookstore purchase', 'cat_education', 'Books', []);
      push('expense', 56, 'acc_card', dateOnDay(mk, 25), '18:45', 'Rideshare & parking', 'cat_transport', 'Parking', []);
      push('expense', 22, 'acc_cash', dateOnDay(mk, 20), '09:15', 'Morning coffee & pastry', 'cat_food', 'Coffee', ['morning']);
      push('expense', 38, 'acc_card', dateOnDay(mk, 22), '19:00', 'Takeout dinner', 'cat_food', 'Delivery', ['dinner']);
    } else {
      for (let dBack = 3; dBack >= 0; dBack--) {
        const dt = new Date(now);
        dt.setDate(now.getDate() - dBack);
        const iso = todayISO(dt);
        if (dBack === 3) push('expense', 12, 'acc_cash', iso, '09:20', 'Morning coffee & pastry', 'cat_food', 'Coffee', ['morning']);
        if (dBack === 2) push('expense', 38, 'acc_card', iso, '19:10', 'Takeout noodles', 'cat_food', 'Delivery', ['dinner']);
        if (dBack === 1) push('expense', 32, 'acc_cash', iso, '13:05', 'Bakery & fruit stand', 'cat_groceries', 'Produce', []);
        if (dBack === 0) push('expense', 14, 'acc_cash', iso, '08:45', 'Specialty coffee', 'cat_food', 'Coffee', ['morning']);
      }
      push('expense', 188, 'acc_card', dateOnDay(mk, Math.max(1, curDay - 1)), '16:00', 'Desk lamp & headphones', 'cat_shopping', 'Electronics', []);
    }
  }

  const budgets: Budget[] = [
    { id: 'bud_overall', categoryId: 'overall', amount: scaled(2600, currency), rollover: false },
    { id: 'bud_food', categoryId: 'cat_food', amount: scaled(240, currency), rollover: true },
    { id: 'bud_groceries', categoryId: 'cat_groceries', amount: scaled(420, currency), rollover: true },
    { id: 'bud_transport', categoryId: 'cat_transport', amount: scaled(160, currency), rollover: false },
    { id: 'bud_bills', categoryId: 'cat_bills', amount: scaled(240, currency), rollover: false },
    { id: 'bud_shopping', categoryId: 'cat_shopping', amount: scaled(210, currency), rollover: false },
    { id: 'bud_entertainment', categoryId: 'cat_entertainment', amount: scaled(80, currency), rollover: true },
  ];

  const nextMonth = shiftMonth(currentMonth, 1);
  const recurring: RecurringRule[] = [
    { id: 'rec_salary', title: 'Monthly salary', type: 'income', amount: scaled(3850, currency), currency, categoryId: 'cat_salary', accountId: 'acc_checking', frequency: 'monthly', nextDueDate: dateOnDay(nextMonth, 1), autoPost: true, reminderDaysBefore: 1, isSubscription: false, active: true, note: 'Direct deposit' },
    { id: 'rec_rent', title: 'Apartment rent', type: 'expense', amount: scaled(1250, currency), currency, categoryId: 'cat_housing', accountId: 'acc_checking', frequency: 'monthly', nextDueDate: dateOnDay(nextMonth, 2), autoPost: false, reminderDaysBefore: 3, isSubscription: false, active: true, note: 'Monthly lease' },
    { id: 'rec_netflix', title: 'Netflix Standard', type: 'expense', amount: scaled(16, currency), currency, categoryId: 'cat_entertainment', accountId: 'acc_card', frequency: 'monthly', nextDueDate: dateOnDay(nextMonth, 8), autoPost: true, reminderDaysBefore: 2, isSubscription: true, active: true, note: 'Streaming plan' },
    { id: 'rec_spotify', title: 'Spotify Duo', type: 'expense', amount: scaled(11, currency), currency, categoryId: 'cat_entertainment', accountId: 'acc_card', frequency: 'monthly', nextDueDate: dateOnDay(nextMonth, 11), autoPost: true, reminderDaysBefore: 2, isSubscription: true, active: true, note: 'Music streaming' },
    { id: 'rec_gym', title: 'City Fitness Gym', type: 'expense', amount: scaled(42, currency), currency, categoryId: 'cat_health', accountId: 'acc_card', frequency: 'monthly', nextDueDate: dateOnDay(nextMonth, 16), autoPost: false, reminderDaysBefore: 3, isSubscription: true, active: true, note: 'Monthly membership' },
    { id: 'rec_cloud', title: 'Cloud Backup Annual', type: 'expense', amount: scaled(99, currency), currency, categoryId: 'cat_bills', accountId: 'acc_card', frequency: 'yearly', nextDueDate: dateOnDay(shiftMonth(currentMonth, 3), 20), autoPost: false, reminderDaysBefore: 7, isSubscription: true, active: true, note: '2 TB personal plan' },
  ];

  const goals: SavingsGoal[] = [
    { id: 'goal_emergency', name: 'Emergency Reserve', targetAmount: scaled(12000, currency), currentAmount: scaled(8500, currency), currency, deadline: dateOnDay(shiftMonth(currentMonth, 8), 1), color: '#0F766E', icon: 'shield', linkedAccountId: 'acc_savings' },
    { id: 'goal_trip', name: 'Autumn Trip', targetAmount: scaled(3200, currency), currentAmount: scaled(1450, currency), currency, deadline: dateOnDay(shiftMonth(currentMonth, 6), 15), color: '#0284C7', icon: 'plane' },
    { id: 'goal_laptop', name: 'Work Laptop Upgrade', targetAmount: scaled(1800, currency), currentAmount: scaled(1150, currency), currency, deadline: dateOnDay(shiftMonth(currentMonth, 4), 30), color: '#4F46E5', icon: 'laptop' },
  ];

  const debts: DebtRecord[] = [
    {
      id: 'debt_1',
      direction: 'owed_to_me',
      person: 'Hamza Tariq',
      amount: scaled(250, currency),
      paidAmount: scaled(50, currency),
      currency,
      dueDate: dateOnDay(shiftMonth(currentMonth, 1), 15),
      createdDate: dateOnDay(currentMonth, 2),
      note: 'Split dinner & concert tickets',
      settled: false,
      createdAt: Date.now() - 86400000 * 10,
    },
    {
      id: 'debt_2',
      direction: 'owe',
      person: 'Sara Khan',
      amount: scaled(120, currency),
      paidAmount: 0,
      currency,
      dueDate: dateOnDay(shiftMonth(currentMonth, 1), 5),
      createdDate: dateOnDay(currentMonth, 8),
      note: 'Shared groceries advance',
      settled: false,
      createdAt: Date.now() - 86400000 * 5,
    },
  ];

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    accounts,
    categories: DEFAULT_CATEGORIES,
    transactions: txs,
    budgets,
    recurring,
    goals,
    debts,
    smartRules: DEFAULT_SMART_RULES,
    settings: {
      defaultCurrency: currency,
      displayCurrency: currency,
      enabledCurrencies: Array.from(new Set([currency, secondaryCur, currency === 'PKR' ? 'GBP' : 'PKR'])),
      countryCode,
      language,
      exchangeRates: buildDefaultExchangeRates(currency, usdRates),
      usdRates,
      manualRateOverrides: {},
      ratesSource: 'default',
      theme: 'system',
      accentColor: 'teal',
      hasCompletedOnboarding: true,
      isSampleData: true,
      lockEnabled: false,
      recentExpenseCategories: ['cat_food', 'cat_groceries', 'cat_transport', 'cat_shopping'],
      recentIncomeCategories: ['cat_salary', 'cat_freelance'],
      recentAmounts: [scaled(15, currency), scaled(30, currency), scaled(60, currency), scaled(120, currency)],
      dailyReminderEnabled: false,
      dailyReminderTime: '20:00',
      billRemindersEnabled: true,
      lastAutoBackupAt: Date.now(),
      profileName: '',
      profileNickname: '',
      profileAddressBy: 'first_name',
      profileGoal: 'save_more',
      personalMessagesEnabled: true,
      messageTone: 'friendly',
      settingsUpdatedAt: Date.now(),
    },
  };
}
