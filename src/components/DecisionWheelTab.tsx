import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, History, RotateCw, Trophy } from 'lucide-react';
import type { Member, WheelSpinRecord } from '../types';
import { DEFAULT_WHEEL_PROMPTS } from '../utils/currency';

interface DecisionWheelTabProps {
  members: Member[];
  isDark: boolean;
  prompt: string;
  history: WheelSpinRecord[];
  onPromptChange: (prompt: string) => void;
  onRecordSpin: (prompt: string, winnerName: string) => void;
  onSendWinnerToSplitter: (winnerId: string, prompt: string) => void;
}

const LIGHT_SLICE_COLORS = [
  '#4f46e5', // indigo-600
  '#10b981', // emerald-500
  '#6366f1', // indigo-500
  '#059669', // emerald-600
  '#0284c7', // sky-600
  '#8b5cf6', // violet-500
  '#0d9488', // teal-600
  '#3b82f6', // blue-500
];

const DARK_SLICE_COLORS = [
  '#4338ca', // indigo-700
  '#059669', // emerald-600
  '#4f46e5', // indigo-600
  '#047857', // emerald-700
  '#0369a1', // sky-700
  '#6d28d9', // violet-700
  '#0f766e', // teal-700
  '#1d4ed8', // blue-700
];

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  alpha: number;
}

