export type PaymentMethod = 'None' | 'GCash' | 'Maya' | 'Bank Transfer';

export interface Member {
  id: string;
  name: string;
  paymentMethod: PaymentMethod;
  accountNumber: string;
  accountName: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  paidById: string;
  splitBetweenIds: string[];
  createdAt: string;
}

export interface SettlementPayment {
  id: string;
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  amount: number;
  paidAt: string;
  settledInFull: boolean;
}

export interface SettlementBreakdownItem {
  id: string;
  label: string;
  amount: number; // positive increases what `from` owes `to`, negative reduces it
  kind: 'expense' | 'adjustment' | 'payment';
}

export interface MemberBalance {
  member: Member;
  paid: number;
  share: number;
  settledOut: number;
  settledIn: number;
  net: number;
}

export interface Settlement {
  from: Member;
  to: Member;
  amount: number;
  breakdown: SettlementBreakdownItem[];
}

export interface WheelSpinRecord {
  id: string;
  prompt: string;
  winnerName: string;
  spunAt: string;
}

export type ActiveTab = 'splitter' | 'calculator' | 'wheel';

export interface ExpensePrefill {
  key: number;
  amount?: number;
  paidById?: string;
  description?: string;
}

export interface SplitSpinBackup {
  version: number;
  exportedAt: string;
  theme: 'light' | 'dark';
  members: Member[];
  expenses: Expense[];
  payments: SettlementPayment[];
  wheelPrompt: string;
  wheelHistory: WheelSpinRecord[];
}
