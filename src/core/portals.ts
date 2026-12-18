import type {
  HighlightKind,
  PaperBlock,
  SioyekHighlight,
  SioyekMark,
  SioyekPaper,
  SioyekPortal,
  SioyekWorkspaceState,
} from './types';

export interface ResolvedPortal {
  readonly portal: SioyekPortal;
  readonly sourcePaper: SioyekPaper;
  readonly sourceBlock: PaperBlock;
  readonly targetPaper: SioyekPaper;
  readonly targetBlock: PaperBlock;
  readonly isCrossPaper: boolean;
  readonly matchType: 'exact' | 'nearest';
  readonly distance: number;
}

export interface SmartJumpTarget {
  readonly paper: SioyekPaper;
  readonly block: PaperBlock;
  readonly matchedBy: string;
}

export interface SearchBlockHit {
  readonly paperId: string;
  readonly paperTitle: string;
  readonly blockId: string;
  readonly label?: string;
  readonly heading?: string;
  readonly excerpt: string;
  readonly matchCount: number;
  readonly page: number;
}

export interface SearchBlocksResult {
  readonly hits: readonly SearchBlockHit[];
  readonly regexUsed: boolean;
  readonly regexError: string | null;
}

export function createSioyekId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function findPaperById(
  papers: readonly SioyekPaper[],
  paperId: string,
): SioyekPaper | undefined {
  return papers.find((p) => p.id === paperId);
}

export function findBlockById(
  papers: readonly SioyekPaper[],
  paperId: string,
  blockId: string,
): { readonly paper: SioyekPaper; readonly block: PaperBlock; readonly index: number } | null {
  const paper = findPaperById(papers, paperId);
  if (!paper) return null;
  const index = paper.blocks.findIndex((b) => b.id === blockId);
  if (index === -1) return null;
  return { paper, block: paper.blocks[index]!, index };
}

/**
 * Resolves a portal into full source & target paper/block records.
 * Supports both same-paper portals and cross-paper portals across the library.
 */
export function resolvePortalTarget(
  papers: readonly SioyekPaper[],
  portal: SioyekPortal,
  matchType: 'exact' | 'nearest' = 'exact',
  distance = 0,
): ResolvedPortal | null {
  const source = findBlockById(papers, portal.sourcePaperId, portal.sourceBlockId);
  const target = findBlockById(papers, portal.targetPaperId, portal.targetBlockId);
  if (!source || !target) return null;
  return {
    portal,
    sourcePaper: source.paper,
    sourceBlock: source.block,
    targetPaper: target.paper,
    targetBlock: target.block,
    isCrossPaper: source.paper.id !== target.paper.id,
    matchType,
    distance,
  };
}

/**
 * Sioyek Portal Auto-Teleport Engine:
 * 1. If any portals are bound directly to (paperId, activeBlockId), returns the exact match first.
 * 2. Otherwise, teleports to the nearest portal in `paperId` by block index distance
 *    (preferring an earlier block in reading order on ties, matching Sioyek's helper window).
 */
export function resolveActivePortal(
  papers: readonly SioyekPaper[],
  portals: readonly SioyekPortal[],
  paperId: string,
  activeBlockId: string,
): ResolvedPortal | null {
  const paper = findPaperById(papers, paperId);
  if (!paper) return null;

  const activeIndex = Math.max(
    0,
    paper.blocks.findIndex((b) => b.id === activeBlockId),
  );

  const paperPortals = portals.filter((p) => p.sourcePaperId === paperId);
  if (paperPortals.length === 0) return null;

  // Prefer exact matches on the focused block (latest created first if multiple)
  const exactMatches = paperPortals.filter((p) => p.sourceBlockId === activeBlockId);
  for (let i = exactMatches.length - 1; i >= 0; i -= 1) {
    const resolved = resolvePortalTarget(papers, exactMatches[i]!, 'exact', 0);
    if (resolved) return resolved;
  }

  // Proximity search across blocks in the active paper
  let best: ResolvedPortal | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestBefore = false;

  for (const portal of paperPortals) {
    const srcIdx = paper.blocks.findIndex((b) => b.id === portal.sourceBlockId);
    if (srcIdx === -1) continue;
    const dist = Math.abs(activeIndex - srcIdx);
    const isBefore = srcIdx <= activeIndex;

    if (dist < bestDistance || (dist === bestDistance && isBefore && !bestBefore)) {
      const resolved = resolvePortalTarget(papers, portal, 'nearest', dist);
      if (resolved) {
        best = resolved;
        bestDistance = dist;
        bestBefore = isBefore;
      }
    }
  }

  return best;
}

