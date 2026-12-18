import { useState } from 'react';
import { X } from 'lucide-react';
import type { Account, Category, Transaction, TransactionType } from '../types';
import { todayISO } from '../utils/finance';

interface CSVImportMapperProps {
  rows: string[][];
  accounts: Account[];
  categories: Category[];
  usdRates: Record<string, number>;
  onImport: (transactions: Transaction[]) => void;
  onClose: () => void;
}

export function CSVImportMapper({
  rows,
  accounts,
  categories,
  usdRates,
  onImport,
  onClose,
}: CSVImportMapperProps) {
  const headers = rows[0] ?? [];
  const sample = rows.slice(1, 4);

  const guess = (patterns: string[]): number => {
    const idx = headers.findIndex((h) => patterns.some((p) => h.toLowerCase().includes(p)));
    return idx;
  };

  const [dateCol, setDateCol] = useState(() => guess(['date', 'posted']));
  const [amountCol, setAmountCol] = useState(() => guess(['amount', 'value', 'total']));
  const [debitCol, setDebitCol] = useState(() => guess(['debit', 'withdraw', 'out']));
  const [creditCol, setCreditCol] = useState(() => guess(['credit', 'deposit', 'in']));
  const [typeCol, setTypeCol] = useState(() => guess(['type']));
  const [noteCol, setNoteCol] = useState(() => guess(['note', 'description', 'merchant', 'memo', 'narration', 'particular']));
  const [catCol, setCatCol] = useState(() => guess(['category']));
  const [targetAccountId, setTargetAccountId] = useState(accounts[0]?.id ?? '');

  const handleConfirm = () => {
    const acc = accounts.find((a) => a.id === targetAccountId) ?? accounts[0];
    const imported: Transaction[] = [];

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      let amount = 0;
      let type: TransactionType = 'expense';

      const parseNum = (s?: string) => {
        if (!s) return NaN;
        return Number.parseFloat(s.replace(/[^0-9.-]/g, ''));
      };

      if (amountCol >= 0) {
        const v = parseNum(r[amountCol]);
        if (!Number.isFinite(v) || v === 0) continue;
        amount = Math.abs(v);
        if (typeCol >= 0) {
          const rawT = (r[typeCol] ?? '').toLowerCase();
          type = rawT.includes('inc') || rawT.includes('cr') ? 'income' : rawT.includes('trans') ? 'transfer' : 'expense';
        } else {
          type = v < 0 ? 'expense' : 'income';
        }
      } else {
        const dr = debitCol >= 0 ? parseNum(r[debitCol]) : NaN;
        const cr = creditCol >= 0 ? parseNum(r[creditCol]) : NaN;
        if (Number.isFinite(dr) && dr > 0) {
          amount = dr;
          type = 'expense';
        } else if (Number.isFinite(cr) && cr > 0) {
          amount = cr;
          type = 'income';
        } else {
          continue;
        }
      }

      const rawDate = dateCol >= 0 ? (r[dateCol] ?? '').trim() : todayISO();
      const isoMatch = rawDate.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      const date = isoMatch
        ? `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`
        : todayISO();

      const catName = catCol >= 0 ? (r[catCol] ?? '').toLowerCase().trim() : '';
      const matchedCat = categories.find((c) => c.name.toLowerCase() === catName);

      imported.push({
        id: `tx_csv_${Date.now()}_${i}`,
        type,
        amount,
        currency: acc?.currency ?? 'USD',
        exchangeRateToUsd: usdRates[acc?.currency ?? 'USD'] ?? 1,
        accountId: acc?.id ?? 'acc_primary',
        categoryId: type === 'transfer' ? undefined : matchedCat?.id,
        date,
        note: noteCol >= 0 ? (r[noteCol] ?? '').trim() : '',
        tags: ['imported'],
        createdAt: Date.now() + i,
      });
    }

    onImport(imported);
    onClose();
  };

  const colOptions = (
    <>
      <option value={-1}>— Ignore —</option>
      {headers.map((h, i) => (
        <option key={i} value={i}>
          {h || `Column ${i + 1}`}
        </option>
      ))}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Map CSV columns">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 shadow-[var(--shadow-elevated)]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[var(--color-text)]">Map CSV / Statement Columns</h2>
            <p className="text-xs text-[var(--color-text-secondary)]">{rows.length - 1} rows detected</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text)]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="block text-[var(--color-text-secondary)] mb-1">Import into account</label>
            <select value={targetAccountId} onChange={(e) => setTargetAccountId(e.target.value)} className="w-full min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]">
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[var(--color-text-secondary)] mb-1">Date column</label>
            <select value={dateCol} onChange={(e) => setDateCol(Number(e.target.value))} className="w-full min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]">{colOptions}</select>
          </div>
          <div>
            <label className="block text-[var(--color-text-secondary)] mb-1">Amount column (single)</label>
            <select value={amountCol} onChange={(e) => setAmountCol(Number(e.target.value))} className="w-full min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]">{colOptions}</select>
          </div>
          <div>
            <label className="block text-[var(--color-text-secondary)] mb-1">Type column (optional)</label>
            <select value={typeCol} onChange={(e) => setTypeCol(Number(e.target.value))} className="w-full min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]">{colOptions}</select>
          </div>
          <div>
            <label className="block text-[var(--color-text-secondary)] mb-1">OR Debit / Withdrawal col</label>
            <select value={debitCol} onChange={(e) => setDebitCol(Number(e.target.value))} className="w-full min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]">{colOptions}</select>
          </div>
          <div>
            <label className="block text-[var(--color-text-secondary)] mb-1">OR Credit / Deposit col</label>
            <select value={creditCol} onChange={(e) => setCreditCol(Number(e.target.value))} className="w-full min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]">{colOptions}</select>
          </div>
          <div>
            <label className="block text-[var(--color-text-secondary)] mb-1">Description / Note</label>
            <select value={noteCol} onChange={(e) => setNoteCol(Number(e.target.value))} className="w-full min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]">{colOptions}</select>
          </div>
          <div>
            <label className="block text-[var(--color-text-secondary)] mb-1">Category (optional)</label>
            <select value={catCol} onChange={(e) => setCatCol(Number(e.target.value))} className="w-full min-h-[38px] px-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]">{colOptions}</select>
          </div>
        </div>

        {sample.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
            <table className="w-full text-[11px] text-left">
              <thead className="bg-[var(--color-bg)] text-[var(--color-text-secondary)]">
                <tr>
                  {headers.slice(0, 6).map((h, i) => (
                    <th key={i} className="px-2 py-1.5 font-semibold whitespace-nowrap">{h || `Col ${i + 1}`}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/70">
                {sample.map((r, ri) => (
                  <tr key={ri}>
                    {headers.slice(0, 6).map((_, ci) => (
                      <td key={ci} className="px-2 py-1.5 truncate max-w-[120px] text-[var(--color-text)]">{r[ci] ?? ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[42px] rounded-xl border border-[var(--color-border)] text-[var(--color-text)] text-xs font-medium hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">Cancel</button>
          <button type="button" onClick={handleConfirm} className="flex-1 min-h-[42px] rounded-xl tally-btn-primary tally-press text-xs font-semibold">
            Import rows
          </button>
        </div>
      </div>
    </div>
  );
}
