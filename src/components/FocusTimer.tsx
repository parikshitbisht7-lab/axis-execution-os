import { useEffect, useState } from 'react';
import { Headphones, Minimize2, Pause, Play, RotateCcw, Square, Timer, X } from 'lucide-react';
import { useAppState } from '../hooks/useAppState';
import { formatTimer, type PomodoroPhase, type TimerMode } from '../hooks/useTimer';
import {
  setSoundscapeVolume,
  startSoundscape,
  stopSoundscape,
  type SoundscapeType,
} from '../utils/soundscape';

export interface TimerController {
  mode: TimerMode;
  phase: PomodoroPhase;
  focusMin: number;
  breakMin: number;
  linkedHabitId: string | null;
  setLinkedHabitId: (id: string | null) => void;
  linkedMitId: string | null;
  setLinkedMitId: (id: string | null) => void;
  running: boolean;
  elapsedSec: number;
  displaySec: number;
  targetSec: number;
  progress: number;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  applyPreset: (focus: number, brk: number) => void;
  switchMode: (mode: TimerMode) => void;
  stopAndLog: () => void;
  setPhase: (phase: PomodoroPhase) => void;
}

interface FocusTimerProps {
  timer: TimerController;
}

export function FocusTimerModal({ timer }: FocusTimerProps) {
  const { data, today } = useAppState();
  const [customFocusDraft, setCustomFocusDraft] = useState<number | null>(null);
  const [customBreakDraft, setCustomBreakDraft] = useState<number | null>(null);
  const [soundscape, setSoundscape] = useState<SoundscapeType>('off');
  const [volume, setVolume] = useState(0.6);
  const customFocus = customFocusDraft ?? timer.focusMin;
  const customBreak = customBreakDraft ?? timer.breakMin;

  useEffect(() => {
    if (soundscape !== 'off' && timer.running) {
      startSoundscape(soundscape, volume);
    } else if (!timer.running && soundscape !== 'off') {
      stopSoundscape();
    }
  }, [soundscape, timer.running, volume]);

  useEffect(() => {
    setSoundscapeVolume(volume);
  }, [volume]);

  const timedHabits = data.habits.filter((h) => !h.archived && h.mode === 'build' && h.type === 'timed');
  const todayMits = data.mits.filter((m) => m.date === today && !m.completed);

  useEffect(() => {
    if (!timer.isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') timer.setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [timer]);

  if (!timer.isOpen) return null;

  const activeHabit = timedHabits.find((h) => h.id === timer.linkedHabitId);
  const activeMit = todayMits.find((m) => m.id === timer.linkedMitId);
  const size = 256;
  const center = size / 2;
  const radius = 108;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    timer.mode === 'pomodoro' ? circumference - timer.progress * circumference : circumference * 0.25;
  const accent = timer.phase === 'break' ? 'var(--emerald)' : 'var(--sky)';
  const glow = timer.phase === 'break' ? 'rgba(16,185,129,0.28)' : 'rgba(56,189,248,0.28)';

  const dialTicks = Array.from({ length: 60 }, (_, i) => {
    const rad = (((i * 360) / 60 - 90) * Math.PI) / 180;
    const major = i % 5 === 0;
    const rOut = size / 2 - 2;
    const rIn = rOut - (major ? 6 : 3);
    return {
      x1: center + rIn * Math.cos(rad),
      y1: center + rIn * Math.sin(rad),
      x2: center + rOut * Math.cos(rad),
      y2: center + rOut * Math.sin(rad),
      major,
    };
  });

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Distraction-Free Focus Timer"
    >
      <div
        className="w-full max-w-[440px] os-modal rounded-[24px] p-6 sm:p-7 animate-modal-in relative overflow-hidden"
        style={{
          backgroundImage: timer.running
            ? `radial-gradient(circle at 50% 38%, ${timer.phase === 'break' ? 'rgba(16,185,129,0.09)' : 'rgba(56,189,248,0.09)'}, transparent 62%)`
            : undefined,
        }}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-[var(--sky-soft)] text-[var(--sky)]">
              <Timer className="w-3.5 h-3.5" />
            </span>
            <h2 className="text-sm font-semibold tracking-tight">Focus Session</h2>
            {timer.mode === 'pomodoro' && (
              <span
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-[0.14em] border ${
                  timer.phase === 'focus'
                    ? 'bg-[var(--sky-soft)] border-[var(--sky-ring)] text-[var(--sky)]'
                    : 'bg-[var(--emerald-soft)] border-[var(--emerald-ring)] text-[var(--emerald)]'
                }`}
              >
                {timer.phase}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => timer.setIsOpen(false)}
              title="Minimize timer (keeps running)"
              aria-label="Minimize timer"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => timer.setIsOpen(false)}
              aria-label="Close timer panel"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Segmented Pill */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] mb-5">
          {(['pomodoro', 'stopwatch'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => timer.switchMode(m)}
              className={`py-2 rounded-lg text-xs font-semibold capitalize transition-all ${
                timer.mode === m
                  ? 'bg-[var(--card-elevated)] text-[var(--text)] shadow-sm border border-[var(--border)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Presets */}
        {timer.mode === 'pomodoro' && (
          <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
            {[
              [25, 5],
              [50, 10],
            ].map(([f, b]) => {
              const active = timer.focusMin === f && timer.breakMin === b;
              return (
                <button
                  key={`${f}-${b}`}
                  type="button"
                  onClick={() => timer.applyPreset(f, b)}
                  className={`px-3 py-1.5 rounded-full border text-xs font-mono-num font-semibold transition-colors ${
                    active
                      ? 'border-[var(--sky-ring)] bg-[var(--sky-soft)] text-[var(--sky)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  {f} / {b}
                </button>
              );
            })}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                timer.applyPreset(customFocus, customBreak);
                setCustomFocusDraft(null);
                setCustomBreakDraft(null);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="number"
                min={1}
                max={180}
                value={customFocus}
                onChange={(e) => setCustomFocusDraft(Number(e.target.value))}
                aria-label="Custom focus minutes"
                className="os-input w-12 px-1.5 py-1 text-center text-xs font-mono-num"
              />
              <span className="text-[var(--text-muted)] text-xs">/</span>
              <input
                type="number"
                min={1}
                max={60}
                value={customBreak}
                onChange={(e) => setCustomBreakDraft(Number(e.target.value))}
                aria-label="Custom break minutes"
                className="os-input w-10 px-1.5 py-1 text-center text-xs font-mono-num"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg border border-[var(--border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
              >
                Set
              </button>
            </form>
          </div>
        )}

        {/* Precision Dial Clock */}
        <div className="flex flex-col items-center justify-center my-4">
          <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} aria-hidden="true">
              {dialTicks.map((t, i) => (
                <line
                  key={i}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={t.major ? 'var(--border-strong)' : 'var(--hairline)'}
                  strokeWidth={t.major ? 1.4 : 1}
                  strokeLinecap="round"
                />
              ))}
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke="var(--hairline)"
                strokeWidth={7}
              />
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={accent}
                strokeWidth={7}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${center} ${center})`}
                className={timer.mode === 'stopwatch' && timer.running ? 'animate-pulse' : ''}
                style={{
                  transition: 'stroke-dashoffset 250ms linear',
                  filter: timer.running ? `drop-shadow(0 0 12px ${glow})` : undefined,
                }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-7">
              <span className="font-mono-num text-[52px] font-bold tracking-[-0.04em] leading-none">
                {formatTimer(timer.displaySec)}
              </span>
              <span className="mt-2.5 text-[11px] font-medium text-[var(--text-secondary)] truncate max-w-[180px]">
                {activeHabit
                  ? `→ ${activeHabit.title}`
                  : activeMit
                  ? `→ ${activeMit.title}`
                  : 'Unlinked session'}
              </span>
              {timer.mode === 'pomodoro' && (
                <button
                  type="button"
                  onClick={() => timer.setPhase(timer.phase === 'focus' ? 'break' : 'focus')}
                  className="mt-2 text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text)] underline-offset-2 hover:underline"
                >
                  Switch to {timer.phase === 'focus' ? 'Break' : 'Focus'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tactile Controls */}
        <div className="flex items-center justify-center gap-3.5 my-5">
          <button
            type="button"
            onClick={timer.reset}
            aria-label="Reset timer"
            className="w-11 h-11 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={timer.toggle}
            aria-label={timer.running ? 'Pause timer' : 'Start timer'}
            className="h-14 px-9 rounded-full bg-[var(--text)] text-[var(--bg)] font-semibold text-sm flex items-center gap-2 hover:opacity-92 active:scale-[0.97] transition"
            style={{ boxShadow: 'var(--shadow-cta)' }}
          >
            {timer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            {timer.running ? 'Pause' : timer.elapsedSec > 0 ? 'Resume' : 'Start'}
          </button>

          <button
            type="button"
            onClick={timer.stopAndLog}
            disabled={timer.elapsedSec < 60}
            title={
              timer.elapsedSec >= 60
                ? `Finish & log ${Math.round(timer.elapsedSec / 60)}m`
                : 'Runs for at least 1 min to log'
            }
            aria-label="Finish and log session"
            className="w-11 h-11 rounded-full border border-[var(--emerald-ring)] bg-[var(--emerald-soft)] flex items-center justify-center text-[var(--emerald)] disabled:opacity-30 disabled:cursor-not-allowed transition"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>

        {/* Offline Procedural Ambient Soundscapes */}
        <div className="mb-4 p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
              <Headphones className="w-3.5 h-3.5 text-[var(--sky)]" />
              Focus Soundscape
            </span>
            {soundscape !== 'off' && (
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Soundscape volume"
                className="w-20 accent-[var(--sky)] cursor-pointer"
              />
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {([
              { id: 'off', label: 'Off' },
              { id: 'brown', label: 'Brown' },
              { id: 'rain', label: 'Rain' },
              { id: 'gamma40', label: '40Hz' },
            ] as const).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSoundscape(s.id);
                  if (s.id === 'off') stopSoundscape();
                  else if (timer.running) startSoundscape(s.id, volume);
                }}
                className={`py-1.5 rounded-lg border text-[11px] font-semibold transition-all ${
                  soundscape === s.id
                    ? 'border-[var(--sky-ring)] bg-[var(--sky-soft)] text-[var(--sky)]'
                    : 'border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Link selectors */}
        <div className="grid sm:grid-cols-2 gap-2.5 pt-4 border-t border-[var(--hairline)]">
          <div>
            <label htmlFor="timer-habit" className="block text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
              Auto-log Timed Habit
            </label>
            <select
              id="timer-habit"
              value={timer.linkedHabitId ?? ''}
              onChange={(e) => {
                timer.setLinkedHabitId(e.target.value || null);
                if (e.target.value) timer.setLinkedMitId(null);
              }}
              className="os-input w-full px-2.5 py-2 text-xs"
            >
              <option value="">None</option>
              {timedHabits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title} ({h.target}m)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="timer-mit" className="block text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
              Or link Today&apos;s MIT
            </label>
            <select
              id="timer-mit"
              value={timer.linkedMitId ?? ''}
              onChange={(e) => {
                timer.setLinkedMitId(e.target.value || null);
                if (e.target.value) timer.setLinkedHabitId(null);
              }}
              className="os-input w-full px-2.5 py-2 text-xs"
            >
              <option value="">None</option>
              {todayMits.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
