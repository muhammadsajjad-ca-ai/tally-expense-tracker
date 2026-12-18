import type { CurrencyCode } from '../types';
import { buildDefaultExchangeRates, buildDefaultUsdRates } from '../data/currencies';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
export const RATES_STALE_MS = 7 * ONE_DAY_MS;
export const BACKUP_REMINDER_MS = 14 * ONE_DAY_MS;

export interface FetchRatesResult {
  usdRates: Record<string, number>;
  updatedAt: number;
  source: 'live';
}

/**
 * Fetches live USD-based exchange rates from free public CORS-friendly APIs.
 * Falls back cleanly to a secondary endpoint if the first is unreachable.
 */
export async function fetchLiveUsdRates(): Promise<FetchRatesResult> {
  const endpoints = [
    'https://open.er-api.com/v6/latest/USD',
    'https://api.exchangerate-api.com/v4/latest/USD',
  ];

  let lastErr: unknown = null;
  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { rates?: Record<string, number> };
      if (!json.rates || typeof json.rates.USD !== 'number') {
        throw new Error('Malformed FX response');
      }
      const defaults = buildDefaultUsdRates();
      return {
        usdRates: { ...defaults, ...json.rates, USD: 1 },
        updatedAt: Date.now(),
        source: 'live',
      };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('Unable to fetch exchange rates');
}

export function isRatesStale(ratesUpdatedAt?: number, now = Date.now()): boolean {
  if (!ratesUpdatedAt) return true;
  return now - ratesUpdatedAt > RATES_STALE_MS;
}

export function isBackupOverdue(lastBackupAt?: number, now = Date.now()): boolean {
  if (!lastBackupAt) return true;
  return now - lastBackupAt > BACKUP_REMINDER_MS;
}

/**
 * Returns the exchange rate to convert 1 unit of `from` into `to`.
 * Honors manual per-pair overrides first, then optional historical USD rate snapshot,
 * then cached live/default USD rates.
 */
export function getConversionRate(
  from: CurrencyCode,
  to: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>,
  historicalFromUsdRate?: number
): number {
  if (from === to) return 1;

  if (manualOverrides) {
    const direct = manualOverrides[`${from}_${to}`];
    if (typeof direct === 'number' && direct > 0) return direct;
    const inverse = manualOverrides[`${to}_${from}`];
    if (typeof inverse === 'number' && inverse > 0) return 1 / inverse;
  }

  const fromPerUsd =
    historicalFromUsdRate && historicalFromUsdRate > 0
      ? historicalFromUsdRate
      : usdRates[from] ?? buildDefaultUsdRates()[from] ?? 1;
  const toPerUsd = usdRates[to] ?? buildDefaultUsdRates()[to] ?? 1;
  if (fromPerUsd <= 0) return 1;
  return toPerUsd / fromPerUsd;
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  usdRates: Record<string, number>,
  manualOverrides?: Record<string, number>,
  historicalFromUsdRate?: number
): number {
  if (from === to) return amount;
  return amount * getConversionRate(from, to, usdRates, manualOverrides, historicalFromUsdRate);
}

export function syncLegacyRates(
  displayCurrency: CurrencyCode,
  usdRates: Record<string, number>
): Record<string, number> {
  return buildDefaultExchangeRates(displayCurrency, usdRates);
}
