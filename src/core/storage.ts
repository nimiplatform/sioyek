import { createSeedWorkspaceState, detectDefaultColorMode } from './seed';
import type { PaperBlock, PaperColorMode, SioyekWorkspaceState } from './types';

export const SIOYEK_STORAGE_KEY = 'sioyek.nimi.workspace.v1';

const VALID_COLOR_MODES = new Set<PaperColorMode>(['dark', 'sepia', 'light']);

export function loadWorkspaceState(): SioyekWorkspaceState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createSeedWorkspaceState();
  }
  try {
    const raw = window.localStorage.getItem(SIOYEK_STORAGE_KEY);
    if (!raw) return createSeedWorkspaceState();
    const parsed = JSON.parse(raw) as Partial<SioyekWorkspaceState> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.papers) ||
      parsed.papers.length === 0
    ) {
      return createSeedWorkspaceState();
    }

    const papers = parsed.papers;
    const activePaper =
      papers.find((p) => p.id === parsed.activePaperId) ?? papers[0]!;
    const activeBlocks: readonly PaperBlock[] = Array.isArray(activePaper.blocks)
      ? activePaper.blocks
      : [];
    const activeBlock =
      activeBlocks.find((b: PaperBlock) => b.id === parsed.activeBlockId) ?? activeBlocks[0];

    return {
      version: 1,
      papers: parsed.papers,
      portals: Array.isArray(parsed.portals) ? parsed.portals : [],
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
      marks: Array.isArray(parsed.marks) ? parsed.marks : [],
      activePaperId: activePaper.id,
      activeBlockId: activeBlock ? activeBlock.id : '',
      colorMode:
        parsed.colorMode && VALID_COLOR_MODES.has(parsed.colorMode)
          ? parsed.colorMode
          : detectDefaultColorMode(),
      portalLocked: Boolean(parsed.portalLocked),
    };
  } catch {
    return createSeedWorkspaceState();
  }
}

export function saveWorkspaceState(state: SioyekWorkspaceState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SIOYEK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetWorkspaceState(): SioyekWorkspaceState {
  const seed = createSeedWorkspaceState();
  saveWorkspaceState(seed);
  return seed;
}
