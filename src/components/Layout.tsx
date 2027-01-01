import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  CalendarRange,
  ClipboardCheck,
  Flame,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Repeat,
  Search,
  Settings,
  Sun,
  Timer,
} from 'lucide-react';
import { ACCENT_THEMES, type TabId } from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { formatTimer } from '../hooks/useTimer';
import type { TimerController } from './FocusTimer';
import { computeDailyScore } from '../utils/engine';
import { cn } from '../utils/cn';

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Flame; keyHint: string }[] = [
  { id: 'today', label: 'Today', icon: Flame, keyHint: '1' },
  { id: 'habits', label: 'Habits', icon: Repeat, keyHint: '2' },
  { id: 'plan', label: 'Plan', icon: CalendarRange, keyHint: '3' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, keyHint: '4' },
  { id: 'review', label: 'Review', icon: ClipboardCheck, keyHint: '5' },
];

interface LayoutProps {
  timer: TimerController;
  onOpenQuickAdd: () => void;
  onOpenShutdown: () => void;
  onOpenSettings: () => void;
  onOpenCommandPalette: () => void;
  children: ReactNode;
}

export function Layout({
  timer,
  onOpenQuickAdd,
  onOpenShutdown,
  onOpenSettings,
  onOpenCommandPalette,
  children,
}: LayoutProps) {
  const { data, today, activeTab, setActiveTab, toggleTheme, setAccentTheme } = useAppState();
  const [collapsed, setCollapsed] = useState(false);

  const score = computeDailyScore(data, today).score;
  const shutdownDone = Boolean(data.shutdowns[today]);
  const ringStroke = score >= 80 ? 'var(--accent)' : score >= 50 ? 'var(--amber)' : score > 0 ? 'var(--danger)' : 'var(--border-strong)';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-[var(--text)]">
      {/* Desktop Detached Floating Liquid-Glass Rail */}
      <div className="hidden lg:block shrink-0 p-3 pr-0 sticky top-0 h-screen z-30">
        <aside
          className={cn(
            'glass-rail h-full rounded-[26px] flex flex-col transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden',
            collapsed ? 'w-[68px]' : 'w-[224px]'
          )}
        >
          {/* Brand Row */}
          <div className={cn('flex items-center h-[64px] px-4', collapsed ? 'justify-center px-0' : 'justify-between')}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] flex items-center justify-center shrink-0">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 4.5v15M4.5 12h15" />
                </svg>
              </div>
              {!collapsed && (
                <div className="flex items-baseline gap-1.5 truncate">
                  <span className="text-[13px] font-semibold tracking-[0.16em]">AXIS</span>
                  <span className="text-[9.5px] font-medium text-[var(--text-muted)] tracking-[0.06em]">OS</span>
                </div>
              )}
            </div>
            {!collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Search Pill */}
          {!collapsed && (
            <div className="px-3 pb-3">
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--card-hover)] text-[12px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
              >
                <Search className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span className="flex-1 text-left">Jump to…</span>
                <kbd className="font-mono-num text-[9.5px] px-1.5 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                  ⌘K
                </kbd>
              </button>
            </div>
          )}

          {/* Primary Navigation */}
          <nav className="flex-1 px-2.5 space-y-0.5" aria-label="Primary navigation">
            {NAV_ITEMS.map(({ id, label, icon: Icon, keyHint }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  title={collapsed ? `${label} (${keyHint})` : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-full text-[13px] transition-all duration-200',
                    active
                      ? 'bg-[var(--card-elevated)] text-[var(--text)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] font-normal',
                    collapsed && 'justify-center px-0'
                  )}
                  style={
                    active
                      ? { boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), 0 1px 3px rgba(0,0,0,0.22)' }
                      : undefined
                  }
                >
                  <Icon
                    className={cn(
                      'w-[16px] h-[16px] shrink-0 transition-colors',
                      active ? 'text-[var(--text)]' : 'opacity-70 group-hover:opacity-100'
                    )}
                    strokeWidth={active ? 2 : 1.75}
                  />
                  {!collapsed && (
                    <>
                      <span className="flex-1 text-left tracking-[-0.01em]">{label}</span>
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: 'var(--accent)', boxShadow: '0 0 8px var(--accent-glow)' }}
                        />
                      ) : (
                        <kbd className="font-mono-num text-[10px] opacity-0 group-hover:opacity-55 transition-opacity">
                          {keyHint}
                        </kbd>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Score + Live Timer + Accents */}
          <div className="px-3 pb-3 space-y-2.5">
            {(timer.running || timer.elapsedSec > 0) && (
              <button
                type="button"
                onClick={() => timer.setIsOpen(true)}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-full bg-[var(--sky-soft)] text-[var(--sky)] hover:opacity-90 transition',
                  collapsed && 'justify-center px-0'
                )}
                title="Open Focus Timer"
              >
                <Timer className={cn('w-3.5 h-3.5 shrink-0', timer.running && 'animate-pulse')} />
                {!collapsed && (
                  <div className="flex-1 flex items-center justify-between text-[11.5px] font-mono-num font-medium">
                    <span>{formatTimer(timer.displaySec)}</span>
                    <span className="text-[9px] tracking-[0.12em] uppercase">{timer.running ? 'Live' : 'Paused'}</span>
                  </div>
                )}
              </button>
            )}

            {!collapsed && (
              <div className="flex items-center justify-between px-2.5 py-2 rounded-full bg-[var(--surface-subtle)]">
                <div className="flex items-center gap-2">
                  <svg viewBox="0 0 28 28" className="w-5 h-5 -rotate-90" aria-hidden="true">
                    <circle cx="14" cy="14" r="10.5" fill="none" stroke="var(--hairline)" strokeWidth="2.5" />
                    <circle
                      cx="14"
                      cy="14"
                      r="10.5"
                      fill="none"
                      stroke={ringStroke}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={66}
                      strokeDashoffset={66 - (Math.min(100, score) / 100) * 66}
                      style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16,1,0.3,1)' }}
                    />
                  </svg>
                  <span className="text-[11.5px] text-[var(--text-muted)]">Today</span>
                </div>
                <span className="font-mono-num text-[12px] font-medium">{score}%</span>
              </div>
            )}

            {!collapsed && (
              <div className="flex items-center justify-center gap-2 py-0.5">
                {ACCENT_THEMES.map((th) => {
                  const selected = (data.settings.accentTheme || 'emerald') === th.id;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setAccentTheme(th.id)}
                      title={`Accent: ${th.name}`}
                      aria-label={`Switch theme to ${th.name}`}
                      className={cn(
                        'w-3 h-3 rounded-full transition-all duration-200',
                        selected
                          ? 'scale-125 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--bg)]'
                          : 'opacity-45 hover:opacity-100 hover:scale-110'
                      )}
                      style={{ background: th.swatch }}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Primary Actions & Utilities */}
          <div className="p-3 pt-2 border-t border-[var(--hairline)] space-y-1.5">
            {collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expand sidebar"
                className="w-full flex items-center justify-center p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenQuickAdd}
              title={collapsed ? 'Quick Capture (N)' : undefined}
              className={cn(
                'w-full flex items-center gap-2 px-3.5 py-2.5 os-btn-primary text-[12.5px]',
                collapsed && 'justify-center px-0'
              )}
            >
              <Plus className="w-4 h-4 shrink-0" strokeWidth={2.25} />
              {!collapsed && (
                <>
                  <span className="flex-1 text-left">Capture</span>
                  <kbd className="font-mono-num text-[10px] opacity-50">N</kbd>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenShutdown}
              title={collapsed ? 'Night Shutdown (S)' : undefined}
              className={cn(
                'w-full flex items-center gap-2.5 px-3.5 py-2 rounded-full text-[12px] font-medium transition-colors',
                shutdownDone
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]',
                collapsed && 'justify-center px-0'
              )}
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1 text-left">{shutdownDone ? 'Day Closed' : 'Shutdown'}</span>
                  <kbd className="font-mono-num text-[10px] opacity-45">S</kbd>
                </>
              )}
            </button>

            <div className={cn('flex items-center gap-0.5 pt-0.5', collapsed ? 'flex-col' : 'justify-between')}>
              <button
                type="button"
                onClick={() => timer.setIsOpen(true)}
                aria-label="Open focus timer"
                title="Focus Timer (Space)"
                className="flex-1 flex items-center justify-center p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors"
              >
                <Timer className="w-[15px] h-[15px]" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                title="Toggle light/dark theme"
                className="flex-1 flex items-center justify-center p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors"
              >
                {data.settings.theme === 'dark' ? <Sun className="w-[15px] h-[15px]" /> : <Moon className="w-[15px] h-[15px]" />}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open settings and data backup"
                title="Settings & Data"
                className="flex-1 flex items-center justify-center p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors"
              >
                <Settings className="w-[15px] h-[15px]" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Minimal Frosted Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between backdrop-blur-2xl bg-[var(--bg)]/72 pt-safe">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
              <path d="M12 4.5v15M4.5 12h15" />
            </svg>
          </div>
          <span className="text-[12.5px] font-semibold tracking-[0.16em]">AXIS</span>
          <span className="font-mono-num text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
            {score}%
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          {(timer.running || timer.elapsedSec > 0) && (
            <button
              type="button"
              onClick={() => timer.setIsOpen(true)}
              className="px-2.5 py-1 rounded-full bg-[var(--sky-soft)] text-[var(--sky)] text-[11px] font-mono-num font-medium flex items-center gap-1 mr-1"
            >
              <Timer className="w-3 h-3" />
              {formatTimer(timer.displaySec)}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open Command Palette"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--card-hover)]"
          >
            <Search className="w-[17px] h-[17px]" />
          </button>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            aria-label="Quick Add"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--card-hover)]"
          >
            <Plus className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--card-hover)]"
          >
            <Settings className="w-[17px] h-[17px]" />
          </button>
        </div>
      </header>

      {/* Main Open Canvas */}
      <main className="flex-1 min-w-0 pb-28 lg:pb-16">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-8 lg:px-12 py-5 sm:py-8 lg:py-9">
          {children}
        </div>
      </main>

      {/* Mobile Floating Liquid-Glass Capsule Dock (iOS 26 / Arc style) */}
      <div className="lg:hidden fixed bottom-3 inset-x-0 z-30 flex justify-center px-4 pointer-events-none pb-safe">
        <nav
          className="glass-dock pointer-events-auto rounded-full p-1.5 flex items-center gap-0.5 max-w-[368px] w-full justify-between"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex-1 flex flex-col items-center justify-center gap-0.5 h-[48px] rounded-full transition-all duration-200',
                  active
                    ? 'bg-[var(--card-elevated)] text-[var(--text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                )}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.1 : 1.75} />
                <span className="text-[9.5px] font-medium tracking-[-0.01em]">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
