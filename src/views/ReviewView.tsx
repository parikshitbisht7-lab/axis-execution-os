import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Minus,
} from 'lucide-react';
import type { WeeklyReview } from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { computeWeekSummary } from '../utils/engine';
import { buildWeeklyMarkdown } from '../utils/scorecard';
import { addDays, formatWeekRange, getStartOfWeekMonday } from '../utils/dates';
import { cn } from '../utils/cn';

function Delta({ current, prev, invert = false, suffix = '' }: { current: number; prev: number; invert?: boolean; suffix?: string }) {
  const diff = current - prev;
  if (diff === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-num text-[var(--text-muted)]">
        <Minus className="w-3 h-3" /> 0{suffix}
      </span>
    );
  }
  const good = invert ? diff < 0 : diff > 0;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-[11px] font-mono-num font-medium',
        good ? 'text-[var(--accent)]' : 'text-[var(--danger)]'
      )}
    >
      {diff > 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {diff > 0 ? '+' : ''}
      {diff}
      {suffix}
    </span>
  );
}

function WeeklyReviewForm({
  weekKey,
  existing,
  onSave,
}: {
  weekKey: string;
  existing?: WeeklyReview;
  onSave: (review: Omit<WeeklyReview, 'completedAt'>) => void;
}) {
  const [worked, setWorked] = useState(existing?.worked ?? '');
  const [broke, setBroke] = useState(existing?.broke ?? '');
  const [strictRule, setStrictRule] = useState(existing?.strictRule ?? '');
  const canSave = worked.trim().length > 0 && broke.trim().length > 0 && strictRule.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    onSave({
      weekKey,
      worked: worked.trim(),
      broke: broke.trim(),
      strictRule: strictRule.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="os-card p-6 sm:p-7 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-medium tracking-[-0.02em]">Reflections</h2>
          <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
            Three honest answers to close the week cleanly.
          </p>
        </div>
        {existing && (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent)]">
            <CheckCircle2 className="w-4 h-4" /> Locked
          </span>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="rev-worked" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
            1. What worked?
          </label>
          <textarea
            id="rev-worked"
            required
            rows={2}
            value={worked}
            onChange={(e) => setWorked(e.target.value)}
            placeholder="Which habit stack or routine delivered?"
            className="os-input w-full px-4 py-3 text-[13px] resize-none"
          />
        </div>

        <div>
          <label htmlFor="rev-broke" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
            2. What broke?
          </label>
          <textarea
            id="rev-broke"
            required
            rows={2}
            value={broke}
            onChange={(e) => setBroke(e.target.value)}
            placeholder="Where did standards slip?"
            className="os-input w-full px-4 py-3 text-[13px] resize-none"
          />
        </div>

        <div>
          <label htmlFor="rev-rule" className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
            3. One strict rule for next week
          </label>
          <textarea
            id="rev-rule"
            required
            rows={2}
            value={strictRule}
            onChange={(e) => setStrictRule(e.target.value)}
            placeholder="One binary, enforceable standard…"
            className="os-input w-full px-4 py-3 text-[13px] resize-none"
          />
        </div>
      </div>

      <div className="flex justify-end pt-3 border-t border-[var(--hairline)]">
        <button type="submit" disabled={!canSave} className="os-btn-primary px-6 py-2.5 text-[12.5px]">
          {existing ? 'Update review' : 'Lock review'}
        </button>
      </div>
    </form>
  );
}

export function ReviewView() {
  const { data, today, saveWeeklyReview, notify } = useAppState();
  const currentWeekMon = useMemo(() => getStartOfWeekMonday(today), [today]);
  const [selectedWeekMon, setSelectedWeekMon] = useState(currentWeekMon);
  const [copied, setCopied] = useState(false);

  const prevWeekMon = useMemo(() => addDays(selectedWeekMon, -7), [selectedWeekMon]);
  const thisWeek = useMemo(
    () => computeWeekSummary(data, selectedWeekMon, today),
    [data, selectedWeekMon, today]
  );
  const lastWeek = useMemo(
    () => computeWeekSummary(data, prevWeekMon, today),
    [data, prevWeekMon, today]
  );

  const existing = data.reviews[selectedWeekMon];
  const pastReviews = useMemo(
    () => Object.values(data.reviews).sort((a, b) => b.weekKey.localeCompare(a.weekKey)),
    [data.reviews]
  );

  const handleCopyMarkdown = async () => {
    const md = buildWeeklyMarkdown(data, selectedWeekMon, today);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = md;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    notify('Weekly summary copied as Markdown.', 'emerald');
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-8 animate-fade-up">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-[var(--text-muted)]">Weekly comparison &amp; rule setting</p>
          <h1 className="text-[30px] sm:text-[36px] font-semibold tracking-[-0.04em] leading-[1.08] mt-1">
            Review
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="os-btn-secondary px-3.5 py-2 text-[12px] inline-flex items-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent)]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Markdown'}
          </button>

          <div className="seg-track px-1">
            <button
              type="button"
              onClick={() => setSelectedWeekMon(addDays(selectedWeekMon, -7))}
              aria-label="Previous week"
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[var(--card-hover)]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2.5 text-[11.5px] font-mono-num font-medium">
              {formatWeekRange(selectedWeekMon)}
            </span>
            <button
              type="button"
              disabled={selectedWeekMon >= currentWeekMon}
              onClick={() => setSelectedWeekMon(addDays(selectedWeekMon, 7))}
              aria-label="Next week"
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[var(--card-hover)] disabled:opacity-25"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Open Floating Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 px-1 pb-6 border-b border-[var(--hairline)]">
        {[
          { label: 'Exec score', cur: thisWeek.avgScore, prev: lastWeek.avgScore, suffix: '%' },
          { label: 'Full wins', cur: thisWeek.fullWins, prev: lastWeek.fullWins },
          { label: 'Floor wins', cur: thisWeek.floorWins, prev: lastWeek.floorWins },
          { label: 'Misses', cur: thisWeek.misses, prev: lastWeek.misses, invert: true },
          { label: 'MITs done', cur: thisWeek.mitsDone, prev: lastWeek.mitsDone },
          { label: 'Focus mins', cur: thisWeek.focusMinutes, prev: lastWeek.focusMinutes, suffix: 'm' },
        ].map((stat) => (
          <div key={stat.label} className="space-y-1.5">
            <div className="text-[11.5px] text-[var(--text-muted)]">{stat.label}</div>
            <div className="display-num text-[34px]">
              {stat.cur}
              <span className="text-[14px] text-[var(--text-muted)] ml-0.5">{stat.suffix ?? ''}</span>
            </div>
            <Delta current={stat.cur} prev={stat.prev} invert={stat.invert} suffix={stat.suffix} />
          </div>
        ))}
      </div>

      {/* Spotlights */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="os-card p-6 space-y-2">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--accent)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" /> Strongest
          </div>
          {thisWeek.strongestHabit ? (
            <>
              <div className="text-[16px] font-medium tracking-[-0.02em]">{thisWeek.strongestHabit.habit.title}</div>
              <div className="text-[12px] font-mono-num text-[var(--text-muted)]">
                {thisWeek.strongestHabit.rate}% this week
              </div>
            </>
          ) : (
            <div className="text-[12.5px] text-[var(--text-muted)]">Not enough data yet</div>
          )}
        </div>

        <div className="os-card p-6 space-y-2">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--danger)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--danger)]" /> Weakest
          </div>
          {thisWeek.weakestHabit ? (
            <>
              <div className="text-[16px] font-medium tracking-[-0.02em]">{thisWeek.weakestHabit.habit.title}</div>
              <div className="text-[12px] font-mono-num text-[var(--text-muted)]">
                {thisWeek.weakestHabit.rate}% this week
              </div>
            </>
          ) : (
            <div className="text-[12.5px] text-[var(--text-muted)]">Not enough data yet</div>
          )}
        </div>

        <div className="os-card p-6 space-y-2">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--amber)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" /> Top failure mode
          </div>
          {thisWeek.topExcuse ? (
            <>
              <div className="text-[16px] font-medium tracking-[-0.02em]">{thisWeek.topExcuse.reason}</div>
              <div className="text-[12px] font-mono-num text-[var(--text-muted)]">
                {thisWeek.topExcuse.count}× logged
                {thisWeek.relapses > 0 ? ` · ${thisWeek.relapses} relapse${thisWeek.relapses > 1 ? 's' : ''}` : ''}
              </div>
            </>
          ) : (
            <div className="text-[12.5px] text-[var(--accent)]">Zero excuses this week</div>
          )}
        </div>
      </div>

      <WeeklyReviewForm
        key={`${selectedWeekMon}-${existing?.completedAt ?? 'new'}`}
        weekKey={selectedWeekMon}
        existing={existing}
        onSave={saveWeeklyReview}
      />

      {pastReviews.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[14px] font-medium text-[var(--text-muted)] px-1">Archive</h2>
          <div className="space-y-3">
            {pastReviews.map((r) => (
              <article
                key={r.weekKey}
                className="os-card os-card-hover p-5 space-y-3 cursor-pointer"
                onClick={() => setSelectedWeekMon(r.weekKey)}
              >
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-mono-num font-medium">{formatWeekRange(r.weekKey)}</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {new Date(r.completedAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="grid sm:grid-cols-3 gap-4 text-[12.5px]">
                  <div>
                    <div className="text-[10.5px] font-medium text-[var(--accent)] mb-1">Worked</div>
                    <p className="text-[var(--text-secondary)] leading-relaxed">{r.worked}</p>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-medium text-[var(--danger)] mb-1">Broke</div>
                    <p className="text-[var(--text-secondary)] leading-relaxed">{r.broke}</p>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-medium text-[var(--amber)] mb-1">Rule</div>
                    <p className="text-[var(--text)] font-medium leading-relaxed">{r.strictRule}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
