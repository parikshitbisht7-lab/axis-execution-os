import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { MISS_REASONS, type MissReason } from '../types/models';

interface MissReasonPopoverProps {
  habitTitle: string;
  currentReason?: MissReason;
  onSelect: (reason: MissReason) => void;
  onClear?: () => void;
  onClose: () => void;
}

export function MissReasonPopover({
  habitTitle,
  currentReason,
  onSelect,
  onClear,
  onClose,
}: MissReasonPopoverProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Tag miss reason for ${habitTitle}`}
    >
      <div
        className="w-full sm:max-w-sm os-modal rounded-t-[24px] sm:rounded-[22px] p-5 pb-7 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)]">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold">Log Miss &amp; Excuse Tag</h3>
              <p className="text-xs text-[var(--text-secondary)] truncate max-w-[230px]">
                {habitTitle}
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
          1-tap honesty. Which failure mode caused today&apos;s miss?
        </p>

        <div className="grid grid-cols-2 gap-2">
          {MISS_REASONS.map((reason) => {
            const active = currentReason === reason;
            return (
              <button
                key={reason}
                type="button"
                onClick={() => {
                  onSelect(reason);
                  onClose();
                }}
                className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)] hover:border-[var(--danger)]/60'
                }`}
              >
                {reason}
              </button>
            );
          })}
        </div>

        {onClear && (
          <button
            type="button"
            onClick={() => {
              onClear();
              onClose();
            }}
            className="mt-3 w-full py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
          >
            Reset / Clear status for today
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
