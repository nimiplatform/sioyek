import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  ExternalLink,
  Highlighter,
  Sparkles,
} from 'lucide-react';
import {
  HIGHLIGHT_KINDS,
  HIGHLIGHT_META,
  type HighlightKind,
  type PaperBlock,
  type SioyekHighlight,
  type SioyekMark,
  type SioyekPaper,
  type SioyekPortal,
} from '@/core/types';
import { ScholarlyFigure } from './ScholarlyFigure';

export interface MainReadingPaneProps {
  readonly paper: SioyekPaper;
  readonly activeBlockId: string;
  readonly portals: readonly SioyekPortal[];
  readonly highlights: readonly SioyekHighlight[];
  readonly marks: readonly SioyekMark[];
  readonly highlightPickerBlockId: string | null;
  readonly onFocusBlock: (blockId: string) => void;
  readonly onSmartJumpPreview: (refText: string) => void;
  readonly onOpenCreatePortal: (sourceBlockId: string) => void;
  readonly onOpenHighlightPicker: (blockId: string | null) => void;
  readonly onAddHighlight: (block: PaperBlock, kind: HighlightKind, note: string) => void;
  readonly onQuickMark: (block: PaperBlock) => void;
  readonly onAskAiTutor: (blockId: string) => void;
}

function blockKindBadge(kind: PaperBlock['kind']): string {
  switch (kind) {
    case 'definition':
      return 'DEFINITION';
    case 'theorem':
      return 'THEOREM';
    case 'equation':
      return 'EQUATION';
    case 'figure':
      return 'FIGURE';
    case 'appendix':
      return 'APPENDIX';
    case 'citation':
      return 'REFERENCE';
    case 'section':
      return 'SECTION';
    default:
      return 'PASSAGE';
  }
}

