import type { CoachInsight } from '../utils/coach';

interface CoachPanelProps {
  insights: CoachInsight[];
  title?: string;
}

const HORIZON_LABEL = {
  past: 'Past',
  present: 'Present',
  future: 'Future',
} as const;

export function CoachPanel({ insights, title = 'Coach Diagnostics' }: CoachPanelProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h2 className="text-[16px] font-medium tracking-[-0.02em]">{title}</h2>
        <span className="text-[11.5px] text-[var(--text-muted)]">Past · Present · Future</span>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {insights.map((ins) => {
          const color =
            ins.tone === 'emerald'
              ? 'var(--accent)'
              : ins.tone === 'amber'
              ? 'var(--amber)'
              : ins.tone === 'danger'
              ? 'var(--danger)'
              : 'var(--sky)';
          return (
            <article key={ins.id} className="os-card p-5 space-y-2.5">
              <div className="flex items-center gap-2">
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }}
                />
                <span className="text-[10.5px] font-medium tracking-[0.06em] uppercase text-[var(--text-muted)]">
                  {HORIZON_LABEL[ins.horizon]}
                </span>
              </div>
              <h3 className="text-[14px] font-medium leading-snug tracking-[-0.015em]">
                {ins.title}
              </h3>
              <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                {ins.detail}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
