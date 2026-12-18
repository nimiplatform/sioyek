import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AiTutorDrawer } from '@/components/AiTutorDrawer';
import { CommandBar, type CommandBarMode } from '@/components/CommandBar';
import { ImportExportModal } from '@/components/ImportExportModal';
import { LibraryRail, type RailTab } from '@/components/LibraryRail';
import { MainReadingPane } from '@/components/MainReadingPane';
import { PortalReferencePane } from '@/components/PortalReferencePane';
import { TopBar } from '@/components/TopBar';
import type { ParsedCommand } from '@/core/commands';
import type { ParsedImportResult } from '@/core/importExport';
import {
  createPortalRecord,
  createSioyekId,
  listAllResolvedPortals,
  listPortalsForPaper,
  resolveActivePortal,
  resolveMark,
  resolvePortalTarget,
  smartJumpResolve,
  stepActiveBlock,
  upsertMark,
  type ResolvedPortal,
  type SmartJumpTarget,
} from '@/core/portals';
import { loadWorkspaceState, saveWorkspaceState } from '@/core/storage';
import type {
  HighlightKind,
  PaperBlock,
  PaperColorMode,
  SioyekHighlight,
  SioyekPortal,
  SioyekWorkspaceState,
} from '@/core/types';
import { attachSioyekPortalsIntegrationProvider } from '@/nimi/portals-provider';
import { attachPassiveNimiLifecycle, type RequireRuntimeFn } from '@/nimi/runtime';

