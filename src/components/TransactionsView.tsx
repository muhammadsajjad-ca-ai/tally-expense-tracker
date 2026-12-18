import { useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Filter,
  Image as ImageIcon,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { AppData, Transaction, TransactionType } from '../types';
import { t } from '../utils/i18n';
import { AmountPair } from './AmountPair';
import { CategoryIcon } from './CategoryIcon';

interface TransactionsViewProps {
  data: AppData;
  onQuickAdd: (type: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onBulkDelete: (ids: string[]) => void;
  onBulkRecategorize: (ids: string[], categoryId: string) => void;
}

type SortKey = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

const ROW_HEIGHT = 72;
const OVERSCAN = 6;
const VIEWPORT_HEIGHT = 560;

export function TransactionsView({
  data,
  onQuickAdd,
  onEditTransaction,
  onBulkDelete,
  onBulkRecategorize,
}: TransactionsViewProps) {
  const { transactions, accounts, categories, settings } = data;
  const lang = settings.language;
  const cur = settings.displayCurrency || settings.defaultCurrency;
  const usdRates = settings.usdRates;
  const overrides = settings.manualRateOverrides;

  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('date-desc');

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategory, setBulkCategory] = useState('');
  const [previewReceipt, setPreviewReceipt] = useState<string | null>(null);

  // Touch swipe-to-delete state
  const [swipedId, setSwipedId] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);

  const [scrollTop, setScrollTop] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) for (const tg of tx.tags) set.add(tg);
    return Array.from(set).sort();
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minVal = minAmount ? Number.parseFloat(minAmount) : null;
    const maxVal = maxAmount ? Number.parseFloat(maxAmount) : null;

    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all') {
        const matchesSplit = tx.splits?.some((s) => s.categoryId === categoryFilter);
        if (tx.categoryId !== categoryFilter && !matchesSplit) return false;
      }
      if (accountFilter !== 'all' && tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) return false;
      if (tagFilter && !tx.tags.includes(tagFilter)) return false;
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      if (minVal !== null && Number.isFinite(minVal) && tx.amount < minVal) return false;
      if (maxVal !== null && Number.isFinite(maxVal) && tx.amount > maxVal) return false;
      if (q) {
        const cat = tx.categoryId ? catMap.get(tx.categoryId)?.name ?? '' : '';
        const splitNames = tx.splits?.map((s) => catMap.get(s.categoryId)?.name ?? '').join(' ') ?? '';
        const acc = accMap.get(tx.accountId)?.name ?? '';
        const hay = `${tx.note} ${cat} ${splitNames} ${tx.subcategory ?? ''} ${acc} ${tx.tags.join(' ')} ${tx.amount} ${tx.currency ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'date-desc') return (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')) || b.createdAt - a.createdAt;
      if (sortBy === 'date-asc') return (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')) || a.createdAt - b.createdAt;
      if (sortBy === 'amount-desc') return b.amount - a.amount;
      return a.amount - b.amount;
    });

    return list;
  }, [transactions, query, typeFilter, categoryFilter, accountFilter, tagFilter, dateFrom, dateTo, minAmount, maxAmount, sortBy, catMap, accMap]);

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (accountFilter !== 'all' ? 1 : 0) +
    (tagFilter ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (minAmount ? 1 : 0) +
    (maxAmount ? 1 : 0);

  const resetFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setAccountFilter('all');
    setTagFilter('');
    setDateFrom('');
    setDateTo('');
    setMinAmount('');
    setMaxAmount('');
  };

  // Virtualization window math
  const totalHeight = filtered.length * ROW_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(VIEWPORT_HEIGHT / ROW_HEIGHT) + OVERSCAN * 2;
  const endIndex = Math.min(filtered.length, startIndex + visibleCount);
  const visibleRows = filtered.slice(startIndex, endIndex);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return;
    onBulkDelete(Array.from(selectedIds));
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  const handleBulkRecat = () => {
    if (selectedIds.size === 0 || !bulkCategory) return;
    onBulkRecategorize(Array.from(selectedIds), bulkCategory);
    setSelectedIds(new Set());
    setBulkCategory('');
    setSelectMode(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t(lang, 'transactions')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {filtered.length} of {transactions.length} entries · Swipe left on mobile or Select to delete
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectMode((v) => !v);
              setSelectedIds(new Set());
              setSwipedId(null);
            }}
            className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              selectMode
                ? 'border-teal-700 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-500/15 dark:text-teal-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            {selectMode ? 'Cancel select' : 'Select'}
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd('expense')}
            className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-3 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <label htmlFor="tx-search" className="sr-only">Search transactions</label>
            <input
              id="tx-search"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setScrollTop(0);
                if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
              }}
              placeholder="Search note, category, account, tag, currency..."
              className="w-full min-h-[44px] ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showFilters || activeFilterCount > 0
                  ? 'border-teal-700 bg-teal-50/70 text-teal-800 dark:border-teal-500 dark:bg-teal-500/15 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>

            <label htmlFor="tx-sort" className="sr-only">Sort transactions</label>
            <select
              id="tx-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-medium text-slate-700 dark:text-slate-200 flex-1 sm:flex-none"
            >
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="amount-desc">Highest amount</option>
              <option value="amount-asc">Lowest amount</option>
            </select>
          </div>
        </div>

        {/* Always-accessible compact date range bar */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="tx-quick-from" className="sr-only">From date</label>
            <input
              id="tx-quick-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono"
            />
          </div>
          <div>
            <label htmlFor="tx-quick-to" className="sr-only">To date</label>
            <input
              id="tx-quick-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono"
            />
          </div>
        </div>

        {showFilters && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div>
              <label htmlFor="flt-type" className="block text-[11px] font-medium text-slate-500 mb-1">Type</label>
              <select
                id="flt-type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
              >
                <option value="all">All types</option>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
                <option value="transfer">Transfer</option>
              </select>
            </div>
            <div>
              <label htmlFor="flt-cat" className="block text-[11px] font-medium text-slate-500 mb-1">Category</label>
              <select
                id="flt-cat"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
              >
                <option value="all">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="flt-acc" className="block text-[11px] font-medium text-slate-500 mb-1">Account</label>
              <select
                id="flt-acc"
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
              >
                <option value="all">All accounts</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="flt-tag" className="block text-[11px] font-medium text-slate-500 mb-1">Tag</label>
              <select
                id="flt-tag"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
              >
                <option value="">Any tag</option>
                {allTags.map((tg) => (
                  <option key={tg} value={tg}>#{tg}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="flt-min" className="block text-[11px] font-medium text-slate-500 mb-1">Min amount</label>
              <input
                id="flt-min"
                type="number"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                placeholder="0"
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="flt-max" className="block text-[11px] font-medium text-slate-500 mb-1">Max amount</label>
              <input
                id="flt-max"
                type="number"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                placeholder="Any"
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono tabular-nums"
              />
            </div>
            {activeFilterCount > 0 && (
              <div className="col-span-full flex justify-end">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline min-h-[32px]"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bulk action bar */}
      {selectMode && (
        <div className="rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 text-xs font-medium">
            <span className="tabular-nums">{selectedIds.size} selected</span>
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.size === filtered.length
                    ? new Set()
                    : new Set(filtered.map((tx) => tx.id))
                )
              }
              className="underline"
            >
              {selectedIds.size === filtered.length ? 'Clear' : 'Select all filtered'}
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              aria-label="Move selected to category"
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
              className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-xs border border-slate-700 dark:border-slate-300"
            >
              <option value="">Set category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.kind})</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!bulkCategory || selectedIds.size === 0}
              onClick={handleBulkRecat}
              className="min-h-[36px] px-3 rounded-lg bg-teal-600 text-white text-xs font-semibold disabled:opacity-40"
            >
              Apply
            </button>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={handleBulkDelete}
              className="min-h-[36px] px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Virtualized Transaction List */}
      <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-white">No matching transactions</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try loosening your search or filters, or add a new entry.
            </p>
            {(activeFilterCount > 0 || query) && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div
            ref={scrollContainerRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            className="overflow-y-auto overflow-x-hidden relative"
            style={{ height: Math.min(VIEWPORT_HEIGHT, totalHeight) }}
            data-testid="virtualized-tx-list"
          >
            <div style={{ height: totalHeight, position: 'relative' }}>
              {visibleRows.map((tx, idx) => {
                const actualIndex = startIndex + idx;
                const acc = accMap.get(tx.accountId);
                const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined;
                const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
                const txCur = tx.currency ?? acc?.currency ?? cur;
                const isSelected = selectedIds.has(tx.id);
                const isSwiped = swipedId === tx.id && !selectMode;
                const splitLabel =
                  tx.splits && tx.splits.length > 0
                    ? `Split: ${tx.splits.map((s) => catMap.get(s.categoryId)?.name ?? 'Other').join(' + ')}`
                    : null;

                const title =
                  tx.note ||
                  (tx.type === 'transfer'
                    ? `Transfer to ${toAcc?.name ?? 'account'}`
                    : splitLabel ?? cat?.name ?? 'Uncategorized');
                const meta = [
                  tx.type === 'transfer'
                    ? `${acc?.name ?? ''} → ${toAcc?.name ?? ''}`
                    : `${splitLabel ?? cat?.name ?? 'Other'}${tx.subcategory && !splitLabel ? ` / ${tx.subcategory}` : ''}`,
                  acc?.name ?? '',
                  tx.date,
                  tx.tags.length > 0 ? tx.tags.map((tg) => `#${tg}`).join(' ') : '',
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <div
                    key={tx.id}
                    style={{
                      position: 'absolute',
                      top: actualIndex * ROW_HEIGHT,
                      left: 0,
                      right: 0,
                      height: ROW_HEIGHT,
                    }}
                    className="border-b border-slate-100 dark:border-slate-800/80 overflow-hidden relative"
                    onTouchStart={(e) => {
                      if (selectMode) return;
                      touchStartX.current = e.touches[0].clientX;
                    }}
                    onTouchEnd={(e) => {
                      if (selectMode || touchStartX.current === null) return;
                      const delta = touchStartX.current - e.changedTouches[0].clientX;
                      touchStartX.current = null;
                      if (delta > 56) setSwipedId(tx.id);
                      else if (delta < -30 && swipedId === tx.id) setSwipedId(null);
                    }}
                  >
                    {/* Reveal delete action under swiped row */}
                    {isSwiped && (
                      <div className="absolute inset-y-0 end-0 w-24 flex">
                        <button
                          type="button"
                          onClick={() => {
                            setSwipedId(null);
                            onBulkDelete([tx.id]);
                          }}
                          className="w-full h-full bg-rose-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                          aria-label={`Delete ${title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete
                        </button>
                      </div>
                    )}

                    <div
                      className={`h-full w-full flex items-center px-3.5 sm:px-4 gap-3 transition-transform duration-150 ${
                        isSelected
                          ? 'bg-teal-50/70 dark:bg-teal-500/10'
                          : 'bg-white dark:bg-[#161B22] hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      } ${isSwiped ? '-translate-x-24' : 'translate-x-0'}`}
                    >
                      {selectMode && (
                        <button
                          type="button"
                          onClick={() => toggleSelect(tx.id)}
                          aria-label={`Select ${title}`}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-teal-700 dark:text-teal-400"
                        >
                          {isSelected ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-400" />}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (isSwiped) {
                            setSwipedId(null);
                            return;
                          }
                          if (selectMode) toggleSelect(tx.id);
                          else onEditTransaction(tx);
                        }}
                        className="flex-1 min-w-0 flex items-center gap-3 text-start h-full"
                      >
                        {tx.type === 'transfer' ? (
                          <CategoryIcon icon="repeat" color="#475569" />
                        ) : (
                          <CategoryIcon icon={cat?.icon ?? 'tag'} color={cat?.color ?? '#64748B'} />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {meta}
                          </div>
                        </div>
                        <AmountPair
                          amount={tx.amount}
                          currency={txCur}
                          displayCurrency={cur}
                          usdRates={usdRates}
                          manualOverrides={overrides}
                          historicalFromUsdRate={tx.exchangeRateToUsd}
                          prefix={tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : '⇄ '}
                          className={`text-sm font-semibold shrink-0 ${
                            tx.type === 'income'
                              ? 'text-teal-700 dark:text-teal-400'
                              : tx.type === 'transfer'
                                ? 'text-slate-600 dark:text-slate-300'
                                : 'text-slate-900 dark:text-white'
                          }`}
                        />
                      </button>

                      {tx.receiptDataUrl && !selectMode && (
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(tx.receiptDataUrl!)}
                          aria-label={`View receipt for ${title}`}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                        >
                          <ImageIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Receipt preview modal */}
      {previewReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Receipt preview"
        >
          <div className="relative max-w-md w-full bg-white dark:bg-[#161B22] rounded-2xl p-3 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewReceipt(null)}
              aria-label="Close receipt preview"
              className="absolute top-2 end-2 min-w-[40px] min-h-[40px] rounded-full bg-slate-900/70 text-white inline-flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewReceipt}
              alt="Attached receipt"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
