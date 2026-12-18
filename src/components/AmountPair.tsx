import type { CurrencyCode } from '../types';
import { formatMoney } from '../data/currencies';
import { convertCurrency } from '../utils/fx';

interface AmountPairProps {
  amount: number;
  currency: CurrencyCode;
  displayCurrency: CurrencyCode;
  usdRates: Record<string, number>;
  manualOverrides?: Record<string, number>;
  historicalFromUsdRate?: number;
  prefix?: string;
  compact?: boolean;
  inline?: boolean;
  className?: string;
  subClassName?: string;
}

/**
 * Renders an amount in its original currency and, whenever it differs from the
 * active display currency, shows the converted amount right below or beside it:
 * e.g. "€442.00 ≈ $480.43"
 */
export function AmountPair({
  amount,
  currency,
  displayCurrency,
  usdRates,
  manualOverrides,
  historicalFromUsdRate,
  prefix = '',
  compact = false,
  inline = false,
  className = '',
  subClassName = '',
}: AmountPairProps) {
  const showConverted = currency !== displayCurrency;
  const converted = showConverted
    ? convertCurrency(amount, currency, displayCurrency, usdRates, manualOverrides, historicalFromUsdRate)
    : amount;

  return (
    <span className={`${inline ? 'inline-flex items-baseline gap-1.5 flex-wrap' : 'inline-flex flex-col items-end'} ${className}`}>
      <span className="font-mono tabular-nums whitespace-nowrap">
        {prefix}
        {formatMoney(amount, currency, { compact })}
      </span>
      {showConverted && (
        <span
          className={`font-mono tabular-nums text-[11px] font-normal text-slate-500 dark:text-slate-400 whitespace-nowrap ${subClassName}`}
        >
          ≈ {formatMoney(converted, displayCurrency, { compact })}
        </span>
      )}
    </span>
  );
}
