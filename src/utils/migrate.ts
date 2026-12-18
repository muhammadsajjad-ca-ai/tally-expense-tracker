import type { AppData } from '../types';
import { buildDefaultUsdRates, buildDefaultExchangeRates } from '../data/currencies';

export const CURRENT_SCHEMA_VERSION = 3;

/**
 * Safely migrates existing v1/v2 IndexedDB or backup data to schema v3 without
 * losing a single account, transaction, category, budget, goal, debt, or setting.
 */
export function migrateAppData(raw: AppData): AppData {
  const defaultUsd = buildDefaultUsdRates();
  const baseCurrency = raw.settings?.defaultCurrency || 'USD';
  const displayCurrency = raw.settings?.displayCurrency || baseCurrency;
  const now = Date.now();

  const existingUsdRates: Record<string, number> = {
    ...defaultUsd,
    ...(raw.settings?.usdRates ?? {}),
  };

  const accounts = (raw.accounts ?? []).map((acc, idx) => ({
    ...acc,
    archived: Boolean(acc.archived),
    order: typeof acc.order === 'number' ? acc.order : idx,
    type: acc.type || 'bank',
    updatedAt: typeof acc.updatedAt === 'number' ? acc.updatedAt : acc.createdAt ?? now,
  }));

  const accCurrencyMap = new Map(accounts.map((a) => [a.id, a.currency]));

  const transactions = (raw.transactions ?? []).map((tx) => {
    const txCur = tx.currency || accCurrencyMap.get(tx.accountId) || baseCurrency;
    const rate =
      typeof tx.exchangeRateToUsd === 'number' && tx.exchangeRateToUsd > 0
        ? tx.exchangeRateToUsd
        : existingUsdRates[txCur] ?? defaultUsd[txCur] ?? 1;
    return {
      ...tx,
      currency: txCur,
      exchangeRateToUsd: rate,
      tags: Array.isArray(tx.tags) ? tx.tags : [],
      updatedAt: typeof tx.updatedAt === 'number' ? tx.updatedAt : tx.createdAt ?? now,
    };
  });

  const enabledSet = new Set<string>(raw.settings?.enabledCurrencies ?? [baseCurrency]);
  enabledSet.add(baseCurrency);
  enabledSet.add(displayCurrency);
  for (const a of accounts) enabledSet.add(a.currency);
  for (const tx of transactions) {
    if (tx.currency) enabledSet.add(tx.currency);
  }
  if (enabledSet.size === 1) {
    enabledSet.add(baseCurrency === 'USD' ? 'PKR' : 'USD');
    enabledSet.add('EUR');
  }

  return {
    ...raw,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    accounts,
    categories: (raw.categories ?? []).map((c) => ({
      ...c,
      updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : now,
    })),
    transactions,
    budgets: (raw.budgets ?? []).map((b) => ({
      ...b,
      updatedAt: typeof b.updatedAt === 'number' ? b.updatedAt : now,
    })),
    recurring: (raw.recurring ?? []).map((r) => ({
      ...r,
      currency: r.currency || accCurrencyMap.get(r.accountId) || baseCurrency,
      updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : now,
    })),
    goals: (raw.goals ?? []).map((g) => ({
      ...g,
      currency: g.currency || baseCurrency,
      updatedAt: typeof g.updatedAt === 'number' ? g.updatedAt : now,
    })),
    debts: (Array.isArray(raw.debts) ? raw.debts : []).map((d) => ({
      ...d,
      updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : d.createdAt ?? now,
    })),
    smartRules: raw.smartRules ?? [],
    settings: {
      ...raw.settings,
      defaultCurrency: baseCurrency,
      displayCurrency,
      enabledCurrencies: Array.from(enabledSet),
      countryCode:
        raw.settings?.countryCode ||
        (baseCurrency === 'PKR'
          ? 'PK'
          : baseCurrency === 'INR'
            ? 'IN'
            : baseCurrency === 'AED'
              ? 'AE'
              : baseCurrency === 'SAR'
                ? 'SA'
                : baseCurrency === 'GBP'
                  ? 'GB'
                  : baseCurrency === 'CAD'
                    ? 'CA'
                    : baseCurrency === 'AUD'
                      ? 'AU'
                      : 'US'),
      language: raw.settings?.language || 'en',
      usdRates: existingUsdRates,
      exchangeRates:
        raw.settings?.exchangeRates ?? buildDefaultExchangeRates(displayCurrency, existingUsdRates),
      manualRateOverrides: raw.settings?.manualRateOverrides ?? {},
      ratesUpdatedAt: raw.settings?.ratesUpdatedAt,
      ratesSource: raw.settings?.ratesSource ?? 'default',
      theme: raw.settings?.theme || 'system',
      accentColor: raw.settings?.accentColor || 'teal',
      hasCompletedOnboarding: Boolean(raw.settings?.hasCompletedOnboarding),
      isSampleData: Boolean(raw.settings?.isSampleData),
      lockEnabled: Boolean(raw.settings?.lockEnabled),
      recentExpenseCategories: raw.settings?.recentExpenseCategories ?? [],
      recentIncomeCategories: raw.settings?.recentIncomeCategories ?? [],
      recentAmounts: raw.settings?.recentAmounts ?? [10, 25, 50, 100],
      dailyReminderEnabled: Boolean(raw.settings?.dailyReminderEnabled),
      dailyReminderTime: raw.settings?.dailyReminderTime || '20:00',
      billRemindersEnabled: raw.settings?.billRemindersEnabled !== false,
      lastAutoBackupAt: raw.settings?.lastAutoBackupAt,
      lastManualBackupAt: raw.settings?.lastManualBackupAt,
      lastReminderDate: raw.settings?.lastReminderDate,
      profileName: raw.settings?.profileName ?? '',
      profileNickname: raw.settings?.profileNickname ?? '',
      profileAddressBy: raw.settings?.profileAddressBy || 'first_name',
      profilePhotoDataUrl: raw.settings?.profilePhotoDataUrl,
      profileGoal: raw.settings?.profileGoal ?? '',
      personalMessagesEnabled: raw.settings?.personalMessagesEnabled !== false,
      messageTone: raw.settings?.messageTone || 'friendly',
      settingsUpdatedAt: raw.settings?.settingsUpdatedAt ?? now,
    },
  };
}
