import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Search, Trash2, X } from 'lucide-react';
import type { AppData, CurrencyCode, DebtRecord } from '../types';
import { CURRENCY_MAP } from '../data/currencies';
import { todayISO } from '../utils/finance';
import { AmountPair } from './AmountPair';

interface DebtsManagerProps {
  data: AppData;
  onSaveDebt: (debt: DebtRecord) => void;
  onDeleteDebt: (id: string) => void;
}

export function DebtsManager({ data, onSaveDebt, onDeleteDebt }: DebtsManagerProps) {
  const { debts, settings } = data;
  const displayCur = settings.displayCurrency;
  const [query, setQuery] = useState('');
  const [dirFilter, setDirFilter] = useState<'all' | 'owe' | 'owed_to_me'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [editing, setEditing] = useState<Partial<DebtRecord> | null>(null);
  const [payDebtId, setPayDebtId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return debts
      .filter((d) => {
        if (dirFilter !== 'all' && d.direction !== dirFilter) return false;
        if (dateFrom && d.dueDate < dateFrom) return false;
        if (dateTo && d.dueDate > dateTo) return false;
        if (q && !`${d.person} ${d.note} ${d.currency}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => Number(a.settled) - Number(b.settled) || a.dueDate.localeCompare(b.dueDate));
  }, [debts, query, dirFilter, dateFrom, dateTo]);

  const totalOwe = filtered.filter((d) => !d.settled && d.direction === 'owe').reduce((s, d) => s + (d.amount - d.paidAmount), 0);
  const totalOwed = filtered.filter((d) => !d.settled && d.direction === 'owed_to_me').reduce((s, d) => s + (d.amount - d.paidAmount), 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.person?.trim() || !editing.amount) return;
    const amt = Number(editing.amount);
    const paid = Number(editing.paidAmount ?? 0);
    onSaveDebt({
      id: editing.id ?? `debt_${Date.now()}`,
      direction: editing.direction ?? 'owe',
      person: editing.person.trim(),
      amount: amt,
      paidAmount: Math.min(amt, Math.max(0, paid)),
      currency: editing.currency ?? displayCur,
      dueDate: editing.dueDate ?? todayISO(),
      createdDate: editing.createdDate ?? todayISO(),
      note: editing.note ?? '',
      settled: paid >= amt,
      createdAt: editing.createdAt ?? Date.now(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Debts &amp; Loans</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track money you owe and money owed to you, with due dates and partial payments.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              direction: 'owed_to_me',
              person: '',
              amount: 0,
              paidAmount: 0,
              currency: displayCur,
              dueDate: todayISO(),
              note: '',
            })
          }
          className="min-h-[40px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Add record
        </button>
      </div>

      {/* Summary totals */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Owed to me</span>
          <div className="mt-1 text-xl font-bold text-teal-700 dark:text-teal-400">
            <AmountPair amount={totalOwed} currency={displayCur} displayCurrency={displayCur} usdRates={settings.usdRates} inline />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Money I owe</span>
          <div className="mt-1 text-xl font-bold text-rose-700 dark:text-rose-400">
            <AmountPair amount={totalOwe} currency={displayCur} displayCurrency={displayCur} usdRates={settings.usdRates} inline />
          </div>
        </div>
      </div>

      {/* Search & date-range filter */}
      <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-3 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search person or note..."
            className="w-full min-h-[40px] pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
          />
        </div>
        <select
          aria-label="Filter debt direction"
          value={dirFilter}
          onChange={(e) => setDirFilter(e.target.value as 'all' | 'owe' | 'owed_to_me')}
          className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
        >
          <option value="all">All</option>
          <option value="owed_to_me">Owed to me</option>
          <option value="owe">I owe</option>
        </select>
        <input type="date" aria-label="Due date from" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="min-h-[40px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono" />
        <input type="date" aria-label="Due date to" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="min-h-[40px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono" />
      </div>

      {/* List */}
      <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No matching debt or loan records.
          </div>
        ) : (
          filtered.map((d) => {
            const rem = Math.max(0, d.amount - d.paidAmount);
            const isOverdue = !d.settled && d.dueDate < todayISO();
            return (
              <div key={d.id} className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">{d.person}</span>
                    {d.settled && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {d.direction === 'owed_to_me' ? 'Owes you' : 'You owe'} · Due {d.dueDate}
                    {isOverdue ? ' · Overdue' : ''}
                    {d.note ? ` · ${d.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <AmountPair
                    amount={rem}
                    currency={d.currency}
                    displayCurrency={displayCur}
                    usdRates={settings.usdRates}
                    manualOverrides={settings.manualRateOverrides}
                    className={`text-sm font-bold ${
                      d.settled
                        ? 'text-slate-400 line-through'
                        : d.direction === 'owed_to_me'
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-rose-700 dark:text-rose-400'
                    }`}
                  />
                  {!d.settled && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayDebtId(d.id);
                        setPayAmount(String(rem));
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold hover:bg-teal-50 hover:text-teal-800"
                    >
                      Pay
                    </button>
                  )}
                  <button type="button" onClick={() => setEditing(d)} className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline min-h-[34px]">
                    Edit
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add/Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Edit debt record">
          <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{editing.id ? 'Edit record' : 'New debt or loan'}</h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(['owed_to_me', 'owe'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setEditing((d) => ({ ...d, direction: dir }))}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold ${
                    editing.direction === dir ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {dir === 'owed_to_me' ? 'Owed to me' : 'I owe'}
                </button>
              ))}
            </div>
            <input type="text" required placeholder="Person or lender name" value={editing.person ?? ''} onChange={(e) => setEditing((d) => ({ ...d, person: e.target.value }))} className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" required min="0.01" step="any" placeholder="Amount" value={editing.amount || ''} onChange={(e) => setEditing((d) => ({ ...d, amount: Number(e.target.value) }))} className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-sm font-mono tabular-nums" />
              <select value={editing.currency ?? displayCur} onChange={(e) => setEditing((d) => ({ ...d, currency: e.target.value as CurrencyCode }))} className="min-h-[42px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs">
                {Array.from(new Set([...settings.enabledCurrencies, editing.currency ?? displayCur])).map((code) => (
                  <option key={code} value={code}>{CURRENCY_MAP[code]?.flag ?? '💱'} {code}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Due date</label>
                <input type="date" value={editing.dueDate ?? todayISO()} onChange={(e) => setEditing((d) => ({ ...d, dueDate: e.target.value }))} className="w-full min-h-[42px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Paid so far</label>
                <input type="number" min="0" step="any" value={editing.paidAmount ?? 0} onChange={(e) => setEditing((d) => ({ ...d, paidAmount: Number(e.target.value) }))} className="w-full min-h-[42px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono tabular-nums" />
              </div>
            </div>
            <input type="text" placeholder="Optional note" value={editing.note ?? ''} onChange={(e) => setEditing((d) => ({ ...d, note: e.target.value }))} className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs" />
            <div className="flex items-center gap-2">
              {editing.id && (
                <button type="button" onClick={() => { onDeleteDebt(editing.id!); setEditing(null); }} aria-label="Delete debt record" className="min-h-[42px] px-3 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button type="submit" className="flex-1 min-h-[42px] rounded-xl bg-teal-700 text-white text-sm font-semibold">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* Partial payment modal */}
      {payDebtId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Record payment">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const target = debts.find((d) => d.id === payDebtId);
              const val = Number.parseFloat(payAmount);
              if (target && Number.isFinite(val) && val > 0) {
                const nextPaid = Math.min(target.amount, target.paidAmount + val);
                onSaveDebt({ ...target, paidAmount: nextPaid, settled: nextPaid >= target.amount - 0.001 });
              }
              setPayDebtId(null);
            }}
            className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xl"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Record payment</h3>
            <input type="number" required min="0.01" step="any" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-lg font-mono font-semibold tabular-nums" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setPayDebtId(null)} className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium">Cancel</button>
              <button type="submit" className="flex-1 min-h-[42px] rounded-xl bg-teal-700 text-white text-xs font-semibold">Record</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
