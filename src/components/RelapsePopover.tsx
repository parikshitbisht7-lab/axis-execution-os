import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flame, X } from 'lucide-react';
import { RELAPSE_TRIGGERS } from '../types/models';

interface RelapsePopoverProps {
  viceTitle: string;
  onConfirm: (trigger: string) => void;
  onClose: () => void;
}

export function RelapsePopover({ viceTitle, onConfirm, onClose }: RelapsePopoverProps) {
  const [customTrigger, setCustomTrigger] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = (trigger: string) => {
    onConfirm(trigger.trim() || 'Unspecified');
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Log relapse for ${viceTitle}`}
    >
      <div
        className="w-full sm:max-w-sm os-modal rounded-t-[24px] sm:rounded-[22px] p-5 pb-7 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)]">
              <Flame className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold">Log Relapse + Trigger</h3>
              <p className="text-xs text-[var(--text-secondary)] truncate max-w-[230px]">
                {viceTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-muted)] mb-3">
          Resets clean streak to 0m now and logs the trigger into Analytics.
        </p>

        <div className="grid grid-cols-2 gap-2 mb-3">
          {RELAPSE_TRIGGERS.map((trigger) => (
            <button
              key={trigger}
              type="button"
              onClick={() => submit(trigger)}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text)] hover:border-[var(--danger)]/60 hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] transition-colors text-left"
            >
              {trigger}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(customTrigger);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={customTrigger}
            onChange={(e) => setCustomTrigger(e.target.value)}
            placeholder="Custom trigger (e.g. skipped lunch)..."
            className="os-input flex-1 px-3 py-2 text-xs"
            maxLength={60}
          />
          <button
            type="submit"
            disabled={!customTrigger.trim()}
            className="px-3.5 py-2 rounded-xl bg-[var(--danger)] text-white text-xs font-semibold disabled:opacity-40"
          >
            Log
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}
