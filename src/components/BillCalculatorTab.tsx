import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Calculator, Delete } from 'lucide-react';
import { formatPHP } from '../utils/currency';

interface BillCalculatorTabProps {
  memberCount: number;
  onSendToSplitter: (totalAmount: number, description?: string) => void;
}

const SERVICE_CHARGE_PRESETS = [0, 5, 10];
const TIP_PRESETS = [0, 5, 10, 15];

export const BillCalculatorTab: React.FC<BillCalculatorTabProps> = ({
  memberCount,
  onSendToSplitter,
}) => {
  const [subtotalInput, setSubtotalInput] = useState('1200');
  const [serviceChargePct, setServiceChargePct] = useState<number>(10);
  const [tipPct, setTipPct] = useState<number>(0);

  const calc = useMemo(() => {
    const rawSub = parseFloat(subtotalInput);
    const subtotal = Number.isFinite(rawSub) && rawSub > 0 ? rawSub : 0;
    const scRate = Number.isFinite(serviceChargePct) && serviceChargePct >= 0 ? serviceChargePct : 0;
    const tipRate = Number.isFinite(tipPct) && tipPct >= 0 ? tipPct : 0;

    const serviceCharge = Math.round(subtotal * (scRate / 100) * 100) / 100;
    const tipAmount = Math.round(subtotal * (tipRate / 100) * 100) / 100;
    const finalTotal = Math.round((subtotal + serviceCharge + tipAmount) * 100) / 100;
    const perPerson = memberCount > 0 ? finalTotal / memberCount : finalTotal;

    return {
      subtotal,
      serviceCharge,
      tipAmount,
      finalTotal,
      perPerson,
    };
  }, [subtotalInput, serviceChargePct, tipPct, memberCount]);

  const handleKeyboardChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
      setSubtotalInput(val);
    }
  };

  const handleNumpadPress = (key: string) => {
    if (key === 'C') {
      setSubtotalInput('');
      return;
    }

    if (key === 'BACK') {
      setSubtotalInput((prev) => prev.slice(0, -1));
      return;
    }

    setSubtotalInput((prev) => {
      if (key === '.') {
        if (prev.includes('.')) return prev;
        return prev === '' ? '0.' : `${prev}.`;
      }

      if (key === '00') {
        if (prev === '' || prev === '0') return '0';
        const dotIdx = prev.indexOf('.');
        if (dotIdx !== -1) {
          const decimals = prev.slice(dotIdx + 1);
          if (decimals.length >= 2) return prev;
          if (decimals.length === 1) return `${prev}0`;
        }
        return `${prev}00`.slice(0, 12);
      }

      // Digits 0-9
      if (prev === '0') {
        return key;
      }

      const dotIdx = prev.indexOf('.');
      if (dotIdx !== -1 && prev.length - dotIdx > 2) {
        return prev;
      }

      if (prev.length >= 12) return prev;
      return `${prev}${key}`;
    });
  };

  const numpadButtons = [
    { label: '7', value: '7' },
    { label: '8', value: '8' },
    { label: '9', value: '9' },
    { label: 'C', value: 'C', variant: 'action' as const },
    { label: '4', value: '4' },
    { label: '5', value: '5' },
    { label: '6', value: '6' },
    { label: '⌫', value: 'BACK', variant: 'action' as const },
    { label: '1', value: '1' },
    { label: '2', value: '2' },
    { label: '3', value: '3' },
    { label: '.', value: '.' },
    { label: '0', value: '0', span: 2 },
    { label: '00', value: '00', span: 2 },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Inputs & On-Screen Numpad */}
      <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Quick Bill Calculator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compute restaurant service charge &amp; optional tip before splitting
            </p>
          </div>
        </div>

        {/* Subtotal Input */}
        <div>
          <label
            htmlFor="calc-subtotal"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
          >
            Subtotal (₱)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base font-mono text-slate-400">
              ₱
            </span>
            <input
              id="calc-subtotal"
              type="text"
              inputMode="decimal"
              value={subtotalInput}
              onChange={handleKeyboardChange}
              placeholder="0.00"
              className="w-full min-h-[52px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-4 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Built-In On-Screen Numpad */}
        <div
          aria-label="Calculator Numpad"
          className="grid grid-cols-4 gap-2 p-2.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70"
        >
          {numpadButtons.map((btn) => {
            const isAction = btn.variant === 'action';
            const isClear = btn.value === 'C';
            return (
              <button
                key={btn.value}
                type="button"
                onClick={() => handleNumpadPress(btn.value)}
                aria-label={
                  btn.value === 'BACK'
                    ? 'Backspace'
                    : btn.value === 'C'
                      ? 'Clear subtotal'
                      : `Digit ${btn.label}`
                }
                className={`${btn.span === 2 ? 'col-span-2' : 'col-span-1'} min-h-[48px] rounded-xl font-mono text-base font-semibold transition-all active:scale-[0.97] flex items-center justify-center select-none cursor-pointer ${
                  isClear
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-950'
                    : isAction
                      ? 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-slate-600'
                      : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {btn.value === 'BACK' ? <Delete className="w-4 h-4" /> : btn.label}
              </button>
            );
          })}
        </div>

        {/* Service Charge % */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Service Charge (%)
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Current: {serviceChargePct}%
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {SERVICE_CHARGE_PRESETS.map((pct) => {
              const active = serviceChargePct === pct;
              const isTen = pct === 10;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setServiceChargePct(pct)}
                  className={`min-h-[44px] px-2 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : isTen
                        ? 'border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70'
                        : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isTen ? '10% SC' : `${pct}%`}
                </button>
              );
            })}

            <div className="relative">
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                inputMode="decimal"
                aria-label="Custom service charge percentage"
                value={serviceChargePct}
                onChange={(e) => setServiceChargePct(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 pr-6 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                %
              </span>
            </div>
          </div>
        </div>

        {/* Tip % */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Extra Tip (%)
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Current: {tipPct}%
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {TIP_PRESETS.map((pct) => {
              const active = tipPct === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setTipPct(pct)}
                  className={`min-h-[44px] px-2 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {pct}%
                </button>
              );
            })}

            <div className="relative">
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                inputMode="decimal"
                aria-label="Custom tip percentage"
                value={tipPct}
                onChange={(e) => setTipPct(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2 pr-5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                %
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Right: Breakdown & Send CTA */}
      <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6 flex flex-col justify-between space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Bill Breakdown
          </h3>

          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-slate-600 dark:text-slate-400">Subtotal</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatPHP(calc.subtotal)}
              </dd>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-slate-600 dark:text-slate-400">
                Service Charge ({serviceChargePct}%)
              </dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatPHP(calc.serviceCharge)}
              </dd>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-slate-600 dark:text-slate-400">Extra Tip ({tipPct}%)</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatPHP(calc.tipAmount)}
              </dd>
            </div>

            <div className="flex items-baseline justify-between pt-3">
              <dt className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Final Total
              </dt>
              <dd className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                {formatPHP(calc.finalTotal)}
              </dd>
            </div>
          </dl>

          {memberCount > 1 && (
            <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 px-4 py-3 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                Equal split ({memberCount} members)
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatPHP(calc.perPerson)} / person
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={calc.finalTotal <= 0}
          onClick={() =>
            onSendToSplitter(
              calc.finalTotal,
              serviceChargePct > 0 ? `Restaurant Bill (${serviceChargePct}% SC)` : 'Restaurant Bill'
            )
          }
          className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
        >
          Send to Expense Splitter
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
};
