import { RotateCcw, X } from 'lucide-react';
import { useAppState } from '../hooks/useAppState';
import { cn } from '../utils/cn';

export function ToastContainer() {
  const { toasts, dismissToast, undo, canUndo } = useAppState();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-5 right-4 z-[95] flex flex-col gap-2 max-w-[min(92vw,380px)] pointer-events-none"
      aria-live="polite"
      aria-relevant="additions"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'pointer-events-auto flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium shadow-xl animate-fade-up backdrop-blur-xl',
            'bg-[var(--card-solid)]/95 text-[var(--text)]',
            t.tone === 'emerald' && 'border-[var(--accent-ring)]',
            t.tone === 'amber' && 'border-[var(--amber-ring)]',
            t.tone === 'danger' && 'border-[var(--danger-ring)]',
            t.tone === 'neutral' && 'border-[var(--border-strong)]'
          )}
        >
          <span className="leading-snug flex-1">{t.text}</span>
          {canUndo && t.text.toLowerCase().includes('undo') && (
            <button
              type="button"
              onClick={() => {
                undo();
                dismissToast(t.id);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-bold hover:opacity-90 shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-[var(--text-muted)] hover:text-[var(--text)] p-0.5 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
