import type {
  Expense,
  Member,
  MemberBalance,
  PaymentMethod,
  Settlement,
  SettlementBreakdownItem,
  SettlementPayment,
  SplitSpinBackup,
  WheelSpinRecord,
} from '../types';

export function formatPHP(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const formatted = abs.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safe < 0 ? `-₱${formatted}` : `₱${formatted}`;
}

export function formatShortDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function computeBalancesAndSettlements(
  members: Member[],
  expenses: Expense[],
  payments: SettlementPayment[] = []
): { balances: MemberBalance[]; settlements: Settlement[]; totalSpend: number } {
  const memberMap = new Map<string, Member>();
  const paidCentavos = new Map<string, number>();
  const shareCentavos = new Map<string, number>();
  const settledOutCentavos = new Map<string, number>();
  const settledInCentavos = new Map<string, number>();

  for (const m of members) {
    memberMap.set(m.id, m);
    paidCentavos.set(m.id, 0);
    shareCentavos.set(m.id, 0);
    settledOutCentavos.set(m.id, 0);
    settledInCentavos.set(m.id, 0);
  }

  let totalCentavos = 0;

  // Store per-pair expense impacts in centavos so each settlement row can show an exact breakdown
  const pairExpenseItems = new Map<string, SettlementBreakdownItem[]>();
  const getPairKey = (fromId: string, toId: string) => `${fromId}__${toId}`;
  const addPairItem = (fromId: string, toId: string, item: SettlementBreakdownItem) => {
    const key = getPairKey(fromId, toId);
    const list = pairExpenseItems.get(key) ?? [];
    list.push(item);
    pairExpenseItems.set(key, list);
  };

  const chronologicalExpenses = [...expenses].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  for (const exp of chronologicalExpenses) {
    if (!memberMap.has(exp.paidById)) continue;
    const validParticipants = exp.splitBetweenIds.filter((id) => memberMap.has(id));
    if (validParticipants.length === 0) continue;

    const expCents = Math.round(exp.amount * 100);
    if (expCents <= 0) continue;

    totalCentavos += expCents;
    paidCentavos.set(exp.paidById, (paidCentavos.get(exp.paidById) ?? 0) + expCents);

    const count = validParticipants.length;
    const baseShare = Math.floor(expCents / count);
    const remainder = expCents % count;

    validParticipants.forEach((pid, index) => {
      const extra = index < remainder ? 1 : 0;
      const participantShareCents = baseShare + extra;
      shareCentavos.set(pid, (shareCentavos.get(pid) ?? 0) + participantShareCents);

      if (pid !== exp.paidById) {
        // pid owes exp.paidById this share
        addPairItem(pid, exp.paidById, {
          id: `${exp.id}_${pid}`,
          label: exp.description,
          amount: participantShareCents / 100,
          kind: 'expense',
        });
        // Reverse direction offset
        addPairItem(exp.paidById, pid, {
          id: `${exp.id}_rev_${pid}`,
          label: `${exp.description} (you covered)`,
          amount: -(participantShareCents / 100),
          kind: 'expense',
        });
      }
    });
  }

  // Apply recorded settlement payments
  const chronologicalPayments = [...payments].sort(
    (a, b) => new Date(a.paidAt).getTime() - new Date(b.paidAt).getTime()
  );

  for (const p of chronologicalPayments) {
    if (!memberMap.has(p.fromId) || !memberMap.has(p.toId)) continue;
    const payCents = Math.round(p.amount * 100);
    if (payCents <= 0) continue;

    settledOutCentavos.set(p.fromId, (settledOutCentavos.get(p.fromId) ?? 0) + payCents);
    settledInCentavos.set(p.toId, (settledInCentavos.get(p.toId) ?? 0) + payCents);

    addPairItem(p.fromId, p.toId, {
      id: p.id,
      label: `Payment recorded (${formatShortDateTime(p.paidAt)})`,
      amount: -(payCents / 100),
      kind: 'payment',
    });
    addPairItem(p.toId, p.fromId, {
      id: `${p.id}_rev`,
      label: `Payment received (${formatShortDateTime(p.paidAt)})`,
      amount: payCents / 100,
      kind: 'payment',
    });
  }

  const balances: MemberBalance[] = members.map((member) => {
    const paidCents = paidCentavos.get(member.id) ?? 0;
    const shareCents = shareCentavos.get(member.id) ?? 0;
    const outCents = settledOutCentavos.get(member.id) ?? 0;
    const inCents = settledInCentavos.get(member.id) ?? 0;
    const netCents = paidCents - shareCents + outCents - inCents;

    return {
      member,
      paid: paidCents / 100,
      share: shareCents / 100,
      settledOut: outCents / 100,
      settledIn: inCents / 100,
      net: netCents / 100,
    };
  });

  // Greedy min-transactions settlement in integer centavos
  const debtors: Array<{ member: Member; cents: number }> = [];
  const creditors: Array<{ member: Member; cents: number }> = [];

  for (const b of balances) {
    const netCents = Math.round(b.net * 100);
    if (netCents < -1) {
      debtors.push({ member: b.member, cents: -netCents });
    } else if (netCents > 1) {
      creditors.push({ member: b.member, cents: netCents });
    }
  }

  debtors.sort((a, b) => b.cents - a.cents);
  creditors.sort((a, b) => b.cents - a.cents);

  const settlements: Settlement[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferCents = Math.min(debtor.cents, creditor.cents);

    if (transferCents > 0) {
      const targetAmount = transferCents / 100;
      const rawItems = pairExpenseItems.get(getPairKey(debtor.member.id, creditor.member.id)) ?? [];

      // Check if raw direct items sum up to targetAmount or if multi-party simplification shifted net debt
      const rawSumCents = rawItems.reduce((acc, item) => acc + Math.round(item.amount * 100), 0);
      const diffCents = transferCents - rawSumCents;

      const breakdown: SettlementBreakdownItem[] = [...rawItems];
      if (Math.abs(diffCents) > 1) {
        breakdown.push({
          id: `adj_${debtor.member.id}_${creditor.member.id}`,
          label: 'Group debt simplification rebalancing',
          amount: diffCents / 100,
          kind: 'adjustment',
        });
      }

      settlements.push({
        from: debtor.member,
        to: creditor.member,
        amount: targetAmount,
        breakdown,
      });
    }

    debtor.cents -= transferCents;
    creditor.cents -= transferCents;

    if (debtor.cents === 0) i++;
    if (creditor.cents === 0) j++;
  }

  return {
    balances,
    settlements,
    totalSpend: totalCentavos / 100,
  };
}

