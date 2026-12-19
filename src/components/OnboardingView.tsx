import { useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, Plus, Search, ShieldCheck, X } from 'lucide-react';
import { CURRENCIES } from '../data/currencies';
import { COUNTRIES } from '../data/banks';
import { DEFAULT_CATEGORIES } from '../data/seed';
import { GOAL_OPTIONS } from '../data/theme';
import type { AccountType, AppLanguage, Category, CurrencyCode, ProfileGoal } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { BankPicker } from './BankPicker';
import { FlagBadge } from './FlagBadge';
import { DevelopedBy } from './DevelopedBy';

export interface OnboardingAccount {
  name: string;
  type: AccountType;
  bankId?: string;
  bankLabel?: string;
  bankColor?: string;
  startingBalance: number;
}

interface OnboardingViewProps {
  onComplete: (config: {
    language: AppLanguage;
    countryCode: string;
    currency: CurrencyCode;
    accounts: OnboardingAccount[];
    selectedCategoryIds: string[];
    loadSample: boolean;
    profileName?: string;
    profileGoal?: ProfileGoal;
  }) => void;
}

export function OnboardingView({ onComplete }: OnboardingViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [countryCode, setCountryCode] = useState('PK');
  const [currency, setCurrency] = useState<CurrencyCode>('PKR');
  const [currencyQuery, setCurrencyQuery] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profileGoal, setProfileGoal] = useState<ProfileGoal>('');

  const [accountName, setAccountName] = useState('HBL Salary');
  const [accountType, setAccountType] = useState<AccountType>('bank');
  const [bankId, setBankId] = useState<string | undefined>('pk_hbl');
  const [bankLabel, setBankLabel] = useState<string | undefined>('HBL');
  const [bankColor, setBankColor] = useState('#008269');
  const [balanceInput, setBalanceInput] = useState('50000');
  const [addedAccounts, setAddedAccounts] = useState<OnboardingAccount[]>([]);
  const [pickerKey, setPickerKey] = useState(0);

  const [selectedCats, setSelectedCats] = useState<Set<string>>(
    () => new Set(DEFAULT_CATEGORIES.map((c) => c.id))
  );

  const filteredCurrencies = useMemo(() => {
    const q = currencyQuery.trim().toLowerCase();
    if (!q) return CURRENCIES.slice(0, 24);
    return CURRENCIES.filter((c) =>
      `${c.code} ${c.name} ${c.symbol}`.toLowerCase().includes(q)
    ).slice(0, 30);
  }, [currencyQuery]);

  const toggleCat = (id: string) => {
    setSelectedCats((prev) => {
      const next = new Set(prev);
      if (next.has(id) && next.size > 2) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyLanguage = (lang: AppLanguage) => {
    setLanguage(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('tally-lang', lang);
    } catch {}
  };

  const currentFormAccount = (): OnboardingAccount | null => {
    const name = accountName.trim();
    if (!name) return null;
    const parsed = Number.parseFloat(balanceInput.replace(/,/g, ''));
    return {
      name,
      type: accountType,
      bankId,
      bankLabel,
      bankColor,
      startingBalance: Number.isFinite(parsed) ? parsed : 0,
    };
  };

  const addCurrentAccount = () => {
    const acc = currentFormAccount();
    if (!acc) return;
    setAddedAccounts((prev) => [...prev, acc]);
    // Clear the form for the next bank
    setAccountName('');
    setBalanceInput('');
    setBankId(undefined);
    setBankLabel(undefined);
    setAccountType('bank');
    setBankColor('#4F46E5');
    setPickerKey((k) => k + 1);
  };

  const finalAccounts = (): OnboardingAccount[] => {
    const pending = currentFormAccount();
    const list = pending ? [...addedAccounts, pending] : [...addedAccounts];
    return list.length > 0
      ? list
      : [{ name: 'Main Account', type: 'bank', startingBalance: 0, bankColor: '#4F46E5' }];
  };

  const finish = (loadSample: boolean) => {
    onComplete({
      language,
      countryCode,
      currency,
      accounts: finalAccounts(),
      selectedCategoryIds: Array.from(selectedCats),
      loadSample,
      profileName: profileName.trim().slice(0, 60),
      profileGoal,
    });
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex flex-col justify-center px-4 py-8">
      <div className="w-full max-w-lg mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <img src="./icon-v2.svg" alt="Tally logo" className="w-8 h-8 rounded-lg" />
            <span className="font-display font-bold text-lg tracking-tight">
              {language === 'ur' ? 'ٹیلی' : 'Tally'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => applyLanguage('en')}
                className={`px-2.5 py-1 rounded-md ${language === 'en' ? 'tally-nav-active' : 'text-[var(--color-text-secondary)]'}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => applyLanguage('ur')}
                className={`px-2.5 py-1 rounded-md ${language === 'ur' ? 'tally-nav-active' : 'text-[var(--color-text-secondary)]'}`}
              >
                اردو
              </button>
            </div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {step}/3
            </span>
          </div>
        </div>

        <div className="h-1 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-[var(--color-primary)] transition-all duration-200"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        <div className="tally-card p-5 sm:p-7">
          {step === 1 && (
            <div className="animate-fade-in space-y-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {language === 'ur' ? 'پانچ سیکنڈ میں مکمل حساب کتاب۔' : 'Money clarity, under 5 seconds a tap.'}
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {language === 'ur'
                    ? 'اپنا ملک اور بنیادی کرنسی منتخب کریں۔ تمام ڈیٹا اسی ڈیوائس پر محفوظ رہتا ہے۔'
                    : 'Choose your country and default currency. Everything stays privately on this device.'}
                </p>
              </div>

              <div>
                <label htmlFor="onb-country" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {language === 'ur' ? 'ملک' : 'Country (for bank suggestions)'}
                </label>
                <select
                  id="onb-country"
                  value={countryCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setCountryCode(code);
                    const c = COUNTRIES.find((x) => x.code === code);
                    if (c) setCurrency(c.defaultCurrency);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
                >
                  {COUNTRIES.filter((c) => c.code !== 'GENERIC').map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Optional, skippable personal greeting & goal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label htmlFor="onb-name" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    {language === 'ur' ? 'آپ کا نام (اختیاری)' : 'Your name (optional)'}
                  </label>
                  <input
                    id="onb-name"
                    type="text"
                    maxLength={60}
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder={language === 'ur' ? 'چاہیں تو چھوڑ دیں' : 'Skip if you prefer'}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="onb-goal" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    {language === 'ur' ? 'ہدف (اختیاری)' : 'Main goal (optional)'}
                  </label>
                  <select
                    id="onb-goal"
                    value={profileGoal}
                    onChange={(e) => setProfileGoal(e.target.value as ProfileGoal)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
                  >
                    <option value="">{language === 'ur' ? 'کوئی نہیں' : 'Skip for now'}</option>
                    {GOAL_OPTIONS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {language === 'ur' ? g.labelUr : g.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {language === 'ur' ? 'کرنسی (150+ عالمی کرنسیاں)' : 'Default currency (156 currencies)'}
                  </span>
                </div>
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={currencyQuery}
                    onChange={(e) => setCurrencyQuery(e.target.value)}
                    placeholder="Search currency (PKR, USD, EUR, AED...)"
                    className="w-full min-h-[40px] pl-8 pr-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-xs text-[var(--color-text)]"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[210px] overflow-y-auto pr-1">
                  {filteredCurrencies.map((c) => {
                    const active = currency === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setCurrency(c.code)}
                        className={`min-h-[50px] px-2.5 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/50'
                            : 'border-[var(--color-border)] hover:bg-[var(--color-bg)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-xs text-[var(--color-text)] inline-flex items-center gap-1.5">
                            <FlagBadge code={c.code} size="sm" />
                            {c.code}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--color-text-secondary)]">{c.symbol}</span>
                        </div>
                        <div className="text-[11px] text-[var(--color-text-secondary)] truncate mt-0.5">{c.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="flex-1 min-h-[48px] px-5 rounded-xl tally-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  {language === 'ur' ? 'آگے بڑھیں' : 'Continue'}
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => finish(true)}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {language === 'ur' ? 'نمونہ ڈیٹا دیکھیں' : 'Explore sample data'}
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-in space-y-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white min-h-[36px]"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {language === 'ur' ? 'اپنے بینک اور اکاؤنٹس شامل کریں' : 'Add your banks & accounts'}
                </h1>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Add as many as you use: salary bank, savings, cash, mobile wallet. You can add more later too.
                </p>
              </div>

              {addedAccounts.length > 0 && (
                <div className="space-y-2" data-testid="onb-account-list">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    Added ({addedAccounts.length})
                  </p>
                  {addedAccounts.map((a, i) => (
                    <div
                      key={`${a.name}-${i}`}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]"
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ background: a.bankColor || '#4F46E5' }} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{a.name}</p>
                        <p className="text-[11px] text-[var(--color-text-secondary)] font-mono">
                          {currency} {a.startingBalance.toLocaleString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${a.name}`}
                        onClick={() => setAddedAccounts((prev) => prev.filter((_, j) => j !== i))}
                        className="min-w-[36px] min-h-[36px] rounded-lg inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg)]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <p className="pt-1 text-xs font-semibold text-[var(--color-text)]">Add another (optional)</p>
                </div>
              )}

              <BankPicker
                key={pickerKey}
                defaultCountry={countryCode}
                selectedBankId={bankId}
                onSelect={(sel) => {
                  setBankId(sel.bankId);
                  setBankLabel(sel.bankLabel);
                  setAccountType(sel.type);
                  setBankColor(sel.color);
                  if (!sel.isCustom) setAccountName(sel.name);
                  else setAccountName('');
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="onb-acc-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Account label
                  </label>
                  <input
                    id="onb-acc-name"
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="e.g. HBL Salary, Cash"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="onb-balance" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    Starting balance ({currency})
                  </label>
                  <input
                    id="onb-balance"
                    type="number"
                    inputMode="decimal"
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-base font-mono font-semibold tabular-nums text-[var(--color-text)]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={addCurrentAccount}
                disabled={!accountName.trim()}
                data-testid="onb-add-account"
                className="w-full min-h-[46px] px-5 rounded-xl border-2 border-dashed border-[var(--color-primary)]/50 tally-text-primary text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
                {addedAccounts.length === 0 ? 'Save & add another bank' : 'Save this one & add another'}
              </button>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full min-h-[48px] px-5 rounded-xl tally-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                {(() => {
                  const n = addedAccounts.length + (accountName.trim() ? 1 : 0);
                  return n > 1 ? `Continue with ${n} accounts` : 'Continue';
                })()}
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="animate-fade-in space-y-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white min-h-[36px]"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {language === 'ur' ? 'اپنی کیٹیگریز منتخب کریں' : 'Choose your categories'}
                </h1>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Keep the ones you use most. Customize or delete any category later.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
                {DEFAULT_CATEGORIES.map((cat: Category) => {
                  const active = selectedCats.has(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCat(cat.id)}
                      className={`min-h-[50px] px-2.5 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-colors ${
                        active
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/50'
                          : 'border-[var(--color-border)] opacity-60 hover:opacity-90'
                      }`}
                    >
                      <CategoryIcon icon={cat.icon} color={cat.color} size="sm" />
                      <span className="text-xs font-medium text-[var(--color-text)] truncate flex-1">
                        {cat.name}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 tally-text-primary shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => finish(false)}
                  className="w-full min-h-[48px] px-5 rounded-xl tally-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  {language === 'ur' ? 'شروع کریں' : 'Start tracking'}
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => finish(true)}
                  className="w-full min-h-[42px] px-4 rounded-xl text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {language === 'ur' ? 'نمونہ ڈیٹا کے ساتھ شروع کریں' : 'Start with sample data instead (clearable anytime)'}
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5" />
          Offline-first · Your data stays on this device.
        </p>
        <div className="mt-2 text-center">
          <DevelopedBy />
        </div>
      </div>
    </div>
  );
}
