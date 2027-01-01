import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  BatteryLow,
  CalendarRange,
  Camera,
  ClipboardCheck,
  Copy,
  Download,
  FileSpreadsheet,
  Flame,
  Gauge,
  Moon,
  Palette,
  Play,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Sun,
  Timer,
  Undo2,
  Waves,
  Zap,
} from 'lucide-react';
import { ACCENT_THEMES, TIME_BLOCKS, type TabId, type TimeBlockSlot } from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { exportAllDataJSON, exportAnalyticsCSV } from '../db/storage';
import { buildWeeklyMarkdown, downloadScorecardPNG } from '../utils/scorecard';
import { getStartOfWeekMonday } from '../utils/dates';

interface CommandPaletteProps {
  onClose: () => void;
  onOpenQuickAdd: () => void;
  onOpenShutdown: () => void;
  onOpenTimer: () => void;
  onStartRoutine: (slot: TimeBlockSlot) => void;
  onStartHabitTimer: (habitId: string, min: number) => void;
  onOpenSOS: (habitId: string) => void;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof Flame;
  color?: string;
  run: () => void;
}

/**
 * Linear / Raycast-inspired Cmd/Ctrl+K instant command palette.
 */
export function CommandPalette({
  onClose,
  onOpenQuickAdd,
  onOpenShutdown,
  onOpenTimer,
  onStartRoutine,
  onStartHabitTimer,
  onOpenSOS,
}: CommandPaletteProps) {
  const {
    data,
    today,
    canUndo,
    undo,
    setEnergyMode,
    setActiveTab,
    setAccentTheme,
    toggleTheme,
    loadDemo,
    notify,
  } = useAppState();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const commands = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      ...(canUndo
        ? [
            {
              id: 'act-undo',
              group: 'Actions',
              label: 'Undo Last Action',
              hint: '⌘Z',
              icon: Undo2,
              color: '#f59e0b',
              run: undo,
            },
          ]
        : []),
      { id: 'act-add', group: 'Actions', label: 'Quick Capture (MIT / Dump / Goal / Habit)', hint: 'N', icon: Plus, run: onOpenQuickAdd },
      { id: 'act-timer', group: 'Actions', label: 'Open Focus Timer', hint: 'Space', icon: Timer, run: onOpenTimer },
      { id: 'act-shutdown', group: 'Actions', label: 'Start 2-Minute Night Shutdown', hint: 'S', icon: Moon, run: onOpenShutdown },
      { id: 'eng-peak', group: 'Energy Mode', label: 'Set Energy → Peak Output', icon: Zap, color: 'var(--accent)', run: () => setEnergyMode(today, 'peak') },
      { id: 'eng-steady', group: 'Energy Mode', label: 'Set Energy → Steady Pace', icon: Gauge, color: '#38bdf8', run: () => setEnergyMode(today, 'steady') },
      { id: 'eng-low', group: 'Energy Mode', label: 'Set Energy → Low Battery (2m Floors)', icon: BatteryLow, color: '#f59e0b', run: () => setEnergyMode(today, 'low') },
      { id: 'nav-today', group: 'Navigate', label: 'Go to Today Command Center', hint: '1', icon: Flame, run: () => setActiveTab('today' as TabId) },
      { id: 'nav-habits', group: 'Navigate', label: 'Go to Habits & Tile Grids', hint: '2', icon: Repeat, run: () => setActiveTab('habits' as TabId) },
      { id: 'nav-plan', group: 'Navigate', label: 'Go to Plan, Goals & Inbox', hint: '3', icon: CalendarRange, run: () => setActiveTab('plan' as TabId) },
      { id: 'nav-analytics', group: 'Navigate', label: 'Go to Brutal Analytics & Strength Curve', hint: '4', icon: BarChart3, run: () => setActiveTab('analytics' as TabId) },
      { id: 'nav-review', group: 'Navigate', label: 'Go to Automated Weekly Review', hint: '5', icon: ClipboardCheck, run: () => setActiveTab('review' as TabId) },
    ];

    // Guided Routines
    for (const tb of TIME_BLOCKS) {
      const count = data.habits.filter((h) => !h.archived && !h.paused && h.mode === 'build' && h.timeBlock === tb.id).length;
      if (count > 0) {
        items.push({
          id: `rt-${tb.id}`,
          group: 'Guided Routines',
          label: `Run ${tb.label} Stack (${count} habits)`,
          icon: Play,
          color: tb.color,
          run: () => onStartRoutine(tb.id),
        });
      }
    }

    // Timed Habits
    for (const h of data.habits.filter((x) => !x.archived && x.mode === 'build' && x.type === 'timed')) {
      items.push({
        id: `tm-${h.id}`,
        group: 'Launch Timer',
        label: `Focus: ${h.title} (${h.target}m)`,
        icon: Timer,
        run: () => onStartHabitTimer(h.id, h.target),
      });
    }

    // SOS Urge Surfer for Vices
    for (const v of data.habits.filter((x) => !x.archived && x.mode === 'vice')) {
      items.push({
        id: `sos-${v.id}`,
        group: 'SOS Craving',
        label: `Urge Surf: ${v.title}`,
        icon: Waves,
        color: '#38bdf8',
        run: () => onOpenSOS(v.id),
      });
    }

    // Themes
    for (const th of ACCENT_THEMES) {
      items.push({
        id: `theme-${th.id}`,
        group: 'Color Themes',
        label: `Switch Accent → ${th.name} (${th.tagline})`,
        icon: Palette,
        color: th.swatch,
        run: () => {
          setAccentTheme(th.id);
          notify(`Theme switched to ${th.name}.`, 'emerald');
        },
      });
    }

    items.push(
      {
        id: 'mode-toggle',
        group: 'Color Themes',
        label: data.settings.theme === 'dark' ? 'Switch to Crisp Pearl Light Mode' : 'Switch to OLED Dark Mode',
        icon: data.settings.theme === 'dark' ? Sun : Moon,
        run: toggleTheme,
      },
      {
        id: 'data-scorecard',
        group: 'Data',
        label: 'Download PNG Scorecard',
        icon: Camera,
        color: 'var(--accent)',
        run: () => {
          downloadScorecardPNG(data, today);
          notify('Scorecard PNG downloaded.', 'emerald');
        },
      },
      {
        id: 'data-markdown',
        group: 'Data',
        label: 'Copy This Week Markdown',
        icon: Copy,
        run: () => {
          const md = buildWeeklyMarkdown(data, getStartOfWeekMonday(today), today);
          if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(md).catch(() => {});
          } else {
            const ta = document.createElement('textarea');
            ta.value = md;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
          notify('Weekly summary copied as Markdown.', 'emerald');
        },
      },
      {
        id: 'data-demo',
        group: 'Data',
        label: 'Load 62-Day Demo Dataset',
        icon: Sparkles,
        run: loadDemo,
      },
      {
        id: 'data-json',
        group: 'Data',
        label: 'Export Local JSON Backup',
        icon: Download,
        run: () => {
          exportAllDataJSON(data);
          notify('JSON backup downloaded.', 'emerald');
        },
      },
      {
        id: 'data-csv',
        group: 'Data',
        label: 'Export Analytics CSV',
        icon: FileSpreadsheet,
        run: () => {
          exportAnalyticsCSV(data);
          notify('CSV exported.', 'emerald');
        },
      }
    );

    return items;
  }, [
    data,
    today,
    canUndo,
    undo,
    setEnergyMode,
    onOpenQuickAdd,
    onOpenShutdown,
    onOpenTimer,
    onStartRoutine,
    onStartHabitTimer,
    onOpenSOS,
    setActiveTab,
    setAccentTheme,
    toggleTheme,
    loadDemo,
    notify,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
    );
  }, [commands, query]);

  const safeIdx = Math.min(activeIndex, Math.max(0, filtered.length - 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[safeIdx]) {
        e.preventDefault();
        const item = filtered[safeIdx];
        onClose();
        item.run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filtered, safeIdx, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[92] flex items-start justify-center pt-[12vh] bg-black/72 backdrop-blur-md p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="w-full max-w-lg os-modal rounded-[20px] overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--hairline)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump, run routine, launch timer, switch color theme..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
          />
          <kbd className="text-[10px] font-mono-num px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--text-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              No matching commands.
            </div>
          ) : (
            filtered.map((item, i) => {
              const Icon = item.icon;
              const selected = i === safeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => {
                    onClose();
                    item.run();
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs transition-colors ${
                    selected
                      ? 'bg-[var(--accent-soft)] text-[var(--text)] border border-[var(--accent-ring)]'
                      : 'text-[var(--text-secondary)] border border-transparent hover:bg-[var(--card-hover)]'
                  }`}
                >
                  <Icon
                    className="w-4 h-4 shrink-0"
                    style={{ color: item.color ?? (selected ? 'var(--accent)' : 'var(--text-muted)') }}
                  />
                  <span className="flex-1 font-medium truncate">{item.label}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">{item.group}</span>
                  {item.hint && (
                    <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border)] text-[var(--text-muted)]">
                      {item.hint}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
