import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Camera,
  PencilLine,
  Delete,
  Plus,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Account,
  Category,
  CurrencyCode,
  SmartRule,
  Transaction,
  TransactionSplit,
  TransactionType,
} from '../types';
import { formatMoney, getCurrencyMeta } from '../data/currencies';
import { convertCurrency } from '../utils/fx';
import { suggestCategoryForNote, todayISO } from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';
import { AddAccountInline, type NewAccountInput } from './AddAccountInline';

/** Shift a YYYY-MM-DD date by whole days (local time). */
function shiftISODate(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

interface QuickAddSheetProps {
  open: boolean;
  initialType?: TransactionType;
  editingTransaction?: Transaction | null;
  accounts: Account[];
  categories: Category[];
  smartRules: SmartRule[];
  displayCurrency: CurrencyCode;
  enabledCurrencies: CurrencyCode[];
  usdRates: Record<string, number>;
  manualRateOverrides?: Record<string, number>;
  recentExpenseCategories: string[];
  recentIncomeCategories: string[];
  recentAmounts: number[];
  /** Past transactions, used to suggest recent descriptions. */
  recentTransactions?: Transaction[];
  /** Create a new bank/cash account from the form; returns its id. */
  onAddAccount?: (acc: NewAccountInput) => string;
  defaultCountry?: string;
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id' | 'createdAt'>, editingId?: string) => void;
  onDelete?: (id: string) => void;
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function QuickAddSheet({
  open,
  initialType = 'expense',
  editingTransaction,
  accounts,
  categories,
  smartRules,
  displayCurrency,
  enabledCurrencies,
  usdRates,
  manualRateOverrides,
  recentExpenseCategories,
  recentIncomeCategories,
  recentAmounts,
  recentTransactions = [],
  onAddAccount,
  defaultCountry = 'PK',
  onClose,
  onSave,
  onDelete,
}: QuickAddSheetProps) {
  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.archived),
    [accounts]
  );

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountStr, setAmountStr] = useState('0');
  const [accountId, setAccountId] = useState('');
  const [txCurrency, setTxCurrency] = useState<CurrencyCode>(displayCurrency);
  const [toAccountId, setToAccountId] = useState('');
  const [toAmountStr, setToAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | undefined>(undefined);
  const [manualCategoryPicked, setManualCategoryPicked] = useState(false);

  // Split transaction mode
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits] = useState<TransactionSplit[]>([]);

  const [error, setError] = useState('');
  const [addingAccount, setAddingAccount] = useState(false);
  useEffect(() => {
    if (!open) setAddingAccount(false);
  }, [open]);

  const noteSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const tx of recentTransactions) {
      if (tx.type !== type) continue;
      if (type !== 'transfer' && tx.categoryId !== categoryId) continue;
      const n = tx.note?.trim();
      if (!n || seen.has(n.toLowerCase())) continue;
      if (note.trim() && n.toLowerCase() === note.trim().toLowerCase()) continue;
      seen.add(n.toLowerCase());
      out.push(n);
      if (out.length >= 4) break;
    }
    return out;
  }, [recentTransactions, type, categoryId, note]);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeCategories = useMemo(() => {
    const kind = type === 'income' ? 'income' : 'expense';
    const filtered = categories.filter((c) => c.kind === kind);
    const recents = kind === 'income' ? recentIncomeCategories : recentExpenseCategories;
    return filtered.sort((a, b) => {
      const ra = recents.indexOf(a.id);
      const rb = recents.indexOf(b.id);
      if (ra !== -1 && rb !== -1) return ra - rb;
      if (ra !== -1) return -1;
      if (rb !== -1) return 1;
      return a.order - b.order;
    });
  }, [categories, type, recentExpenseCategories, recentIncomeCategories]);

  useEffect(() => {
    if (!open) return;
    setError('');
    const pool = activeAccounts.length > 0 ? activeAccounts : accounts;
    if (editingTransaction) {
      const acc = accounts.find((a) => a.id === editingTransaction.accountId);
      setType(editingTransaction.type);
      setAmountStr(String(editingTransaction.amount));
      setAccountId(editingTransaction.accountId);
      setTxCurrency(editingTransaction.currency ?? acc?.currency ?? displayCurrency);
      setToAccountId(editingTransaction.toAccountId ?? '');
      setToAmountStr(
        editingTransaction.toAmount !== undefined ? String(editingTransaction.toAmount) : ''
      );
      setCategoryId(editingTransaction.categoryId ?? '');
      setSubcategory(editingTransaction.subcategory ?? '');
      setDate(editingTransaction.date);
      setNote(editingTransaction.note);
      setTagsInput(editingTransaction.tags.join(', '));
      setReceiptDataUrl(editingTransaction.receiptDataUrl);
      setManualCategoryPicked(true);
      const hasSplits = Boolean(editingTransaction.splits && editingTransaction.splits.length > 0);
      setSplitMode(hasSplits);
      setSplits(hasSplits ? editingTransaction.splits! : []);
      return;
    }

    setType(initialType);
    setAmountStr('0');
    const firstAcc = pool[0];
    const secondAcc = pool[1];
    setAccountId(firstAcc?.id ?? '');
    setTxCurrency(firstAcc?.currency ?? displayCurrency);
    setToAccountId(secondAcc?.id ?? '');
    setToAmountStr('');
    const recList = initialType === 'income' ? recentIncomeCategories : recentExpenseCategories;
    const catPool = categories.filter((c) => c.kind === (initialType === 'income' ? 'income' : 'expense'));
    setCategoryId(recList.find((id) => catPool.some((c) => c.id === id)) ?? catPool[0]?.id ?? '');
    setSubcategory('');
    setDate(todayISO());
    setNote('');
    setTagsInput('');
    setReceiptDataUrl(undefined);
    setManualCategoryPicked(false);
    setSplitMode(false);
    setSplits([]);
    // Reset only when the sheet opens (or switches what it edits), not when the account or
    // category lists change, so adding a new bank mid-entry keeps what was typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialType, editingTransaction]);

  const handleAccountChange = (newAccId: string) => {
    setAccountId(newAccId);
    const acc = accounts.find((a) => a.id === newAccId);
    if (acc && !editingTransaction) {
      setTxCurrency(acc.currency);
    }
  };

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setError('');
    setSubcategory('');
    if (next !== 'expense') {
      setSplitMode(false);
      setSplits([]);
    }
    if (next !== 'transfer') {
      const catPool = categories.filter((c) => c.kind === next);
      const recList = next === 'income' ? recentIncomeCategories : recentExpenseCategories;
      setCategoryId(recList.find((id) => catPool.some((c) => c.id === id)) ?? catPool[0]?.id ?? '');
      setManualCategoryPicked(false);
    } else if (!toAccountId || toAccountId === accountId) {
      const alt = (activeAccounts.length > 0 ? activeAccounts : accounts).find((a) => a.id !== accountId);
      if (alt) setToAccountId(alt.id);
    }
  };

  const smartSuggestion = useMemo(() => {
    if (type === 'transfer' || note.trim().length < 2) return null;
    const valid = new Set(categories.filter((c) => c.kind === type).map((c) => c.id));
    return suggestCategoryForNote(note, type, smartRules, valid);
  }, [note, type, smartRules, categories]);

  useEffect(() => {
    if (smartSuggestion && !manualCategoryPicked && type !== 'transfer' && !splitMode) {
      setCategoryId(smartSuggestion.categoryId);
    }
  }, [smartSuggestion, manualCategoryPicked, type, splitMode]);

  const numericAmount = Number.parseFloat(amountStr) || 0;
  const fromAcc = accounts.find((a) => a.id === accountId);
  const toAcc = accounts.find((a) => a.id === toAccountId);
  const isCrossCurrencyTransfer =
    type === 'transfer' && fromAcc && toAcc && fromAcc.currency !== toAcc.currency;
  const suggestedToAmount = useMemo(() => {
    if (!isCrossCurrencyTransfer || !fromAcc || !toAcc) return 0;
    const converted = convertCurrency(numericAmount, fromAcc.currency, toAcc.currency, usdRates, manualRateOverrides);
    const dec = getCurrencyMeta(toAcc.currency).decimals;
    return Number(converted.toFixed(dec));
  }, [isCrossCurrencyTransfer, fromAcc, toAcc, numericAmount, usdRates, manualRateOverrides]);

  const convertedPreview = useMemo(() => {
    if (txCurrency === displayCurrency || numericAmount <= 0) return null;
    return convertCurrency(numericAmount, txCurrency, displayCurrency, usdRates, manualRateOverrides);
  }, [txCurrency, displayCurrency, numericAmount, usdRates, manualRateOverrides]);

  const currencyChoices = useMemo(() => {
    const set = new Set<string>([...enabledCurrencies, txCurrency, displayCurrency]);
    if (fromAcc) set.add(fromAcc.currency);
    return Array.from(set);
  }, [enabledCurrencies, txCurrency, displayCurrency, fromAcc]);

  const enableSplit = () => {
    const expCats = categories.filter((c) => c.kind === 'expense');
    const c1 = categoryId || expCats[0]?.id || '';
    const c2 = expCats.find((c) => c.id !== c1)?.id || c1;
    const half = numericAmount > 0 ? Number((numericAmount / 2).toFixed(2)) : 0;
    setSplits([
      { id: `sp_${Date.now()}_1`, categoryId: c1, amount: half },
      { id: `sp_${Date.now()}_2`, categoryId: c2, amount: numericAmount > 0 ? Number((numericAmount - half).toFixed(2)) : 0 },
    ]);
    setSplitMode(true);
  };

  const splitTotal = splits.reduce((s, sp) => s + (Number(sp.amount) || 0), 0);
  const splitRemaining = numericAmount - splitTotal;

  const pressKey = (key: string) => {
    setError('');
    setAmountStr((prev) => {
      if (key === 'back') {
        const next = prev.slice(0, -1);
        return next === '' ? '0' : next;
      }
      if (key === 'clear') return '0';
      if (key === '.') return prev.includes('.') ? prev : `${prev}.`;
      if (prev.includes('.') && prev.split('.')[1].length >= 3) return prev;
      if (prev.length >= 12) return prev;
      return prev === '0' ? key : `${prev}${key}`;
    });
  };

  const handleReceiptPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      setReceiptDataUrl(dataUrl);
    } catch {
      setError('Could not attach that image. Try another photo.');
    }
  };

  const handleSubmit = () => {
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (!accountId) {
      setError('Please select an account.');
      return;
    }
    if (type === 'transfer') {
      if (!toAccountId || toAccountId === accountId) {
        setError('Pick a different destination account for the transfer.');
        return;
      }
    } else if (splitMode) {
      const validSplits = splits.filter((s) => s.categoryId && Number(s.amount) > 0);
      if (validSplits.length < 2) {
        setError('Add at least two split categories with amounts above 0.');
        return;
      }
      if (Math.abs(splitRemaining) > 0.02) {
        setError(`Splits must add up to ${formatMoney(numericAmount, txCurrency)} (remaining: ${formatMoney(splitRemaining, txCurrency)}).`);
        return;
      }
    } else if (!categoryId) {
      setError('Please pick a category.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const now = new Date();
    const time =
      editingTransaction?.time ??
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const parsedToAmt =
      isCrossCurrencyTransfer && toAmountStr.trim() !== ''
        ? Number.parseFloat(toAmountStr)
        : isCrossCurrencyTransfer
          ? suggestedToAmount
          : undefined;

    const historicalUsdRate =
      editingTransaction && editingTransaction.currency === txCurrency && editingTransaction.exchangeRateToUsd
        ? editingTransaction.exchangeRateToUsd
        : usdRates[txCurrency] ?? getCurrencyMeta(txCurrency).usdRate;

    onSave(
      {
        type,
        amount: numericAmount,
        currency: txCurrency,
        exchangeRateToUsd: historicalUsdRate,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : undefined,
        toAmount: parsedToAmt,
        categoryId: type === 'transfer' ? undefined : splitMode ? splits[0]?.categoryId : categoryId,
        subcategory: type === 'transfer' || splitMode ? undefined : subcategory || undefined,
        splits: type === 'expense' && splitMode ? splits.filter((s) => Number(s.amount) > 0) : undefined,
        date,
        time,
        note: note.trim(),
        tags,
        receiptDataUrl,
        recurringId: editingTransaction?.recurringId,
      },
      editingTransaction?.id
    );
    onClose();
  };

  if (!open) return null;

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const suggestedCatObj = smartSuggestion ? categories.find((c) => c.id === smartSuggestion.categoryId) : undefined;
  const selectableAccounts = editingTransaction ? accounts : activeAccounts.length > 0 ? activeAccounts : accounts;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={editingTransaction ? 'Edit transaction' : 'Quick add transaction'}
    >
      <button type="button" onClick={onClose} aria-label="Close overlay" className="absolute inset-0 cursor-default" />

      <div className="relative z-10 w-full md:max-w-lg max-h-[94vh] flex flex-col bg-[var(--color-surface)] rounded-t-3xl md:rounded-2xl border-t md:border border-[var(--color-border)] shadow-[var(--shadow-elevated)] animate-sheet-up overflow-hidden">
        <div className="md:hidden pt-2.5 pb-1 flex justify-center">
          <span className="w-10 h-1 rounded-full bg-[var(--color-border)]" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-4 pt-2 pb-3 flex items-center gap-2 border-b border-[var(--color-border)]/70">
          <div className="flex-1 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]/60">
            {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => {
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeChange(t)}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                    active
                      ? t === 'expense'
                        ? 'bg-[var(--color-expense-soft)] tally-text-expense shadow-sm'
                        : t === 'income'
                          ? 'bg-[var(--color-income-soft)] tally-text-income shadow-sm'
                          : 'bg-[var(--color-transfer-soft)] tally-text-transfer shadow-sm'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
          {editingTransaction && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(editingTransaction.id);
                onClose();
              }}
              aria-label="Delete transaction"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[var(--color-expense-text)] hover:bg-[var(--color-expense-soft)]"
            >
              <Trash2 className="w-[18px] h-[18px]" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick add"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[var(--color-text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-4 pt-3 pb-2 space-y-3">
          {/* Amount + Currency selector */}
          <div className="text-center py-0.5">
            <div className="inline-flex items-center gap-2 flex-wrap justify-center">
              <label htmlFor="qa-currency" className="sr-only">Transaction currency</label>
              <select
                id="qa-currency"
                value={txCurrency}
                onChange={(e) => setTxCurrency(e.target.value)}
                className="min-h-[34px] px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text)]"
              >
                {currencyChoices.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
              <span
                data-testid="quick-add-amount"
                className={`text-4xl font-bold font-mono tabular-nums tracking-tight ${
                  type === 'expense'
                    ? 'text-[var(--color-text)]'
                    : type === 'income'
                      ? 'tally-text-income'
                      : 'tally-text-transfer'
                }`}
              >
                {amountStr}
              </span>
            </div>

            {convertedPreview !== null && (
              <p className="mt-1 text-xs font-mono text-[var(--color-text-secondary)] tabular-nums">
                ≈ {formatMoney(convertedPreview, displayCurrency)} in {displayCurrency}
              </p>
            )}

            {!editingTransaction && recentAmounts.length > 0 && (
              <div className="mt-2 flex items-center justify-center gap-1.5 flex-wrap">
                {recentAmounts.slice(0, 4).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setAmountStr(String(val));
                      setError('');
                    }}
                    className="px-2.5 min-h-[30px] rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)]/70 text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]/40 hover:bg-[var(--color-primary-soft)]/50 hover:text-[var(--color-primary-text)] tabular-nums"
                  >
                    {formatMoney(val, txCurrency)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="text-center text-xs font-medium text-[var(--color-danger-text)]" role="alert">
              {error}
            </p>
          )}

          {/* Category / Split / Transfer */}
          {type !== 'transfer' ? (
            splitMode ? (
              <div className="space-y-2 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-primary-soft)]/25 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--color-text)] inline-flex items-center gap-1.5">
                    <SplitSquareHorizontal className="w-3.5 h-3.5 tally-text-primary" />
                    Split across categories
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSplitMode(false);
                      setSplits([]);
                    }}
                    className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
                  >
                    Single category
                  </button>
                </div>
                {splits.map((sp) => (
                  <div key={sp.id} className="flex items-center gap-2">
                    <select
                      aria-label="Split category"
                      value={sp.categoryId}
                      onChange={(e) =>
                        setSplits((prev) =>
                          prev.map((x) => (x.id === sp.id ? { ...x, categoryId: e.target.value } : x))
                        )
                      }
                      className="flex-1 min-h-[38px] px-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs"
                    >
                      {activeCategories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      aria-label="Split amount"
                      value={sp.amount || ''}
                      onChange={(e) =>
                        setSplits((prev) =>
                          prev.map((x) =>
                            x.id === sp.id ? { ...x, amount: Number.parseFloat(e.target.value) || 0 } : x
                          )
                        )
                      }
                      className="w-24 min-h-[38px] px-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs font-mono tabular-nums text-right"
                    />
                    {splits.length > 2 && (
                      <button
                        type="button"
                        aria-label="Remove split row"
                        onClick={() => setSplits((prev) => prev.filter((x) => x.id !== sp.id))}
                        className="text-[var(--color-expense-text)] min-w-[28px] min-h-[32px] inline-flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setSplits((prev) => [
                        ...prev,
                        { id: `sp_${Date.now()}`, categoryId: activeCategories[0]?.id ?? '', amount: Math.max(0, Number(splitRemaining.toFixed(2))) },
                      ])
                    }
                    className="inline-flex items-center gap-1 font-semibold tally-text-primary"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add split
                  </button>
                  <span className={`font-mono tabular-nums font-medium ${Math.abs(splitRemaining) <= 0.02 ? 'tally-text-income' : 'text-[var(--color-warning-text)]'}`}>
                    Remaining: {formatMoney(splitRemaining, txCurrency)}
                  </span>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                    Category
                  </span>
                  <div className="flex items-center gap-2">
                    {suggestedCatObj && smartSuggestion && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium tally-text-primary truncate max-w-[180px]">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        “{smartSuggestion.keyword}” → {suggestedCatObj.name}
                      </span>
                    )}
                    {type === 'expense' && (
                      <button
                        type="button"
                        onClick={enableSplit}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold tally-text-primary hover:underline whitespace-nowrap"
                      >
                        <SplitSquareHorizontal className="w-3 h-3" />
                        Split
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5 max-h-[136px] overflow-y-auto pr-0.5">
                  {activeCategories.map((cat) => {
                    const active = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategoryId(cat.id);
                          setSubcategory('');
                          setManualCategoryPicked(true);
                          setError('');
                        }}
                        className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 min-h-[60px] justify-center transition-colors ${
                          active
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/50'
                            : 'border-transparent bg-[var(--color-bg)] hover:border-[var(--color-border)]'
                        }`}
                      >
                        <CategoryIcon icon={cat.icon} color={cat.color} size="sm" />
                        <span className="text-[11px] font-medium text-[var(--color-text)] leading-tight text-center line-clamp-1">
                          {cat.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="qa-from-acc" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  From account
                </label>
                <select
                  id="qa-from-acc"
                  value={accountId}
                  onChange={(e) => handleAccountChange(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs font-medium"
                >
                  {selectableAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="qa-to-acc" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  To account
                </label>
                <select
                  id="qa-to-acc"
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs font-medium"
                >
                  {selectableAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </select>
              </div>
              {isCrossCurrencyTransfer && toAcc && (
                <div className="col-span-2">
                  <label htmlFor="qa-to-amt" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    Received in {toAcc.currency} (suggested: {suggestedToAmount})
                  </label>
                  <input
                    id="qa-to-amt"
                    type="number"
                    inputMode="decimal"
                    value={toAmountStr}
                    onChange={(e) => setToAmountStr(e.target.value)}
                    placeholder={String(suggestedToAmount)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm font-mono tabular-nums"
                  />
                </div>
              )}
            </div>
          )}

          {/* Details: description and optional extras, right after the category */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2.5 space-y-2.5" data-testid="qa-details">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="qa-note" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text)]">
                <PencilLine className="w-4 h-4 tally-text-primary" />
                {type === 'income' ? 'Income details' : type === 'transfer' ? 'Transfer details' : 'Expense details'}
              </label>
              <span className="text-[10px] text-[var(--color-text-secondary)]">Optional</span>
            </div>
            <textarea
              id="qa-note"
              rows={2}
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                type === 'income'
                  ? 'Description, e.g. December salary, payment from client'
                  : type === 'transfer'
                    ? 'Description, e.g. moved to savings'
                    : 'Description, e.g. lunch with team at KFC'
              }
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-sm leading-snug resize-none placeholder:text-[var(--color-text-secondary)]"
              data-testid="qa-note"
            />

            {noteSuggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="Recent descriptions">
                {noteSuggestions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setNote(n)}
                    className="max-w-full truncate min-h-[28px] px-2.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[11px] text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}

            {type !== 'transfer' && !splitMode && selectedCategory && selectedCategory.subcategories.length > 0 && (
              <div>
                <p className="text-[11px] font-medium text-[var(--color-text-secondary)] mb-1">Type (optional)</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCategory.subcategories.map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      aria-pressed={subcategory === sub}
                      onClick={() => setSubcategory(subcategory === sub ? '' : sub)}
                      className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                        subcategory === sub
                          ? 'tally-btn-primary'
                          : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label="Tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Tags, e.g. work, family"
                className="flex-1 min-w-[150px] min-h-[38px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-xs"
              />
              <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleReceiptPick} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-[38px] px-3 rounded-xl border border-dashed border-[var(--color-border)] text-xs font-medium text-[var(--color-text)] inline-flex items-center gap-1.5 hover:border-[var(--color-primary)]/50"
              >
                <Camera className="w-4 h-4" />
                {receiptDataUrl ? 'Replace receipt' : 'Receipt photo'}
              </button>
              {receiptDataUrl && (
                <div className="flex items-center gap-2">
                  <img src={receiptDataUrl} alt="Receipt preview" className="w-9 h-9 rounded-lg object-cover border border-[var(--color-border)]" />
                  <button type="button" onClick={() => setReceiptDataUrl(undefined)} className="text-xs text-[var(--color-expense-text)] hover:underline">
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Date: always visible, with quick picks */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="qa-date" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text)]">
                <CalendarDays className="w-4 h-4 tally-text-primary" />
                Date
              </label>
              <div className="flex gap-1.5">
                {[
                  { label: 'Today', value: todayISO() },
                  { label: 'Yesterday', value: shiftISODate(todayISO(), -1) },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setDate(opt.value)}
                    aria-pressed={date === opt.value}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      date === opt.value
                        ? 'tally-btn-primary'
                        : 'border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="qa-date"
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="mt-2 w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-sm font-medium"
              data-testid="qa-date"
            />
          </div>

          {/* Account */}
          <div className="grid grid-cols-1 gap-2">
            {type !== 'transfer' && (
              <div>
                <label htmlFor="qa-account" className="sr-only">Account</label>
                <select
                  id="qa-account"
                  value={accountId}
                  onChange={(e) => handleAccountChange(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs font-medium"
                >
                  {selectableAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </select>
                {onAddAccount &&
                  (addingAccount ? (
                    <div className="mt-2">
                      <AddAccountInline
                        defaultCountry={defaultCountry}
                        defaultCurrency={txCurrency}
                        onCancel={() => setAddingAccount(false)}
                        onAdd={(acc) => {
                          const id = onAddAccount(acc);
                          setAddingAccount(false);
                          setAccountId(id);
                          if (!editingTransaction) setTxCurrency(acc.currency);
                        }}
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingAccount(true)}
                      data-testid="add-account-open"
                      className="mt-2 w-full min-h-[38px] px-3 rounded-xl border border-dashed border-[var(--color-primary)]/50 tally-text-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[var(--color-primary-soft)]/40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add new bank or cash
                    </button>
                  ))}
              </div>
            )}
          </div>

        </div>

        {/* Keypad */}
        <div className="px-4 pt-2 pb-safe pb-3.5 bg-[var(--color-bg)] border-t border-[var(--color-border)]">
          <div className="grid grid-cols-4 gap-1.5">
            {['7', '8', '9'].map((k) => (
              <button key={k} type="button" onClick={() => pressKey(k)} className="h-11 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-lg font-semibold font-mono active:scale-[0.97] tabular-nums">{k}</button>
            ))}
            <button type="button" onClick={() => pressKey('back')} aria-label="Backspace digit" className="h-11 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)]/70 text-[var(--color-text)] flex items-center justify-center active:scale-[0.97]">
              <Delete className="w-5 h-5" />
            </button>
            {['4', '5', '6'].map((k) => (
              <button key={k} type="button" onClick={() => pressKey(k)} className="h-11 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-lg font-semibold font-mono active:scale-[0.97] tabular-nums">{k}</button>
            ))}
            <button type="button" onClick={() => pressKey('clear')} aria-label="Clear amount" className="h-11 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)]/70 text-[var(--color-text)] text-xs font-semibold active:scale-[0.97]">Clear</button>
            {['1', '2', '3'].map((k) => (
              <button key={k} type="button" onClick={() => pressKey(k)} className="h-11 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-lg font-semibold font-mono active:scale-[0.97] tabular-nums">{k}</button>
            ))}
            <button
              type="button"
              onClick={handleSubmit}
              className="row-span-2 rounded-xl tally-btn-primary tally-press text-sm font-semibold flex items-center justify-center shadow-sm"
            >
              {editingTransaction ? 'Update' : 'Save'}
            </button>
            <button type="button" onClick={() => pressKey('0')} className="col-span-2 h-11 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-lg font-semibold font-mono active:scale-[0.97] tabular-nums">0</button>
            <button type="button" onClick={() => pressKey('.')} className="h-11 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-xl font-semibold font-mono active:scale-[0.97]">.</button>
          </div>
        </div>
      </div>
    </div>
  );
}
