import type { AccountType, CurrencyCode } from '../types';

export interface BankEntry {
  id: string;
  name: string;
  initials: string;
  color: string;
  type: AccountType;
  country: string; // ISO2 country code or 'GENERIC'
  defaultCurrency?: CurrencyCode;
}

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
  defaultCurrency: CurrencyCode;
}

export const COUNTRIES: CountryOption[] = [
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰', defaultCurrency: 'PKR' },
  { code: 'IN', name: 'India', flag: '🇮🇳', defaultCurrency: 'INR' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', defaultCurrency: 'AED' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', defaultCurrency: 'SAR' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', defaultCurrency: 'GBP' },
  { code: 'US', name: 'United States', flag: '🇺🇸', defaultCurrency: 'USD' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', defaultCurrency: 'CAD' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', defaultCurrency: 'AUD' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷', defaultCurrency: 'TRY' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾', defaultCurrency: 'MYR' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', defaultCurrency: 'SGD' },
  { code: 'GENERIC', name: 'General / Other', flag: '🌍', defaultCurrency: 'USD' },
];

export const BANKS: BankEntry[] = [
  // Pakistan (PK)
  { id: 'pk_hbl', name: 'HBL', initials: 'HB', color: '#008269', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_ubl', name: 'UBL', initials: 'UB', color: '#0067B1', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_mcb', name: 'MCB', initials: 'MC', color: '#00703C', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_abl', name: 'Allied Bank', initials: 'AB', color: '#003B71', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_meezan', name: 'Meezan Bank', initials: 'MZ', color: '#582C83', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_alfalah', name: 'Bank Alfalah', initials: 'BA', color: '#C8102E', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_askari', name: 'Askari Bank', initials: 'AK', color: '#0B5D3B', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_faysal', name: 'Faysal Bank', initials: 'FB', color: '#004A8F', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_scb', name: 'Standard Chartered', initials: 'SC', color: '#0072AA', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_bah', name: 'Bank Al Habib', initials: 'BH', color: '#1E6B3A', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_js', name: 'JS Bank', initials: 'JS', color: '#0A3161', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_hmb', name: 'Habib Metropolitan', initials: 'HM', color: '#14532D', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_soneri', name: 'Soneri Bank', initials: 'SB', color: '#B45309', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_silk', name: 'Silk Bank', initials: 'SL', color: '#7C2D12', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_nbp', name: 'NBP', initials: 'NB', color: '#15803D', type: 'bank', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_easypaisa', name: 'EasyPaisa', initials: 'EP', color: '#00A859', type: 'wallet', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_jazzcash', name: 'JazzCash', initials: 'JC', color: '#D9232A', type: 'wallet', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_sadapay', name: 'SadaPay', initials: 'SP', color: '#16A394', type: 'wallet', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_nayapay', name: 'NayaPay', initials: 'NP', color: '#EA580C', type: 'wallet', country: 'PK', defaultCurrency: 'PKR' },
  { id: 'pk_raast', name: 'Raast', initials: 'RS', color: '#0F766E', type: 'wallet', country: 'PK', defaultCurrency: 'PKR' },

  // India (IN)
  { id: 'in_hdfc', name: 'HDFC Bank', initials: 'HD', color: '#004C8F', type: 'bank', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_icici', name: 'ICICI Bank', initials: 'IC', color: '#B02A30', type: 'bank', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_sbi', name: 'SBI', initials: 'SB', color: '#1E5AA8', type: 'bank', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_axis', name: 'Axis Bank', initials: 'AX', color: '#97144D', type: 'bank', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_kotak', name: 'Kotak Mahindra', initials: 'KM', color: '#DC2626', type: 'bank', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_pnb', name: 'Punjab National Bank', initials: 'PN', color: '#7F1D1D', type: 'bank', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_yes', name: 'Yes Bank', initials: 'YB', color: '#1D4ED8', type: 'bank', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_paytm', name: 'Paytm', initials: 'PT', color: '#002E6E', type: 'wallet', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_phonepe', name: 'PhonePe', initials: 'PP', color: '#5F259F', type: 'wallet', country: 'IN', defaultCurrency: 'INR' },
  { id: 'in_gpay', name: 'Google Pay', initials: 'GP', color: '#2563EB', type: 'wallet', country: 'IN', defaultCurrency: 'INR' },

  // UAE (AE)
  { id: 'ae_enbd', name: 'Emirates NBD', initials: 'EN', color: '#003087', type: 'bank', country: 'AE', defaultCurrency: 'AED' },
  { id: 'ae_fab', name: 'First Abu Dhabi Bank', initials: 'FA', color: '#0B2340', type: 'bank', country: 'AE', defaultCurrency: 'AED' },
  { id: 'ae_adcb', name: 'ADCB', initials: 'AD', color: '#B91C1C', type: 'bank', country: 'AE', defaultCurrency: 'AED' },
  { id: 'ae_mashreq', name: 'Mashreq', initials: 'MQ', color: '#EA580C', type: 'bank', country: 'AE', defaultCurrency: 'AED' },
  { id: 'ae_dib', name: 'Dubai Islamic Bank', initials: 'DI', color: '#0F766E', type: 'bank', country: 'AE', defaultCurrency: 'AED' },
  { id: 'ae_rak', name: 'RAKBANK', initials: 'RK', color: '#991B1B', type: 'bank', country: 'AE', defaultCurrency: 'AED' },
  { id: 'ae_liv', name: 'Liv.', initials: 'LV', color: '#0284C7', type: 'wallet', country: 'AE', defaultCurrency: 'AED' },
  { id: 'ae_careem', name: 'Careem Pay', initials: 'CP', color: '#059669', type: 'wallet', country: 'AE', defaultCurrency: 'AED' },

  // Saudi Arabia (SA)
  { id: 'sa_alrajhi', name: 'Al Rajhi Bank', initials: 'AR', color: '#1E3A8A', type: 'bank', country: 'SA', defaultCurrency: 'SAR' },
  { id: 'sa_snb', name: 'SNB (AlAhli)', initials: 'SN', color: '#065F46', type: 'bank', country: 'SA', defaultCurrency: 'SAR' },
  { id: 'sa_riyad', name: 'Riyad Bank', initials: 'RB', color: '#0284C7', type: 'bank', country: 'SA', defaultCurrency: 'SAR' },
  { id: 'sa_sab', name: 'SAB (SABB)', initials: 'SA', color: '#B91C1C', type: 'bank', country: 'SA', defaultCurrency: 'SAR' },
  { id: 'sa_alinma', name: 'Alinma Bank', initials: 'AI', color: '#92400E', type: 'bank', country: 'SA', defaultCurrency: 'SAR' },
  { id: 'sa_stcpay', name: 'STC Pay', initials: 'ST', color: '#581C87', type: 'wallet', country: 'SA', defaultCurrency: 'SAR' },
  { id: 'sa_urpay', name: 'urpay', initials: 'UR', color: '#0D9488', type: 'wallet', country: 'SA', defaultCurrency: 'SAR' },

  // UK (GB)
  { id: 'gb_barclays', name: 'Barclays', initials: 'BC', color: '#00AEEF', type: 'bank', country: 'GB', defaultCurrency: 'GBP' },
  { id: 'gb_hsbc', name: 'HSBC UK', initials: 'HS', color: '#DB0011', type: 'bank', country: 'GB', defaultCurrency: 'GBP' },
  { id: 'gb_lloyds', name: 'Lloyds Bank', initials: 'LB', color: '#006A4D', type: 'bank', country: 'GB', defaultCurrency: 'GBP' },
  { id: 'gb_natwest', name: 'NatWest', initials: 'NW', color: '#42145F', type: 'bank', country: 'GB', defaultCurrency: 'GBP' },
  { id: 'gb_monzo', name: 'Monzo', initials: 'MZ', color: '#E11D48', type: 'bank', country: 'GB', defaultCurrency: 'GBP' },
  { id: 'gb_starling', name: 'Starling Bank', initials: 'SB', color: '#4F46E5', type: 'bank', country: 'GB', defaultCurrency: 'GBP' },
  { id: 'gb_revolut', name: 'Revolut', initials: 'RV', color: '#0F172A', type: 'wallet', country: 'GB', defaultCurrency: 'GBP' },
  { id: 'gb_santander', name: 'Santander UK', initials: 'SN', color: '#DC2626', type: 'bank', country: 'GB', defaultCurrency: 'GBP' },

  // USA (US)
  { id: 'us_chase', name: 'Chase', initials: 'CH', color: '#117ACA', type: 'bank', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_bofa', name: 'Bank of America', initials: 'BA', color: '#C41230', type: 'bank', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_wells', name: 'Wells Fargo', initials: 'WF', color: '#B31B1B', type: 'bank', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_citi', name: 'Citibank', initials: 'CT', color: '#003B70', type: 'bank', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_cap1', name: 'Capital One', initials: 'C1', color: '#004977', type: 'bank', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_ally', name: 'Ally Bank', initials: 'AL', color: '#650360', type: 'bank', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_amex', name: 'American Express', initials: 'AX', color: '#006FCF', type: 'card', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_venmo', name: 'Venmo', initials: 'VN', color: '#008CFF', type: 'wallet', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_cashapp', name: 'Cash App', initials: 'CA', color: '#00C244', type: 'wallet', country: 'US', defaultCurrency: 'USD' },
  { id: 'us_paypal', name: 'PayPal', initials: 'PP', color: '#003087', type: 'wallet', country: 'US', defaultCurrency: 'USD' },

  // Canada (CA)
  { id: 'ca_rbc', name: 'RBC', initials: 'RB', color: '#0051A5', type: 'bank', country: 'CA', defaultCurrency: 'CAD' },
  { id: 'ca_td', name: 'TD Bank', initials: 'TD', color: '#008A00', type: 'bank', country: 'CA', defaultCurrency: 'CAD' },
  { id: 'ca_scotia', name: 'Scotiabank', initials: 'SC', color: '#EC111A', type: 'bank', country: 'CA', defaultCurrency: 'CAD' },
  { id: 'ca_bmo', name: 'BMO', initials: 'BM', color: '#0075BE', type: 'bank', country: 'CA', defaultCurrency: 'CAD' },
  { id: 'ca_cibc', name: 'CIBC', initials: 'CI', color: '#B81C2F', type: 'bank', country: 'CA', defaultCurrency: 'CAD' },
  { id: 'ca_tangerine', name: 'Tangerine', initials: 'TG', color: '#EA580C', type: 'bank', country: 'CA', defaultCurrency: 'CAD' },
  { id: 'ca_ws', name: 'Wealthsimple', initials: 'WS', color: '#1E293B', type: 'investment', country: 'CA', defaultCurrency: 'CAD' },
  { id: 'ca_eq', name: 'EQ Bank', initials: 'EQ', color: '#D97706', type: 'savings', country: 'CA', defaultCurrency: 'CAD' },

  // Australia (AU)
  { id: 'au_cba', name: 'CommBank', initials: 'CB', color: '#CA8A04', type: 'bank', country: 'AU', defaultCurrency: 'AUD' },
  { id: 'au_westpac', name: 'Westpac', initials: 'WP', color: '#DC2626', type: 'bank', country: 'AU', defaultCurrency: 'AUD' },
  { id: 'au_anz', name: 'ANZ', initials: 'AZ', color: '#007DBA', type: 'bank', country: 'AU', defaultCurrency: 'AUD' },
  { id: 'au_nab', name: 'NAB', initials: 'NA', color: '#991B1B', type: 'bank', country: 'AU', defaultCurrency: 'AUD' },
  { id: 'au_macq', name: 'Macquarie', initials: 'MQ', color: '#334155', type: 'bank', country: 'AU', defaultCurrency: 'AUD' },
  { id: 'au_up', name: 'Up Bank', initials: 'UP', color: '#F97316', type: 'wallet', country: 'AU', defaultCurrency: 'AUD' },

  // Turkey (TR)
  { id: 'tr_garanti', name: 'Garanti BBVA', initials: 'GB', color: '#00854A', type: 'bank', country: 'TR', defaultCurrency: 'TRY' },
  { id: 'tr_isbank', name: 'İşbank', initials: 'IS', color: '#003B71', type: 'bank', country: 'TR', defaultCurrency: 'TRY' },
  { id: 'tr_akbank', name: 'Akbank', initials: 'AK', color: '#DC2626', type: 'bank', country: 'TR', defaultCurrency: 'TRY' },
  { id: 'tr_yapi', name: 'Yapı Kredi', initials: 'YK', color: '#0284C7', type: 'bank', country: 'TR', defaultCurrency: 'TRY' },
  { id: 'tr_ziraat', name: 'Ziraat Bankası', initials: 'ZB', color: '#B91C1C', type: 'bank', country: 'TR', defaultCurrency: 'TRY' },
  { id: 'tr_papara', name: 'Papara', initials: 'PR', color: '#1E293B', type: 'wallet', country: 'TR', defaultCurrency: 'TRY' },

  // Malaysia (MY)
  { id: 'my_maybank', name: 'Maybank', initials: 'MB', color: '#D97706', type: 'bank', country: 'MY', defaultCurrency: 'MYR' },
  { id: 'my_cimb', name: 'CIMB', initials: 'CI', color: '#B91C1C', type: 'bank', country: 'MY', defaultCurrency: 'MYR' },
  { id: 'my_public', name: 'Public Bank', initials: 'PB', color: '#991B1B', type: 'bank', country: 'MY', defaultCurrency: 'MYR' },
  { id: 'my_rhb', name: 'RHB', initials: 'RH', color: '#0284C7', type: 'bank', country: 'MY', defaultCurrency: 'MYR' },
  { id: 'my_hlb', name: 'Hong Leong Bank', initials: 'HL', color: '#1E3A8A', type: 'bank', country: 'MY', defaultCurrency: 'MYR' },
  { id: 'my_tng', name: "Touch 'n Go eWallet", initials: 'TG', color: '#1D4ED8', type: 'wallet', country: 'MY', defaultCurrency: 'MYR' },

  // Singapore (SG)
  { id: 'sg_dbs', name: 'DBS', initials: 'DB', color: '#DC2626', type: 'bank', country: 'SG', defaultCurrency: 'SGD' },
  { id: 'sg_ocbc', name: 'OCBC', initials: 'OC', color: '#B91C1C', type: 'bank', country: 'SG', defaultCurrency: 'SGD' },
  { id: 'sg_uob', name: 'UOB', initials: 'UO', color: '#1E40AF', type: 'bank', country: 'SG', defaultCurrency: 'SGD' },
  { id: 'sg_trust', name: 'Trust Bank', initials: 'TB', color: '#0D9488', type: 'bank', country: 'SG', defaultCurrency: 'SGD' },
  { id: 'sg_grab', name: 'GrabPay', initials: 'GP', color: '#059669', type: 'wallet', country: 'SG', defaultCurrency: 'SGD' },
  { id: 'sg_paynow', name: 'PayNow', initials: 'PN', color: '#7C3AED', type: 'wallet', country: 'SG', defaultCurrency: 'SGD' },

  // Generic account types
  { id: 'gen_cash', name: 'Cash', initials: 'CA', color: '#059669', type: 'cash', country: 'GENERIC' },
  { id: 'gen_card', name: 'Credit Card', initials: 'CC', color: '#0284C7', type: 'card', country: 'GENERIC' },
  { id: 'gen_savings', name: 'Savings', initials: 'SV', color: '#4F46E5', type: 'savings', country: 'GENERIC' },
  { id: 'gen_invest', name: 'Investment', initials: 'IN', color: '#0F766E', type: 'investment', country: 'GENERIC' },
  { id: 'gen_crypto', name: 'Crypto', initials: 'CR', color: '#D97706', type: 'crypto', country: 'GENERIC' },
  { id: 'gen_wallet', name: 'Wallet', initials: 'WL', color: '#475569', type: 'wallet', country: 'GENERIC' },
];

export function getBankById(bankId?: string): BankEntry | undefined {
  if (!bankId) return undefined;
  return BANKS.find((b) => b.id === bankId);
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'AC';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
