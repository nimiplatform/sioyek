import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Lock,
  Plus,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { ResolvedPortal, SmartJumpTarget } from '@/core/portals';
import type { PaperBlock, SioyekPaper } from '@/core/types';
import { ScholarlyFigure } from './ScholarlyFigure';

export interface PortalReferencePaneProps {
  readonly papers: readonly SioyekPaper[];
  readonly activePaper: SioyekPaper;
  readonly activeBlock: PaperBlock | undefined;
  readonly resolvedPortal: ResolvedPortal | null;
  readonly smartJumpPreview: SmartJumpTarget | null;
  readonly paperPortals: readonly ResolvedPortal[];
  readonly allPortals: readonly ResolvedPortal[];
  readonly portalLocked: boolean;
  readonly createOpen: boolean;
  readonly onToggleLock: () => void;
  readonly onClearSmartJump: () => void;
  readonly onJumpToBlock: (paperId: string, blockId: string) => void;
  readonly onInspectPortal: (resolved: ResolvedPortal) => void;
  readonly onOpenCreate: (open: boolean) => void;
  readonly onCreatePortal: (input: {
    readonly targetPaperId: string;
    readonly targetBlockId: string;
    readonly label: string;
    readonly note: string;
  }) => void;
  readonly onDeletePortal: (portalId: string) => void;
}