export const DecisionWheelTab: React.FC<DecisionWheelTabProps> = ({
  members,
  isDark,
  prompt,
  history,
  onPromptChange,
  onRecordSpin,
  onSendWinnerToSplitter,
}) => {
  const wheelCanvasRef = useRef<HTMLCanvasElement>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement>(null);
  const rotationRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const confettiFrameRef = useRef<number | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<Member | null>(null);

  const drawWheel = useCallback(
    (angleOffset: number) => {
      const canvas = wheelCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const cssSize = canvas.clientWidth || 340;
      const targetPx = Math.round(cssSize * dpr);
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssSize, cssSize);

      const cx = cssSize / 2;
      const cy = cssSize / 2;
      const radius = cssSize / 2 - 14;

      if (members.length === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? '#1e293b' : '#f1f5f9';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
        ctx.stroke();

        ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
        ctx.font = '600 14px "DM Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Add members to spin', cx, cy);
        ctx.restore();
        return;
      }

      const sliceCount = members.length;
      const sliceAngle = (Math.PI * 2) / sliceCount;
      const palette = isDark ? DARK_SLICE_COLORS : LIGHT_SLICE_COLORS;
      const borderColor = isDark ? '#0f172a' : '#ffffff';

      // Outer subtle ring
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? '#1e293b' : '#e2e8f0';
      ctx.fill();

      for (let i = 0; i < sliceCount; i++) {
        const startAngle = angleOffset + i * sliceAngle - Math.PI / 2;
        const endAngle = startAngle + sliceAngle;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();

        ctx.fillStyle = palette[i % palette.length];
        ctx.fill();

        ctx.lineWidth = 2.5;
        ctx.strokeStyle = borderColor;
        ctx.stroke();

        // Draw member name along the slice bisector
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(startAngle + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        const fontSize = sliceCount > 8 ? 12 : sliceCount > 5 ? 13 : 15;
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;

        const label =
          members[i].name.length > 13
            ? `${members[i].name.slice(0, 12)}…`
            : members[i].name;

        ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
        ctx.shadowBlur = 3;
        ctx.fillText(label, radius - 18, 0);
        ctx.restore();
      }

      // Center hub
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? '#0f172a' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = isDark ? '#334155' : '#e2e8f0';
      ctx.stroke();

      ctx.fillStyle = isDark ? '#818cf8' : '#4f46e5';
      ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('₱', cx, cy + 1);

      ctx.restore();
    },
    [members, isDark]
  );

  useEffect(() => {
    drawWheel(rotationRef.current);
  }, [drawWheel]);

  useEffect(() => {
    const onResize = () => drawWheel(rotationRef.current);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (confettiFrameRef.current) cancelAnimationFrame(confettiFrameRef.current);
    };
  }, [drawWheel]);

  const launchConfetti = () => {
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 360;
    const h = canvas.clientHeight || 360;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const colors = ['#4f46e5', '#10b981', '#f59e0b', '#0ea5e9', '#ec4899'];
    const pieces: ConfettiPiece[] = Array.from({ length: 56 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 5.5;
      return {
        x: w / 2,
        y: h / 2 - 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: 5 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        alpha: 1,
      };
    });

    if (confettiFrameRef.current) {
      cancelAnimationFrame(confettiFrameRef.current);
    }

    const tick = () => {
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      let alive = 0;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16; // gravity
        p.rotation += p.vr;
        p.alpha -= 0.013;

        if (p.alpha > 0) {
          alive++;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.6);
          ctx.restore();
        }
      }

      ctx.restore();
      if (alive > 0) {
        confettiFrameRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    confettiFrameRef.current = requestAnimationFrame(tick);
  };

  const handleSpin = () => {
    if (isSpinning || members.length === 0) return;

    setIsSpinning(true);
    setWinner(null);

    const startRotation = rotationRef.current;
    const extraSpins = (5 + Math.floor(Math.random() * 3)) * Math.PI * 2;
    const randomOffset = Math.random() * Math.PI * 2;
    const targetRotation = startRotation + extraSpins + randomOffset;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = prefersReduced ? 300 : 3800;
    const startTime = performance.now();

    const finishSpin = (finalAngle: number) => {
      rotationRef.current = finalAngle;
      drawWheel(finalAngle);

      // Top pointer is at -PI/2; slice i spans [finalAngle + i*sliceAngle - PI/2, ...]
      // So relative angle at pointer is (-finalAngle) normalized to [0, 2PI)
      const sliceAngle = (Math.PI * 2) / members.length;
      const normalized =
        (((Math.PI * 2 - (finalAngle % (Math.PI * 2))) % (Math.PI * 2)) + Math.PI * 2) %
        (Math.PI * 2);
      const winningIndex = Math.floor(normalized / sliceAngle) % members.length;
      const picked = members[winningIndex];

      setWinner(picked);
      setIsSpinning(false);
      onRecordSpin(prompt.trim() || 'Who pays?', picked.name);
      if (!prefersReduced) {
        launchConfetti();
      }
    };

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startRotation + (targetRotation - startRotation) * eased;

      rotationRef.current = current;
      drawWheel(current);

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        finishSpin(targetRotation);
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left / Main: Wheel Stage */}
      <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Decision Wheel
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Pick a question or type your own, then spin to choose fairly
          </p>
        </div>

        {/* Prompt Presets + Custom Prompt */}
        <div className="space-y-2.5 mb-6">
          <div className="flex flex-wrap gap-2">
            {DEFAULT_WHEEL_PROMPTS.map((preset) => {
              const active = prompt === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onPromptChange(preset)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            aria-label="Decision wheel prompt"
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="Custom prompt (e.g. Who gets the last piece?)"
            maxLength={80}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Canvas Wheel + Pointer + Confetti Overlay */}
        <div className="relative flex flex-col items-center justify-center py-2">
          {/* Top Pointer */}
          <div
            aria-hidden="true"
            className="z-10 -mb-3 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-emerald-500 drop-shadow"
          />

          <div className="relative w-full max-w-[340px] aspect-square">
            <canvas
              ref={wheelCanvasRef}
              className="w-full h-full block"
              aria-label="Spinning wheel of group members"
            />
            <canvas
              ref={confettiCanvasRef}
              className="pointer-events-none absolute inset-0 w-full h-full"
            />
          </div>

          <button
            type="button"
            onClick={handleSpin}
            disabled={isSpinning || members.length === 0}
            className="mt-5 w-full sm:w-auto min-w-[220px] min-h-[48px] px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
            {isSpinning ? 'Spinning...' : 'Spin the Wheel'}
          </button>
        </div>
      </section>

      {/* Right: Winner Card + Spin History */}
      <div className="lg:col-span-5 space-y-6">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-3">
            <Trophy className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Selected Winner
            </h3>
          </div>

          {winner ? (
            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 p-4">
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                {prompt || 'Selected person'}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {winner.name}
              </p>
              <button
                type="button"
                onClick={() => onSendWinnerToSplitter(winner.id, prompt)}
                className="mt-4 w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                Send Winner to Expense Splitter
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 p-5 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {members.length === 0
                  ? 'Add group members above to spin the wheel.'
                  : 'Tap "Spin the Wheel" to pick a name from the group.'}
              </p>
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-slate-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Spins
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {history.length}
            </span>
          </div>

          {history.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No spins yet. Your wheel history is saved automatically.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {history.slice(0, 10).map((item) => (
                <li key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.winnerName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.prompt}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                    {new Date(item.spunAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
