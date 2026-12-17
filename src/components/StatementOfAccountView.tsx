import React from 'react';
import type { Expense, Member, Settlement, SettlementPayment } from '../types';
import { formatPaymentLine, formatPHP, formatShortDateTime } from '../utils/currency';

interface StatementOfAccountViewProps {
  members: Member[];
  expenses: Expense[];
  payments: SettlementPayment[];
  settlements: Settlement[];
  totalSpend: number;
  forcePrintPalette?: boolean;
}

export const StatementOfAccountView: React.FC<StatementOfAccountViewProps> = ({
  members,
  expenses,
  payments,
  settlements,
  totalSpend,
  forcePrintPalette = false,
}) => {
  const memberNameMap = new Map<string, string>();
  for (const m of members) memberNameMap.set(m.id, m.name);

  const sortedExpenses = [...expenses].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const sortedPayments = [...payments].sort(
    (a, b) => new Date(a.paidAt).getTime() - new Date(b.paidAt).getTime()
  );

  const generatedAt = new Date().toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const containerClass = forcePrintPalette
    ? 'bg-white text-slate-900 p-6 max-w-2xl mx-auto font-sans'
    : 'rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 p-4 sm:p-5';

  const mutedText = forcePrintPalette ? 'text-slate-600' : 'text-slate-500 dark:text-slate-400';
  const borderClass = forcePrintPalette ? 'border-slate-300' : 'border-slate-200 dark:border-slate-800';
  const sectionHeaderClass = forcePrintPalette
    ? 'text-xs font-bold tracking-wider uppercase text-slate-700 border-b border-slate-300 pb-1.5 mb-3'
    : 'text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 pb-1.5 mb-3';

  return (
    <div className={containerClass}>
      {/* Statement Header */}
      <div className={`flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-4 border-b ${borderClass}`}>
        <div>
          <h3 className="text-lg font-bold tracking-tight">
            SplitSpin — Statement of Account
          </h3>
          <p className={`text-xs mt-0.5 ${mutedText}`}>
            Generated: {generatedAt}
          </p>
        </div>
        <div className="sm:text-right">
          <p className={`text-xs ${mutedText}`}>Total Group Expenses</p>
          <p className="text-lg font-bold font-mono tabular-nums">
            {formatPHP(totalSpend)}
          </p>
        </div>
      </div>

      {/* Section 1: Itemized Expense History */}
      <div className="mt-5">
        <h4 className={sectionHeaderClass}>
          1. Itemized Expense History ({sortedExpenses.length})
        </h4>
        {sortedExpenses.length === 0 ? (
          <p className={`text-xs ${mutedText}`}>No expenses recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className={`border-b ${borderClass} ${mutedText}`}>
                  <th className="py-1.5 pr-2 font-medium">Expense</th>
                  <th className="py-1.5 px-2 font-medium">Paid By</th>
                  <th className="py-1.5 px-2 font-medium">Split Between</th>
                  <th className="py-1.5 pl-2 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${borderClass}`}>
                {sortedExpenses.map((exp) => {
                  const payer = memberNameMap.get(exp.paidById) ?? 'Former member';
                  const splitNames = exp.splitBetweenIds
                    .map((id) => memberNameMap.get(id))
                    .filter(Boolean);
                  return (
                    <tr key={exp.id}>
                      <td className="py-2 pr-2 align-top">
                        <div className="font-medium">{exp.description}</div>
                        <div className={`text-[11px] ${mutedText}`}>
                          {formatShortDateTime(exp.createdAt)}
                        </div>
                      </td>
                      <td className="py-2 px-2 align-top whitespace-nowrap">{payer}</td>
                      <td className={`py-2 px-2 align-top ${mutedText}`}>
                        {splitNames.length > 0 ? splitNames.join(', ') : 'None'}
                      </td>
                      <td className="py-2 pl-2 align-top text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                        {formatPHP(exp.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: Recorded Payments */}
      {sortedPayments.length > 0 && (
        <div className="mt-5">
          <h4 className={sectionHeaderClass}>
            2. Recorded Payments ({sortedPayments.length})
          </h4>
          <ul className="space-y-2 text-xs">
            {sortedPayments.map((p) => (
              <li
                key={p.id}
                className={`flex items-center justify-between gap-2 pb-1.5 border-b last:border-b-0 ${borderClass}`}
              >
                <div>
                  <span
                    className={
                      forcePrintPalette
                        ? 'inline-block border border-emerald-700 text-emerald-800 rounded px-1.5 py-0.5 text-[10px] font-bold mr-2'
                        : 'inline-block bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 rounded px-1.5 py-0.5 text-[10px] font-bold mr-2'
                    }
                  >
                    PAID
                  </span>
                  <span className="font-medium">
                    {p.fromName} paid {p.toName}
                  </span>
                  <span className={`ml-2 ${mutedText}`}>
                    ({formatShortDateTime(p.paidAt)})
                  </span>
                </div>
                <span className="font-mono tabular-nums font-semibold whitespace-nowrap">
                  {formatPHP(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Section 3: Final Who Owes Whom */}
      <div className="mt-5">
        <h4 className={sectionHeaderClass}>
          {sortedPayments.length > 0 ? '3.' : '2.'} Who Owes Whom (Remaining Balances)
        </h4>
        {settlements.length === 0 ? (
          <p className="text-xs font-medium">
            All settled up! No remaining balances.
          </p>
        ) : (
          <ul className="space-y-2.5 text-xs">
            {settlements.map((s, idx) => {
              const payInfo = formatPaymentLine(s.to);
              return (
                <li
                  key={`${s.from.id}-${s.to.id}-${idx}`}
                  className={`pb-2 border-b last:border-b-0 ${borderClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {s.from.name} owes {s.to.name}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-sm whitespace-nowrap">
                      {formatPHP(s.amount)}
                    </span>
                  </div>
                  {payInfo && (
                    <p className={`mt-0.5 font-mono text-[11px] ${mutedText}`}>
                      Send via {payInfo}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
