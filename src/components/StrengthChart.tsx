import { useMemo, useState } from 'react';
import type { AppData } from '../types/models';
import { getHabitColorHex } from '../types/models';
import { formatReadableDate } from '../utils/dates';
import { computeStrengthSeries } from '../utils/engine';

interface StrengthChartProps {
  data: AppData;
  today: string;
  selectedHabitId: string;
  daysWindow: number;
}

/**
 * Generates a silky monotone-safe smooth cubic Bézier path through plotted points.
 */
function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function StrengthChart({ data, today, selectedHabitId, daysWindow }: StrengthChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const effectiveDays = Math.min(Math.max(daysWindow, 30), 120);
  const series = useMemo(
    () => computeStrengthSeries(data, selectedHabitId, effectiveDays, today),
    [data, selectedHabitId, effectiveDays, today]
  );

  const selectedHabit = data.habits.find((h) => h.id === selectedHabitId);
  const strokeHex = selectedHabit ? getHabitColorHex(selectedHabit.color) : 'var(--accent)';
  const latest = series.length > 0 ? series[series.length - 1].strength : 0;
  const activePt = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : series[series.length - 1];

  const W = 680;
  const H = 192;
  const padL = 28;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const points = series.map((pt, i) => {
    const x = padL + (series.length <= 1 ? chartW : (i / (series.length - 1)) * chartW);
    const y = padT + chartH - (pt.strength / 100) * chartH;
    return { ...pt, x, y };
  });

  const linePath = buildSmoothPath(points);
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
      : '';

  const autoY = padT + chartH - 0.75 * chartH;

  return (
    <div className="os-card p-6 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            {selectedHabit ? selectedHabit.title : 'Overall Habit Strength'} · Exponential Smoothing
          </div>
          <h3 className="text-[18px] font-medium tracking-[-0.025em]">
            {activePt
              ? `${formatReadableDate(activePt.date)} — ${activePt.strength}%`
              : 'Strength curve toward automaticity'}
          </h3>
        </div>

        <div className="text-right">
          <div className="display-num text-[38px]" style={{ color: strokeHex }}>
            {latest}
            <span className="text-[15px] text-[var(--text-muted)] font-normal ml-0.5">%</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-1">
            {latest >= 75 ? 'Automatic zone' : latest >= 45 ? 'Compounding' : 'Building loop'}
          </div>
        </div>
      </div>

      {points.length < 2 ? (
        <div className="h-[164px] bento-well flex items-center justify-center text-xs text-[var(--text-muted)]">
          Need at least 2 days of history to plot curve.
        </div>
      ) : (
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto block select-none"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="axis-strength-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeHex} stopOpacity="0.24" />
                <stop offset="100%" stopColor={strokeHex} stopOpacity="0" />
              </linearGradient>
            </defs>

            {[0, 50, 75, 100].map((v) => {
              const y = padT + chartH - (v / 100) * chartH;
              const isAuto = v === 75;
              return (
                <g key={v}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke={isAuto ? strokeHex : 'var(--hairline)'}
                    strokeOpacity={isAuto ? 0.42 : 0.85}
                    strokeDasharray={isAuto ? '3 5' : undefined}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fill={isAuto ? strokeHex : 'var(--text-muted)'}
                    fontSize="9.5"
                    fontFamily="var(--font-mono)"
                  >
                    {v}
                  </text>
                </g>
              );
            })}

            <text
              x={W - padR}
              y={autoY - 6}
              textAnchor="end"
              fill={strokeHex}
              fontSize="9"
              fontWeight="500"
              opacity="0.78"
            >
              75% automaticity
            </text>

            <path d={areaPath} fill="url(#axis-strength-grad)" />
            <path
              d={linePath}
              fill="none"
              stroke={strokeHex}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {activePt && (() => {
              const p =
                hoverIdx !== null && points[hoverIdx]
                  ? points[hoverIdx]
                  : points[points.length - 1];
              return (
                <g>
                  <line
                    x1={p.x}
                    y1={padT}
                    x2={p.x}
                    y2={padT + chartH}
                    stroke="var(--border-strong)"
                    strokeDasharray="2 4"
                  />
                  <circle cx={p.x} cy={p.y} r="8" fill={strokeHex} opacity="0.2" />
                  <circle cx={p.x} cy={p.y} r="3.8" fill="#ffffff" stroke={strokeHex} strokeWidth="2" />
                </g>
              );
            })()}

            {points.map((p, i) => (
              <rect
                key={p.date}
                x={p.x - chartW / Math.max(1, points.length * 2)}
                y={padT}
                width={chartW / Math.max(1, points.length)}
                height={chartH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => setHoverIdx(i)}
                style={{ cursor: 'crosshair' }}
              />
            ))}

            {points.length >= 2 && (
              <>
                <text x={padL} y={H - 6} fill="var(--text-muted)" fontSize="9.5" fontFamily="var(--font-mono)">
                  {points[0].date.slice(5)}
                </text>
                <text
                  x={padL + chartW / 2}
                  y={H - 6}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="9.5"
                  fontFamily="var(--font-mono)"
                >
                  {points[Math.floor(points.length / 2)].date.slice(5)}
                </text>
                <text
                  x={W - padR}
                  y={H - 6}
                  textAnchor="end"
                  fill="var(--text-muted)"
                  fontSize="9.5"
                  fontFamily="var(--font-mono)"
                >
                  Today
                </text>
              </>
            )}
          </svg>
        </div>
      )}
    </div>
  );
}
