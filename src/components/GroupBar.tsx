import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import type { Member, PaymentMethod } from '../types';

interface GroupBarProps {
  members: Member[];
  onAddMember: (name: string) => void;
  onUpdateMember: (id: string, updates: Partial<Member>) => void;
  onRemoveMember: (id: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['None', 'GCash', 'Maya', 'Bank Transfer'];

export const GroupBar: React.FC<GroupBarProps> = ({
  members,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
}) => {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftMethod, setDraftMethod] = useState<PaymentMethod>('None');
  const [draftAccountNumber, setDraftAccountNumber] = useState('');
  const [draftAccountName, setDraftAccountName] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddMember(trimmed);
    setNewName('');
  };

  const startEditing = (member: Member) => {
    if (editingId === member.id) {
      setEditingId(null);
      return;
    }
    setEditingId(member.id);
    setDraftMethod(member.paymentMethod);
    setDraftAccountNumber(member.accountNumber);
    setDraftAccountName(member.accountName);
  };

  const saveEdit = (id: string) => {
    onUpdateMember(id, {
      paymentMethod: draftMethod,
      accountNumber: draftMethod === 'None' ? '' : draftAccountNumber.trim(),
      accountName: draftMethod === 'None' ? '' : draftAccountName.trim(),
    });
    setEditingId(null);
  };

  const editingMember = members.find((m) => m.id === editingId) ?? null;

  return (
    <section
      aria-label="Group Members"
      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-4 sm:p-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-tight">
              Group Members
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {members.length} {members.length === 1 ? 'person' : 'people'} synced across Splitter &amp; Wheel · Tap pencil to add GCash or Maya
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="flex items-center gap-2 w-full lg:w-auto">
          <label htmlFor="add-member-input" className="sr-only">
            Add group member name
          </label>
          <input
            id="add-member-input"
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Add friend (e.g. Marco)"
            maxLength={32}
            className="flex-1 lg:w-56 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>
      </div>

      {members.length === 0 ? (
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
          No members yet. Add at least two friends above or load sample trip data below.
        </div>
      ) : (
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
          {members.map((member) => {
            const hasPayment =
              member.paymentMethod !== 'None' && Boolean(member.accountNumber.trim() || member.accountName.trim());
            const isEditing = editingId === member.id;

            return (
              <div
                key={member.id}
                className={`inline-flex items-center rounded-xl border transition-colors ${
                  isEditing
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500'
                    : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/50'
                }`}
              >
                <div className="pl-3 pr-1.5 py-1 flex items-center gap-2 min-h-[44px]">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    {member.name}
                  </span>
                  {hasPayment && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                        member.paymentMethod === 'GCash'
                          ? 'bg-sky-100/80 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300'
                          : member.paymentMethod === 'Maya'
                            ? 'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                            : 'bg-indigo-100/80 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300'
                      }`}
                    >
                      {member.paymentMethod}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => startEditing(member)}
                  aria-label={`Edit payment details for ${member.name}`}
                  title="Edit GCash / Maya / Bank details"
                  className={`min-h-[44px] min-w-[38px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                    isEditing
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-400 hover:text-indigo-600 dark:text-slate-500 dark:hover:text-indigo-400'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (editingId === member.id) setEditingId(null);
                    onRemoveMember(member.id);
                  }}
                  aria-label={`Remove ${member.name}`}
                  title={`Remove ${member.name}`}
                  className="min-h-[44px] min-w-[38px] pr-1 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Expandable Payment Details Row */}
      {editingMember && (
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Payment Details for {editingMember.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                aria-label="Close payment editor"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="payment-method-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  Payment Method
                </label>
                <select
                  id="payment-method-select"
                  value={draftMethod}
                  onChange={(e) => setDraftMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="payment-account-number"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  Account / Mobile Number
                </label>
                <input
                  id="payment-account-number"
                  type="text"
                  disabled={draftMethod === 'None'}
                  value={draftAccountNumber}
                  onChange={(e) => setDraftAccountNumber(e.target.value)}
                  placeholder="0917 123 4567"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="payment-account-name"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  Account Name (Optional)
                </label>
                <input
                  id="payment-account-name"
                  type="text"
                  disabled={draftMethod === 'None'}
                  value={draftAccountName}
                  onChange={(e) => setDraftAccountName(e.target.value)}
                  placeholder="e.g. Marco D."
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveEdit(editingMember.id)}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Save Details
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
