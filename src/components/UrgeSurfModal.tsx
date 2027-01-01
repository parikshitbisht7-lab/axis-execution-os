import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, Waves, X } from 'lucide-react';
import type { Habit } from '../types/models';
import { formatCleanDuration } from '../utils/dates';

interface UrgeSurfModalProps {
  vice: Habit;
  cleanMs: number;
  moneySaved: number;
  minutesSaved: number;
  currencySymbol: string;
  onSurfed: () => void;
  onClose: () => void;
}

const TOTAL_SEC = 90;

/**
 * I Am Sober / Ura-inspired 90-second physiological urge surfing modal.
 * Paces 4s inhale -> 4s hold -> 6s exhale while showing clean streak at stake.
 */
export function UrgeSurfModal({
  vice,
  cleanMs,
  moneySaved,
  minutesSaved,
  currencySymbol,
  onSurfed,
  onClose,
}: UrgeSurfModalProps) {
  const [remaining, setRemaining] = useState(TOTAL_SEC);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (paused || remaining <= 0) return;
    const t = window.setInterval(() => {
      setRemaining((r) => Math.max(0, r - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [paused, remaining]);

  // 14-second physiological breathing loop: 0-3 Inhale, 4-7 Hold, 8-13 Exhale
  const elapsed = TOTAL_SEC - remaining;
  const cycleSec = elapsed % 14;
  const breathPhase =
    cycleSec < 4 ? 'Inhale deeply' : cycleSec < 8 ? 'Hold steady' : 'Slow exhale';
  const orbScale = cycleSec < 4 ? 1.18 : cycleSec < 8 ? 1.18 : 0.84;

  const pct = ((TOTAL_SEC - remaining) / TOTAL_SEC) * 100;

  return createPortal(
    <div
      className="fixed inset-0 z-[88] flex items-center justify-center bg-black/80 backdrop-blur-lg p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`SOS Urge Surfer for ${vice.title}`}
    >
      <div
        className="w-full max-w-md os-modal rounded-[26px] p-6 sm:p-7 animate-modal-in text-center relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.14), transparent 62%)',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--sky-soft)] border border-[var(--sky-ring)] text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--sky)]">
            <Waves className="w-3 h-3" />
            SOS Urge Surf
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close SOS modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h2 className="text-lg font-bold tracking-tight">{vice.title}</h2>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          A craving chemistry wave peaks &amp; fades in 90 seconds if you don&apos;t feed it.
        </p>

        {/* Breathing Orb */}
        <div className="my-8 flex flex-col items-center justify-center relative h-[190px]">
          <div
            className="w-36 h-36 rounded-full flex flex-col items-center justify-center transition-transform duration-[3200ms] ease-in-out"
            style={{
              transform: `scale(${paused ? 1 : orbScale})`,
              background:
                'radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(16,185,129,0.12) 60%, transparent 100%)',
              border: '1px solid rgba(56,189,248,0.45)',
              boxShadow: '0 0 48px rgba(56,189,248,0.22), inset 0 0 24px rgba(56,189,248,0.16)',
            }}
          >
            <span className="font-mono-num text-4xl font-bold tracking-tight">
              {remaining}
              <span className="text-base font-medium text-[var(--text-muted)]">s</span>
            </span>
            <span className="text-[11px] font-semibold text-[var(--sky)] mt-1">
              {remaining === 0 ? 'Wave passed' : paused ? 'Paused' : breathPhase}
            </span>
          </div>
        </div>

        {/* Progress hairline */}
        <div className="h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden mb-5">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, var(--sky), var(--accent))',
            }}
          />
        </div>

        {/* Clean streak at stake + savings */}
        <div className="grid grid-cols-3 divide-x divide-[var(--hairline)] p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] mb-4">
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">At Stake</div>
            <div className="font-mono-num text-sm font-bold text-[var(--accent)] mt-0.5">
              {formatCleanDuration(cleanMs)}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Saved Time</div>
            <div className="font-mono-num text-sm font-bold text-[var(--sky)] mt-0.5">
              {(minutesSaved / 60).toFixed(1)}h
            </div>
          </div>
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Saved</div>
            <div className="font-mono-num text-sm font-bold text-[var(--amber)] mt-0.5">
              {currencySymbol}{moneySaved.toLocaleString()}
            </div>
          </div>
        </div>

        {vice.floorDescription && (
          <p className="text-xs text-[var(--text-secondary)] mb-5">
            <span className="text-[var(--amber)] font-semibold">Emergency step: </span>
            {vice.floorDescription}
          </p>
        )}

        <div className="flex gap-2.5">
          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="os-btn-secondary px-4 py-3 text-xs font-semibold"
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onSurfed();
              onClose();
            }}
            className="os-btn-primary flex-1 py-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" />
            I Surfed It (+1 Save)
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