export function formatPaymentLine(member: Member): string | null {
  if (member.paymentMethod === 'None') return null;
  const acct = member.accountNumber.trim();
  const acctName = member.accountName.trim();
  if (!acct && !acctName) return null;

  const details = acct && acctName ? `${acct} (${acctName})` : acct || `(${acctName})`;
  return `${member.paymentMethod}: ${details}`;
}

export function buildStatementOfAccountText(params: {
  members: Member[];
  expenses: Expense[];
  payments: SettlementPayment[];
  settlements: Settlement[];
  totalSpend: number;
}): string {
  const { members, expenses, payments, settlements, totalSpend } = params;
  const memberNameMap = new Map<string, string>();
  for (const m of members) memberNameMap.set(m.id, m.name);

  const nowStr = new Date().toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const lines: string[] = [
    '========================================',
    'SplitSpin — Statement of Account',
    `Generated: ${nowStr}`,
    `Total Group Expenses: ${formatPHP(totalSpend)}`,
    '========================================',
    '',
    '1. ITEMIZED EXPENSE HISTORY',
    '----------------------------------------',
  ];

  const sortedExpenses = [...expenses].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  if (sortedExpenses.length === 0) {
    lines.push('No expenses recorded.');
  } else {
    sortedExpenses.forEach((exp, idx) => {
      const payer = memberNameMap.get(exp.paidById) ?? 'Former member';
      const splitNames = exp.splitBetweenIds
        .map((id) => memberNameMap.get(id))
        .filter(Boolean);
      const splitText = splitNames.length > 0 ? splitNames.join(', ') : 'None';
      lines.push(`${idx + 1}. ${exp.description} — ${formatPHP(exp.amount)}`);
      lines.push(`   Date: ${formatShortDateTime(exp.createdAt)} | Paid by: ${payer}`);
      lines.push(`   Split between: ${splitText}`);
    });
  }

  if (payments.length > 0) {
    lines.push('');
    lines.push('2. RECORDED PAYMENTS / SETTLEMENTS');
    lines.push('----------------------------------------');
    const sortedPayments = [...payments].sort(
      (a, b) => new Date(a.paidAt).getTime() - new Date(b.paidAt).getTime()
    );
    sortedPayments.forEach((p) => {
      lines.push(
        `• [PAID] ${p.fromName} paid ${p.toName} ${formatPHP(p.amount)} (${formatShortDateTime(p.paidAt)})`
      );
    });
  }

  lines.push('');
  lines.push(`${payments.length > 0 ? '3' : '2'}. WHO OWES WHOM (REMAINING BALANCES)`);
  lines.push('----------------------------------------');

  if (settlements.length === 0) {
    lines.push('All settled up! No remaining balances.');
  } else {
    for (const s of settlements) {
      lines.push(`• ${s.from.name} owes ${s.to.name} ${formatPHP(s.amount)}`);
      const payInfo = formatPaymentLine(s.to);
      if (payInfo) {
        lines.push(`  -> Send via ${payInfo}`);
      }
    }
  }

  lines.push('');
  lines.push('Generated offline with SplitSpin');
  return lines.join('\n');
}