export function listPortalsForPaper(
  papers: readonly SioyekPaper[],
  portals: readonly SioyekPortal[],
  paperId: string,
): readonly ResolvedPortal[] {
  const out: ResolvedPortal[] = [];
  for (const portal of portals) {
    if (portal.sourcePaperId !== paperId) continue;
    const resolved = resolvePortalTarget(papers, portal, 'exact', 0);
    if (resolved) out.push(resolved);
  }
  return out;
}

export function listAllResolvedPortals(
  papers: readonly SioyekPaper[],
  portals: readonly SioyekPortal[],
): readonly ResolvedPortal[] {
  const out: ResolvedPortal[] = [];
  for (const portal of portals) {
    const resolved = resolvePortalTarget(papers, portal, 'exact', 0);
    if (resolved) out.push(resolved);
  }
  return out;
}

export interface CreatePortalInput {
  readonly sourcePaperId: string;
  readonly sourceBlockId: string;
  readonly targetPaperId: string;
  readonly targetBlockId: string;
  readonly label?: string;
  readonly note?: string;
  readonly aiGenerated?: boolean;
}

export function createPortalRecord(
  papers: readonly SioyekPaper[],
  input: CreatePortalInput,
  now = new Date(),
): SioyekPortal | null {
  const source = findBlockById(papers, input.sourcePaperId, input.sourceBlockId);
  const target = findBlockById(papers, input.targetPaperId, input.targetBlockId);
  if (!source || !target) return null;

  const isCross = source.paper.id !== target.paper.id;
  const defaultLabel = `${source.block.label ?? source.block.heading ?? 'Passage'} → ${
    isCross ? `${target.paper.shortTitle}: ` : ''
  }${target.block.label ?? target.block.heading ?? target.block.id}`;

  return {
    id: createSioyekId('portal'),
    sourcePaperId: source.paper.id,
    sourceBlockId: source.block.id,
    targetPaperId: target.paper.id,
    targetBlockId: target.block.id,
    label: input.label?.trim() || defaultLabel,
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
    ...(input.aiGenerated ? { aiGenerated: true } : {}),
    createdAt: now.toISOString(),
  };
}

/**
 * Sioyek Smart Jump resolver: resolves textual references like "Eq. (1)", "Theorem 5.4",
 * "Figure 2", "Appendix A", or "[Lamport 1998]" first in the active paper, then across
 * all papers in the library.
 */
export function smartJumpResolve(
  papers: readonly SioyekPaper[],
  activePaperId: string,
  referenceText: string,
): SmartJumpTarget | null {
  const normalized = referenceText.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return null;

  const orderedPapers = [
    ...papers.filter((p) => p.id === activePaperId),
    ...papers.filter((p) => p.id !== activePaperId),
  ];

  const matchScore = (block: PaperBlock): number => {
    const label = (block.label ?? '').trim().toLowerCase();
    const heading = (block.heading ?? '').trim().toLowerCase();
    const id = block.id.toLowerCase();
    if (label && label === normalized) return 100;
    if (id === normalized) return 95;
    if (label && label.includes(normalized)) return 85;
    if (heading && heading === normalized) return 80;
    if (heading && heading.includes(normalized)) return 70;
    if (label && normalized.includes(label) && label.length >= 3) return 65;
    return 0;
  };

  let best: SmartJumpTarget | null = null;
  let bestScore = 0;

  for (let pIdx = 0; pIdx < orderedPapers.length; pIdx += 1) {
    const paper = orderedPapers[pIdx]!;
    const activeBonus = pIdx === 0 ? 15 : 0;
    for (const block of paper.blocks) {
      const score = matchScore(block);
      if (score > 0 && score + activeBonus > bestScore) {
        bestScore = score + activeBonus;
        best = {
          paper,
          block,
          matchedBy: block.label ?? block.heading ?? block.id,
        };
      }
    }
  }

  return best;
}

export interface HighlightFilterOptions {
  readonly paperId?: string | 'all';
  readonly kind?: HighlightKind | 'all';
  readonly query?: string;
}

