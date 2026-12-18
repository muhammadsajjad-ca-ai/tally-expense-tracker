import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AppData, Budget, SavingsGoal } from '../types';
import { formatMoney } from '../data/currencies';
import { CATEGORY_COLORS } from '../data/icons';
import {
  computeBudgetStatuses,
  computeGoalPlan,
  currentMonthKey,
  formatMonthLabel,
  getBudgetVisualState,
  shiftMonth,
  todayISO,
} from '../utils/finance';
import { AmountPair } from './AmountPair';
import { CategoryIcon } from './CategoryIcon';
import { EmptyStateIllustration } from './EmptyStateIllustration';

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

  const overCount = statuses.filter((s) => s.percent > 90).length;
  const warnCount = statuses.filter((s) => s.percent >= 60 && s.percent <= 90).length;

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
  const overallVisual = overallStatus ? getBudgetVisualState(overallStatus.percent) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
            Budgets &amp; Goals
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            {subTab === 'budgets' ? formatMonthLabel(monthKey) : `${goals.length} active savings goals`} · {cur}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
          <button
            type="button"
            onClick={() => setSubTab('budgets')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'budgets'
                ? 'tally-nav-active'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
            }`}
          >
            Budgets
          </button>
          <button
            type="button"
            onClick={() => setSubTab('goals')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'goals'
                ? 'tally-nav-active'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
            }`}
          >
            Savings goals
          </button>
        </div>
      </div>

      {/* Search & date range filter bar */}
      <div className="tally-card p-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--color-text-secondary)] absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={subTab === 'budgets' ? 'Search budget categories...' : 'Search savings goals...'}
            aria-label={subTab === 'budgets' ? 'Search budgets' : 'Search goals'}
            className="w-full min-h-[42px] ps-9 pe-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs sm:text-sm text-[var(--color-text)]"
          />
        </div>
        {subTab === 'goals' ? (
          <div className="grid grid-cols-2 gap-2 sm:w-auto">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Deadline from"
              className="min-h-[42px] px-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs font-mono text-[var(--color-text)]"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Deadline to"
              className="min-h-[42px] px-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs font-mono text-[var(--color-text)]"
            />
          </div>
        ) : (
          <input
            type="month"
            value={monthKey}
            onChange={(e) => e.target.value && setMonthKey(e.target.value)}
            aria-label="Filter budget month"
            className="min-h-[42px] px-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs font-mono text-[var(--color-text)]"
          />
        )}
      </div>

      {subTab === 'budgets' ? (
        <div className="space-y-4">
          {/* Month selector & add button */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] p-1">
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonth(m, -1))}
                className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-bg)] hover:text-[var(--color-text)]"
              >
                Prev
              </button>
              <span className="px-2 text-xs font-semibold text-[var(--color-text)] tabular-nums">
                {formatMonthLabel(monthKey)}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonth(m, 1))}
                className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-bg)] hover:text-[var(--color-text)]"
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
              className="min-h-[40px] px-4 rounded-xl tally-btn-primary tally-press text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Set budget
            </button>
          </div>

          {/* Calm alert strip */}
          {(overCount > 0 || warnCount > 0) && (
            <div className="px-4 py-3 rounded-2xl bg-[var(--color-warning-soft)] border border-[var(--color-warning)]/30 flex items-start gap-2.5 text-xs text-[var(--color-warning-text)]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {overCount > 0 && `${overCount} ${overCount === 1 ? 'budget is' : 'budgets are'} above 90%. `}
                {warnCount > 0 && `${warnCount} ${warnCount === 1 ? 'category is' : 'categories are'} almost there (60–90%). `}
                No guilt — adjust limits anytime if your plans changed.
              </span>
            </div>
          )}

          {/* Overall monthly budget card */}
          {overallStatus && overallVisual && !q && (
            <div className="tally-card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-[var(--color-text-secondary)]">
                    Overall monthly budget
                    {overallStatus.rolloverDelta > 0 && (
                      <> · includes {formatMoney(overallStatus.rolloverDelta, cur)} rollover</>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                    <span className="text-3xl font-bold font-display tabular-nums text-[var(--color-text)]">
                      {formatMoney(overallStatus.remaining, cur)}
                    </span>
                    <span className="text-xs text-[var(--color-text-secondary)]">
                      {overallStatus.remaining >= 0 ? 'left of' : 'over'} {formatMoney(overallStatus.limit, cur)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingBudget(overallStatus.budget)}
                  className="min-h-[36px] px-3 rounded-xl border border-[var(--color-border)] text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-bg)]"
                >
                  Edit
                </button>
              </div>
              <div className="mt-4 h-3 rounded-full tally-bar-track overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${Math.min(100, overallStatus.percent)}%`,
                    backgroundColor: overallVisual.barColor,
                  }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs tabular-nums gap-2">
                <span className="text-[var(--color-text-secondary)]">
                  Spent {formatMoney(overallStatus.spent, cur)} ({overallStatus.percent}%)
                </span>
                <span
                  className="font-semibold px-2 py-0.5 rounded-full text-[11px]"
                  style={{
                    color: overallVisual.textColor,
                    backgroundColor: overallVisual.softBg,
                  }}
                >
                  {overallVisual.label}
                </span>
              </div>
            </div>
          )}

          {/* Category budgets */}
          {categoryStatuses.length === 0 ? (
            <div className="tally-card p-10 text-center">
              <EmptyStateIllustration kind="budgets" className="w-28 h-24 mb-2" />
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {q ? 'No matching category budgets' : 'No category budgets yet'}
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)] max-w-xs mx-auto">
                Add limits for Food, Groceries, or Shopping to get calm status indicators as you spend.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categoryStatuses.map((st) => {
                const cat = catMap.get(st.budget.categoryId);
                const visual = getBudgetVisualState(st.percent);
                return (
                  <button
                    key={st.budget.id}
                    type="button"
                    onClick={() => setEditingBudget(st.budget)}
                    className="tally-card tally-press hover:border-[var(--color-primary)]/45 p-4 text-start"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CategoryIcon icon={cat?.icon ?? 'tag'} color={cat?.color ?? '#64748B'} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--color-text)] truncate">
                            {cat?.name ?? 'Category'}
                          </div>
                          <div className="text-[11px] text-[var(--color-text-secondary)] flex items-center gap-1.5">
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
                          className="text-sm font-bold font-mono tabular-nums"
                          style={{
                            color: st.remaining < 0 ? 'var(--color-danger-text)' : 'var(--color-text)',
                          }}
                        >
                          {formatMoney(Math.abs(st.remaining), cur)}{' '}
                          <span className="text-[11px] font-sans font-normal text-[var(--color-text-secondary)]">
                            {st.remaining >= 0 ? 'left' : 'over'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 h-2.5 rounded-full tally-bar-track overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: `${Math.min(100, st.percent)}%`,
                          backgroundColor: visual.barColor,
                        }}
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] tabular-nums gap-2">
                      <span className="text-[var(--color-text-secondary)]">
                        {formatMoney(st.spent, cur)} / {formatMoney(st.limit, cur)} · {st.percent}%
                      </span>
                      <span
                        className="font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          color: visual.textColor,
                          backgroundColor: visual.softBg,
                        }}
                      >
                        {visual.label}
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
              className="min-h-[40px] px-4 rounded-xl tally-btn-primary tally-press text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              New goal
            </button>
          </div>

          {filteredGoals.length === 0 ? (
            <div className="tally-card p-10 text-center">
              <EmptyStateIllustration kind="goals" className="w-28 h-24 mb-2" />
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {q || dateFrom || dateTo ? 'No matching savings goals' : 'No savings goals yet'}
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)] max-w-xs mx-auto">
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
                    className="tally-card p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CategoryIcon icon={g.icon} color={g.color} size="sm" />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-[var(--color-text)] truncate">
                              {g.name}
                            </h3>
                            <p className="text-[11px] text-[var(--color-text-secondary)] font-mono">
                              Target: {g.deadline} · {gCur}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGoalModal(g)}
                          className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text)] min-h-[32px] px-2"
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
                          className="items-start text-xl font-bold text-[var(--color-text)]"
                        />
                        <span className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                          of {formatMoney(g.targetAmount, gCur)}
                        </span>
                      </div>

                      <div className="mt-2 h-2.5 rounded-full tally-bar-track overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500 ease-out"
                          style={{ width: `${plan.percent}%`, backgroundColor: g.color }}
                        />
                      </div>

                      <p className="mt-2.5 text-xs text-[var(--color-text-secondary)] flex items-center gap-1.5">
                        {plan.isComplete ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-[var(--color-income-text)] shrink-0" />
                            <span className="text-[var(--color-income-text)] font-medium">
                              Goal reached — well done!
                            </span>
                          </>
                        ) : (
                          <span>
                            Save{' '}
                            <strong className="font-mono tabular-nums text-[var(--color-text)]">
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
                        className="tally-press w-full min-h-[40px] rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] hover:border-[var(--color-primary)]/45 hover:bg-[var(--color-primary-soft)]/50 hover:text-[var(--color-primary-text)] text-xs font-semibold text-[var(--color-text)] transition-colors"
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Edit budget"
          onClick={() => setEditingBudget(null)}
        >
          <form
            onSubmit={submitBudget}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-5 space-y-4"
            style={{ boxShadow: 'var(--shadow-elevated)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                {editingBudget.id ? 'Edit budget' : 'New monthly budget'}
              </h2>
              <button type="button" onClick={() => setEditingBudget(null)} aria-label="Close" className="min-w-[36px] min-h-[36px] rounded-lg inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label htmlFor="bud-cat" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">Scope / Category</label>
              <select
                id="bud-cat"
                value={editingBudget.categoryId ?? 'overall'}
                onChange={(e) => setEditingBudget((b) => ({ ...b, categoryId: e.target.value }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
              >
                <option value="overall">Overall monthly budget</option>
                {expenseCats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bud-amt" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">Monthly limit ({cur})</label>
              <input
                id="bud-amt"
                type="number"
                min="1"
                step="any"
                required
                value={editingBudget.amount || ''}
                onChange={(e) => setEditingBudget((b) => ({ ...b, amount: Number(e.target.value) }))}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-lg font-mono font-semibold tabular-nums text-[var(--color-text)]"
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-[var(--color-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editingBudget.rollover)}
                onChange={(e) => setEditingBudget((b) => ({ ...b, rollover: e.target.checked }))}
                className="w-4 h-4 accent-[var(--color-primary)]"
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
                  className="min-h-[44px] px-3 rounded-xl text-[var(--color-danger-text)] hover:bg-[var(--color-danger-soft)] inline-flex items-center justify-center"
                  aria-label="Delete budget"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button type="submit" className="flex-1 min-h-[44px] rounded-xl tally-btn-primary tally-press text-sm font-semibold">
                Save budget
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Savings Goal Modal */}
      {goalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Edit savings goal"
          onClick={() => setGoalModal(null)}
        >
          <form
            onSubmit={submitGoal}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-5 space-y-3.5"
            style={{ boxShadow: 'var(--shadow-elevated)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                {goalModal.id ? 'Edit savings goal' : 'New savings goal'}
              </h2>
              <button type="button" onClick={() => setGoalModal(null)} aria-label="Close" className="min-w-[36px] min-h-[36px] rounded-lg inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label htmlFor="goal-name" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">Goal name</label>
              <input
                id="goal-name"
                type="text"
                required
                value={goalModal.name ?? ''}
                onChange={(e) => setGoalModal((g) => ({ ...g, name: e.target.value }))}
                placeholder="e.g. Emergency fund, New phone"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label htmlFor="goal-target" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">Target</label>
                <input
                  id="goal-target"
                  type="number"
                  min="1"
                  required
                  value={goalModal.targetAmount || ''}
                  onChange={(e) => setGoalModal((g) => ({ ...g, targetAmount: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm font-mono tabular-nums text-[var(--color-text)]"
                />
              </div>
              <div>
                <label htmlFor="goal-cur" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">Currency</label>
                <select
                  id="goal-cur"
                  value={goalModal.currency ?? cur}
                  onChange={(e) => setGoalModal((g) => ({ ...g, currency: e.target.value }))}
                  className="w-full min-h-[44px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text)]"
                >
                  {enabledCurrencies.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="goal-current" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">Saved so far</label>
                <input
                  id="goal-current"
                  type="number"
                  min="0"
                  value={goalModal.currentAmount ?? 0}
                  onChange={(e) => setGoalModal((g) => ({ ...g, currentAmount: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm font-mono tabular-nums text-[var(--color-text)]"
                />
              </div>
              <div>
                <label htmlFor="goal-date" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">Deadline</label>
                <input
                  id="goal-date"
                  type="date"
                  required
                  value={goalModal.deadline ?? ''}
                  onChange={(e) => setGoalModal((g) => ({ ...g, deadline: e.target.value }))}
                  className="w-full min-h-[44px] px-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-mono text-[var(--color-text)]"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.slice(0, 8).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setGoalModal((g) => ({ ...g, color: col }))}
                  aria-label={`Color ${col}`}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${goalModal.color === col ? 'border-[var(--color-text)] scale-110' : 'border-transparent'}`}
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
                  className="min-h-[44px] px-3 rounded-xl text-[var(--color-danger-text)] hover:bg-[var(--color-danger-soft)] inline-flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button type="submit" className="flex-1 min-h-[44px] rounded-xl tally-btn-primary tally-press text-sm font-semibold">
                Save goal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Contribution Modal */}
      {contributeId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Add goal contribution"
          onClick={() => setContributeId(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = Number.parseFloat(contributeAmt);
              if (Number.isFinite(val) && val > 0) {
                onContributeGoal(contributeId, val);
              }
              setContributeId(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-5 space-y-4"
            style={{ boxShadow: 'var(--shadow-elevated)' }}
          >
            <h2 className="text-base font-semibold text-[var(--color-text)]">Add contribution</h2>
            <div>
              <label htmlFor="contrib-amt" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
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
                className="w-full min-h-[48px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-lg font-mono font-semibold tabular-nums text-[var(--color-text)]"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setContributeId(null)} className="flex-1 min-h-[44px] rounded-xl border border-[var(--color-border)] text-sm font-medium text-[var(--color-text)]">
                Cancel
              </button>
              <button type="submit" className="flex-1 min-h-[44px] rounded-xl tally-btn-primary tally-press text-sm font-semibold">
                Add
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
