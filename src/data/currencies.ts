import type { CurrencyCode } from '../types';

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  flag: string;
  decimals: number;
  locale: string;
  // Approximate units per 1 USD (used offline before first live FX fetch)
  usdRate: number;
}

// Comprehensive 155+ world currencies with ISO code, symbol, name, flag, decimals & reference USD rate
const RAW_CURRENCIES: [string, string, string, string, number, number, string?][] = [
  ['USD', 'US Dollar', '$', '🇺🇸', 2, 1, 'en-US'],
  ['PKR', 'Pakistani Rupee', 'Rs', '🇵🇰', 0, 278, 'en-PK'],
  ['EUR', 'Euro', '€', '🇪🇺', 2, 0.92, 'en-IE'],
  ['GBP', 'British Pound', '£', '🇬🇧', 2, 0.79, 'en-GB'],
  ['INR', 'Indian Rupee', '₹', '🇮🇳', 0, 84, 'en-IN'],
  ['AED', 'UAE Dirham', 'AED', '🇦🇪', 2, 3.67, 'en-AE'],
  ['SAR', 'Saudi Riyal', 'SAR', '🇸🇦', 2, 3.75, 'en-SA'],
  ['CAD', 'Canadian Dollar', 'CA$', '🇨🇦', 2, 1.38, 'en-CA'],
  ['AUD', 'Australian Dollar', 'A$', '🇦🇺', 2, 1.52, 'en-AU'],
  ['JPY', 'Japanese Yen', '¥', '🇯🇵', 0, 154, 'ja-JP'],
  ['CNY', 'Chinese Yuan', '¥', '🇨🇳', 2, 7.24, 'zh-CN'],
  ['TRY', 'Turkish Lira', '₺', '🇹🇷', 2, 34.5, 'tr-TR'],
  ['SGD', 'Singapore Dollar', 'S$', '🇸🇬', 2, 1.34, 'en-SG'],
  ['MYR', 'Malaysian Ringgit', 'RM', '🇲🇾', 2, 4.45, 'en-MY'],
  ['CHF', 'Swiss Franc', 'CHF', '🇨🇭', 2, 0.88, 'en-CH'],
  ['NZD', 'New Zealand Dollar', 'NZ$', '🇳🇿', 2, 1.68, 'en-NZ'],
  ['HKD', 'Hong Kong Dollar', 'HK$', '🇭🇰', 2, 7.78, 'en-HK'],
  ['KRW', 'South Korean Won', '₩', '🇰🇷', 0, 1390, 'ko-KR'],
  ['QAR', 'Qatari Riyal', 'QAR', '🇶🇦', 2, 3.64],
  ['KWD', 'Kuwaiti Dinar', 'KD', '🇰🇼', 3, 0.307],
  ['BHD', 'Bahraini Dinar', 'BD', '🇧🇭', 3, 0.376],
  ['OMR', 'Omani Rial', 'OMR', '🇴🇲', 3, 0.385],
  ['JOD', 'Jordanian Dinar', 'JD', '🇯🇴', 3, 0.709],
  ['EGP', 'Egyptian Pound', 'E£', '🇪🇬', 2, 49.5],
  ['BDT', 'Bangladeshi Taka', '৳', '🇧🇩', 2, 119.5],
  ['LKR', 'Sri Lankan Rupee', 'Rs', '🇱🇰', 2, 293],
  ['NPR', 'Nepalese Rupee', 'Rs', '🇳🇵', 2, 134],
  ['AFN', 'Afghan Afghani', '؋', '🇦🇫', 0, 68],
  ['IRR', 'Iranian Rial', '﷼', '🇮🇷', 0, 42000],
  ['IQD', 'Iraqi Dinar', 'IQD', '🇮🇶', 0, 1310],
  ['LBP', 'Lebanese Pound', 'L£', '🇱🇧', 0, 89500],
  ['SYP', 'Syrian Pound', 'LS', '🇸🇾', 0, 13000],
  ['YER', 'Yemeni Rial', '﷼', '🇾🇪', 0, 250],
  ['MAD', 'Moroccan Dirham', 'MAD', '🇲🇦', 2, 9.95],
  ['TND', 'Tunisian Dinar', 'DT', '🇹🇳', 3, 3.12],
  ['DZD', 'Algerian Dinar', 'DA', '🇩🇿', 2, 133],
  ['LYD', 'Libyan Dinar', 'LD', '🇱🇾', 3, 4.82],
  ['ZAR', 'South African Rand', 'R', '🇿🇦', 2, 18.1],
  ['NGN', 'Nigerian Naira', '₦', '🇳🇬', 2, 1650],
  ['KES', 'Kenyan Shilling', 'KSh', '🇰🇪', 2, 129],
  ['GHS', 'Ghanaian Cedi', 'GH₵', '🇬🇭', 2, 15.8],
  ['ETB', 'Ethiopian Birr', 'Br', '🇪🇹', 2, 120],
  ['TZS', 'Tanzanian Shilling', 'TSh', '🇹🇿', 0, 2650],
  ['UGX', 'Ugandan Shilling', 'USh', '🇺🇬', 0, 3680],
  ['RWF', 'Rwandan Franc', 'RF', '🇷🇼', 0, 1350],
  ['XOF', 'West African CFA Franc', 'CFA', '🇸🇳', 0, 604],
  ['XAF', 'Central African CFA Franc', 'FCFA', '🇨🇲', 0, 604],
  ['ZMW', 'Zambian Kwacha', 'ZK', '🇿🇲', 2, 27],
  ['ZWL', 'Zimbabwean Dollar', 'Z$', '🇿🇼', 2, 13.5],
  ['BWP', 'Botswana Pula', 'P', '🇧🇼', 2, 13.5],
  ['NAD', 'Namibian Dollar', 'N$', '🇳🇦', 2, 18.1],
  ['MUR', 'Mauritian Rupee', 'Rs', '🇲🇺', 2, 46.5],
  ['SCR', 'Seychellois Rupee', 'SR', '🇸🇨', 2, 13.8],
  ['MZN', 'Mozambican Metical', 'MT', '🇲🇿', 2, 63.9],
  ['AOA', 'Angolan Kwanza', 'Kz', '🇦🇴', 2, 912],
  ['SDG', 'Sudanese Pound', 'SDG', '🇸🇩', 2, 601],
  ['SOS', 'Somali Shilling', 'Sh', '🇸🇴', 0, 571],
  ['DJF', 'Djiboutian Franc', 'Fdj', '🇩🇯', 0, 178],
  ['ERN', 'Eritrean Nakfa', 'Nfk', '🇪🇷', 2, 15],
  ['GMD', 'Gambian Dalasi', 'D', '🇬🇲', 2, 70],
  ['GNF', 'Guinean Franc', 'FG', '🇬🇳', 0, 8600],
  ['LRD', 'Liberian Dollar', 'L$', '🇱🇷', 2, 192],
  ['MGA', 'Malagasy Ariary', 'Ar', '🇲🇬', 0, 4650],
  ['MWK', 'Malawian Kwacha', 'MK', '🇲🇼', 2, 1735],
  ['MRU', 'Mauritanian Ouguiya', 'UM', '🇲🇷', 2, 39.7],
  ['SLL', 'Sierra Leonean Leone', 'Le', '🇸🇱', 2, 22.5],
  ['STN', 'São Tomé Dobra', 'Db', '🇸🇹', 2, 22.6],
  ['SZL', 'Swazi Lilangeni', 'E', '🇸🇿', 2, 18.1],
  ['LSL', 'Lesotho Loti', 'L', '🇱🇸', 2, 18.1],
  ['CVE', 'Cape Verdean Escudo', '$', '🇨🇻', 2, 101],
  ['BIF', 'Burundian Franc', 'FBu', '🇧🇮', 0, 2900],
  ['CDF', 'Congolese Franc', 'FC', '🇨🇩', 2, 2850],
  ['KMF', 'Comorian Franc', 'CF', '🇰🇲', 0, 452],
  ['SSP', 'South Sudanese Pound', 'SSP', '🇸🇸', 2, 1300],
  ['IDR', 'Indonesian Rupiah', 'Rp', '🇮🇩', 0, 15850],
  ['PHP', 'Philippine Peso', '₱', '🇵🇭', 2, 58.6],
  ['THB', 'Thai Baht', '฿', '🇹🇭', 2, 34.4],
  ['VND', 'Vietnamese Dong', '₫', '🇻🇳', 0, 25350],
  ['TWD', 'New Taiwan Dollar', 'NT$', '🇹🇼', 2, 32.4],
  ['MMK', 'Myanmar Kyat', 'K', '🇲🇲', 0, 2100],
  ['KHR', 'Cambodian Riel', '៛', '🇰🇭', 0, 4050],
  ['LAK', 'Lao Kip', '₭', '🇱🇦', 0, 21900],
  ['BND', 'Brunei Dollar', 'B$', '🇧🇳', 2, 1.34],
  ['MOP', 'Macanese Pataca', 'MOP$', '🇲🇴', 2, 8.01],
  ['MVR', 'Maldivian Rufiyaa', 'Rf', '🇲🇻', 2, 15.4],
  ['BTN', 'Bhutanese Ngultrum', 'Nu.', '🇧🇹', 2, 84],
  ['MNT', 'Mongolian Tögrög', '₮', '🇲🇳', 0, 3400],
  ['KZT', 'Kazakhstani Tenge', '₸', '🇰🇿', 2, 495],
  ['UZS', 'Uzbekistani Som', 'soʻm', '🇺🇿', 0, 12800],
  ['KGS', 'Kyrgyzstani Som', 'с', '🇰🇬', 2, 86.2],
  ['TJS', 'Tajikistani Somoni', 'SM', '🇹🇯', 2, 10.6],
  ['TMT', 'Turkmenistani Manat', 'T', '🇹🇲', 2, 3.5],
  ['AZN', 'Azerbaijani Manat', '₼', '🇦🇿', 2, 1.7],
  ['GEL', 'Georgian Lari', '₾', '🇬🇪', 2, 2.72],
  ['AMD', 'Armenian Dram', '֏', '🇦🇲', 0, 387],
  ['ILS', 'Israeli New Shekel', '₪', '🇮🇱', 2, 3.68],
  ['SEK', 'Swedish Krona', 'kr', '🇸🇪', 2, 10.8],
  ['NOK', 'Norwegian Krone', 'kr', '🇳🇴', 2, 10.9],
  ['DKK', 'Danish Krone', 'kr', '🇩🇰', 2, 6.86],
  ['PLN', 'Polish Złoty', 'zł', '🇵🇱', 2, 4.02],
  ['CZK', 'Czech Koruna', 'Kč', '🇨🇿', 2, 23.3],
  ['HUF', 'Hungarian Forint', 'Ft', '🇭🇺', 0, 380],
  ['RON', 'Romanian Leu', 'lei', '🇷🇴', 2, 4.58],
  ['BGN', 'Bulgarian Lev', 'лв', '🇧🇬', 2, 1.8],
  ['RSD', 'Serbian Dinar', 'din', '🇷🇸', 2, 107.8],
  ['UAH', 'Ukrainian Hryvnia', '₴', '🇺🇦', 2, 41.3],
  ['RUB', 'Russian Ruble', '₽', '🇷🇺', 2, 98],
  ['BYN', 'Belarusian Ruble', 'Br', '🇧🇾', 2, 3.27],
  ['MDL', 'Moldovan Leu', 'L', '🇲🇩', 2, 18.1],
  ['MKD', 'Macedonian Denar', 'ден', '🇲🇰', 2, 56.6],
  ['ALL', 'Albanian Lek', 'L', '🇦🇱', 0, 91],
  ['BAM', 'Bosnian Convertible Mark', 'KM', '🇧🇦', 2, 1.8],
  ['ISK', 'Icelandic Króna', 'kr', '🇮🇸', 0, 138],
  ['GIP', 'Gibraltar Pound', '£', '🇬🇮', 2, 0.79],
  ['MXN', 'Mexican Peso', 'MX$', '🇲🇽', 2, 20.1],
  ['BRL', 'Brazilian Real', 'R$', '🇧🇷', 2, 5.8],
  ['ARS', 'Argentine Peso', 'AR$', '🇦🇷', 2, 1005],
  ['CLP', 'Chilean Peso', 'CL$', '🇨🇱', 0, 975],
  ['COP', 'Colombian Peso', 'CO$', '🇨🇴', 0, 4400],
  ['PEN', 'Peruvian Sol', 'S/', '🇵🇪', 2, 3.78],
  ['UYU', 'Uruguayan Peso', '$U', '🇺🇾', 2, 42.5],
  ['PYG', 'Paraguayan Guaraní', '₲', '🇵🇾', 0, 7790],
  ['BOB', 'Bolivian Boliviano', 'Bs.', '🇧🇴', 2, 6.91],
  ['VES', 'Venezuelan Bolívar', 'Bs.S', '🇻🇪', 2, 45],
  ['CRC', 'Costa Rican Colón', '₡', '🇨🇷', 0, 512],
  ['GTQ', 'Guatemalan Quetzal', 'Q', '🇬🇹', 2, 7.72],
  ['HNL', 'Honduran Lempira', 'L', '🇭🇳', 2, 25.1],
  ['NIO', 'Nicaraguan Córdoba', 'C$', '🇳🇮', 2, 36.8],
  ['PAB', 'Panamanian Balboa', 'B/.', '🇵🇦', 2, 1],
  ['DOP', 'Dominican Peso', 'RD$', '🇩🇴', 2, 60.2],
  ['CUP', 'Cuban Peso', '$', '🇨🇺', 2, 24],
  ['JMD', 'Jamaican Dollar', 'J$', '🇯🇲', 2, 157],
  ['HTG', 'Haitian Gourde', 'G', '🇭🇹', 2, 131],
  ['TTD', 'Trinidad & Tobago Dollar', 'TT$', '🇹🇹', 2, 6.78],
  ['BBD', 'Barbadian Dollar', 'Bds$', '🇧🇧', 2, 2],
  ['BSD', 'Bahamian Dollar', 'B$', '🇧🇸', 2, 1],
  ['BZD', 'Belize Dollar', 'BZ$', '🇧🇿', 2, 2],
  ['GYD', 'Guyanese Dollar', 'G$', '🇬🇾', 0, 209],
  ['SRD', 'Surinamese Dollar', '$', '🇸🇷', 2, 35],
  ['XCD', 'East Caribbean Dollar', 'EC$', '🇦🇬', 2, 2.7],
  ['AWG', 'Aruban Florin', 'ƒ', '🇦🇼', 2, 1.8],
  ['ANG', 'Netherlands Antillean Guilder', 'ƒ', '🇨🇼', 2, 1.8],
  ['KYD', 'Cayman Islands Dollar', 'CI$', '🇰🇾', 2, 0.83],
  ['BMD', 'Bermudian Dollar', 'BD$', '🇧🇲', 2, 1],
  ['FJD', 'Fijian Dollar', 'FJ$', '🇫🇯', 2, 2.26],
  ['PGK', 'Papua New Guinean Kina', 'K', '🇵🇬', 2, 3.95],
  ['WST', 'Samoan Tālā', 'WS$', '🇼🇸', 2, 2.78],
  ['TOP', 'Tongan Paʻanga', 'T$', '🇹🇴', 2, 2.35],
  ['VUV', 'Vanuatu Vatu', 'VT', '🇻🇺', 0, 120],
  ['SBD', 'Solomon Islands Dollar', 'SI$', '🇸🇧', 2, 8.4],
  ['XPF', 'CFP Franc', '₣', '🇵🇫', 0, 110],
  ['FKP', 'Falkland Islands Pound', '£', '🇫🇰', 2, 0.79],
  ['SHP', 'Saint Helena Pound', '£', '🇸🇭', 2, 0.79],
  ['BTC', 'Bitcoin', '₿', '🪙', 6, 0.0000105],
  ['ETH', 'Ethereum', 'Ξ', '🪙', 4, 0.0003],
  ['USDT', 'Tether USD', '₮', '🪙', 2, 1],
];