export interface AppProps {
  readonly initialState?: SioyekWorkspaceState;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function App({ initialState, requireRuntimeFn }: AppProps = {}) {
  const [state, setState] = useState<SioyekWorkspaceState>(
    () => initialState ?? loadWorkspaceState(),
  );
  const stateRef = useRef(state);
  stateRef.current = state;

  const [railOpen, setRailOpen] = useState(true);
  const [railTab, setRailTab] = useState<RailTab>('library');
  const [portalPaneOpen, setPortalPaneOpen] = useState(true);
  const [portalCreateOpen, setPortalCreateOpen] = useState(false);
  const [lockedPortalId, setLockedPortalId] = useState<string | null>(null);
  const [smartJumpPreview, setSmartJumpPreview] = useState<SmartJumpTarget | null>(null);
  const [highlightPickerBlockId, setHighlightPickerBlockId] = useState<string | null>(null);
  const [commandMode, setCommandMode] = useState<CommandBarMode>(null);
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotice = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Persist workspace to localStorage
  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  // Apply paper colorizer mode to root
  useEffect(() => {
    document.documentElement.dataset.paperMode = state.colorMode;
  }, [state.colorMode]);

  // Passive Nimi lifecycle & read-only portals.v1 integration provider
  useEffect(() => {
    const detachLifecycle = attachPassiveNimiLifecycle({
      onTransientDisconnect: () => {
        // Local papers, portals, highlights, and marks MUST remain completely intact
      },
    });
    const detachProvider = attachSioyekPortalsIntegrationProvider({
      store: { readState: () => stateRef.current },
    });
    return () => {
      detachLifecycle();
      detachProvider();
    };
  }, []);

  const activePaper = useMemo(
    () => state.papers.find((p) => p.id === state.activePaperId) ?? state.papers[0]!,
    [state.papers, state.activePaperId],
  );

  const activeBlock = useMemo(
    () =>
      activePaper.blocks.find((b) => b.id === state.activeBlockId) ??
      activePaper.blocks[0],
    [activePaper, state.activeBlockId],
  );

  const paperPortals = useMemo(
    () => listPortalsForPaper(state.papers, state.portals, activePaper.id),
    [state.papers, state.portals, activePaper.id],
  );

  const allResolvedPortals = useMemo(
    () => listAllResolvedPortals(state.papers, state.portals),
    [state.papers, state.portals],
  );

  const autoResolvedPortal = useMemo(
    () =>
      resolveActivePortal(
        state.papers,
        state.portals,
        activePaper.id,
        activeBlock?.id ?? '',
      ),
    [state.papers, state.portals, activePaper.id, activeBlock?.id],
  );

  const displayedPortal: ResolvedPortal | null = useMemo(() => {
    if (state.portalLocked && lockedPortalId) {
      const pinned = state.portals.find((p) => p.id === lockedPortalId);
      if (pinned) {
        const resolved = resolvePortalTarget(state.papers, pinned, 'exact', 0);
        if (resolved) return resolved;
      }
    }
    return autoResolvedPortal;
  }, [state.portalLocked, state.portals, state.papers, lockedPortalId, autoResolvedPortal]);

  const handleSelectPaper = useCallback((paperId: string) => {
    setSmartJumpPreview(null);
    setHighlightPickerBlockId(null);
    setState((prev) => {
      const target = prev.papers.find((p) => p.id === paperId);
      if (!target) return prev;
      return {
        ...prev,
        activePaperId: target.id,
        activeBlockId: target.blocks[0]?.id ?? '',
      };
    });
  }, []);

  const handleFocusBlock = useCallback((blockId: string) => {
    setSmartJumpPreview(null);
    setState((prev) => ({
      ...prev,
      activeBlockId: blockId,
    }));
  }, []);

  const handleJumpToBlock = useCallback((paperId: string, blockId: string) => {
    setSmartJumpPreview(null);
    setHighlightPickerBlockId(null);
    setState((prev) => ({
      ...prev,
      activePaperId: paperId,
      activeBlockId: blockId,
    }));
  }, []);

  const handleChangeColorMode = useCallback((mode: PaperColorMode) => {
    setState((prev) => ({ ...prev, colorMode: mode }));
  }, []);

  const handleToggleInvert = useCallback(() => {
    setState((prev) => ({
      ...prev,
      colorMode: prev.colorMode === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const handleToggleLock = useCallback(() => {
    setState((prev) => {
      const nextLocked = !prev.portalLocked;
      if (nextLocked && displayedPortal) {
        setLockedPortalId(displayedPortal.portal.id);
      } else {
        setLockedPortalId(null);
      }
      return { ...prev, portalLocked: nextLocked };
    });
  }, [displayedPortal]);

  const handleCreatePortal = useCallback(
    (input: {
      readonly targetPaperId: string;
      readonly targetBlockId: string;
      readonly label: string;
      readonly note: string;
    }) => {
      const sourceBlockId = activeBlock?.id ?? activePaper.blocks[0]?.id;
      if (!sourceBlockId) return;
      const created = createPortalRecord(state.papers, {
        sourcePaperId: activePaper.id,
        sourceBlockId,
        targetPaperId: input.targetPaperId,
        targetBlockId: input.targetBlockId,
        label: input.label,
        note: input.note,
      });
      if (!created) return;
      setSmartJumpPreview(null);
      setPortalPaneOpen(true);
      setState((prev) => ({
        ...prev,
        portalLocked: false,
        portals: [...prev.portals, created],
      }));
      showNotice(`Portal created: ${created.label}`);
    },
    [activeBlock?.id, activePaper.blocks, activePaper.id, state.papers, showNotice],
  );

  const handleDeletePortal = useCallback((portalId: string) => {
    setState((prev) => ({
      ...prev,
      portals: prev.portals.filter((p) => p.id !== portalId),
    }));
  }, []);

  const handleAddHighlight = useCallback(
    (block: PaperBlock, kind: HighlightKind, note: string) => {
      const hl: SioyekHighlight = {
        id: createSioyekId('hl'),
        paperId: activePaper.id,
        blockId: block.id,
        kind,
        quote: block.text.slice(0, 150),
        note: note.trim(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        highlights: [hl, ...prev.highlights],
      }));
      showNotice(`Highlight [${kind}] saved on ${block.label ?? block.id}`);
    },
    [activePaper.id, showNotice],
  );

  const handleDeleteHighlight = useCallback((highlightId: string) => {
    setState((prev) => ({
      ...prev,
      highlights: prev.highlights.filter((h) => h.id !== highlightId),
    }));
  }, []);

  const handleSetMark = useCallback(
    (symbol: string, blockOverride?: PaperBlock) => {
      const blk = blockOverride ?? activeBlock;
      if (!blk) return;
      setState((prev) => ({
        ...prev,
        marks: upsertMark(prev.marks, {
          symbol,
          paperId: activePaper.id,
          blockId: blk.id,
          label: `${blk.label ?? blk.heading ?? blk.id} (${activePaper.shortTitle})`,
        }),
      }));
      showNotice(`Mark '${symbol} set on ${blk.label ?? blk.id}`);
    },
    [activeBlock, activePaper.id, activePaper.shortTitle, showNotice],
  );

  const handleDeleteMark = useCallback(
    (symbol: string, scope: 'local' | 'global', paperId: string) => {
      setState((prev) => ({
        ...prev,
        marks: prev.marks.filter(
          (m) => !(m.symbol === symbol && m.scope === scope && m.paperId === paperId),
        ),
      }));
    },
    [],
  );

  const handleSmartJumpPreview = useCallback(
    (refText: string) => {
      const target = smartJumpResolve(state.papers, activePaper.id, refText);
      if (target) {
        setPortalPaneOpen(true);
        setSmartJumpPreview(target);
      } else {
        showNotice(`No Smart Jump target found for "${refText}"`);
      }
    },
    [state.papers, activePaper.id, showNotice],
  );

  const handleImportResult = useCallback(
    (result: ParsedImportResult) => {
      setState((prev) => {
        const existingPaperIds = new Set(prev.papers.map((p) => p.id));
        const newPapers = result.papers.filter((p) => !existingPaperIds.has(p.id));
        const existingPortalIds = new Set(prev.portals.map((p) => p.id));
        const newPortals = result.portals.filter((p) => !existingPortalIds.has(p.id));
        const existingHlIds = new Set(prev.highlights.map((h) => h.id));
        const newHls = result.highlights.filter((h) => !existingHlIds.has(h.id));
        const mergedMarks = [...result.marks, ...prev.marks].filter(
          (m, idx, arr) =>
            arr.findIndex(
              (other) =>
                other.symbol === m.symbol &&
                other.scope === m.scope &&
                other.paperId === m.paperId,
            ) === idx,
        );

        const nextActivePaper = newPapers[0];
        return {
          ...prev,
          papers: [...prev.papers, ...newPapers],
          portals: [...prev.portals, ...newPortals],
          highlights: [...newHls, ...prev.highlights],
          marks: mergedMarks,
          ...(nextActivePaper
            ? {
                activePaperId: nextActivePaper.id,
                activeBlockId: nextActivePaper.blocks[0]?.id ?? '',
              }
            : {}),
        };
      });
      showNotice(result.summary);
    },
    [showNotice],
  );

  const handleApplyAiPortalAndHighlight = useCallback(
    (portal: SioyekPortal, highlight: SioyekHighlight) => {
      setSmartJumpPreview(null);
      setPortalPaneOpen(true);
      setLockedPortalId(null);
      setState((prev) => ({
        ...prev,
        portalLocked: false,
        portals: [...prev.portals, portal],
        highlights: [highlight, ...prev.highlights],
      }));
      showNotice(`AI Portal created & [${highlight.kind}] highlight saved`);
    },
    [showNotice],
  );

  const handleExecuteCommand = useCallback(
    (command: ParsedCommand): string | null => {
      switch (command.type) {
        case 'portal': {
          setPortalPaneOpen(true);
          if (command.targetQuery) {
            const target = smartJumpResolve(state.papers, activePaper.id, command.targetQuery);
            if (!target) {
              return `No target block matched "${command.targetQuery}".`;
            }
            handleCreatePortal({
              targetPaperId: target.paper.id,
              targetBlockId: target.block.id,
              label: '',
              note: `Created via :portal ${command.targetQuery}`,
            });
            return null;
          }
          setPortalCreateOpen(true);
          return null;
        }
        case 'mark': {
          handleSetMark(command.symbol);
          return null;
        }
        case 'goto': {
          // Try single-character mark first, then Smart Jump
          if (command.query.length === 1) {
            const mark = resolveMark(state.marks, command.query, activePaper.id);
            if (mark) {
              handleJumpToBlock(mark.paperId, mark.blockId);
              return null;
            }
          }
          const jump = smartJumpResolve(state.papers, activePaper.id, command.query);
          if (jump) {
            handleJumpToBlock(jump.paper.id, jump.block.id);
            return null;
          }
          return `Could not resolve mark or Smart Jump target "${command.query}".`;
        }
        case 'highlight': {
          if (!activeBlock) return 'No active block to highlight.';
          handleAddHighlight(activeBlock, command.kind, command.note ?? '');
          return null;
        }
        case 'theme': {
          handleChangeColorMode(command.mode);
          return null;
        }
        case 'invert': {
          handleToggleInvert();
          return null;
        }
        case 'open': {
          const needle = command.query.toLowerCase();
          const found = state.papers.find(
            (p) =>
              p.title.toLowerCase().includes(needle) ||
              p.shortTitle.toLowerCase().includes(needle) ||
              p.category.toLowerCase().includes(needle),
          );
          if (!found) return `No paper in library matched "${command.query}".`;
          handleSelectPaper(found.id);
          return null;
        }
        case 'lock-portal': {
          handleToggleLock();
          return null;
        }
        case 'tutor': {
          setAiDrawerOpen(true);
          return null;
        }
        case 'export': {
          setImportExportOpen(true);
          return null;
        }
        case 'help': {
          return 'Commands: :portal, :goto <ref|mark>, :mark <char>, :highlight <a|b|c|d>, :theme <dark|sepia|light>, :invert, :open <paper>, :tutor, :export';
        }
        case 'search': {
          setCommandMode('search');
          return null;
        }
        case 'unknown':
        default:
          return `Unknown command: ${command.raw}`;
      }
    },
    [
      activeBlock,
      activePaper.id,
      handleAddHighlight,
      handleChangeColorMode,
      handleCreatePortal,
      handleJumpToBlock,
      handleSelectPaper,
      handleSetMark,
      handleToggleInvert,
      handleToggleLock,
      state.marks,
      state.papers,
    ],
  );

  // Authentic Sioyek keyboard ergonomics
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (commandMode) setCommandMode(null);
        else if (portalCreateOpen) setPortalCreateOpen(false);
        else if (highlightPickerBlockId) setHighlightPickerBlockId(null);
        else if (importExportOpen) setImportExportOpen(false);
        else if (aiDrawerOpen) setAiDrawerOpen(false);
        return;
      }

      if (isEditableTarget(e.target) || commandMode || importExportOpen) return;

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setSmartJumpPreview(null);
        setState((prev) => ({
          ...prev,
          activeBlockId: stepActiveBlock(prev, 1),
        }));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setSmartJumpPreview(null);
        setState((prev) => ({
          ...prev,
          activeBlockId: stepActiveBlock(prev, -1),
        }));
      } else if (e.key === ':') {
        e.preventDefault();
        setCommandMode('command');
      } else if (e.key === '/') {
        e.preventDefault();
        setCommandMode('search');
      } else if (e.key === 'p') {
        e.preventDefault();
        setPortalPaneOpen(true);
        setPortalCreateOpen(true);
      } else if (e.key === 'h') {
        e.preventDefault();
        if (activeBlock) {
          setHighlightPickerBlockId((cur) => (cur === activeBlock.id ? null : activeBlock.id));
        }
      } else if (e.key === 'm') {
        e.preventDefault();
        handleSetMark('m');
        setRailOpen(true);
        setRailTab('marks');
      } else if (e.key === 'i') {
        e.preventDefault();
        handleToggleInvert();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeBlock,
    aiDrawerOpen,
    commandMode,
    handleSetMark,
    handleToggleInvert,
    highlightPickerBlockId,
    importExportOpen,
    portalCreateOpen,
  ]);

  return (
    <div
      className="flex h-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--syk-bg)', color: 'var(--syk-text)' }}
    >
      <TopBar
        papers={state.papers}
        activePaper={activePaper}
        colorMode={state.colorMode}
        portalCount={state.portals.length}
        railOpen={railOpen}
        portalPaneOpen={portalPaneOpen}
        onSelectPaper={handleSelectPaper}
        onChangeColorMode={handleChangeColorMode}
        onToggleRail={() => setRailOpen((v) => !v)}
        onTogglePortalPane={() => setPortalPaneOpen((v) => !v)}
        onOpenCreatePortal={() => {
          setPortalPaneOpen(true);
          setPortalCreateOpen(true);
        }}
        onOpenSearch={() => setCommandMode('search')}
        onOpenCommandPalette={() => setCommandMode('command')}
        onOpenImportExport={() => setImportExportOpen(true)}
        onOpenAiTutor={() => setAiDrawerOpen(true)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {railOpen && (
          <LibraryRail
            papers={state.papers}
            activePaper={activePaper}
            activeBlockId={activeBlock?.id ?? ''}
            highlights={state.highlights}
            marks={state.marks}
            activeTab={railTab}
            onChangeTab={setRailTab}
            onSelectPaper={handleSelectPaper}
            onJumpToBlock={handleJumpToBlock}
            onDeleteHighlight={handleDeleteHighlight}
            onSetMark={(sym) => handleSetMark(sym)}
            onDeleteMark={handleDeleteMark}
          />
        )}

        <MainReadingPane
          paper={activePaper}
          activeBlockId={activeBlock?.id ?? ''}
          portals={state.portals}
          highlights={state.highlights}
          marks={state.marks}
          highlightPickerBlockId={highlightPickerBlockId}
          onFocusBlock={handleFocusBlock}
          onSmartJumpPreview={handleSmartJumpPreview}
          onOpenCreatePortal={(blockId) => {
            handleFocusBlock(blockId);
            setPortalPaneOpen(true);
            setPortalCreateOpen(true);
          }}
          onOpenHighlightPicker={setHighlightPickerBlockId}
          onAddHighlight={handleAddHighlight}
          onQuickMark={(block) => {
            handleSetMark('m', block);
            setRailOpen(true);
            setRailTab('marks');
          }}
          onAskAiTutor={(blockId) => {
            handleFocusBlock(blockId);
            setAiDrawerOpen(true);
          }}
        />

        {portalPaneOpen && (
          <PortalReferencePane
            papers={state.papers}
            activePaper={activePaper}
            activeBlock={activeBlock}
            resolvedPortal={displayedPortal}
            smartJumpPreview={smartJumpPreview}
            paperPortals={paperPortals}
            allPortals={allResolvedPortals}
            portalLocked={state.portalLocked}
            createOpen={portalCreateOpen}
            onToggleLock={handleToggleLock}
            onClearSmartJump={() => setSmartJumpPreview(null)}
            onJumpToBlock={handleJumpToBlock}
            onInspectPortal={(resolved) => {
              setSmartJumpPreview(null);
              if (resolved.sourcePaper.id === activePaper.id) {
                setState((prev) => ({
                  ...prev,
                  activeBlockId: resolved.sourceBlock.id,
                  portalLocked: true,
                }));
                setLockedPortalId(resolved.portal.id);
              } else {
                setLockedPortalId(resolved.portal.id);
                setState((prev) => ({ ...prev, portalLocked: true }));
              }
            }}
            onOpenCreate={setPortalCreateOpen}
            onCreatePortal={handleCreatePortal}
            onDeletePortal={handleDeletePortal}
          />
        )}
      </div>

      {/* Transient non-intrusive micro feedback pill */}
      {toastMessage && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-lg"
          style={{
            backgroundColor: 'var(--syk-rail)',
            borderColor: 'var(--syk-accent)',
            color: 'var(--syk-text)',
          }}
        >
          {toastMessage}
        </div>
      )}

      <CommandBar
        mode={commandMode}
        papers={state.papers}
        activePaperId={activePaper.id}
        onClose={() => setCommandMode(null)}
        onExecuteCommand={handleExecuteCommand}
        onJumpToBlock={handleJumpToBlock}
      />

      <ImportExportModal
        open={importExportOpen}
        state={state}
        activePaper={activePaper}
        onImportResult={handleImportResult}
        onClose={() => setImportExportOpen(false)}
      />

      <AiTutorDrawer
        open={aiDrawerOpen}
        activePaper={activePaper}
        activeBlock={activeBlock}
        allPapers={state.papers}
        requireRuntimeFn={requireRuntimeFn}
        onApplyPortalAndHighlight={handleApplyAiPortalAndHighlight}
        onClose={() => setAiDrawerOpen(false)}
      />
    </div>
  );
}
