import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type { AppData, Budget, SavingsGoal } from '../types';
import { formatMoney, getCurrencyMeta } from '../data/currencies';
import { CATEGORY_COLORS } from '../data/icons';
import {
  computeBudgetStatuses,
  computeGoalPlan,
  currentMonthKey,
  formatMonthLabel,
  shiftMonth,
  todayISO,
} from '../utils/finance';
import { AmountPair } from './AmountPair';
import { CategoryIcon } from './CategoryIcon';

interface BudgetsViewProps {
  data: AppData;
  onSaveBudget: (budget: Budget) => void;
  onDeleteBudget: (id: string) => void;
  onSaveGoal: (goal: SavingsGoal) => void;
  onDeleteGoal: (id: string) => void;
  onContributeGoal: (goalId: string, amount: number) => void;
}

export function BudgetsView({
  data,
  onSaveBudget,
  onDeleteBudget,
  onSaveGoal,
  onDeleteGoal,
  onContributeGoal,
}: BudgetsViewProps) {
  const { budgets, categories, transactions, accounts, goals, settings } = data;
  const cur = settings.displayCurrency || settings.defaultCurrency;
  const usdRates = settings.usdRates;
  const overrides = settings.manualRateOverrides;
  const enabledCurrencies = settings.enabledCurrencies?.length ? settings.enabledCurrencies : [cur];

  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [subTab, setSubTab] = useState<'budgets' | 'goals'>('budgets');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modals
  const [editingBudget, setEditingBudget] = useState<Partial<Budget> | null>(null);
  const [goalModal, setGoalModal] = useState<Partial<SavingsGoal> | null>(null);
  const [contributeId, setContributeId] = useState<string | null>(null);
  const [contributeAmt, setContributeAmt] = useState('');

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const expenseCats = useMemo(() => categories.filter((c) => c.kind === 'expense'), [categories]);

  const statuses = useMemo(
    () =>
      computeBudgetStatuses(
        monthKey,
        budgets,
        transactions,
        accounts,
        cur,
        usdRates,
        overrides
      ),
    [monthKey, budgets, transactions, accounts, cur, usdRates, overrides]
  );

  const q = searchQuery.trim().toLowerCase();
  const overallStatus = statuses.find((s) => s.budget.categoryId === 'overall');
  const categoryStatuses = useMemo(
    () =>
      statuses
        .filter((s) => s.budget.categoryId !== 'overall')
        .filter((s) => {
          if (!q) return true;
          const catName = catMap.get(s.budget.categoryId)?.name ?? '';
          return catName.toLowerCase().includes(q);
        }),
    [statuses, q, catMap]
  );

  const filteredGoals = useMemo(
    () =>
      goals.filter((g) => {
        if (q && !g.name.toLowerCase().includes(q) && !(g.currency ?? cur).toLowerCase().includes(q)) return false;
        if (dateFrom && g.deadline < dateFrom) return false;
        if (dateTo && g.deadline > dateTo) return false;
        return true;
      }),
    [goals, q, dateFrom, dateTo, cur]
  );

  const overCount = statuses.filter((s) => s.state === 'over').length;
  const warnCount = statuses.filter((s) => s.state === 'warning').length;

  const submitBudget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBudget?.categoryId) return;
    const amt = Number(editingBudget.amount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    onSaveBudget({
      id: editingBudget.id ?? `bud_${Date.now()}`,
      categoryId: editingBudget.categoryId,
      amount: amt,
      rollover: Boolean(editingBudget.rollover),
    });
    setEditingBudget(null);
  };

  const submitGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalModal?.name?.trim()) return;
    const target = Number(goalModal.targetAmount);
    const current = Number(goalModal.currentAmount ?? 0);
    if (!Number.isFinite(target) || target <= 0) return;
    const defaultDeadline = shiftMonth(currentMonthKey(), 6) + '-01';
    onSaveGoal({
      id: goalModal.id ?? `goal_${Date.now()}`,
      name: goalModal.name.trim(),
      targetAmount: target,
      currentAmount: Number.isFinite(current) ? Math.max(0, current) : 0,
      currency: goalModal.currency || cur,
      deadline: goalModal.deadline || defaultDeadline,
      color: goalModal.color || CATEGORY_COLORS[0],
      icon: goalModal.icon || 'target',
    });
    setGoalModal(null);
  };

  const contributingGoal = contributeId ? goals.find((g) => g.id === contributeId) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Budgets &amp; Goals
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {subTab === 'budgets' ? formatMonthLabel(monthKey) : `${goals.length} active savings goals`} · {cur}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('budgets')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'budgets'
                ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Budgets
          </button>
          <button
            type="button"
            onClick={() => setSubTab('goals')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'goals'
                ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Savings goals
          </button>
        </div>
      </div>

      {/* Search & date range filter bar */}
      <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={subTab === 'budgets' ? 'Search budget categories...' : 'Search savings goals...'}
            aria-label={subTab === 'budgets' ? 'Search budgets' : 'Search goals'}
            className="w-full min-h-[42px] ps-9 pe-3 rounded-xl bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
          />
        </div>
        {subTab === 'goals' ? (
          <div className="grid grid-cols-2 gap-2 sm:w-auto">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Deadline from"
              className="min-h-[42px] px-2.5 rounded-xl bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-xs font-mono"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Deadline to"
              className="min-h-[42px] px-2.5 rounded-xl bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-xs font-mono"
            />
          </div>
        ) : (
          <input
            type="month"
            value={monthKey}
            onChange={(e) => e.target.value && setMonthKey(e.target.value)}
            aria-label="Filter budget month"
            className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-xs font-mono"
          />
        )}
      </div>

      {subTab === 'budgets' ? (
        <div className="space-y-4">
          {/* Month selector & add button */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-1">
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonth(m, -1))}
                className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Prev
              </button>
              <span className="px-2 text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                {formatMonthLabel(monthKey)}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonth(m, 1))}
                className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Next
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const unbudgeted = expenseCats.find(
                  (c) => !budgets.some((b) => b.categoryId === c.id)
                );
                setEditingBudget({
                  categoryId: overallStatus ? unbudgeted?.id ?? expenseCats[0]?.id : 'overall',
                  amount: 0,
                  rollover: false,
                });
              }}
              className="min-h-[40px] px-4 rounded-xl tally-btn-primary text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Set budget
            </button>
          </div>

          {/* Gentle alert strip */}
          {(overCount > 0 || warnCount > 0) && (
            <div className="px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
              <span>
                {overCount > 0 && `${overCount} ${overCount === 1 ? 'budget is' : 'budgets are'} slightly over for the month. `}
                {warnCount > 0 && `${warnCount} ${warnCount === 1 ? 'category is' : 'categories are'} above 80%. `}
                No guilt — adjust limits anytime if your plans changed.
              </span>
            </div>
          )}

          {/* Overall monthly budget card */}
          {overallStatus && !q && (
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Overall monthly budget
                    {overallStatus.rolloverDelta > 0 && (
                      <> · includes {formatMoney(overallStatus.rolloverDelta, cur)} rollover</>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                    <span className="text-3xl font-bold font-display tabular-nums text-slate-900 dark:text-white">
                      {formatMoney(overallStatus.remaining, cur)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {overallStatus.remaining >= 0 ? 'left of' : 'over'} {formatMoney(overallStatus.limit, cur)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingBudget(overallStatus.budget)}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Edit
                </button>
              </div>
              <div className="mt-4 h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, overallStatus.percent)}%`,
                    backgroundColor:
                      overallStatus.state === 'over'
                        ? 'var(--color-danger)'
                        : overallStatus.state === 'warning'
                          ? 'var(--color-warning)'
                          : 'var(--color-primary)',
                  }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>Spent {formatMoney(overallStatus.spent, cur)}</span>
                <span
                  className={
                    overallStatus.state === 'over'
                      ? 'text-rose-700 dark:text-rose-400 font-semibold'
                      : overallStatus.state === 'warning'
                        ? 'text-amber-700 dark:text-amber-400 font-semibold'
                        : ''
                  }
                >
                  {overallStatus.percent}%
                  {overallStatus.state === 'over'
                    ? ' · Over budget'
                    : overallStatus.state === 'warning'
                      ? ' · 80% warning'
                      : ' · On track'}
                </span>
              </div>
            </div>
          )}

          {/* Category budgets */}
          {categoryStatuses.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-10 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {q ? 'No matching category budgets' : 'No category budgets yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add limits for Food, Groceries, or Shopping to get calm 80% alerts.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categoryStatuses.map((st) => {
                const cat = catMap.get(st.budget.categoryId);
                return (
                  <button
                    key={st.budget.id}
                    type="button"
                    onClick={() => setEditingBudget(st.budget)}
                    className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 hover:border-teal-600/40 p-4 text-start transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CategoryIcon icon={cat?.icon ?? 'tag'} color={cat?.color ?? '#64748B'} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {cat?.name ?? 'Category'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            {st.budget.rollover && (
                              <span className="inline-flex items-center gap-0.5">
                                <RefreshCw className="w-3 h-3" /> Rollover
                              </span>
                            )}
                            {st.rolloverDelta > 0 && (
                              <span className="tabular-nums">+{formatMoney(st.rolloverDelta, cur)} carried</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <div
                          className={`text-sm font-bold font-mono tabular-nums ${
                            st.state === 'over'
                              ? 'text-rose-700 dark:text-rose-400'
                              : st.state === 'warning'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {formatMoney(Math.abs(st.remaining), cur)}{' '}
                          <span className="text-[11px] font-sans font-normal text-slate-500 dark:text-slate-400">
                            {st.remaining >= 0 ? 'left' : 'over'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, st.percent)}%`,
                          backgroundColor:
                            st.state === 'over'
                              ? 'var(--color-danger)'
                              : st.state === 'warning'
                                ? 'var(--color-warning)'
                                : 'var(--color-primary)',
                        }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">
                        {formatMoney(st.spent, cur)} / {formatMoney(st.limit, cur)}
                      </span>
                      <span
                        className={`font-medium ${
                          st.state === 'over'
                            ? 'text-rose-700 dark:text-rose-400'
                            : st.state === 'warning'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-teal-700 dark:text-teal-400'
                        }`}
                      >
                        {st.state === 'over'
                          ? `${st.percent}% · Over`
                          : st.state === 'warning'
                            ? `${st.percent}% · 80% warning`
                            : `${st.percent}% · On track`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setGoalModal({
                  name: '',
                  targetAmount: 0,
                  currentAmount: 0,
                  currency: cur,
                  deadline: shiftMonth(currentMonthKey(), 6) + '-01',
                  color: CATEGORY_COLORS[0],
                  icon: 'target',
                })
              }
              className="min-h-[40px] px-4 rounded-xl tally-btn-primary text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              New goal
            </button>
          </div>

          {filteredGoals.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-10 text-center">
              <Target className="w-9 h-9 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {q || dateFrom || dateTo ? 'No matching savings goals' : 'No savings goals yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Set a target and deadline to see exactly how much to set aside each month.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredGoals.map((g) => {
                const gCur = g.currency ?? cur;
                const plan = computeGoalPlan(g, todayISO());
                return (
                  <div
                    key={g.id}
                    className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CategoryIcon icon={g.icon} color={g.color} size="sm" />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {g.name}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              Target: {g.deadline} · {gCur}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGoalModal(g)}
                          className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white min-h-[32px] px-2"
                        >
                          Edit
                        </button>
                      </div>

                      <div className="mt-4 flex items-baseline justify-between gap-2 flex-wrap">
                        <AmountPair
                          amount={g.currentAmount}
                          currency={gCur}
                          displayCurrency={cur}
                          usdRates={usdRates}
                          manualOverrides={overrides}
                          className="items-start text-xl font-bold text-slate-900 dark:text-white"
                        />
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          of {formatMoney(g.targetAmount, gCur)}
                        </span>
                      </div>

                      <div className="mt-2 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${plan.percent}%`, backgroundColor: g.color }}
                        />
                      </div>

                      <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        {plan.isComplete ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                            Goal reached — well done!
                          </>
                        ) : (
                          <span>
                            Save{' '}
                            <strong className="font-mono tabular-nums">
                              {formatMoney(plan.monthlyNeeded, gCur)}/mo
                            </strong>{' '}
                            for {plan.monthsLeft} {plan.monthsLeft === 1 ? 'month' : 'months'} to reach it.
                          </span>
                        )}
                      </p>
                    </div>

                    {!plan.isComplete && (
                      <button
                        type="button"
                        onClick={() => {
                          setContributeId(g.id);
                          setContributeAmt(String(Math.round(plan.monthlyNeeded) || 100));
                        }}
                        className="w-full min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 hover:text-teal-800 dark:hover:bg-teal-500/15 dark:hover:text-teal-300 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
                      >
                        Add contribution
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Budget Modal */}
      {editingBudget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Edit budget">
          <form onSubmit={submitBudget} className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {editingBudget.id ? 'Edit budget' : 'New monthly budget'}
              </h2>
              <button type="button" onClick={() => setEditingBudget(null)} aria-label="Close" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label htmlFor="bud-cat" className="block text-xs font-medium text-slate-500 mb-1">Scope / Category</label>
              <select
                id="bud-cat"
                value={editingBudget.categoryId ?? 'overall'}
                onChange={(e) => setEditingBudget((b) => ({ ...b, categoryId: e.target.value }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-sm"
              >
                <option value="overall">Overall monthly budget</option>
                {expenseCats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bud-amt" className="block text-xs font-medium text-slate-500 mb-1">Monthly limit ({cur})</label>
              <input
                id="bud-amt"
                type="number"
                min="1"
                step="any"
                required
                value={editingBudget.amount || ''}
                onChange={(e) => setEditingBudget((b) => ({ ...b, amount: Number(e.target.value) }))}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-lg font-mono font-semibold tabular-nums"
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editingBudget.rollover)}
                onChange={(e) => setEditingBudget((b) => ({ ...b, rollover: e.target.checked }))}
                className="w-4 h-4 accent-teal-700"
              />
              Roll over unspent amount to next month
            </label>
            <div className="flex items-center gap-2 pt-1">
              {editingBudget.id && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteBudget(editingBudget.id!);
                    setEditingBudget(null);
                  }}
                  className="min-h-[44px] px-3 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 inline-flex items-center justify-center"
                  aria-label="Delete budget"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button type="submit" className="flex-1 min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold">
                Save budget
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Savings Goal Modal */}
      {goalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Edit savings goal">
          <form onSubmit={submitGoal} className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 p-5 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {goalModal.id ? 'Edit savings goal' : 'New savings goal'}
              </h2>
              <button type="button" onClick={() => setGoalModal(null)} aria-label="Close" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label htmlFor="goal-name" className="block text-xs font-medium text-slate-500 mb-1">Goal name</label>
              <input
                id="goal-name"
                type="text"
                required
                value={goalModal.name ?? ''}
                onChange={(e) => setGoalModal((g) => ({ ...g, name: e.target.value }))}
                placeholder="e.g. Emergency fund, New phone"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label htmlFor="goal-target" className="block text-xs font-medium text-slate-500 mb-1">Target</label>
                <input
                  id="goal-target"
                  type="number"
                  min="1"
                  required
                  value={goalModal.targetAmount || ''}
                  onChange={(e) => setGoalModal((g) => ({ ...g, targetAmount: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="goal-cur" className="block text-xs font-medium text-slate-500 mb-1">Currency</label>
                <select
                  id="goal-cur"
                  value={goalModal.currency ?? cur}
                  onChange={(e) => setGoalModal((g) => ({ ...g, currency: e.target.value }))}
                  className="w-full min-h-[44px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-semibold"
                >
                  {enabledCurrencies.map((code) => (
                    <option key={code} value={code}>
                      {getCurrencyMeta(code).flag} {code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="goal-current" className="block text-xs font-medium text-slate-500 mb-1">Saved so far</label>
                <input
                  id="goal-current"
                  type="number"
                  min="0"
                  value={goalModal.currentAmount ?? 0}
                  onChange={(e) => setGoalModal((g) => ({ ...g, currentAmount: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="goal-date" className="block text-xs font-medium text-slate-500 mb-1">Deadline</label>
                <input
                  id="goal-date"
                  type="date"
                  required
                  value={goalModal.deadline ?? ''}
                  onChange={(e) => setGoalModal((g) => ({ ...g, deadline: e.target.value }))}
                  className="w-full min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.slice(0, 7).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setGoalModal((g) => ({ ...g, color: col }))}
                  aria-label={`Color ${col}`}
                  className={`w-7 h-7 rounded-full border-2 ${goalModal.color === col ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              {goalModal.id && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteGoal(goalModal.id!);
                    setGoalModal(null);
                  }}
                  aria-label="Delete goal"
                  className="min-h-[44px] px-3 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 inline-flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button type="submit" className="flex-1 min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold">
                Save goal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Contribution Modal */}
      {contributeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Add goal contribution">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = Number.parseFloat(contributeAmt);
              if (Number.isFinite(val) && val > 0) {
                onContributeGoal(contributeId, val);
              }
              setContributeId(null);
            }}
            className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xl"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Add contribution</h2>
            <div>
              <label htmlFor="contrib-amt" className="block text-xs font-medium text-slate-500 mb-1">
                Amount ({contributingGoal?.currency ?? cur})
              </label>
              <input
                id="contrib-amt"
                type="number"
                min="1"
                step="any"
                required
                value={contributeAmt}
                onChange={(e) => setContributeAmt(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-lg font-mono font-semibold tabular-nums"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setContributeId(null)} className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium">
                Cancel
              </button>
              <button type="submit" className="flex-1 min-h-[44px] rounded-xl bg-teal-700 text-white text-sm font-semibold">
                Add
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