export const CURRENCIES: CurrencyMeta[] = RAW_CURRENCIES.map(
  ([code, name, symbol, flag, decimals, usdRate, locale]) => ({
    code,
    name,
    symbol,
    flag,
    decimals,
    usdRate,
    locale: locale ?? 'en-US',
  })
);

export const CURRENCY_MAP: Record<CurrencyCode, CurrencyMeta> = CURRENCIES.reduce(
  (acc, c) => {
    acc[c.code] = c;
    return acc;
  },
  {} as Record<CurrencyCode, CurrencyMeta>
);

export function getCurrencyMeta(code: CurrencyCode): CurrencyMeta {
  return (
    CURRENCY_MAP[code] ?? {
      code,
      name: code,
      symbol: code,
      flag: '💱',
      decimals: 2,
      usdRate: 1,
      locale: 'en-US',
    }
  );
}

export function buildDefaultUsdRates(): Record<string, number> {
  const rates: Record<string, number> = {};
  for (const c of CURRENCIES) {
    rates[c.code] = c.usdRate;
  }
  return rates;
}

export function buildDefaultExchangeRates(
  baseCurrency: CurrencyCode,
  usdRates?: Record<string, number>
): Record<string, number> {
  const source = usdRates ?? buildDefaultUsdRates();
  const baseUsd = source[baseCurrency] ?? CURRENCY_MAP[baseCurrency]?.usdRate ?? 1;
  const rates: Record<string, number> = {};
  for (const c of CURRENCIES) {
    const targetUsd = source[c.code] ?? c.usdRate;
    rates[c.code] = c.code === baseCurrency ? 1 : Number((baseUsd / (targetUsd || 1)).toFixed(6));
  }
  return rates;
}

