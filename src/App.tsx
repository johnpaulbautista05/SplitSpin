import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Disc,
  Download,
  Moon,
  Receipt,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { BackupRestoreSection } from './components/BackupRestoreSection';
import { BillCalculatorTab } from './components/BillCalculatorTab';
import { DecisionWheelTab } from './components/DecisionWheelTab';
import { ExpenseSplitterTab } from './components/ExpenseSplitterTab';
import { GroupBar } from './components/GroupBar';
import { StatementOfAccountView } from './components/StatementOfAccountView';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import type {
  ActiveTab,
  Expense,
  ExpensePrefill,
  Member,
  SettlementPayment,
  SplitSpinBackup,
  WheelSpinRecord,
} from './types';
import {
  computeBalancesAndSettlements,
  createId,
  createSampleTripData,
  DEFAULT_WHEEL_PROMPTS,
} from './utils/currency';

const STORAGE_KEYS = {
  members: 'splitspin_members',
  expenses: 'splitspin_expenses',
  payments: 'splitspin_payments',
  wheelPrompt: 'splitspin_wheel_prompt',
  wheelHistory: 'splitspin_wheel_history',
  theme: 'splitspin_theme',
} as const;

const INITIAL_STARTER_MEMBERS: Member[] = [
  { id: 'mem_marco', name: 'Marco', paymentMethod: 'None', accountNumber: '', accountName: '' },
  { id: 'mem_bea', name: 'Bea', paymentMethod: 'None', accountNumber: '', accountName: '' },
  { id: 'mem_miguel', name: 'Miguel', paymentMethod: 'None', accountNumber: '', accountName: '' },
  { id: 'mem_carla', name: 'Carla', paymentMethod: 'None', accountNumber: '', accountName: '' },
];

function readStorageJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface ToastState {
  id: number;
  message: string;
  variant: 'success' | 'error';
}

