import { useCallback, useEffect, useRef, useState } from 'react';
import { playTimerChime } from '../utils/audio';

export type TimerMode = 'pomodoro' | 'stopwatch';
export type PomodoroPhase = 'focus' | 'break';

interface UseTimerOptions {
  defaultFocusMin: number;
  defaultBreakMin: number;
  soundEnabled: boolean;
  onComplete: (payload: {
    habitId: string | null;
    mitId: string | null;
    mode: TimerMode;
    durationSeconds: number;
    startedAt: number;
    endedAt: number;
  }) => void;
}

export function useTimer({
  defaultFocusMin,
  defaultBreakMin,
  soundEnabled,
  onComplete,
}: UseTimerOptions) {
  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  const [focusOverride, setFocusOverride] = useState<number | null>(null);
  const [breakOverride, setBreakOverride] = useState<number | null>(null);
  const [linkedHabitId, setLinkedHabitId] = useState<string | null>(null);
  const [linkedMitId, setLinkedMitId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const focusMin = focusOverride ?? defaultFocusMin;
  const breakMin = breakOverride ?? defaultBreakMin;

  const startedAtRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const segmentStartRef = useRef<number | null>(null);

  const targetSec =
    mode === 'pomodoro' ? (phase === 'focus' ? focusMin : breakMin) * 60 : 0;

  const completeRef = useRef(onComplete);
  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  const finishCurrentSession = useCallback(
    (forcedSeconds?: number, autoSwitchBreak = false) => {
      const endedAt = Date.now();
      const totalSec = forcedSeconds ?? Math.round((accumulatedMsRef.current + (segmentStartRef.current ? endedAt - segmentStartRef.current : 0)) / 1000);
      const startedAt = startedAtRef.current ?? endedAt - totalSec * 1000;

      setRunning(false);
      segmentStartRef.current = null;
      accumulatedMsRef.current = 0;
      startedAtRef.current = null;
      setElapsedSec(0);

      if (phase === 'focus' && totalSec >= 60) {
        completeRef.current({
          habitId: linkedHabitId,
          mitId: linkedMitId,
          mode,
          durationSeconds: totalSec,
          startedAt,
          endedAt,
        });
      }

      if (soundEnabled) playTimerChime();

      if (autoSwitchBreak && mode === 'pomodoro') {
        setPhase((p) => (p === 'focus' ? 'break' : 'focus'));
      }
    },
    [linkedHabitId, linkedMitId, mode, phase, soundEnabled]
  );

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      const ms = accumulatedMsRef.current + (segmentStartRef.current ? now - segmentStartRef.current : 0);
      const sec = Math.floor(ms / 1000);
      setElapsedSec(sec);
      if (mode === 'pomodoro' && targetSec > 0 && sec >= targetSec) {
        finishCurrentSession(targetSec, true);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [running, mode, targetSec, finishCurrentSession]);

  const start = useCallback(() => {
    const now = Date.now();
    if (!startedAtRef.current) startedAtRef.current = now;
    segmentStartRef.current = now;
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    if (segmentStartRef.current) {
      accumulatedMsRef.current += Date.now() - segmentStartRef.current;
      segmentStartRef.current = null;
    }
    setRunning(false);
  }, []);

  const toggle = useCallback(() => {
    if (running) pause();
    else start();
  }, [running, pause, start]);

  const reset = useCallback(() => {
    setRunning(false);
    segmentStartRef.current = null;
    accumulatedMsRef.current = 0;
    startedAtRef.current = null;
    setElapsedSec(0);
  }, []);

  const applyPreset = useCallback((focus: number, brk: number) => {
    setRunning(false);
    segmentStartRef.current = null;
    accumulatedMsRef.current = 0;
    startedAtRef.current = null;
    setElapsedSec(0);
    setMode('pomodoro');
    setPhase('focus');
    setFocusOverride(Math.max(1, Math.min(180, focus)));
    setBreakOverride(Math.max(1, Math.min(60, brk)));
  }, []);

  const switchMode = useCallback((nextMode: TimerMode) => {
    setRunning(false);
    segmentStartRef.current = null;
    accumulatedMsRef.current = 0;
    startedAtRef.current = null;
    setElapsedSec(0);
    setPhase('focus');
    setMode(nextMode);
  }, []);

  const launchForHabit = useCallback((habitId: string, minutes: number) => {
    setRunning(false);
    segmentStartRef.current = null;
    accumulatedMsRef.current = 0;
    startedAtRef.current = null;
    setElapsedSec(0);
    setLinkedHabitId(habitId);
    setLinkedMitId(null);
    setMode('pomodoro');
    setPhase('focus');
    setFocusOverride(Math.max(1, Math.min(180, minutes || 25)));
    setIsOpen(true);
    // Start immediately (1-tap rule!)
    const now = Date.now();
    startedAtRef.current = now;
    segmentStartRef.current = now;
    setRunning(true);
  }, []);

  const launchForMIT = useCallback((mitId: string) => {
    setLinkedMitId(mitId);
    setLinkedHabitId(null);
    setIsOpen(true);
    if (!running) {
      const now = Date.now();
      if (!startedAtRef.current) startedAtRef.current = now;
      segmentStartRef.current = now;
      setRunning(true);
    }
  }, [running]);

  const stopAndLog = useCallback(() => {
    if (elapsedSec >= 60) {
      finishCurrentSession(elapsedSec, false);
    } else {
      reset();
    }
  }, [elapsedSec, finishCurrentSession, reset]);

  const displaySec =
    mode === 'pomodoro' ? Math.max(0, targetSec - elapsedSec) : elapsedSec;

  const progress =
    mode === 'pomodoro' && targetSec > 0 ? Math.min(1, elapsedSec / targetSec) : 0;

  return {
    mode,
    phase,
    focusMin,
    breakMin,
    linkedHabitId,
    setLinkedHabitId,
    linkedMitId,
    setLinkedMitId,
    running,
    elapsedSec,
    displaySec,
    targetSec,
    progress,
    isOpen,
    setIsOpen,
    start,
    pause,
    toggle,
    reset,
    applyPreset,
    switchMode,
    launchForHabit,
    launchForMIT,
    stopAndLog,
    setPhase,
  };
}

export function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
