import { useState } from 'react';
import { Lock, MailOpen, Plus, Trash2 } from 'lucide-react';
import { useAppState } from '../hooks/useAppState';
import { addDays, diffDays, formatReadableDate } from '../utils/dates';

export function FutureLetters() {
  const { data, today, addFutureLetter, deleteFutureLetter } = useAppState();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [unlockOffset, setUnlockOffset] = useState(30);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    addFutureLetter({
      title: title.trim(),
      body: body.trim(),
      unlockDate: addDays(today, Math.max(1, unlockOffset)),
    });
    setTitle('');
    setBody('');
    setOpen(false);
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-[18px] font-medium tracking-[-0.025em]">Time Capsules</h2>
          <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
            Letters sealed to your future self until the unlock date.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="os-btn-secondary px-4 py-2 text-[12px] inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Seal letter
        </button>
      </div>

      {open && (
        <form onSubmit={handleSubmit} className="os-card p-6 space-y-3.5">
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g., Day 90 standard check)"
            className="os-input w-full px-4 py-2.5 text-[13px]"
          />
          <textarea
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the standard you refuse to negotiate with your future self…"
            className="os-input w-full px-4 py-2.5 text-[13px] resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="seg-track">
              {[7, 30, 66, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setUnlockOffset(d)}
                  className={`seg-pill px-3 py-1 font-mono-num ${unlockOffset === d ? 'seg-pill-active' : ''}`}
                >
                  +{d}d
                </button>
              ))}
            </div>
            <button type="submit" className="os-btn-primary px-5 py-2 text-[12px] inline-flex items-center gap-1.5">
              <Lock className="w-3 h-3" />
              Seal capsule
            </button>
          </div>
        </form>
      )}

      {data.futureLetters.length === 0 ? (
        <div className="os-card p-10 text-center text-[12.5px] text-[var(--text-muted)]">
          No capsules sealed yet.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {data.futureLetters.map((letter) => {
            const unlocked = today >= letter.unlockDate;
            const daysLeft = Math.max(0, diffDays(letter.unlockDate, today));
            return (
              <article key={letter.id} className="group os-card p-6 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        unlocked
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {unlocked ? <MailOpen className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[14.5px] font-medium truncate tracking-[-0.015em]">{letter.title}</h3>
                      <p className="text-[11.5px] font-mono-num text-[var(--text-muted)] mt-0.5">
                        {unlocked
                          ? `Unlocked · ${formatReadableDate(letter.createdDate)}`
                          : `Opens in ${daysLeft}d · ${formatReadableDate(letter.unlockDate)}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteFutureLetter(letter.id)}
                    aria-label={`Delete ${letter.title}`}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] opacity-75 lg:opacity-0 lg:group-hover:opacity-100 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {unlocked ? (
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed italic">
                    “{letter.body}”
                  </p>
                ) : (
                  <div className="bento-well py-3 px-4 text-[11.5px] font-mono-num text-[var(--text-muted)] text-center">
                    Sealed until {letter.unlockDate}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