export const DEFAULT_WHEEL_PROMPTS = [
  'Who pays for iced coffee?',
  'Who books the Grab?',
  'Who picks where to eat?',
  'Who collects the money?',
];

export function createSampleTripData(): {
  members: Member[];
  expenses: Expense[];
  payments: SettlementPayment[];
  wheelPrompt: string;
  wheelHistory: WheelSpinRecord[];
} {
  const marcoId = 'mem_marco';
  const beaId = 'mem_bea';
  const miguelId = 'mem_miguel';
  const carlaId = 'mem_carla';

  const members: Member[] = [
    {
      id: marcoId,
      name: 'Marco',
      paymentMethod: 'GCash',
      accountNumber: '0917 123 4567',
      accountName: 'Marco D.',
    },
    {
      id: beaId,
      name: 'Bea',
      paymentMethod: 'Maya',
      accountNumber: '0918 987 6543',
      accountName: 'Bea S.',
    },
    {
      id: miguelId,
      name: 'Miguel',
      paymentMethod: 'GCash',
      accountNumber: '0917 555 0192',
      accountName: 'Miguel R.',
    },
    {
      id: carlaId,
      name: 'Carla',
      paymentMethod: 'None',
      accountNumber: '',
      accountName: '',
    },
  ];

  const allIds = [marcoId, beaId, miguelId, carlaId];

  const expenses: Expense[] = [
    {
      id: 'exp_samgyup',
      description: 'Samgyupsal Dinner + 10% SC',
      amount: 2640,
      paidById: marcoId,
      splitBetweenIds: allIds,
      createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    },
    {
      id: 'exp_grab',
      description: 'GrabCar 6-Seater to BGC',
      amount: 420,
      paidById: marcoId,
      splitBetweenIds: allIds,
      createdAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
    },
    {
      id: 'exp_coffee',
      description: 'Iced Spanish Latte Run',
      amount: 540,
      paidById: beaId,
      splitBetweenIds: [marcoId, beaId, carlaId],
      createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    },
  ];

  const payments: SettlementPayment[] = [
    {
      id: 'pay_sample_1',
      fromId: miguelId,
      toId: marcoId,
      fromName: 'Miguel',
      toName: 'Marco',
      amount: 265,
      paidAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
      settledInFull: false,
    },
  ];

  const wheelHistory: WheelSpinRecord[] = [
    {
      id: 'spin_sample_1',
      prompt: 'Who pays for iced coffee?',
      winnerName: 'Bea',
      spunAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    },
  ];

  return {
    members,
    expenses,
    payments,
    wheelPrompt: DEFAULT_WHEEL_PROMPTS[0],
    wheelHistory,
  };
}

const VALID_PAYMENT_METHODS: PaymentMethod[] = ['None', 'GCash', 'Maya', 'Bank Transfer'];