export function filterHighlights(
  highlights: readonly SioyekHighlight[],
  options: HighlightFilterOptions = {},
): readonly SioyekHighlight[] {
  const q = options.query?.trim().toLowerCase() ?? '';
  return highlights.filter((h) => {
    if (options.paperId && options.paperId !== 'all' && h.paperId !== options.paperId) {
      return false;
    }
    if (options.kind && options.kind !== 'all' && h.kind !== options.kind) {
      return false;
    }
    if (q) {
      const haystack = `${h.quote} ${h.note} ${h.blockId}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Sets a Vim/Sioyek-style single-character mark:
 * - Lowercase symbols (`a`–`z`): local to the active paper
 * - Uppercase symbols (`A`–`Z`): global across the entire library
 */
export function upsertMark(
  marks: readonly SioyekMark[],
  input: {
    readonly symbol: string;
    readonly paperId: string;
    readonly blockId: string;
    readonly label: string;
  },
  now = new Date(),
): readonly SioyekMark[] {
  const trimmed = input.symbol.trim();
  if (!/^[a-zA-Z0-9]$/.test(trimmed)) return marks;
  const scope: 'local' | 'global' = /^[A-Z]$/.test(trimmed) ? 'global' : 'local';

  const nextMark: SioyekMark = {
    symbol: trimmed,
    scope,
    paperId: input.paperId,
    blockId: input.blockId,
    label: input.label.trim() || input.blockId,
    createdAt: now.toISOString(),
  };

  const filtered = marks.filter((m) => {
    if (scope === 'global') {
      return !(m.scope === 'global' && m.symbol === trimmed);
    }
    return !(m.scope === 'local' && m.symbol === trimmed && m.paperId === input.paperId);
  });

  return [nextMark, ...filtered];
}

export function resolveMark(
  marks: readonly SioyekMark[],
  symbol: string,
  activePaperId: string,
): SioyekMark | null {
  const trimmed = symbol.trim();
  if (!trimmed) return null;
  if (/^[A-Z]$/.test(trimmed)) {
    return marks.find((m) => m.scope === 'global' && m.symbol === trimmed) ?? null;
  }
  return (
    marks.find(
      (m) => m.scope === 'local' && m.symbol === trimmed && m.paperId === activePaperId,
    ) ??
    marks.find((m) => m.symbol === trimmed) ??
    null
  );
}

/**
 * Searches blocks using JavaScript RegExp (case-insensitive) across either the active
 * paper or the full library, falling back cleanly if the user enters an incomplete regex.
 */
export function searchBlocksRegex(
  papers: readonly SioyekPaper[],
  pattern: string,
  scopePaperId?: string | 'all',
): SearchBlocksResult {
  const raw = pattern.trim();
  if (!raw) {
    return { hits: [], regexUsed: false, regexError: null };
  }

  let regex: RegExp | null = null;
  let regexError: string | null = null;
  try {
    regex = new RegExp(raw, 'gi');
  } catch (err) {
    regexError = err instanceof Error ? err.message : 'Invalid regular expression';
  }

  const targetPapers =
    scopePaperId && scopePaperId !== 'all'
      ? papers.filter((p) => p.id === scopePaperId)
      : papers;

  const hits: SearchBlockHit[] = [];
  const lowerLiteral = raw.toLowerCase();

  for (const paper of targetPapers) {
    for (const block of paper.blocks) {
      const combined = [block.label, block.heading, block.text, block.math]
        .filter(Boolean)
        .join(' — ');
      if (regex) {
        regex.lastIndex = 0;
        const matches = [...combined.matchAll(regex)];
        if (matches.length > 0) {
          const firstIdx = matches[0]!.index ?? 0;
          const start = Math.max(0, firstIdx - 42);
          const end = Math.min(combined.length, firstIdx + 110);
          hits.push({
            paperId: paper.id,
            paperTitle: paper.shortTitle,
            blockId: block.id,
            label: block.label,
            heading: block.heading,
            excerpt: (start > 0 ? '…' : '') + combined.slice(start, end) + (end < combined.length ? '…' : ''),
            matchCount: matches.length,
            page: block.page,
          });
        }
      } else {
        const lower = combined.toLowerCase();
        const idx = lower.indexOf(lowerLiteral);
        if (idx !== -1) {
          const start = Math.max(0, idx - 42);
          const end = Math.min(combined.length, idx + 110);
          hits.push({
            paperId: paper.id,
            paperTitle: paper.shortTitle,
            blockId: block.id,
            label: block.label,
            heading: block.heading,
            excerpt: (start > 0 ? '…' : '') + combined.slice(start, end) + (end < combined.length ? '…' : ''),
            matchCount: 1,
            page: block.page,
          });
        }
      }
    }
  }

  return {
    hits,
    regexUsed: regex !== null,
    regexError,
  };
}

export function stepActiveBlock(
  state: SioyekWorkspaceState,
  delta: 1 | -1,
): string {
  const paper = findPaperById(state.papers, state.activePaperId);
  if (!paper || paper.blocks.length === 0) return state.activeBlockId;
  const currentIdx = paper.blocks.findIndex((b) => b.id === state.activeBlockId);
  const safeIdx = currentIdx === -1 ? 0 : currentIdx;
  const nextIdx = Math.max(0, Math.min(paper.blocks.length - 1, safeIdx + delta));
  return paper.blocks[nextIdx]!.id;
}
