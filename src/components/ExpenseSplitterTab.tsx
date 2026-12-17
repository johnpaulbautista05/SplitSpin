import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  PlusCircle,
  Printer,
  Receipt,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { Expense, ExpensePrefill, Member, Settlement, SettlementPayment } from '../types';
import {
  buildStatementOfAccountText,
  computeBalancesAndSettlements,
  formatPaymentLine,
  formatPHP,
  formatShortDateTime,
} from '../utils/currency';
import { StatementOfAccountView } from './StatementOfAccountView';

interface ExpenseSplitterTabProps {
  members: Member[];
  expenses: Expense[];
  payments: SettlementPayment[];
  prefill: ExpensePrefill | null;
  onAddExpense: (expense: Omit<Expense, 'id' | 'createdAt'>) => void;
  onDeleteExpense: (id: string) => void;
  onRecordPayment: (payment: Omit<SettlementPayment, 'id' | 'paidAt'>) => void;
  onDeletePayment: (id: string) => void;
  onToast: (message: string, variant?: 'success' | 'error') => void;
}

export const ExpenseSplitterTab: React.FC<ExpenseSplitterTabProps> = ({
  members,
  expenses,
  payments,
  prefill,
  onAddExpense,
  onDeleteExpense,
  onRecordPayment,
  onDeletePayment,
  onToast,
}) => {
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paidById, setPaidById] = useState<string>(members[0]?.id ?? '');
  const [splitBetweenIds, setSplitBetweenIds] = useState<string[]>(() => members.map((m) => m.id));

  const [expandedSettlementKeys, setExpandedSettlementKeys] = useState<Record<string, boolean>>({});
  const [showPaidHistory, setShowPaidHistory] = useState(true);

  // Mark as Paid modal state
  const [activeSettlementModal, setActiveSettlementModal] = useState<Settlement | null>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');

  // Export SOA modal state
  const [showSOAModal, setShowSOAModal] = useState(false);
  const [copiedSOA, setCopiedSOA] = useState(false);

  const descriptionRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const validIds = new Set(members.map((m) => m.id));
    if (members.length === 0) {
      setPaidById('');
      setSplitBetweenIds([]);
      return;
    }

    if (!validIds.has(paidById)) {
      setPaidById(members[0].id);
    }

    setSplitBetweenIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      if (filtered.length === 0) {
        return members.map((m) => m.id);
      }
      const prevSet = new Set(prev);
      const added = members.filter((m) => !prevSet.has(m.id)).map((m) => m.id);
      return [...filtered, ...added];
    });
  }, [members, paidById]);

  useEffect(() => {
    if (!prefill) return;
    if (typeof prefill.amount === 'number' && prefill.amount > 0) {
      setAmountInput(prefill.amount.toFixed(2));
    }
    if (prefill.paidById && members.some((m) => m.id === prefill.paidById)) {
      setPaidById(prefill.paidById);
    }
    if (prefill.description) {
      setDescription(prefill.description);
    }
    setSplitBetweenIds(members.map((m) => m.id));
    setTimeout(() => {
      descriptionRef.current?.focus();
    }, 80);
  }, [prefill, members]);

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) map.set(m.id, m.name);
    return map;
  }, [members]);

  const chronologicalExpenses = useMemo(
    () =>
      [...expenses].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    [expenses]
  );

  const chronologicalPayments = useMemo(
    () =>
      [...payments].sort(
        (a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime()
      ),
    [payments]
  );

  const { balances, settlements, totalSpend } = useMemo(
    () => computeBalancesAndSettlements(members, expenses, payments),
    [members, expenses, payments]
  );

  const soaPlainText = useMemo(
    () =>
      buildStatementOfAccountText({
        members,
        expenses,
        payments,
        settlements,
        totalSpend,
      }),
    [members, expenses, payments, settlements, totalSpend]
  );

  const toggleSplitMember = (id: string) => {
    setSplitBetweenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleBreakdown = (key: string) => {
    setExpandedSettlementKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (members.length === 0) {
      onToast('Add at least one group member first.', 'error');
      return;
    }

    const parsedAmount = parseFloat(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      onToast('Enter a valid amount greater than ₱0.00.', 'error');
      return;
    }

    if (!paidById) {
      onToast('Select who paid for this expense.', 'error');
      return;
    }

    if (splitBetweenIds.length === 0) {
      onToast('Select at least one person to split the cost.', 'error');
      return;
    }

    onAddExpense({
      description: description.trim() || 'Group Expense',
      amount: Math.round(parsedAmount * 100) / 100,
      paidById,
      splitBetweenIds,
    });

    setDescription('');
    setAmountInput('');
    setSplitBetweenIds(members.map((m) => m.id));
    onToast('Expense added to history!');
  };

  const openMarkAsPaidModal = (settlement: Settlement) => {
    setActiveSettlementModal(settlement);
    setPaymentAmountInput(settlement.amount.toFixed(2));
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSettlementModal) return;

    const parsed = parseFloat(paymentAmountInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      onToast('Enter a valid payment amount greater than ₱0.00.', 'error');
      return;
    }

    const rounded = Math.round(parsed * 100) / 100;
    const owed = Math.round(activeSettlementModal.amount * 100) / 100;

    if (rounded > owed) {
      onToast(`Payment cannot exceed ${formatPHP(owed)}.`, 'error');
      return;
    }

    const settledInFull = Math.abs(owed - rounded) < 0.01;
    onRecordPayment({
      fromId: activeSettlementModal.from.id,
      toId: activeSettlementModal.to.id,
      fromName: activeSettlementModal.from.name,
      toName: activeSettlementModal.to.name,
      amount: rounded,
      settledInFull,
    });

    setActiveSettlementModal(null);
    onToast(
      settledInFull
        ? `${activeSettlementModal.from.name} marked as Paid!`
        : `Partial payment of ${formatPHP(rounded)} recorded!`
    );
  };

  const handleCopySOA = async () => {
    try {
      await navigator.clipboard.writeText(soaPlainText);
      setCopiedSOA(true);
      onToast('Statement of Account copied!');
      setTimeout(() => setCopiedSOA(false), 2000);
    } catch {
      onToast('Could not copy automatically. Use Download .txt instead.', 'error');
    }
  };

  const handleDownloadSOATxt = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([soaPlainText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `splitspin-soa-${dateStamp}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    onToast('Statement of Account (.txt) downloaded!');
  };

  const handlePrintSOA = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Add Expense Form + Chronological Expense History */}
      <div className="lg:col-span-6 space-y-6">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Add Expense
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Total Spend: {formatPHP(totalSpend)}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label
                  htmlFor="expense-description"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Description
                </label>
                <input
                  ref={descriptionRef}
                  id="expense-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Samgyupsal Dinner, GrabCar..."
                  maxLength={64}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="expense-amount"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Amount (₱)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-400">
                    ₱
                  </span>
                  <input
                    id="expense-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    inputMode="decimal"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-8 pr-3.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="expense-paid-by"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Paid By
              </label>
              <select
                id="expense-paid-by"
                value={paidById}
                disabled={members.length === 0}
                onChange={(e) => setPaidById(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {members.length === 0 ? (
                  <option value="">Add members above first</option>
                ) : (
                  members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Split Between ({splitBetweenIds.length} of {members.length})
                </span>
                {members.length > 0 && (
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setSplitBetweenIds(members.map((m) => m.id))}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitBetweenIds([])}
                      className="text-slate-500 dark:text-slate-400 hover:underline cursor-pointer"
                    >
                      None
                    </button>
                  </div>
                )}
              </div>

              {members.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {members.map((member) => {
                    const checked = splitBetweenIds.includes(member.id);
                    return (
                      <label
                        key={member.id}
                        className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2.5 text-sm cursor-pointer transition-colors select-none ${
                          checked
                            ? 'border-indigo-500/80 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100'
                            : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSplitMember(member.id)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="truncate font-medium">{member.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={members.length === 0}
              className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              Add Expense
            </button>
          </form>
        </section>

        {/* Complete Chronological Expense History */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Expense History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                All expenses preserved chronologically in combined balances
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {chronologicalExpenses.length} {chronologicalExpenses.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {chronologicalExpenses.length === 0 ? (
            <div className="py-8 text-center">
              <Receipt className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No expenses recorded yet. Add your first bill above.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {chronologicalExpenses.map((expense, index) => {
                const payerName = memberNameMap.get(expense.paidById) ?? 'Former member';
                const splitNames = expense.splitBetweenIds
                  .map((id) => memberNameMap.get(id))
                  .filter(Boolean);
                const splitCount = splitNames.length;
                const perPerson = splitCount > 0 ? expense.amount / splitCount : 0;
                const splitLabel =
                  splitCount === members.length && members.length > 0
                    ? `Everyone (${splitCount})`
                    : splitCount > 0
                      ? splitNames.join(', ')
                      : 'No active members';

                return (
                  <li
                    key={expense.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                          #{index + 1}
                        </span>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {expense.description}
                        </p>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Paid by{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {payerName}
                        </span>
                        <span aria-hidden="true"> · </span>
                        Split: {splitLabel}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                        {formatShortDateTime(expense.createdAt)}
                        {splitCount > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            {formatPHP(perPerson)} / person
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatPHP(expense.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(expense.id)}
                        aria-label={`Delete ${expense.description}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Right Column: Who Owes Whom + Paid History + Member Balances */}
      <div className="lg:col-span-6 space-y-6">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Who Owes Whom
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Combined simplified balances with itemized breakdown
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSOAModal(true)}
              disabled={expenses.length === 0 && payments.length === 0}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Export Summary (SOA)
            </button>
          </div>

          {settlements.length === 0 ? (
            <div className="py-8 text-center rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 px-4">
              <Wallet className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {expenses.length === 0 ? 'No settlements yet' : 'Everyone is all settled up!'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {expenses.length === 0
                  ? 'Add expenses on the left to calculate exact transfers.'
                  : 'All active group balances net to ₱0.00.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {settlements.map((s) => {
                const pairKey = `${s.from.id}__${s.to.id}`;
                const payLine = formatPaymentLine(s.to);
                const hasBadge = s.to.paymentMethod !== 'None' && Boolean(payLine);
                const isExpanded = Boolean(expandedSettlementKeys[pairKey]);

                return (
                  <li
                    key={pairKey}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {s.from.name}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                          owes <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {s.to.name}
                        </span>
                        {hasBadge && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                              s.to.paymentMethod === 'GCash'
                                ? 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                                : s.to.paymentMethod === 'Maya'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                            }`}
                          >
                            {s.to.paymentMethod}
                          </span>
                        )}
                      </div>

                      <span className="text-base font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 shrink-0">
                        {formatPHP(s.amount)} total
                      </span>
                    </div>

                    {payLine && (
                      <p className="mt-1.5 text-xs font-mono text-slate-600 dark:text-slate-300">
                        {payLine}
                      </p>
                    )}

                    <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
                      {s.breakdown.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => toggleBreakdown(pairKey)}
                          className="min-h-[38px] px-2.5 -ml-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          {isExpanded ? 'Hide breakdown' : `Show breakdown (${s.breakdown.length})`}
                        </button>
                      ) : (
                        <span />
                      )}

                      <button
                        type="button"
                        onClick={() => openMarkAsPaidModal(s)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Mark as Paid
                      </button>
                    </div>

                    {isExpanded && s.breakdown.length > 0 && (
                      <ul className="mt-2.5 pt-2.5 border-t border-dashed border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                        {s.breakdown.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-3 text-slate-600 dark:text-slate-300"
                          >
                            <span className="truncate">{item.label}</span>
                            <span
                              className={`font-mono tabular-nums font-medium shrink-0 ${
                                item.amount < 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {item.amount > 0 ? `+${formatPHP(item.amount)}` : formatPHP(item.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Collapsible Paid / Settled History */}
          {chronologicalPayments.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowPaidHistory((prev) => !prev)}
                className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Paid / Settled History
                  </span>
                  <span className="rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                    {chronologicalPayments.length}
                  </span>
                </div>
                {showPaidHistory ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {showPaidHistory && (
                <ul className="mt-3 space-y-2">
                  {chronologicalPayments.map((payment) => (
                    <li
                      key={payment.id}
                      className="rounded-xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-emerald-600 text-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                            Paid
                          </span>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {payment.fromName} paid {payment.toName}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {formatShortDateTime(payment.paidAt)}
                          {!payment.settledInFull && ' · Partial payment'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-sm font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatPHP(payment.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeletePayment(payment.id)}
                          aria-label={`Undo payment from ${payment.fromName} to ${payment.toName}`}
                          title="Remove payment record"
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Per-Person Net Breakdown */}
        {members.length > 0 && (
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Member Balances
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="pb-2 font-medium">Person</th>
                    <th className="pb-2 font-medium text-right">Paid</th>
                    <th className="pb-2 font-medium text-right">Share</th>
                    <th className="pb-2 font-medium text-right">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {balances.map((b) => {
                    const isPositive = b.net > 0.005;
                    const isNegative = b.net < -0.005;
                    return (
                      <tr key={b.member.id}>
                        <td className="py-2.5 font-medium text-slate-900 dark:text-slate-100 pr-2">
                          {b.member.name}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {formatPHP(b.paid)}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {formatPHP(b.share)}
                        </td>
                        <td
                          className={`py-2.5 text-right font-mono tabular-nums font-semibold ${
                            isPositive
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isNegative
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {isPositive ? `+${formatPHP(b.net)}` : formatPHP(b.net)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* Mark as Paid Modal (Partial or Full Payment) */}
      {activeSettlementModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleConfirmPayment}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Record Settlement Payment
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeSettlementModal.from.name} paying {activeSettlementModal.to.name} (Owed:{' '}
                  <span className="font-mono font-semibold">{formatPHP(activeSettlementModal.amount)}</span>)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSettlementModal(null)}
                aria-label="Close payment modal"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4">
              <label
                htmlFor="mark-paid-amount"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                How much is being paid? (₱)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-400">
                  ₱
                </span>
                <input
                  id="mark-paid-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={activeSettlementModal.amount}
                  inputMode="decimal"
                  autoFocus
                  value={paymentAmountInput}
                  onChange={(e) => setPaymentAmountInput(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-8 pr-20 text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setPaymentAmountInput(activeSettlementModal.amount.toFixed(2))}
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-slate-200/80 dark:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 cursor-pointer"
                >
                  Full
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Enter a lower amount for a partial payment, or leave full amount to settle completely.
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setActiveSettlementModal(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Export Summary (SOA) Modal */}
      {showSOAModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Export Statement of Account (SOA)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Copy for Messenger/Viber, download as .txt, or print / save as PDF
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSOAModal(false)}
                aria-label="Close SOA modal"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              <StatementOfAccountView
                members={members}
                expenses={expenses}
                payments={payments}
                settlements={settlements}
                totalSpend={totalSpend}
              />
            </div>

            <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleCopySOA}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedSOA ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedSOA ? 'Copied!' : 'Copy SOA'}
              </button>

              <button
                type="button"
                onClick={handleDownloadSOATxt}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download .txt
              </button>

              <button
                type="button"
                onClick={handlePrintSOA}
                className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print / Save as PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