export function validateBackupPayload(
  raw: unknown
): { valid: true; data: SplitSpinBackup } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Invalid backup file: expected a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.members)) {
    return { valid: false, error: 'Invalid backup file: missing members list.' };
  }

  if (!Array.isArray(obj.expenses)) {
    return { valid: false, error: 'Invalid backup file: missing expenses list.' };
  }

  const sanitizedMembers: Member[] = [];
  const memberIds = new Set<string>();

  for (const item of obj.members) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Invalid backup file: malformed member entry.' };
    }
    const m = item as Record<string, unknown>;
    if (typeof m.id !== 'string' || !m.id.trim() || typeof m.name !== 'string' || !m.name.trim()) {
      return { valid: false, error: 'Invalid backup file: every member must have an id and name.' };
    }
    const method =
      typeof m.paymentMethod === 'string' &&
      VALID_PAYMENT_METHODS.includes(m.paymentMethod as PaymentMethod)
        ? (m.paymentMethod as PaymentMethod)
        : 'None';

    memberIds.add(m.id);
    sanitizedMembers.push({
      id: m.id,
      name: m.name.trim(),
      paymentMethod: method,
      accountNumber: typeof m.accountNumber === 'string' ? m.accountNumber : '',
      accountName: typeof m.accountName === 'string' ? m.accountName : '',
    });
  }

  const sanitizedExpenses: Expense[] = [];
  for (const item of obj.expenses) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Invalid backup file: malformed expense entry.' };
    }
    const e = item as Record<string, unknown>;
    if (
      typeof e.id !== 'string' ||
      typeof e.description !== 'string' ||
      typeof e.amount !== 'number' ||
      !Number.isFinite(e.amount) ||
      e.amount < 0 ||
      typeof e.paidById !== 'string' ||
      !Array.isArray(e.splitBetweenIds)
    ) {
      return { valid: false, error: 'Invalid backup file: malformed expense fields.' };
    }

    sanitizedExpenses.push({
      id: e.id,
      description: e.description.trim() || 'Expense',
      amount: Math.round(e.amount * 100) / 100,
      paidById: e.paidById,
      splitBetweenIds: e.splitBetweenIds.filter(
        (id): id is string => typeof id === 'string' && memberIds.has(id)
      ),
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
    });
  }

  const sanitizedPayments: SettlementPayment[] = Array.isArray(obj.payments)
    ? obj.payments
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .filter(
          (p) =>
            typeof p.fromId === 'string' &&
            typeof p.toId === 'string' &&
            typeof p.amount === 'number' &&
            Number.isFinite(p.amount) &&
            p.amount > 0
        )
        .map((p, idx) => ({
          id: typeof p.id === 'string' ? p.id : createId(`pay_${idx}`),
          fromId: p.fromId as string,
          toId: p.toId as string,
          fromName: typeof p.fromName === 'string' ? p.fromName : 'Member',
          toName: typeof p.toName === 'string' ? p.toName : 'Member',
          amount: Math.round((p.amount as number) * 100) / 100,
          paidAt: typeof p.paidAt === 'string' ? p.paidAt : new Date().toISOString(),
          settledInFull: Boolean(p.settledInFull),
        }))
    : [];

  const sanitizedHistory: WheelSpinRecord[] = Array.isArray(obj.wheelHistory)
    ? obj.wheelHistory
        .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
        .map((h, idx) => ({
          id: typeof h.id === 'string' ? h.id : createId(`spin_${idx}`),
          prompt: typeof h.prompt === 'string' ? h.prompt : 'Who pays?',
          winnerName: typeof h.winnerName === 'string' ? h.winnerName : 'Unknown',
          spunAt: typeof h.spunAt === 'string' ? h.spunAt : new Date().toISOString(),
        }))
    : [];

  const theme: 'light' | 'dark' = obj.theme === 'dark' ? 'dark' : 'light';

  return {
    valid: true,
    data: {
      version: typeof obj.version === 'number' ? obj.version : 2,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      theme,
      members: sanitizedMembers,
      expenses: sanitizedExpenses,
      payments: sanitizedPayments,
      wheelPrompt:
        typeof obj.wheelPrompt === 'string' && obj.wheelPrompt.trim()
          ? obj.wheelPrompt
          : DEFAULT_WHEEL_PROMPTS[0],
      wheelHistory: sanitizedHistory,
    },
  };
}
