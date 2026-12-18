import {
  ArrowLeftRight,
  FolderDown,
  PanelLeft,
  PanelRight,
  Search,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { PaperColorMode, SioyekPaper } from '@/core/types';
import { SioyekLogo } from './SioyekLogo';

export interface TopBarProps {
  readonly papers: readonly SioyekPaper[];
  readonly activePaper: SioyekPaper;
  readonly colorMode: PaperColorMode;
  readonly portalCount: number;
  readonly railOpen: boolean;
  readonly portalPaneOpen: boolean;
  readonly onSelectPaper: (paperId: string) => void;
  readonly onChangeColorMode: (mode: PaperColorMode) => void;
  readonly onToggleRail: () => void;
  readonly onTogglePortalPane: () => void;
  readonly onOpenCreatePortal: () => void;
  readonly onOpenSearch: () => void;
  readonly onOpenCommandPalette: () => void;
  readonly onOpenImportExport: () => void;
  readonly onOpenAiTutor: () => void;
}

const COLOR_MODES: readonly { readonly id: PaperColorMode; readonly label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'light', label: 'Light' },
];

export function TopBar({
  papers,
  activePaper,
  colorMode,
  portalCount,
  railOpen,
  portalPaneOpen,
  onSelectPaper,
  onChangeColorMode,
  onToggleRail,
  onTogglePortalPane,
  onOpenCreatePortal,
  onOpenSearch,
  onOpenCommandPalette,
  onOpenImportExport,
  onOpenAiTutor,
}: TopBarProps) {
  return (
    <header
      className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3 select-none"
      style={{
        backgroundColor: 'var(--syk-rail)',
        borderColor: 'var(--syk-border)',
      }}
    >
      {/* Left: Brand + Sidebar toggle + Paper switcher */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleRail}
          title={railOpen ? 'Hide library & outline rail' : 'Show library & outline rail'}
          aria-label="Toggle library rail"
          className="flex h-7 w-7 items-center justify-center rounded-md border transition-colors hover:opacity-90"
          style={{
            borderColor: 'var(--syk-border)',
            backgroundColor: railOpen ? 'var(--syk-surface-subtle)' : 'transparent',
            color: 'var(--syk-text-secondary)',
          }}
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-2 pr-1">
          <SioyekLogo className="h-6 w-6 shrink-0" />
          <span className="hidden text-sm font-semibold tracking-tight sm:inline">
            Sioyek
          </span>
        </div>

        <label className="sr-only" htmlFor="syk-paper-select">
          Active Paper
        </label>
        <select
          id="syk-paper-select"
          value={activePaper.id}
          onChange={(e) => onSelectPaper(e.target.value)}
          className="max-w-[230px] truncate rounded-md border px-2 py-1 text-xs font-medium outline-none focus:ring-2"
          style={{
            backgroundColor: 'var(--syk-surface)',
            borderColor: 'var(--syk-border)',
            color: 'var(--syk-text)',
          }}
        >
          {papers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.shortTitle} ({p.year})
            </option>
          ))}
        </select>
      </div>

      {/* Center: Command Palette & Search triggers */}
      <div className="hidden items-center gap-1.5 md:flex">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors hover:opacity-90"
          style={{
            backgroundColor: 'var(--syk-surface)',
            borderColor: 'var(--syk-border)',
            color: 'var(--syk-muted)',
          }}
          title="Regex Search (/)"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Regex search…</span>
          <kbd
            className="ml-1 rounded px-1 py-0.5 font-mono text-[10px]"
            style={{ backgroundColor: 'var(--syk-surface-subtle)', color: 'var(--syk-text-secondary)' }}
          >
            /
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors hover:opacity-90"
          style={{
            backgroundColor: 'var(--syk-surface)',
            borderColor: 'var(--syk-border)',
            color: 'var(--syk-text-secondary)',
          }}
          title="Sioyek Command Palette (:)"
        >
          <Terminal className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Commands</span>
          <kbd
            className="rounded px-1 py-0.5 font-mono text-[10px]"
            style={{ backgroundColor: 'var(--syk-surface-subtle)' }}
          >
            :
          </kbd>
        </button>
      </div>

      {/* Right: Paper Colorizer, Portal count & controls, I/O, On-demand AI Tutor */}
      <div className="flex items-center gap-1.5">
        <div
          className="hidden items-center rounded-md border p-0.5 sm:flex"
          style={{
            borderColor: 'var(--syk-border)',
            backgroundColor: 'var(--syk-surface)',
          }}
          role="group"
          aria-label="Paper colorizer mode"
        >
          {COLOR_MODES.map((m) => {
            const active = colorMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeColorMode(m.id)}
                className="rounded px-2 py-0.5 text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--syk-accent-soft)' : 'transparent',
                  color: active ? 'var(--syk-accent)' : 'var(--syk-muted)',
                }}
                title={`Switch to ${m.label} paper (i toggles invert)`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenCreatePortal}
          className="flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors hover:opacity-90"
          style={{
            borderColor: 'var(--syk-border)',
            backgroundColor: 'var(--syk-surface)',
            color: 'var(--syk-text)',
          }}
          title="Link Portal from focused block (p)"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" style={{ color: 'var(--syk-accent)' }} />
          <span className="hidden xl:inline">Portals</span>
          <span
            data-testid="syk-portal-count"
            className="rounded-full px-1.5 py-0.2 font-mono text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--syk-accent-soft)',
              color: 'var(--syk-accent)',
            }}
          >
            {portalCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenImportExport}
          className="flex h-7 items-center gap-1 rounded-md border px-2 text-xs transition-colors hover:opacity-90"
          style={{
            borderColor: 'var(--syk-border)',
            backgroundColor: 'var(--syk-surface)',
            color: 'var(--syk-text-secondary)',
          }}
          title="Import .md/.txt/.json or Export Portals & Notes"
        >
          <FolderDown className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">I/O</span>
        </button>

        <button
          type="button"
          data-testid="syk-open-ai-btn"
          onClick={onOpenAiTutor}
          className="flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors hover:opacity-95"
          style={{
            borderColor: 'var(--syk-accent)',
            backgroundColor: 'var(--syk-accent-soft)',
            color: 'var(--syk-accent)',
          }}
          title="Open on-demand AI Paper & Equation Tutor"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>AI Tutor</span>
        </button>

        <button
          type="button"
          onClick={onTogglePortalPane}
          title={portalPaneOpen ? 'Hide Live Portal Pane' : 'Show Live Portal Pane'}
          aria-label="Toggle Live Portal Pane"
          className="flex h-7 w-7 items-center justify-center rounded-md border transition-colors hover:opacity-90"
          style={{
            borderColor: 'var(--syk-border)',
            backgroundColor: portalPaneOpen ? 'var(--syk-surface-subtle)' : 'transparent',
            color: 'var(--syk-text-secondary)',
          }}
        >
          <PanelRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
