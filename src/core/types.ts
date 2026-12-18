export type PaperColorMode = 'dark' | 'sepia' | 'light';

export type HighlightKind = 'a' | 'b' | 'c' | 'd';

export const HIGHLIGHT_KINDS: readonly HighlightKind[] = ['a', 'b', 'c', 'd'];

export interface HighlightMeta {
  readonly kind: HighlightKind;
  readonly name: string;
  readonly shortLabel: string;
  readonly shortcut: string;
  readonly swatch: string;
  readonly bgClass: string;
}

export const HIGHLIGHT_META: Readonly<Record<HighlightKind, HighlightMeta>> = {
  a: {
    kind: 'a',
    name: 'Definition',
    shortLabel: 'Def',
    shortcut: 'a',
    swatch: '#d97706',
    bgClass: 'syk-hl-a',
  },
  b: {
    kind: 'b',
    name: 'Theorem / Proof',
    shortLabel: 'Thm',
    shortcut: 'b',
    swatch: '#3b82f6',
    bgClass: 'syk-hl-b',
  },
  c: {
    kind: 'c',
    name: 'Key Claim',
    shortLabel: 'Claim',
    shortcut: 'c',
    swatch: '#10b981',
    bgClass: 'syk-hl-c',
  },
  d: {
    kind: 'd',
    name: 'Question',
    shortLabel: 'Q?',
    shortcut: 'd',
    swatch: '#f43f5e',
    bgClass: 'syk-hl-d',
  },
};

export type BlockKind =
  | 'section'
  | 'paragraph'
  | 'definition'
  | 'theorem'
  | 'equation'
  | 'figure'
  | 'appendix'
  | 'citation';

export type ScholarlyFigureKey =
  | 'raft-election'
  | 'attention-matrix'
  | 'crdt-lattice'
  | 'boundary-layer';

export interface PaperBlock {
  readonly id: string;
  readonly kind: BlockKind;
  readonly label?: string;
  readonly heading?: string;
  readonly text: string;
  readonly math?: string;
  readonly figureSvg?: ScholarlyFigureKey;
  readonly page: number;
  readonly refs?: readonly string[];
}

export interface SioyekPaper {
  readonly id: string;
  readonly title: string;
  readonly shortTitle: string;
  readonly authors: string;
  readonly year: number;
  readonly venue: string;
  readonly category: string;
  readonly abstract: string;
  readonly blocks: readonly PaperBlock[];
  readonly createdAt: string;
}

export interface SioyekPortal {
  readonly id: string;
  readonly sourcePaperId: string;
  readonly sourceBlockId: string;
  readonly targetPaperId: string;
  readonly targetBlockId: string;
  readonly label: string;
  readonly note?: string;
  readonly aiGenerated?: boolean;
  readonly createdAt: string;
}

export interface SioyekHighlight {
  readonly id: string;
  readonly paperId: string;
  readonly blockId: string;
  readonly kind: HighlightKind;
  readonly quote: string;
  readonly note: string;
  readonly aiGenerated?: boolean;
  readonly createdAt: string;
}

export interface SioyekMark {
  readonly symbol: string;
  readonly scope: 'local' | 'global';
  readonly paperId: string;
  readonly blockId: string;
  readonly label: string;
  readonly createdAt: string;
}

export interface SioyekWorkspaceState {
  readonly version: 1;
  readonly papers: readonly SioyekPaper[];
  readonly portals: readonly SioyekPortal[];
  readonly highlights: readonly SioyekHighlight[];
  readonly marks: readonly SioyekMark[];
  readonly activePaperId: string;
  readonly activeBlockId: string;
  readonly colorMode: PaperColorMode;
  readonly portalLocked: boolean;
}