export function PortalReferencePane({
  papers,
  activePaper,
  activeBlock,
  resolvedPortal,
  smartJumpPreview,
  paperPortals,
  allPortals,
  portalLocked,
  createOpen,
  onToggleLock,
  onClearSmartJump,
  onJumpToBlock,
  onInspectPortal,
  onOpenCreate,
  onCreatePortal,
  onDeletePortal,
}: PortalReferencePaneProps) {
  const [listScope, setListScope] = useState<'paper' | 'all'>('paper');
  const [targetPaperId, setTargetPaperId] = useState(activePaper.id);
  const [targetBlockId, setTargetBlockId] = useState(activePaper.blocks[0]?.id ?? '');
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');

  const selectedTargetPaper =
    papers.find((p) => p.id === targetPaperId) ?? activePaper;

  useEffect(() => {
    if (!selectedTargetPaper.blocks.some((b) => b.id === targetBlockId)) {
      const candidate =
        selectedTargetPaper.blocks.find((b) => b.id !== activeBlock?.id) ??
        selectedTargetPaper.blocks[0];
      setTargetBlockId(candidate?.id ?? '');
    }
  }, [selectedTargetPaper, targetBlockId, activeBlock?.id]);

  const handleSubmitPortal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBlockId) return;
    onCreatePortal({
      targetPaperId: selectedTargetPaper.id,
      targetBlockId,
      label: label.trim(),
      note: note.trim(),
    });
    setLabel('');
    setNote('');
    onOpenCreate(false);
  };

  // Determine what the Helper Portal Viewport is currently displaying
  const displayedPaper = smartJumpPreview
    ? smartJumpPreview.paper
    : resolvedPortal?.targetPaper ?? null;
  const displayedBlock = smartJumpPreview
    ? smartJumpPreview.block
    : resolvedPortal?.targetBlock ?? null;
  const isCrossPaper = displayedPaper ? displayedPaper.id !== activePaper.id : false;

  const displayedList = listScope === 'paper' ? paperPortals : allPortals;

  return (
    <aside
      data-testid="syk-portal-pane"
      className="flex w-[360px] shrink-0 flex-col border-l lg:w-[400px]"
      style={{
        backgroundColor: 'var(--syk-rail)',
        borderColor: 'var(--syk-border)',
      }}
    >
      {/* Portal Pane Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3.5 py-2.5"
        style={{ borderColor: 'var(--syk-border)' }}
      >
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-4 w-4" style={{ color: 'var(--syk-accent)' }} />
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <span>Live Portal Pane</span>
              <span
                className="rounded px-1.5 py-0.2 font-mono text-[9.5px] font-semibold uppercase"
                style={{
                  backgroundColor: portalLocked
                    ? 'var(--syk-surface-subtle)'
                    : 'var(--syk-accent-soft)',
                  color: portalLocked ? 'var(--syk-muted)' : 'var(--syk-accent)',
                }}
              >
                {smartJumpPreview
                  ? 'Smart Jump'
                  : portalLocked
                    ? 'Locked'
                    : resolvedPortal?.matchType === 'exact'
                      ? 'Exact Link'
                      : 'Auto-Teleport'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleLock}
            title={portalLocked ? 'Unlock auto-teleport' : 'Lock current portal view'}
            aria-label={portalLocked ? 'Unlock portal pane' : 'Lock portal pane'}
            className="flex h-7 w-7 items-center justify-center rounded-md border transition-colors"
            style={{
              borderColor: 'var(--syk-border)',
              backgroundColor: portalLocked ? 'var(--syk-accent-soft)' : 'var(--syk-surface)',
              color: portalLocked ? 'var(--syk-accent)' : 'var(--syk-text-secondary)',
            }}
          >
            {portalLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetPaperId(activePaper.id);
              onOpenCreate(!createOpen);
            }}
            className="flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium"
            style={{
              borderColor: 'var(--syk-border-strong)',
              backgroundColor: createOpen ? 'var(--syk-accent-soft)' : 'var(--syk-surface)',
              color: createOpen ? 'var(--syk-accent)' : 'var(--syk-text)',
            }}
            title="Create new Portal from focused block (p)"
          >
            <Plus className="h-3 w-3" />
            <span>Link</span>
          </button>
        </div>
      </div>

      {/* Inline Create Portal Form */}
      {createOpen && (
        <form
          onSubmit={handleSubmitPortal}
          className="space-y-2 border-b p-3 text-xs"
          style={{
            borderColor: 'var(--syk-border)',
            backgroundColor: 'var(--syk-surface)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold" style={{ color: 'var(--syk-accent)' }}>
              Bind Portal from {activeBlock?.label ?? activeBlock?.heading ?? 'Focused Block'}
            </span>
            <button
              type="button"
              onClick={() => onOpenCreate(false)}
              aria-label="Close create portal form"
              style={{ color: 'var(--syk-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            <label className="block text-[10.5px] font-medium" style={{ color: 'var(--syk-muted)' }}>
              Target Paper (same paper or cross-paper)
            </label>
            <select
              value={selectedTargetPaper.id}
              onChange={(e) => setTargetPaperId(e.target.value)}
              className="w-full rounded border px-2 py-1 text-xs outline-none"
              style={{
                backgroundColor: 'var(--syk-paper)',
                borderColor: 'var(--syk-border)',
                color: 'var(--syk-text)',
              }}
            >
              {papers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === activePaper.id ? `${p.shortTitle} (Active Paper)` : `Cross-Paper: ${p.shortTitle}`}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[10.5px] font-medium" style={{ color: 'var(--syk-muted)' }}>
              Target Theorem / Equation / Figure / Block
            </label>
            <select
              value={targetBlockId}
              onChange={(e) => setTargetBlockId(e.target.value)}
              className="w-full rounded border px-2 py-1 text-xs outline-none"
              style={{
                backgroundColor: 'var(--syk-paper)',
                borderColor: 'var(--syk-border)',
                color: 'var(--syk-text)',
              }}
            >
              {selectedTargetPaper.blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label ? `${b.label} — ` : ''}
                  {b.heading ?? b.text.slice(0, 44)} (p.{b.page})
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Custom portal label (optional)…"
            className="w-full rounded border px-2 py-1 text-xs outline-none"
            style={{
              backgroundColor: 'var(--syk-paper)',
              borderColor: 'var(--syk-border)',
              color: 'var(--syk-text)',
            }}
          />

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why link these passages? (optional)…"
            className="w-full rounded border px-2 py-1 text-xs outline-none"
            style={{
              backgroundColor: 'var(--syk-paper)',
              borderColor: 'var(--syk-border)',
              color: 'var(--syk-text)',
            }}
          />

          <div className="flex justify-end gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenCreate(false)}
              className="rounded border px-2.5 py-1 text-[11px]"
              style={{ borderColor: 'var(--syk-border)', color: 'var(--syk-muted)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded px-3 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--syk-accent)',
                color: 'var(--syk-accent-ink)',
              }}
            >
              Create Portal
            </button>
          </div>
        </form>
      )}

      {/* Active Teleported Portal Target Card */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {displayedPaper && displayedBlock ? (
          <div
            className="rounded-xl border p-4 shadow-sm"
            style={{
              backgroundColor: 'var(--syk-paper)',
              borderColor: 'var(--syk-accent)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {isCrossPaper && (
                    <span
                      className="rounded px-1.5 py-0.2 font-mono text-[9.5px] font-bold uppercase"
                      style={{
                        backgroundColor: 'var(--syk-hl-b-bg)',
                        color: 'var(--syk-hl-b-border)',
                      }}
                    >
                      Cross-Paper
                    </span>
                  )}
                  <span
                    className="truncate text-[11px] font-semibold"
                    style={{ color: 'var(--syk-accent)' }}
                  >
                    {displayedPaper.shortTitle}
                  </span>
                  <span className="font-mono text-[10px]" style={{ color: 'var(--syk-muted)' }}>
                    · p.{displayedBlock.page}
                  </span>
                </div>

                {resolvedPortal && !smartJumpPreview && (
                  <div className="mt-1 text-[11px]" style={{ color: 'var(--syk-muted)' }}>
                    From <span className="font-mono">{resolvedPortal.sourceBlock.label ?? resolvedPortal.sourceBlock.id}</span> →{' '}
                    <span className="font-medium" style={{ color: 'var(--syk-text-secondary)' }}>
                      {resolvedPortal.portal.label}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {smartJumpPreview && (
                  <button
                    type="button"
                    onClick={onClearSmartJump}
                    className="rounded border px-1.5 py-0.5 text-[10px]"
                    style={{ borderColor: 'var(--syk-border)', color: 'var(--syk-muted)' }}
                    title="Return to active Portal"
                  >
                    Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onJumpToBlock(displayedPaper.id, displayedBlock.id)}
                  className="inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10.5px] font-medium"
                  style={{
                    borderColor: 'var(--syk-border-strong)',
                    backgroundColor: 'var(--syk-surface)',
                    color: 'var(--syk-text)',
                  }}
                  title="Jump main pane to this target"
                >
                  <span>Jump</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5">
              {displayedBlock.label && (
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold"
                  style={{
                    backgroundColor: 'var(--syk-accent-soft)',
                    color: 'var(--syk-accent)',
                  }}
                >
                  {displayedBlock.label}
                </span>
              )}
              {displayedBlock.heading && (
                <h3 className="text-[13px] font-semibold" style={{ color: 'var(--syk-text)' }}>
                  {displayedBlock.heading}
                </h3>
              )}
            </div>

            <p
              className="font-paper mt-2 text-[13.5px] leading-relaxed"
              style={{ color: 'var(--syk-text)' }}
            >
              {displayedBlock.text}
            </p>

            {displayedBlock.math && (
              <div
                className="mt-2.5 overflow-x-auto rounded-md border px-3 py-2 font-mono text-[11.5px]"
                style={{
                  backgroundColor: 'var(--syk-math-bg)',
                  borderColor: 'var(--syk-math-border)',
                  color: 'var(--syk-text)',
                }}
              >
                <code>{displayedBlock.math}</code>
              </div>
            )}

            {displayedBlock.figureSvg && (
              <div
                className="mt-2.5 rounded-md border p-2"
                style={{
                  backgroundColor: 'var(--syk-math-bg)',
                  borderColor: 'var(--syk-math-border)',
                }}
              >
                <ScholarlyFigure figureKey={displayedBlock.figureSvg} />
              </div>
            )}

            {resolvedPortal?.portal.note && !smartJumpPreview && (
              <div
                className="mt-3 rounded-md border px-2.5 py-1.5 text-[11px]"
                style={{
                  borderColor: 'var(--syk-border)',
                  backgroundColor: 'var(--syk-surface)',
                  color: 'var(--syk-text-secondary)',
                }}
              >
                {resolvedPortal.portal.note}
              </div>
            )}
          </div>
        ) : (
          <div
            className="rounded-xl border border-dashed p-5 text-center text-xs"
            style={{ borderColor: 'var(--syk-border-strong)', color: 'var(--syk-muted)' }}
          >
            No portal is bound to this paper yet. Press <kbd className="font-mono">p</kbd> or click{' '}
            <strong>+ Link</strong> to bind any equation, theorem, or cross-paper citation here.
          </div>
        )}

        {/* Portal Directory */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: 'var(--syk-muted)' }}>
              {listScope === 'paper'
                ? `Paper Portals (${paperPortals.length})`
                : `All Library Portals (${allPortals.length})`}
            </span>
            <div className="flex gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => setListScope('paper')}
                className="rounded px-1.5 py-0.5 font-medium"
                style={{
                  backgroundColor: listScope === 'paper' ? 'var(--syk-accent-soft)' : 'transparent',
                  color: listScope === 'paper' ? 'var(--syk-accent)' : 'var(--syk-muted)',
                }}
              >
                This Paper
              </button>
              <button
                type="button"
                onClick={() => setListScope('all')}
                className="rounded px-1.5 py-0.5 font-medium"
                style={{
                  backgroundColor: listScope === 'all' ? 'var(--syk-accent-soft)' : 'transparent',
                  color: listScope === 'all' ? 'var(--syk-accent)' : 'var(--syk-muted)',
                }}
              >
                Library ({allPortals.length})
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {displayedList.map((item) => {
              const isSelected = resolvedPortal?.portal.id === item.portal.id && !smartJumpPreview;
              return (
                <div
                  key={item.portal.id}
                  className="flex items-start justify-between gap-2 rounded-lg border p-2.5 text-xs transition-colors"
                  style={{
                    borderColor: isSelected ? 'var(--syk-accent)' : 'var(--syk-border)',
                    backgroundColor: isSelected ? 'var(--syk-accent-soft)' : 'var(--syk-surface)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onInspectPortal(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-semibold" style={{ color: 'var(--syk-text)' }}>
                        {item.portal.label}
                      </span>
                      {item.isCrossPaper && (
                        <span
                          className="shrink-0 rounded px-1 py-0.2 font-mono text-[9px] uppercase"
                          style={{
                            backgroundColor: 'var(--syk-hl-b-bg)',
                            color: 'var(--syk-hl-b-border)',
                          }}
                        >
                          Cross
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px]" style={{ color: 'var(--syk-muted)' }}>
                      {item.sourceBlock.label ?? item.sourceBlock.id} → {item.targetPaper.shortTitle}:{' '}
                      {item.targetBlock.label ?? item.targetBlock.id}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeletePortal(item.portal.id)}
                    aria-label={`Delete portal ${item.portal.label}`}
                    className="mt-0.5 shrink-0 opacity-60 hover:opacity-100"
                    style={{ color: 'var(--syk-muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
