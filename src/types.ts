export type TransactionType = 'expense' | 'income' | 'transfer';

export type AccountType =
  | 'cash'
  | 'bank'
  | 'wallet'
  | 'card'
  | 'savings'
  | 'investment'
  | 'crypto';

// Supports all 155+ ISO world currency codes
export type CurrencyCode = string;

export type AppLanguage = 'en' | 'ur';

export type ProfileGoal =
  | ''
  | 'save_more'
  | 'pay_off_debt'
  | 'track_spending'
  | 'build_budget';

export type AccentColor = 'teal' | 'blue' | 'purple' | 'rose' | 'amber';

export type MessageTone = 'friendly' | 'motivating' | 'minimal';

export type ProfileAddressBy = 'first_name' | 'nickname';

export interface TransactionSplit {
  id: string;
  categoryId: string;
  amount: number;
  note?: string;
}

export interface Account {
  id: string;
  name: string;
  bankId?: string;
  bankLabel?: string;
  countryCode?: string;
  type: AccountType;
  currency: CurrencyCode;
  initialBalance: number;
  color: string;
  icon: string;
  archived?: boolean;
  order: number;
  createdAt: number;
  updatedAt?: number;
}

export interface Category {
  id: string;
  name: string;
  kind: 'expense' | 'income';
  color: string;
  icon: string;
  subcategories: string[];
  order: number;
  updatedAt?: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency?: CurrencyCode; // Original transaction currency (defaults to account currency on migration)
  exchangeRateToUsd?: number; // Historical snapshot: 1 unit of currency expressed in USD at creation time
  accountId: string;
  toAccountId?: string;
  toAmount?: number;
  categoryId?: string;
  subcategory?: string;
  splits?: TransactionSplit[];
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  note: string;
  tags: string[];
  receiptDataUrl?: string;
  recurringId?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface Budget {
  id: string;
  categoryId: string; // 'overall' or category.id
  amount: number;
  rollover: boolean;
  updatedAt?: number;
}

export type RecurringFrequency = 'weekly' | 'biweekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  id: string;
  title: string;
  type: 'expense' | 'income';
  amount: number;
  currency?: CurrencyCode;
  categoryId: string;
  accountId: string;
  frequency: RecurringFrequency;
  nextDueDate: string; // YYYY-MM-DD
  autoPost: boolean;
  reminderDaysBefore: number;
  isSubscription: boolean;
  active: boolean;
  note: string;
  updatedAt?: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  currency?: CurrencyCode;
  deadline: string; // YYYY-MM-DD
  color: string;
  icon: string;
  linkedAccountId?: string;
  updatedAt?: number;
}

export interface DebtRecord {
  id: string;
  direction: 'owe' | 'owed_to_me';
  person: string;
  amount: number;
  paidAmount: number;
  currency: CurrencyCode;
  dueDate: string; // YYYY-MM-DD
  createdDate: string; // YYYY-MM-DD
  note: string;
  settled: boolean;
  createdAt: number;
  updatedAt?: number;
}

export interface SmartRule {
  id: string;
  keyword: string;
  categoryId: string;
  type: 'expense' | 'income';
  hits: number;
  source: 'default' | 'learned' | 'user';
  updatedAt: number;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppSettings {
  defaultCurrency: CurrencyCode;
  displayCurrency: CurrencyCode;
  enabledCurrencies: CurrencyCode[];
  countryCode: string;
  language: AppLanguage;
  // Value of 1 unit of foreign currency expressed in defaultCurrency (kept for backwards compatibility)
  exchangeRates: Record<string, number>;
  // Canonical USD rates: units of currency per 1 USD (e.g. PKR: 278, EUR: 0.92)
  usdRates: Record<string, number>;
  // Manual user overrides per pair key `${FROM}_${TO}` -> 1 FROM = X TO
  manualRateOverrides: Record<string, number>;
  ratesUpdatedAt?: number;
  ratesSource?: 'live' | 'default' | 'cache';
  theme: ThemeMode;
  accentColor: AccentColor;
  hasCompletedOnboarding: boolean;
  isSampleData: boolean;
  lockEnabled: boolean;
  pinHash?: string;
  pinSalt?: string;
  biometricCredentialId?: string;
  recentExpenseCategories: string[];
  recentIncomeCategories: string[];
  recentAmounts: number[];
  lastAutoBackupAt?: number;
  lastManualBackupAt?: number;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // HH:mm
  billRemindersEnabled: boolean;
  lastReminderDate?: string; // YYYY-MM-DD
  // Optional local-only profile & personal experience
  profileName: string;
  profileNickname?: string;
  profileAddressBy?: ProfileAddressBy;
  profilePhotoDataUrl?: string;
  profileGoal: ProfileGoal;
  personalMessagesEnabled: boolean;
  messageTone: MessageTone;
  settingsUpdatedAt?: number;
}

export interface AppData {
  schemaVersion?: number;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  goals: SavingsGoal[];
  debts: DebtRecord[];
  smartRules: SmartRule[];
  settings: AppSettings;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  data: AppData;
}

export type NavTab = 'home' | 'transactions' | 'budgets' | 'reports' | 'more';

export interface UndoEntry {
  label: string;
  transactions: Transaction[];
  expiresAt: number;
}

export interface FriendlyToast {
  message: string;
  kind: 'info' | 'income' | 'expense' | 'transfer' | 'warning' | 'milestone';
}
