import { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Highlighter,
  ListTree,
  Plus,
  Trash2,
} from 'lucide-react';
import { filterHighlights, findBlockById } from '@/core/portals';
import {
  HIGHLIGHT_KINDS,
  HIGHLIGHT_META,
  type HighlightKind,
  type SioyekHighlight,
  type SioyekMark,
  type SioyekPaper,
} from '@/core/types';

export type RailTab = 'library' | 'outline' | 'highlights' | 'marks';

export interface LibraryRailProps {
  readonly papers: readonly SioyekPaper[];
  readonly activePaper: SioyekPaper;
  readonly activeBlockId: string;
  readonly highlights: readonly SioyekHighlight[];
  readonly marks: readonly SioyekMark[];
  readonly activeTab: RailTab;
  readonly onChangeTab: (tab: RailTab) => void;
  readonly onSelectPaper: (paperId: string) => void;
  readonly onJumpToBlock: (paperId: string, blockId: string) => void;
  readonly onDeleteHighlight: (highlightId: string) => void;
  readonly onSetMark: (symbol: string) => void;
  readonly onDeleteMark: (symbol: string, scope: 'local' | 'global', paperId: string) => void;
}

export function LibraryRail({
  papers,
  activePaper,
  activeBlockId,
  highlights,
  marks,
  activeTab,
  onChangeTab,
  onSelectPaper,
  onJumpToBlock,
  onDeleteHighlight,
  onSetMark,
  onDeleteMark,
}: LibraryRailProps) {
  const [hlFilterKind, setHlFilterKind] = useState<HighlightKind | 'all'>('all');
  const [hlScopeAll, setHlScopeAll] = useState(false);
  const [markSymbolInput, setMarkSymbolInput] = useState('');

  const filteredHighlights = filterHighlights(highlights, {
    paperId: hlScopeAll ? 'all' : activePaper.id,
    kind: hlFilterKind,
  });

  const visibleMarks = marks.filter(
    (m) => m.scope === 'global' || m.paperId === activePaper.id,
  );

  const tabs: readonly { readonly id: RailTab; readonly label: string; readonly icon: typeof BookOpen }[] = [
    { id: 'library', label: 'Papers', icon: BookOpen },
    { id: 'outline', label: 'Outline', icon: ListTree },
    { id: 'highlights', label: 'Notes', icon: Highlighter },
    { id: 'marks', label: 'Marks', icon: Bookmark },
  ];

  const handleMarkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sym = markSymbolInput.trim().slice(0, 1);
    if (/^[a-zA-Z0-9]$/.test(sym)) {
      onSetMark(sym);
      setMarkSymbolInput('');
    }
  };

  return (
    <aside
      className="flex w-64 shrink-0 flex-col border-r"
      style={{
        backgroundColor: 'var(--syk-rail)',
        borderColor: 'var(--syk-border)',
      }}
    >
      {/* Compact scholarly tab strip */}
      <div
        className="grid grid-cols-4 border-b p-1"
        style={{ borderColor: 'var(--syk-border)' }}
        role="tablist"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeTab(t.id)}
              className="flex flex-col items-center justify-center gap-0.5 rounded py-1.5 text-[10px] font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--syk-surface-subtle)' : 'transparent',
                color: active ? 'var(--syk-accent)' : 'var(--syk-muted)',
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-2.5 text-xs">
        {activeTab === 'library' && (
          <div className="space-y-1.5">
            <div className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--syk-muted)' }}>
              Research Library ({papers.length})
            </div>
            {papers.map((paper) => {
              const selected = paper.id === activePaper.id;
              return (
                <button
                  key={paper.id}
                  type="button"
                  onClick={() => onSelectPaper(paper.id)}
                  className="w-full rounded-lg border p-2.5 text-left transition-colors"
                  style={{
                    borderColor: selected ? 'var(--syk-accent)' : 'var(--syk-border)',
                    backgroundColor: selected ? 'var(--syk-accent-soft)' : 'var(--syk-surface)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px]" style={{ color: 'var(--syk-muted)' }}>
                    <span className="truncate font-medium">{paper.category}</span>
                    <span className="font-mono">{paper.year}</span>
                  </div>
                  <div className="mt-0.5 line-clamp-2 font-semibold leading-snug" style={{ color: 'var(--syk-text)' }}>
                    {paper.shortTitle}
                  </div>
                  <div className="mt-1 truncate text-[11px]" style={{ color: 'var(--syk-text-secondary)' }}>
                    {paper.authors}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'outline' && (
          <div className="space-y-1">
            <div className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--syk-muted)' }}>
              Sections, Equations &amp; Figures
            </div>
            {activePaper.blocks.map((block) => {
              const active = block.id === activeBlockId;
              return (
                <button
                  key={block.id}
                  type="button"
                  onClick={() => onJumpToBlock(activePaper.id, block.id)}
                  className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--syk-accent-soft)' : 'transparent',
                    color: active ? 'var(--syk-text)' : 'var(--syk-text-secondary)',
                  }}
                >
                  <span
                    className="mt-0.5 shrink-0 rounded px-1 py-0.2 font-mono text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--syk-surface-subtle)',
                      color: active ? 'var(--syk-accent)' : 'var(--syk-muted)',
                    }}
                  >
                    {block.label ?? block.kind.slice(0, 3)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {block.heading ?? block.text.slice(0, 48)}
                  </span>
                  <span className="shrink-0 font-mono text-[10px]" style={{ color: 'var(--syk-muted)' }}>
                    p.{block.page}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'highlights' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--syk-muted)' }}>
                Typed Highlights ({filteredHighlights.length})
              </span>
              <button
                type="button"
                onClick={() => setHlScopeAll((v) => !v)}
                className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor: 'var(--syk-surface-subtle)',
                  color: 'var(--syk-text-secondary)',
                }}
              >
                {hlScopeAll ? 'All Papers' : 'This Paper'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setHlFilterKind('all')}
                className="rounded px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: hlFilterKind === 'all' ? 'var(--syk-accent-soft)' : 'var(--syk-surface)',
                  color: hlFilterKind === 'all' ? 'var(--syk-accent)' : 'var(--syk-muted)',
                }}
              >
                All
              </button>
              {HIGHLIGHT_KINDS.map((k) => {
                const meta = HIGHLIGHT_META[k];
                const active = hlFilterKind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setHlFilterKind(k)}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--syk-surface-hover)' : 'var(--syk-surface)',
                      color: active ? 'var(--syk-text)' : 'var(--syk-muted)',
                    }}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.swatch }} />
                    <span>{meta.shortcut}:{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {filteredHighlights.length === 0 ? (
              <div className="rounded-md border border-dashed p-3 text-center text-[11px]" style={{ borderColor: 'var(--syk-border)', color: 'var(--syk-muted)' }}>
                Press <kbd className="font-mono">h</kbd> on any focused block to capture a typed highlight.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredHighlights.map((hl) => {
                  const meta = HIGHLIGHT_META[hl.kind];
                  const loc = findBlockById(papers, hl.paperId, hl.blockId);
                  return (
                    <div
                      key={hl.id}
                      className={`group rounded-r-md p-2 ${meta.bgClass}`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() => onJumpToBlock(hl.paperId, hl.blockId)}
                          className="truncate font-semibold hover:underline"
                          style={{ color: 'var(--syk-text)' }}
                        >
                          [{meta.shortcut}] {meta.name} · {loc?.block.label ?? hl.blockId}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHighlight(hl.id)}
                          aria-label="Delete highlight"
                          className="opacity-60 hover:opacity-100"
                          style={{ color: 'var(--syk-muted)' }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] italic" style={{ color: 'var(--syk-text-secondary)' }}>
                        “{hl.quote}”
                      </p>
                      {hl.note && (
                        <p className="mt-1 text-[10.5px]" style={{ color: 'var(--syk-muted)' }}>
                          {hl.note}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'marks' && (
          <div className="space-y-2.5">
            <div className="px-0.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--syk-muted)' }}>
              Vim Marks (a-z local · A-Z global)
            </div>

            <form onSubmit={handleMarkSubmit} className="flex gap-1.5">
              <input
                type="text"
                maxLength={1}
                value={markSymbolInput}
                onChange={(e) => setMarkSymbolInput(e.target.value)}
                placeholder="a or G"
                aria-label="Mark symbol"
                className="w-20 rounded-md border px-2 py-1 font-mono text-xs outline-none"
                style={{
                  backgroundColor: 'var(--syk-surface)',
                  borderColor: 'var(--syk-border)',
                  color: 'var(--syk-text)',
                }}
              />
              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium"
                style={{
                  borderColor: 'var(--syk-border)',
                  backgroundColor: 'var(--syk-surface-subtle)',
                  color: 'var(--syk-text)',
                }}
              >
                <Plus className="h-3 w-3" />
                <span>Mark Current</span>
              </button>
            </form>

            {visibleMarks.length === 0 ? (
              <div className="rounded-md border border-dashed p-3 text-center text-[11px]" style={{ borderColor: 'var(--syk-border)', color: 'var(--syk-muted)' }}>
                Press <kbd className="font-mono">m</kbd> to set a bookmark mark.
              </div>
            ) : (
              <div className="space-y-1.5">
                {visibleMarks.map((mark) => (
                  <div
                    key={`${mark.scope}-${mark.paperId}-${mark.symbol}`}
                    className="flex items-center justify-between gap-2 rounded-md border p-2"
                    style={{
                      borderColor: 'var(--syk-border)',
                      backgroundColor: 'var(--syk-surface)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToBlock(mark.paperId, mark.blockId)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--syk-accent-soft)',
                          color: 'var(--syk-accent)',
                        }}
                      >
                        &apos;{mark.symbol}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-medium" style={{ color: 'var(--syk-text)' }}>
                          {mark.label}
                        </div>
                        <div className="text-[10px]" style={{ color: 'var(--syk-muted)' }}>
                          {mark.scope === 'global' ? 'Global Mark' : 'Local Mark'}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMark(mark.symbol, mark.scope, mark.paperId)}
                      aria-label={`Remove mark ${mark.symbol}`}
                      className="opacity-60 hover:opacity-100"
                      style={{ color: 'var(--syk-muted)' }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
