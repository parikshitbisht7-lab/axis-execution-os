import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, ChevronRight, Pause, Play, Sparkles, X } from 'lucide-react';
import { TIME_BLOCKS, type Habit, type TimeBlockSlot } from '../types/models';
import { getHabitColorHex } from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { formatTimer } from '../hooks/useTimer';
import { playCheckPop, playSuccessChord } from '../utils/audio';

interface RoutinePlayerProps {
  slot: TimeBlockSlot;
  habits: Habit[];
  onClose: () => void;
}

/**
 * Routinery-inspired sequential guided stack runner for Morning / Deep Work / Afternoon / Evening blocks.
 */
export function RoutinePlayer({ slot, habits, onClose }: RoutinePlayerProps) {
  const { data, today, setHabitStatus } = useAppState();
  const blockInfo = TIME_BLOCKS.find((t) => t.id === slot);

  const [idx, setIdx] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [running, setRunning] = useState(true);
  const [totalSessionSec, setTotalSessionSec] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);

  const finished = idx >= habits.length;
  const current = !finished ? habits[idx] : undefined;
  const accentHex = current ? getHabitColorHex(current.color) : 'var(--accent)';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!running || finished) return;
    const t = window.setInterval(() => {
      setSecondsElapsed((s) => s + 1);
      setTotalSessionSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, finished]);

  const advance = (action: 'full' | 'floor' | 'skip') => {
    if (current) {
      if (action === 'full') {
        setHabitStatus(current.id, today, 'full');
        setCompletedCount((c) => c + 1);
        if (data.settings.soundEnabled) {
          if (idx + 1 >= habits.length) playSuccessChord();
          else playCheckPop();
        }
      } else if (action === 'floor') {
        setHabitStatus(current.id, today, 'floor');
        setCompletedCount((c) => c + 1);
        if (data.settings.soundEnabled) {
          if (idx + 1 >= habits.length) playSuccessChord();
          else playCheckPop();
        }
      }
    }
    setSecondsElapsed(0);
    setIdx((i) => i + 1);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[88] flex items-center justify-center bg-black/82 backdrop-blur-lg p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Guided ${blockInfo?.label ?? ''} Routine Runner`}
    >
      <div
        className="w-full max-w-md os-modal rounded-[26px] p-6 sm:p-7 animate-modal-in relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundImage: `radial-gradient(circle at 50% 25%, color-mix(in srgb, ${accentHex} 16%, transparent), transparent 64%)`,
        }}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className="os-eyebrow">{blockInfo?.label ?? 'Routine'} Stack</div>
            <div className="font-mono-num text-xs text-[var(--text-muted)] mt-0.5">
              {finished ? 'Completed' : `Step ${idx + 1} of ${habits.length}`}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close routine runner"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper progress */}
        <div className="flex gap-1.5 mb-6">
          {habits.map((h, i) => (
            <div
              key={h.id}
              className="h-1 flex-1 rounded-full transition-colors"
              style={{
                backgroundColor:
                  i < idx
                    ? getHabitColorHex(h.color)
                    : i === idx
                    ? 'var(--text)'
                    : 'var(--surface-subtle)',
              }}
            />
          ))}
        </div>

        {finished ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-[var(--accent-soft)] border border-[var(--accent-ring)] text-[var(--accent)]">
              <Sparkles className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Stack Complete</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {completedCount}/{habits.length} habits locked in {formatTimer(totalSessionSec)}.
              </p>
            </div>
            <button type="button" onClick={onClose} className="os-btn-primary px-6 py-3 text-xs w-full">
              Back to Command Center
            </button>
          </div>
        ) : current ? (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <span
                className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.12em]"
                style={{
                  color: accentHex,
                  backgroundColor: `color-mix(in srgb, ${accentHex} 16%, transparent)`,
                  border: `1px solid color-mix(in srgb, ${accentHex} 40%, transparent)`,
                }}
              >
                {current.type === 'timed' ? `${current.target} min target` : current.type === 'quantitative' ? `${current.target} ${current.unit}` : 'Execute Now'}
              </span>
              <h2 className="text-2xl font-bold tracking-tight">{current.title}</h2>
              {current.cueTrigger && (
                <p className="text-xs text-[var(--text-secondary)]">
                  {current.cueTrigger} → {current.cueAction}
                </p>
              )}
            </div>

            <div className="flex flex-col items-center justify-center py-4">
              <div className="font-mono-num text-5xl font-bold tracking-[-0.04em]">
                {formatTimer(secondsElapsed)}
              </div>
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border)] text-xs text-[var(--text-secondary)] hover:text-[var(--text)]"
              >
                {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {running ? 'Pause' : 'Resume'}
              </button>
            </div>

            <div className="text-center text-xs text-[var(--text-muted)] px-3 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)]">
              <span className="text-[var(--amber)] font-semibold">Bad-day floor: </span>
              {current.floorDescription}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => advance('full')}
                className="os-btn-primary w-full py-3.5 text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" strokeWidth={2.8} />
                Complete &amp; Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => advance('floor')}
                  className="py-2.5 rounded-xl border border-[var(--amber-ring)] bg-[var(--amber-soft)] text-[var(--amber)] text-xs font-semibold inline-flex items-center justify-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  2m Floor Win
                </button>
                <button
                  type="button"
                  onClick={() => advance('skip')}
                  className="os-btn-secondary py-2.5 text-xs"
                >
                  Skip Step
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
