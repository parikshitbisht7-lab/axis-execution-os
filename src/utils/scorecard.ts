import type { AppData } from '../types/models';
import { formatReadableDate, getStartOfWeekMonday } from './dates';
import {
  computeDailyScore,
  computeGlobalAggregates,
  computeRollingConsistency,
  computeWeekSummary,
} from './engine';

/**
 * Generates a clean Obsidian-premium downloadable PNG Scorecard (1080×1350)
 * using pure HTML5 Canvas — zero external libraries required.
 */
export function downloadScorecardPNG(data: AppData, todayStr: string): void {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accentHex =
    data.settings.accentTheme === 'volt'
      ? '#a3e635'
      : data.settings.accentTheme === 'ember'
      ? '#f97316'
      : data.settings.accentTheme === 'cyan'
      ? '#22d3ee'
      : '#10b981';

  // Background
  ctx.fillStyle = '#060709';
  ctx.fillRect(0, 0, W, H);

  // Ambient top glow
  const glow = ctx.createRadialGradient(W * 0.5, 140, 20, W * 0.5, 140, 620);
  glow.addColorStop(0, `${accentHex}33`);
  glow.addColorStop(1, 'rgba(6,7,9,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(56, 56, W - 112, H - 112, 36);
  ctx.stroke();

  // Brand header
  ctx.fillStyle = '#f5f7fa';
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.fillText('AXIS  ·  EXECUTION OS', 110, 140);

  ctx.fillStyle = '#747b89';
  ctx.font = '600 22px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(formatReadableDate(todayStr).toUpperCase(), W - 110, 140);
  ctx.textAlign = 'left';

  // Score Ring
  const todayScore = computeDailyScore(data, todayStr);
  const cx = W / 2;
  const cy = 410;
  const r = 160;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accentHex;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (todayScore.score / 100) * Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f5f7fa';
  ctx.font = '700 112px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${todayScore.score}%`, cx, cy + 32);
  ctx.fillStyle = '#8e95a3';
  ctx.font = '600 20px Inter, system-ui, sans-serif';
  ctx.fillText('DAILY EXECUTION SCORE', cx, cy + 78);

  // KPI Grid
  const globals = computeGlobalAggregates(data, todayStr);
  const c30 = computeRollingConsistency(data, 30, todayStr);
  const kpis = [
    ['30-DAY AVG', `${c30}%`, accentHex],
    ['HABIT STRENGTH', `${globals.avgHabitStrength}%`, '#38bdf8'],
    ['BEST STREAK', `${globals.bestStreakOverall}d`, '#f59e0b'],
    ['IDENTITY VOTES', `${globals.totalIdentityVotes}`, '#f5f7fa'],
    ['FOCUSED HOURS', `${globals.totalFocusedHours}h`, '#38bdf8'],
    ['URGES SURFED', `${globals.totalUrgesSurfed}`, accentHex],
  ];

  const startY = 670;
  const colW = (W - 220) / 2;
  const rowH = 148;
  kpis.forEach(([lbl, val, col], idx) => {
    const row = Math.floor(idx / 2);
    const c = idx % 2;
    const x = 110 + c * colW;
    const y = startY + row * rowH;

    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.beginPath();
    ctx.roundRect(x + (c === 1 ? 16 : 0), y, colW - 16, rowH - 22, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#747b89';
    ctx.font = '600 18px Inter, system-ui, sans-serif';
    ctx.fillText(lbl, x + (c === 1 ? 46 : 30), y + 48);

    ctx.fillStyle = col;
    ctx.font = '700 46px ui-monospace, monospace';
    ctx.fillText(val, x + (c === 1 ? 46 : 30), y + 100);
  });

  // Footer week rule
  const wk = getStartOfWeekMonday(todayStr);
  const rev = data.reviews[wk];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a1a8b5';
  ctx.font = '500 24px Inter, system-ui, sans-serif';
  const quote = rev?.strictRule
    ? `Rule: “${rev.strictRule.slice(0, 62)}${rev.strictRule.length > 62 ? '…' : ''}”`
    : 'Consistency compounds. Show up even on bad days.';
  ctx.fillText(quote, W / 2, H - 150);

  ctx.fillStyle = '#5c6270';
  ctx.font = '600 18px ui-monospace, monospace';
  ctx.fillText('LOCAL-FIRST  ·  NO EXCUSES  ·  OWN YOUR DATA', W / 2, H - 102);

  const link = document.createElement('a');
  link.download = `axis-scorecard-${todayStr}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates crisp Markdown summary for Weekly Review export/share.
 */
export function buildWeeklyMarkdown(data: AppData, weekStartMon: string, todayStr: string): string {
  const sum = computeWeekSummary(data, weekStartMon, todayStr);
  const rev = data.reviews[weekStartMon];
  const globals = computeGlobalAggregates(data, todayStr);
  const lines = [
    `# AXIS Weekly Reality Check (${weekStartMon})`,
    '',
    `- **Execution Score:** ${sum.avgScore}%`,
    `- **Wins:** ${sum.fullWins} full · ${sum.floorWins} floor · ${sum.misses} misses`,
    `- **MITs Completed:** ${sum.mitsDone}/${sum.mitsTotal}`,
    `- **Focus Minutes:** ${sum.focusMinutes}m`,
    `- **Avg Habit Strength:** ${globals.avgHabitStrength}%`,
    `- **Identity Votes (All-Time):** ${globals.totalIdentityVotes}`,
    sum.strongestHabit ? `- **Strongest Habit:** ${sum.strongestHabit.habit.title} (${sum.strongestHabit.rate}%)` : '',
    sum.weakestHabit ? `- **Weakest Habit:** ${sum.weakestHabit.habit.title} (${sum.weakestHabit.rate}%)` : '',
    sum.topExcuse ? `- **Top Excuse:** ${sum.topExcuse.reason} (${sum.topExcuse.count}x)` : '',
    '',
    rev ? `### Reflections\n- **What worked:** ${rev.worked}\n- **What broke:** ${rev.broke}\n- **Strict rule for next week:** ${rev.strictRule}` : '_Reflection not locked yet._',
  ];
  return lines.filter(Boolean).join('\n');
}
