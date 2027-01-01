import { useEffect, useRef, useState } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  Keyboard,
  Moon,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAppState } from '../hooks/useAppState';
import {
  exportAllDataJSON,
  exportAnalyticsCSV,
  parseImportJSON,
} from '../db/storage';
import { ACCENT_THEMES } from '../types/models';

interface SettingsModalProps {
  onClose: () => void;
}

export function SettingsModal({ onClose }: SettingsModalProps) {
  const {
    data,
    updateSettings,
    setAccentTheme,
    toggleTheme,
    loadDemo,
    clearAllData,
    replaceAllData,
    notify,
  } = useAppState();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseImportJSON(file);
      replaceAllData(parsed);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import JSON backup.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDemoToggle = () => {
    if (data.settings.demoLoaded) {
      setConfirmReset(true);
    } else {
      loadDemo();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Settings and Data Ownership"
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto os-modal rounded-t-[24px] sm:rounded-[22px] p-5 sm:p-6 pb-8 sm:pb-7 space-y-5 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Settings &amp; Local Data</h2>
            <p className="text-xs text-[var(--text-muted)]">
              100% offline-first storage on this device. No account required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Appearance & Accent Palette */}
        <section className="space-y-3">
          <h3 className="os-eyebrow">Chromatic Theme &amp; Preferences</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ACCENT_THEMES.map((th) => {
              const active = (data.settings.accentTheme || 'emerald') === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setAccentTheme(th.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-[var(--accent-ring)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div
                    className="w-full h-2.5 rounded-full mb-2"
                    style={{ background: `linear-gradient(90deg, ${th.swatch}, ${th.swatch2})` }}
                  />
                  <div className="text-[11.5px] font-semibold leading-none">{th.name}</div>
                  <div className="text-[9px] text-[var(--text-muted)] mt-1 truncate">{th.tagline.split(' · ')[1]}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center justify-between p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)]"
            >
              <span className="text-xs font-medium">Canvas</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                {data.settings.theme === 'dark' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[var(--sky)]" /> OLED Dark
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[var(--amber)]" /> Light
                  </>
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ soundEnabled: !data.settings.soundEnabled })}
              className="flex items-center justify-between p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)]"
            >
              <span className="text-xs font-medium">Sound FX</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                {data.settings.soundEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" /> On
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-[var(--text-muted)]" /> Off
                  </>
                )}
              </span>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]">
              <span className="text-[11px] font-medium">Focus</span>
              <input
                type="number"
                min={5}
                max={120}
                value={data.settings.pomodoroFocusMin}
                onChange={(e) =>
                  updateSettings({ pomodoroFocusMin: Math.max(5, Number(e.target.value) || 25) })
                }
                className="os-input w-11 px-1 py-0.5 text-center text-xs font-mono-num"
              />
            </label>
            <label className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]">
              <span className="text-[11px] font-medium">Break</span>
              <input
                type="number"
                min={1}
                max={45}
                value={data.settings.pomodoroBreakMin}
                onChange={(e) =>
                  updateSettings({ pomodoroBreakMin: Math.max(1, Number(e.target.value) || 5) })
                }
                className="os-input w-11 px-1 py-0.5 text-center text-xs font-mono-num"
              />
            </label>
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]">
              <span className="text-[11px] font-medium">Unit</span>
              <select
                aria-label="Currency symbol for savings"
                value={data.settings.currencySymbol || '₹'}
                onChange={(e) => updateSettings({ currencySymbol: e.target.value })}
                className="bg-transparent text-xs font-mono-num font-bold outline-none"
              >
                <option value="₹">₹</option>
                <option value="$">$</option>
                <option value="€">€</option>
                <option value="£">£</option>
              </select>
            </div>
          </div>
        </section>

        {/* Instant Demo Mode */}
        <section className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Database className="w-4 h-4 text-[var(--amber)] mt-0.5 shrink-0" />
              <div>
                <h3 className="text-xs font-semibold">Instant Demo Mode (30+ Days Data)</h3>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                  Populates realistic goals, build habits, quit vices, floor wins, excuses, delayed MITs, heatmaps, and last week&apos;s review.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={data.settings.demoLoaded}
              onClick={handleDemoToggle}
              className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
                data.settings.demoLoaded ? 'bg-[var(--emerald)]' : 'bg-[var(--border-strong)]'
              }`}
              aria-label="Toggle 30-day Demo Mode"
            >
              <span
                className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  data.settings.demoLoaded ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
          {!data.settings.demoLoaded && (
            <button
              type="button"
              onClick={() => {
                loadDemo();
                onClose();
              }}
              className="os-btn-secondary w-full py-2 text-xs font-semibold"
            >
              Load 30 Days of Realistic Demo Data
            </button>
          )}
        </section>

        {/* Export / Import */}
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Backup &amp; Data Ownership
          </h3>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                exportAllDataJSON(data);
                notify('JSON backup downloaded.', 'emerald');
              }}
              className="os-btn-secondary py-2.5 px-2 text-xs flex flex-col items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-[var(--emerald)]" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="os-btn-secondary py-2.5 px-2 text-xs flex flex-col items-center gap-1.5"
            >
              <Upload className="w-4 h-4 text-[var(--sky)]" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={() => {
                exportAnalyticsCSV(data);
                notify('Analytics CSV exported.', 'emerald');
              }}
              className="os-btn-secondary py-2.5 px-2 text-xs flex flex-col items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4 text-[var(--amber)]" />
              Export CSV
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          {importError && (
            <p className="text-xs text-[var(--danger)] bg-[var(--danger-soft)] border border-[var(--danger)]/35 rounded-lg p-2.5">
              {importError}
            </p>
          )}
        </section>

        {/* Keyboard Shortcuts */}
        <section className="space-y-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5" />
            Desktop Shortcuts
          </h3>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[var(--text-secondary)]">
            {[
              ['⌘K', 'Command Palette'],
              ['⌘Z', 'Undo Last Action'],
              ['N', 'Quick Capture'],
              ['Space', 'Start / Pause Timer'],
              ['S', 'Night Shutdown'],
              ['1 – 5', 'Switch Tabs'],
              ['Esc', 'Close Modal / Drawer'],
            ].map(([key, label]) => (
              <div key={key} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
                <span>{label}</span>
                <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)] text-[var(--text)]">
                  {key}
                </kbd>
              </div>
            ))}
          </div>
        </section>

        {/* Danger Zone */}
        <section className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
          {confirmReset ? (
            <div className="flex items-center gap-2 w-full">
              <span className="text-xs text-[var(--danger)] font-medium flex-1">
                Wipe all local records permanently?
              </span>
              <button
                type="button"
                onClick={async () => {
                  await clearAllData();
                  setConfirmReset(false);
                  onClose();
                }}
                className="px-3 py-2 rounded-lg bg-[var(--danger)] text-white text-xs font-semibold"
              >
                Yes, Clear All
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="os-btn-secondary px-3 py-2 text-xs"
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {data.habits.length} trackers · {Object.keys(data.habitLogs).length} logs · {data.mits.length} MITs
              </div>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger-soft)] text-xs font-semibold transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear All &amp; Start Fresh
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