export function MainReadingPane({
  paper,
  activeBlockId,
  portals,
  highlights,
  marks,
  highlightPickerBlockId,
  onFocusBlock,
  onSmartJumpPreview,
  onOpenCreatePortal,
  onOpenHighlightPicker,
  onAddHighlight,
  onQuickMark,
  onAskAiTutor,
}: MainReadingPaneProps) {
  const blockRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [hlNote, setHlNote] = useState('');

  useEffect(() => {
    const el = blockRefs.current.get(activeBlockId);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeBlockId, paper.id]);

  return (
    <main
      className="flex-1 overflow-y-auto px-4 py-6 sm:px-8"
      style={{ backgroundColor: 'var(--syk-bg)' }}
    >
      <article
        className="mx-auto max-w-[740px] rounded-xl border px-6 py-7 shadow-sm sm:px-10 sm:py-9"
        style={{
          backgroundColor: 'var(--syk-paper)',
          borderColor: 'var(--syk-border)',
        }}
      >
        {/* Paper Masthead */}
        <header className="border-b pb-5" style={{ borderColor: 'var(--syk-border)' }}>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium" style={{ color: 'var(--syk-muted)' }}>
            <span
              className="rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide"
              style={{
                backgroundColor: 'var(--syk-accent-soft)',
                color: 'var(--syk-accent)',
              }}
            >
              {paper.category}
            </span>
            <span>{paper.venue}</span>
            <span>·</span>
            <span className="font-mono">{paper.year}</span>
          </div>

          <h1
            className="font-paper mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-[26px]"
            style={{ color: 'var(--syk-text)' }}
          >
            {paper.title}
          </h1>
          <p className="mt-2 text-xs font-medium" style={{ color: 'var(--syk-text-secondary)' }}>
            {paper.authors}
          </p>

          <div
            className="mt-4 rounded-lg border p-3.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--syk-surface)',
              borderColor: 'var(--syk-border)',
              color: 'var(--syk-text-secondary)',
            }}
          >
            <span className="mr-1.5 font-semibold uppercase tracking-wider text-[10px]" style={{ color: 'var(--syk-accent)' }}>
              Abstract
            </span>
            <span className="font-paper text-[13px]">{paper.abstract}</span>
          </div>
        </header>

        {/* Keyboard ergonomics hint bar */}
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{ color: 'var(--syk-muted)' }}
        >
          <span>
            Keys: <kbd className="font-mono">j/k</kbd> step · <kbd className="font-mono">p</kbd> portal ·{' '}
            <kbd className="font-mono">h</kbd> highlight · <kbd className="font-mono">m</kbd> mark ·{' '}
            <kbd className="font-mono">/</kbd> search · <kbd className="font-mono">:</kbd> command ·{' '}
            <kbd className="font-mono">i</kbd> invert
          </span>
          <span className="font-mono">{paper.blocks.length} blocks</span>
        </div>

        {/* Structured Paper Blocks */}
        <div className="mt-5 space-y-4">
          {paper.blocks.map((block) => {
            const isActive = block.id === activeBlockId;
            const blockPortals = portals.filter(
              (p) => p.sourcePaperId === paper.id && p.sourceBlockId === block.id,
            );
            const blockHighlights = highlights.filter(
              (h) => h.paperId === paper.id && h.blockId === block.id,
            );
            const blockMarks = marks.filter(
              (m) => m.paperId === paper.id && m.blockId === block.id,
            );
            const isBoxedKind =
              block.kind === 'theorem' ||
              block.kind === 'definition' ||
              block.kind === 'appendix' ||
              block.kind === 'citation';

            return (
              <section
                key={block.id}
                ref={(node) => {
                  if (node) blockRefs.current.set(block.id, node);
                  else blockRefs.current.delete(block.id);
                }}
                onClick={() => onFocusBlock(block.id)}
                data-block-id={block.id}
                className="group relative cursor-pointer rounded-lg border px-4 py-3.5 transition-all"
                style={{
                  borderColor: isActive
                    ? 'var(--syk-accent)'
                    : isBoxedKind
                      ? 'var(--syk-border-strong)'
                      : 'transparent',
                  backgroundColor: isActive
                    ? 'var(--syk-surface)'
                    : isBoxedKind
                      ? 'var(--syk-surface-subtle)'
                      : 'transparent',
                  boxShadow: isActive ? 'inset 3px 0 0 var(--syk-accent)' : undefined,
                }}
              >
                {/* Block Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {block.label && (
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold"
                        style={{
                          backgroundColor: isActive
                            ? 'var(--syk-accent-soft)'
                            : 'var(--syk-surface-subtle)',
                          color: isActive ? 'var(--syk-accent)' : 'var(--syk-text-secondary)',
                        }}
                      >
                        {block.label}
                      </span>
                    )}
                    <span
                      className="text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--syk-muted)' }}
                    >
                      {blockKindBadge(block.kind)}
                    </span>
                    {blockMarks.map((m) => (
                      <span
                        key={`${m.scope}-${m.symbol}`}
                        className="rounded px-1 py-0.2 font-mono text-[10px] font-bold"
                        style={{
                          backgroundColor: 'var(--syk-accent-soft)',
                          color: 'var(--syk-accent)',
                        }}
                        title={`${m.scope === 'global' ? 'Global' : 'Local'} mark '${m.symbol}`}
                      >
                        &apos;{m.symbol}
                      </span>
                    ))}
                  </div>
                  <span className="font-mono text-[10px]" style={{ color: 'var(--syk-muted)' }}>
                    p. {block.page}
                  </span>
                </div>

                {/* Heading */}
                {block.heading && (
                  <h2
                    className={`mt-1.5 font-semibold tracking-tight ${
                      block.kind === 'section' ? 'text-base' : 'text-[14px]'
                    }`}
                    style={{ color: 'var(--syk-text)' }}
                  >
                    {block.heading}
                  </h2>
                )}

                {/* Scholarly Prose Body */}
                <p
                  className="font-paper mt-1.5 text-[15px] leading-[1.72]"
                  style={{ color: 'var(--syk-text)' }}
                >
                  {block.text}
                </p>

                {/* Display Equation Box */}
                {block.math && (
                  <div
                    className="mt-3 flex items-center justify-between gap-3 overflow-x-auto rounded-md border px-3.5 py-2.5 font-mono text-xs"
                    style={{
                      backgroundColor: 'var(--syk-math-bg)',
                      borderColor: 'var(--syk-math-border)',
                      color: 'var(--syk-text)',
                    }}
                  >
                    <code className="whitespace-pre-wrap">{block.math}</code>
                    {block.label && (
                      <span className="shrink-0 text-[11px]" style={{ color: 'var(--syk-muted)' }}>
                        {block.label}
                      </span>
                    )}
                  </div>
                )}

                {/* Vector Scholarly Figure */}
                {block.figureSvg && (
                  <div
                    className="mt-3 flex justify-center rounded-lg border p-3"
                    style={{
                      backgroundColor: 'var(--syk-math-bg)',
                      borderColor: 'var(--syk-math-border)',
                    }}
                  >
                    <ScholarlyFigure figureKey={block.figureSvg} />
                  </div>
                )}

                {/* Clickable Smart Jump Reference Chips */}
                {block.refs && block.refs.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-medium" style={{ color: 'var(--syk-muted)' }}>
                      Smart Jump:
                    </span>
                    {block.refs.map((refLabel) => (
                      <button
                        key={refLabel}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusBlock(block.id);
                          onSmartJumpPreview(refLabel);
                        }}
                        className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10.5px] transition-colors hover:opacity-90"
                        style={{
                          borderColor: 'var(--syk-border-strong)',
                          backgroundColor: 'var(--syk-surface-subtle)',
                          color: 'var(--syk-link)',
                        }}
                        title={`Teleport Live Portal Pane to ${refLabel}`}
                      >
                        <span>{refLabel}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Attached Portal Badges */}
                {blockPortals.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {blockPortals.map((portal) => (
                      <span
                        key={portal.id}
                        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium"
                        style={{
                          borderColor: 'var(--syk-accent)',
                          backgroundColor: 'var(--syk-accent-soft)',
                          color: 'var(--syk-accent)',
                        }}
                      >
                        <ArrowLeftRight className="h-2.5 w-2.5" />
                        <span>{portal.label}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Attached Typed Highlights */}
                {blockHighlights.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {blockHighlights.map((hl) => {
                      const meta = HIGHLIGHT_META[hl.kind];
                      return (
                        <div key={hl.id} className={`rounded-r-md px-2.5 py-1.5 text-[11.5px] ${meta.bgClass}`}>
                          <span className="mr-1.5 font-mono text-[10px] font-bold uppercase" style={{ color: meta.swatch }}>
                            [{meta.shortcut}:{meta.name}]
                          </span>
                          <span style={{ color: 'var(--syk-text)' }}>{hl.quote}</span>
                          {hl.note && (
                            <span className="ml-2 text-[11px]" style={{ color: 'var(--syk-muted)' }}>
                              — {hl.note}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Quick Action Strip on Focused Block */}
                {isActive && (
                  <div
                    className="mt-3 flex flex-wrap items-center gap-1.5 border-t pt-2.5"
                    style={{ borderColor: 'var(--syk-border)' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenCreatePortal(block.id)}
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
                      style={{
                        borderColor: 'var(--syk-border-strong)',
                        backgroundColor: 'var(--syk-surface-subtle)',
                        color: 'var(--syk-text)',
                      }}
                    >
                      <ArrowLeftRight className="h-3 w-3" style={{ color: 'var(--syk-accent)' }} />
                      <span>+ Portal (p)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onOpenHighlightPicker(highlightPickerBlockId === block.id ? null : block.id)
                      }
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
                      style={{
                        borderColor: 'var(--syk-border-strong)',
                        backgroundColor: 'var(--syk-surface-subtle)',
                        color: 'var(--syk-text)',
                      }}
                    >
                      <Highlighter className="h-3 w-3" />
                      <span>Highlight (h)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onQuickMark(block)}
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
                      style={{
                        borderColor: 'var(--syk-border-strong)',
                        backgroundColor: 'var(--syk-surface-subtle)',
                        color: 'var(--syk-text)',
                      }}
                    >
                      <Bookmark className="h-3 w-3" />
                      <span>Mark (m)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onAskAiTutor(block.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
                      style={{
                        borderColor: 'var(--syk-accent)',
                        backgroundColor: 'var(--syk-accent-soft)',
                        color: 'var(--syk-accent)',
                      }}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Explain in AI Tutor</span>
                    </button>
                  </div>
                )}

                {/* Inline Typed Highlight Picker (`a`..`d`) */}
                {highlightPickerBlockId === block.id && (
                  <div
                    className="mt-2.5 rounded-lg border p-2.5 text-xs"
                    style={{
                      borderColor: 'var(--syk-border-strong)',
                      backgroundColor: 'var(--syk-rail)',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={hlNote}
                      onChange={(e) => setHlNote(e.target.value)}
                      placeholder="Optional margin note…"
                      className="mb-2 w-full rounded border px-2 py-1 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--syk-surface)',
                        borderColor: 'var(--syk-border)',
                        color: 'var(--syk-text)',
                      }}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {HIGHLIGHT_KINDS.map((k) => {
                        const meta = HIGHLIGHT_META[k];
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              onAddHighlight(block, k, hlNote);
                              setHlNote('');
                              onOpenHighlightPicker(null);
                            }}
                            className="inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-semibold"
                            style={{
                              borderColor: meta.swatch,
                              backgroundColor: 'var(--syk-surface)',
                              color: 'var(--syk-text)',
                            }}
                          >
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.swatch }} />
                            <span>{meta.shortcut}: {meta.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </article>
    </main>
  );
}