type PendingModal =
  | { type: 'import'; backup: SplitSpinBackup }
  | { type: 'clear' }
  | null;

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [members, setMembers] = useState<Member[]>(() =>
    readStorageJSON<Member[]>(STORAGE_KEYS.members, INITIAL_STARTER_MEMBERS)
  );
  const [expenses, setExpenses] = useState<Expense[]>(() =>
    readStorageJSON<Expense[]>(STORAGE_KEYS.expenses, [])
  );
  const [payments, setPayments] = useState<SettlementPayment[]>(() =>
    readStorageJSON<SettlementPayment[]>(STORAGE_KEYS.payments, [])
  );
  const [wheelPrompt, setWheelPrompt] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.wheelPrompt) || DEFAULT_WHEEL_PROMPTS[0];
    } catch {
      return DEFAULT_WHEEL_PROMPTS[0];
    }
  });
  const [wheelHistory, setWheelHistory] = useState<WheelSpinRecord[]>(() =>
    readStorageJSON<WheelSpinRecord[]>(STORAGE_KEYS.wheelHistory, [])
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('splitter');
  const [expensePrefill, setExpensePrefill] = useState<ExpensePrefill | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [pendingModal, setPendingModal] = useState<PendingModal>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  // Compute live settlement summary for printable SOA container
  const { settlements, totalSpend } = useMemo(
    () => computeBalancesAndSettlements(members, expenses, payments),
    [members, expenses, payments]
  );

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.members, JSON.stringify(members));
    } catch {}
  }, [members]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
    } catch {}
  }, [expenses]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.payments, JSON.stringify(payments));
    } catch {}
  }, [payments]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.wheelPrompt, wheelPrompt);
    } catch {}
  }, [wheelPrompt]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.wheelHistory, JSON.stringify(wheelHistory));
    } catch {}
  }, [wheelHistory]);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, variant });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const handleAddMember = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const duplicate = members.some((m) => m.name.toLowerCase() === trimmed.toLowerCase());
    if (duplicate) {
      showToast(`${trimmed} is already in the group.`, 'error');
      return;
    }
    const newMember: Member = {
      id: createId('mem'),
      name: trimmed,
      paymentMethod: 'None',
      accountNumber: '',
      accountName: '',
    };
    setMembers((prev) => [...prev, newMember]);
    showToast(`${trimmed} added to group.`);
  };

  const handleUpdateMember = (id: string, updates: Partial<Member>) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)));
    showToast('Payment details saved!');
  };

  const handleRemoveMember = (id: string) => {
    const target = members.find((m) => m.id === id);
    setMembers((prev) => prev.filter((m) => m.id !== id));
    if (target) {
      showToast(`${target.name} removed from group.`);
    }
  };

  const handleAddExpense = (expenseInput: Omit<Expense, 'id' | 'createdAt'>) => {
    const newExpense: Expense = {
      ...expenseInput,
      id: createId('exp'),
      createdAt: new Date().toISOString(),
    };
    setExpenses((prev) => [...prev, newExpense]);
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    showToast('Expense deleted.');
  };

  const handleRecordPayment = (paymentInput: Omit<SettlementPayment, 'id' | 'paidAt'>) => {
    const newPayment: SettlementPayment = {
      ...paymentInput,
      id: createId('pay'),
      paidAt: new Date().toISOString(),
    };
    setPayments((prev) => [...prev, newPayment]);
  };

  const handleDeletePayment = (id: string) => {
    setPayments((prev) => prev.filter((p) => p.id !== id));
    showToast('Payment record removed.');
  };

  const handleSendCalcToSplitter = (totalAmount: number, description?: string) => {
    setExpensePrefill({
      key: Date.now(),
      amount: totalAmount,
      description,
    });
    setActiveTab('splitter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Bill total sent to Expense Splitter!');
  };

  const handleSendWinnerToSplitter = (winnerId: string, promptText: string) => {
    const cleanDesc = promptText
      .replace(/^who\s+pays\s+for\s+/i, '')
      .replace(/^who\s+books\s+/i, '')
      .replace(/\?+$/, '')
      .trim();
    const formattedDesc = cleanDesc
      ? cleanDesc.charAt(0).toUpperCase() + cleanDesc.slice(1)
      : undefined;

    setExpensePrefill({
      key: Date.now(),
      paidById: winnerId,
      description: formattedDesc,
    });
    setActiveTab('splitter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Wheel winner pre-selected as Paid By!');
  };

  const handleRecordSpin = (promptText: string, winnerName: string) => {
    const record: WheelSpinRecord = {
      id: createId('spin'),
      prompt: promptText,
      winnerName,
      spunAt: new Date().toISOString(),
    };
    setWheelHistory((prev) => [record, ...prev].slice(0, 30));
  };

  const handleLoadSample = () => {
    const sample = createSampleTripData();
    setMembers(sample.members);
    setExpenses(sample.expenses);
    setPayments(sample.payments);
    setWheelPrompt(sample.wheelPrompt);
    setWheelHistory(sample.wheelHistory);
    setActiveTab('splitter');
    showToast('Sample trip data loaded!');
  };

  const handleExportBackup = () => {
    const payload: SplitSpinBackup = {
      version: 2,
      exportedAt: new Date().toISOString(),
      theme: isDark ? 'dark' : 'light',
      members,
      expenses,
      payments,
      wheelPrompt,
      wheelHistory,
    };

    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `splitspin-backup-${dateStamp}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    showToast('Backup downloaded!');
  };

  const confirmImport = (backup: SplitSpinBackup) => {
    setMembers(backup.members);
    setExpenses(backup.expenses);
    setPayments(backup.payments ?? []);
    setWheelPrompt(backup.wheelPrompt);
    setWheelHistory(backup.wheelHistory);
    setIsDark(backup.theme === 'dark');
    setPendingModal(null);
    showToast('Data restored successfully!');
  };

  const confirmClearAll = () => {
    setMembers([]);
    setExpenses([]);
    setPayments([]);
    setWheelPrompt(DEFAULT_WHEEL_PROMPTS[0]);
    setWheelHistory([]);
    setPendingModal(null);
    showToast('All data cleared.');
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        showToast('SplitSpin installed!');
      }
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <div
        id="app-shell"
        className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 pb-20 md:pb-6 print:hidden"
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
          <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8">
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <img
                src="./icon.svg"
                alt=""
                aria-hidden="true"
                className="w-7 h-7 rounded-lg shrink-0"
              />
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                SplitSpin
              </span>
            </div>

            <nav aria-label="Primary Tabs" className="hidden md:flex items-center gap-6">
              <button
                type="button"
                onClick={() => setActiveTab('splitter')}
                className={`min-h-[44px] px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'splitter'
                    ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Expense Splitter
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('calculator')}
                className={`min-h-[44px] px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'calculator'
                    ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Bill Calculator
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('wheel')}
                className={`min-h-[44px] px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'wheel'
                    ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Decision Wheel
              </button>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {!isInstalled && (isInstallable || isIOS) && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="min-h-[40px] px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Install App
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6">
          <GroupBar
            members={members}
            onAddMember={handleAddMember}
            onUpdateMember={handleUpdateMember}
            onRemoveMember={handleRemoveMember}
          />

          {activeTab === 'splitter' && (
            <ExpenseSplitterTab
              members={members}
              expenses={expenses}
              payments={payments}
              prefill={expensePrefill}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
              onRecordPayment={handleRecordPayment}
              onDeletePayment={handleDeletePayment}
              onToast={showToast}
            />
          )}

          {activeTab === 'calculator' && (
            <BillCalculatorTab
              memberCount={members.length}
              onSendToSplitter={handleSendCalcToSplitter}
            />
          )}

          {activeTab === 'wheel' && (
            <DecisionWheelTab
              members={members}
              isDark={isDark}
              prompt={wheelPrompt}
              history={wheelHistory}
              onPromptChange={setWheelPrompt}
              onRecordSpin={handleRecordSpin}
              onSendWinnerToSplitter={handleSendWinnerToSplitter}
            />
          )}

          <BackupRestoreSection
            onLoadSample={handleLoadSample}
            onExportBackup={handleExportBackup}
            onRequestImport={(backup) => setPendingModal({ type: 'import', backup })}
            onRequestClearAll={() => setPendingModal({ type: 'clear' })}
            onToast={showToast}
          />
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile Tabs"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-3"
        >
          <button
            type="button"
            onClick={() => setActiveTab('splitter')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              activeTab === 'splitter'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Receipt className="w-5 h-5" />
            <span>Splitter</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              activeTab === 'calculator'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Calculator className="w-5 h-5" />
            <span>Calculator</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('wheel')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              activeTab === 'wheel'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Disc className="w-5 h-5" />
            <span>Wheel</span>
          </button>
        </nav>

        {/* Offline Indicator */}
        {!isOnline && (
          <div
            role="status"
            className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline Mode — Saved data ready</span>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-16 md:bottom-5 right-4 z-50 animate-toast-in flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border ${
              toast.variant === 'error'
                ? 'bg-rose-600 border-rose-500 text-white'
                : 'bg-slate-900 dark:bg-slate-800 border-slate-700 text-white'
            }`}
          >
            {toast.variant === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Confirmation Modal */}
        {pendingModal && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {pendingModal.type === 'import'
                    ? 'Restore Backup Data?'
                    : 'Clear All SplitSpin Data?'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPendingModal(null)}
                  aria-label="Close dialog"
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {pendingModal.type === 'import' ? (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  This will overwrite your current members, expenses, payments, and wheel history with{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {pendingModal.backup.members.length} members
                  </span>{' '}
                  and{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {pendingModal.backup.expenses.length} expenses
                  </span>{' '}
                  from the selected backup file.
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  This permanently removes all group members, expenses, settlement payments, payment details, and spin history stored in this browser.
                </p>
              )}

              <div className="mt-5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingModal(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                {pendingModal.type === 'import' ? (
                  <button
                    type="button"
                    onClick={() => confirmImport(pendingModal.backup)}
                    className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    Restore Backup
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={confirmClearAll}
                    className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    Clear Everything
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* iOS Safari Install Guide Modal */}
        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Install SplitSpin on iPhone / iPad
              </h3>
              <ol className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
                <li>
                  Tap the <strong className="text-slate-900 dark:text-white">Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-slate-900 dark:text-white">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-slate-900 dark:text-white">Add</strong> to use SplitSpin offline anytime.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Printable Statement of Account (only visible during window.print()) */}
      <div id="printable-soa" className="hidden print:block bg-white text-slate-900">
        <StatementOfAccountView
          members={members}
          expenses={expenses}
          payments={payments}
          settlements={settlements}
          totalSpend={totalSpend}
          forcePrintPalette
        />
      </div>
    </>
  );
}
