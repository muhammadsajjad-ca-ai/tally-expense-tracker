import type { AccentColor, AppLanguage, ProfileGoal } from '../types';

/**
 * Distinct, colorblind-friendly category chart palette requested for Tally.
 */
export const CATEGORY_CHART_PALETTE: string[] = [
  '#0F766E',
  '#F59E0B',
  '#6366F1',
  '#E11D48',
  '#0EA5E9',
  '#84CC16',
  '#D946EF',
  '#F97316',
  '#14B8A6',
  '#64748B',
];

export const ACCENT_OPTIONS: {
  id: AccentColor;
  labelEn: string;
  labelUr: string;
  swatchLight: string;
  swatchDark: string;
}[] = [
  { id: 'teal', labelEn: 'Indigo', labelUr: 'انڈیگو', swatchLight: '#4F46E5', swatchDark: '#A5B4FC' },
  { id: 'blue', labelEn: 'Blue', labelUr: 'نیلا', swatchLight: '#1D4ED8', swatchDark: '#60A5FA' },
  { id: 'purple', labelEn: 'Purple', labelUr: 'جامنی', swatchLight: '#6D28D9', swatchDark: '#A78BFA' },
  { id: 'rose', labelEn: 'Rose', labelUr: 'گلابی', swatchLight: '#BE123C', swatchDark: '#FB7185' },
  { id: 'amber', labelEn: 'Amber', labelUr: 'عنبر', swatchLight: '#B45309', swatchDark: '#FBBF24' },
];

export const GOAL_OPTIONS: {
  id: Exclude<ProfileGoal, ''>;
  labelEn: string;
  labelUr: string;
  tipEn: string;
  tipUr: string;
}[] = [
  {
    id: 'save_more',
    labelEn: 'Save more',
    labelUr: 'زیادہ بچت کریں',
    tipEn: 'Try setting aside a small amount on payday before everyday spending.',
    tipUr: 'تنخواہ کے دن تھوڑی سی رقم پہلے ہی بچت کے لیے الگ رکھ لیں۔',
  },
  {
    id: 'pay_off_debt',
    labelEn: 'Pay off debt',
    labelUr: 'قرض اتاریں',
    tipEn: 'Every extra payment trims future stress. Track balances under Debts & Loans.',
    tipUr: 'ہر اضافی ادائیگی بوجھ ہلکا کرتی ہے۔ قرض کا حساب قرض سیکشن میں رکھیں۔',
  },
  {
    id: 'track_spending',
    labelEn: 'Track spending',
    labelUr: 'اخراجات کا حساب',
    tipEn: 'Quick 5-second entries right after paying keep your picture crystal clear.',
    tipUr: 'ادائیگی کے فوراً بعد 5 سیکنڈ میں اندراج کریں تاکہ تصویر واضح رہے۔',
  },
  {
    id: 'build_budget',
    labelEn: 'Build a budget',
    labelUr: 'بجٹ بنائیں',
    tipEn: 'Start with 3 simple category limits and adjust gently after your first month.',
    tipUr: 'صرف 3 سادہ زمروں کا بجٹ بنائیں اور پہلے مہینے کے بعد آسانی سے بہتر کریں۔',
  },
];

export function getGoalTip(goal: ProfileGoal, lang: AppLanguage): string | null {
  if (!goal) return null;
  const found = GOAL_OPTIONS.find((g) => g.id === goal);
  if (!found) return null;
  return lang === 'ur' ? found.tipUr : found.tipEn;
}