/**
 * Consistent number & currency formatting everywhere in Tally.
 * Always places the currency symbol cleanly before the number with
 * Western digits and the exact decimal precision for that ISO code.
 */
export function formatMoney(
  amount: number,
  currency: CurrencyCode = 'USD',
  opts?: { compact?: boolean; showSign?: boolean }
): string {
  const meta = getCurrencyMeta(currency);
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const absVal = Math.abs(safeAmount);
  const sign = safeAmount < 0 ? '−' : opts?.showSign && safeAmount > 0 ? '+' : '';

  if (opts?.compact && absVal >= 100000) {
    const compactNum = new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(absVal);
    const space = meta.symbol.length > 2 ? ' ' : '';
    return `${sign}${meta.symbol}${space}${compactNum}`;
  }

  const maxDec = meta.decimals;
  const minDec = meta.decimals > 2 ? 2 : meta.decimals;
  const numStr = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(absVal);
  const space = meta.symbol.length > 2 ? ' ' : '';
  return `${sign}${meta.symbol}${space}${numStr}`;
}

export function formatPlainNumber(amount: number, decimals = 2): string {
  if (!Number.isFinite(amount)) return '0';
  return Number.isInteger(amount)
    ? amount.toString()
    : amount.toFixed(decimals).replace(/\.?0+$/, '');
}
