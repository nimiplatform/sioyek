import { createSioyekId, resolvePortalTarget } from './portals';
import {
  HIGHLIGHT_META,
  type BlockKind,
  type HighlightKind,
  type PaperBlock,
  type SioyekHighlight,
  type SioyekMark,
  type SioyekPaper,
  type SioyekPortal,
  type SioyekWorkspaceState,
} from './types';

export interface SioyekExportBundle {
  readonly format: 'sioyek-nimi-bundle-v1';
  readonly exportedAt: string;
  readonly papers: readonly SioyekPaper[];
  readonly portals: readonly SioyekPortal[];
  readonly highlights: readonly SioyekHighlight[];
  readonly marks: readonly SioyekMark[];
}

export interface ParsedImportResult {
  readonly papers: readonly SioyekPaper[];
  readonly portals: readonly SioyekPortal[];
  readonly highlights: readonly SioyekHighlight[];
  readonly marks: readonly SioyekMark[];
  readonly summary: string;
}

const REF_PATTERN = /\b(?:Eq\.\s*\(\d+\)|Theorem\s+\d+(?:\.\d+)?|Definition\s+\d+(?:\.\d+)?|Figure\s+\d+|Appendix\s+[A-Z]|\[[A-Z][A-Za-z]+\s+\d{4}\])/g;

function extractInlineRefs(text: string): readonly string[] | undefined {
  const found = Array.from(new Set(text.match(REF_PATTERN) ?? []));
  return found.length > 0 ? found : undefined;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'paper'
  );
}

/**
 * Parses a local Markdown (.md) or plain-text (.txt) technical paper into a
 * structured SioyekPaper with sections, equations, theorems, definitions, and figures.
 */
export function parseMarkdownOrTextPaper(
  rawText: string,
  filename = 'Imported Paper.md',
  now = new Date(),
): SioyekPaper {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const lines = normalized.split('\n');

  let title = filename.replace(/\.(md|markdown|txt)$/i, '').trim() || 'Imported Research Paper';
  let authors = 'Imported Local Document';
  let venue = 'Local Library';
  let year = now.getUTCFullYear();
  let category = 'Imported';
  let abstract = '';

  const bodyChunks: string[] = [];
  let inMathFence = false;
  let mathBuffer: string[] = [];
  let paragraphBuffer: string[] = [];

  const flushParagraph = () => {
    const joined = paragraphBuffer.join(' ').trim();
    if (joined) bodyChunks.push(joined);
    paragraphBuffer = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (trimmed.startsWith('$$')) {
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        flushParagraph();
        bodyChunks.push(`__MATH__:${trimmed.slice(2, -2).trim()}`);
        continue;
      }
      if (!inMathFence) {
        flushParagraph();
        inMathFence = true;
        mathBuffer = [];
      } else {
        inMathFence = false;
        bodyChunks.push(`__MATH__:${mathBuffer.join(' ').trim()}`);
        mathBuffer = [];
      }
      continue;
    }

    if (inMathFence) {
      mathBuffer.push(trimmed);
      continue;
    }

    if (trimmed.startsWith('# ') && title === filename.replace(/\.(md|markdown|txt)$/i, '').trim()) {
      title = trimmed.slice(2).trim();
      continue;
    }
    const authorMatch = trimmed.match(/^(?:\*\*)?Authors?(?:\*\*)?:\s*(.+)$/i);
    if (authorMatch && i < 10) {
      authors = authorMatch[1]!.trim();
      continue;
    }
    const venueMatch = trimmed.match(/^(?:\*\*)?Venue(?:\*\*)?:\s*(.+)$/i);
    if (venueMatch && i < 10) {
      venue = venueMatch[1]!.trim();
      continue;
    }
    const yearMatch = trimmed.match(/^(?:\*\*)?Year(?:\*\*)?:\s*(\d{4})$/i);
    if (yearMatch && i < 10) {
      year = Number.parseInt(yearMatch[1]!, 10);
      continue;
    }
    const catMatch = trimmed.match(/^(?:\*\*)?Category(?:\*\*)?:\s*(.+)$/i);
    if (catMatch && i < 10) {
      category = catMatch[1]!.trim();
      continue;
    }
    const absMatch = trimmed.match(/^(?:\*\*)?Abstract(?:\*\*)?:\s*(.+)$/i);
    if (absMatch && !abstract && i < 12) {
      abstract = absMatch[1]!.trim();
      continue;
    }

    if (!trimmed) {
      flushParagraph();
      continue;
    }

    if (/^#{2,4}\s+/.test(trimmed)) {
      flushParagraph();
      bodyChunks.push(`__HEADING__:${trimmed.replace(/^#{2,4}\s+/, '').trim()}`);
      continue;
    }

    paragraphBuffer.push(trimmed);
  }
  flushParagraph();

  const paperId = `paper-${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;
  const blocks: PaperBlock[] = [];
  let eqCounter = 0;
  let page = 1;

  for (let idx = 0; idx < bodyChunks.length; idx += 1) {
    const chunk = bodyChunks[idx]!;
    if (idx > 0 && idx % 3 === 0) page += 1;

    if (chunk.startsWith('__HEADING__:')) {
      const heading = chunk.slice('__HEADING__:'.length).trim();
      const next = bodyChunks[idx + 1];
      let text = '';
      if (next && !next.startsWith('__HEADING__:') && !next.startsWith('__MATH__:')) {
        text = next;
        idx += 1;
      }
      const isAppendix = /^appendix\b/i.test(heading);
      const labelMatch = heading.match(/^(§?\d+(?:\.\d+)?|Appendix\s+[A-Z])/i);
      blocks.push({
        id: `${paperId}-b-${blocks.length + 1}`,
        kind: isAppendix ? 'appendix' : 'section',
        label: labelMatch ? labelMatch[1] : `§${blocks.length + 1}`,
        heading,
        text: text || heading,
        page,
        refs: extractInlineRefs(text),
      });
      continue;
    }

    if (chunk.startsWith('__MATH__:')) {
      eqCounter += 1;
      const math = chunk.slice('__MATH__:'.length).trim();
      blocks.push({
        id: `${paperId}-eq-${eqCounter}`,
        kind: 'equation',
        label: `Eq. (${eqCounter})`,
        heading: `Equation (${eqCounter})`,
        text: 'Display equation imported from document source:',
        math,
        page,
      });
      continue;
    }

    // Detect Theorem / Definition / Figure / Citation prefixes
    let kind: BlockKind = 'paragraph';
    let label: string | undefined;
    let heading: string | undefined;
    let text = chunk;

    const structuredMatch = chunk.match(
      /^(?:\*\*)?(Theorem\s+\d+(?:\.\d+)?|Definition\s+\d+(?:\.\d+)?|Figure\s+\d+|Appendix\s+[A-Z]|\[[A-Z][A-Za-z]+\s+\d{4}\])(?:\*\*)?[:.\s—-]+(.+)$/i,
    );
    if (structuredMatch) {
      label = structuredMatch[1]!.trim();
      text = structuredMatch[2]!.trim();
      const lowerLabel = label.toLowerCase();
      if (lowerLabel.startsWith('theorem')) kind = 'theorem';
      else if (lowerLabel.startsWith('definition')) kind = 'definition';
      else if (lowerLabel.startsWith('figure')) kind = 'figure';
      else if (lowerLabel.startsWith('appendix')) kind = 'appendix';
      else if (lowerLabel.startsWith('[')) kind = 'citation';
      heading = label;
    }

    blocks.push({
      id: `${paperId}-b-${blocks.length + 1}`,
      kind,
      ...(label ? { label } : {}),
      ...(heading ? { heading } : {}),
      text,
      page,
      refs: extractInlineRefs(text),
    });
  }

  if (blocks.length === 0) {
    blocks.push({
      id: `${paperId}-b-1`,
      kind: 'paragraph',
      label: '§1',
      heading: title,
      text: normalized || 'Empty imported document.',
      page: 1,
    });
  }

  return {
    id: paperId,
    title,
    shortTitle: title.length > 34 ? `${title.slice(0, 32)}…` : title,
    authors,
    year,
    venue,
    category,
    abstract: abstract || blocks[0]!.text.slice(0, 240),
    blocks,
    createdAt: now.toISOString(),
  };
}

/**
 * Parses a JSON file representing either a Sioyek workspace bundle or a single paper JSON.
 */
export function parseSioyekJsonImport(rawJson: string): ParsedImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON file. Check syntax and try again.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON import must be an object containing a paper or Sioyek bundle.');
  }

  const obj = parsed as Record<string, unknown>;

  // Single paper object
  if (typeof obj.title === 'string' && Array.isArray(obj.blocks)) {
    const blocks = sanitizeBlocks(obj.blocks, typeof obj.id === 'string' ? obj.id : createSioyekId('paper'));
    if (blocks.length === 0) {
      throw new Error('Imported paper JSON must include at least one block with text.');
    }
    const paper: SioyekPaper = {
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : createSioyekId('paper'),
      title: obj.title.trim(),
      shortTitle:
        typeof obj.shortTitle === 'string' && obj.shortTitle.trim()
          ? obj.shortTitle.trim()
          : obj.title.trim().slice(0, 34),
      authors: typeof obj.authors === 'string' ? obj.authors : 'Imported Author',
      year: typeof obj.year === 'number' ? obj.year : new Date().getUTCFullYear(),
      venue: typeof obj.venue === 'string' ? obj.venue : 'Imported JSON',
      category: typeof obj.category === 'string' ? obj.category : 'Imported',
      abstract: typeof obj.abstract === 'string' ? obj.abstract : blocks[0]!.text.slice(0, 220),
      blocks,
      createdAt:
        typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    };
    return {
      papers: [paper],
      portals: [],
      highlights: [],
      marks: [],
      summary: `Imported paper "${paper.title}" (${paper.blocks.length} blocks).`,
    };
  }

  // Full Sioyek bundle
  const papers: SioyekPaper[] = [];
  if (Array.isArray(obj.papers)) {
    for (const rawPaper of obj.papers) {
      if (!rawPaper || typeof rawPaper !== 'object') continue;
      const p = rawPaper as Record<string, unknown>;
      if (typeof p.title !== 'string' || !Array.isArray(p.blocks)) continue;
      const id = typeof p.id === 'string' && p.id.trim() ? p.id.trim() : createSioyekId('paper');
      const blocks = sanitizeBlocks(p.blocks, id);
      if (blocks.length === 0) continue;
      papers.push({
        id,
        title: p.title.trim(),
        shortTitle:
          typeof p.shortTitle === 'string' && p.shortTitle.trim()
            ? p.shortTitle.trim()
            : p.title.trim().slice(0, 34),
        authors: typeof p.authors === 'string' ? p.authors : 'Imported Author',
        year: typeof p.year === 'number' ? p.year : new Date().getUTCFullYear(),
        venue: typeof p.venue === 'string' ? p.venue : 'Imported Bundle',
        category: typeof p.category === 'string' ? p.category : 'Imported',
        abstract: typeof p.abstract === 'string' ? p.abstract : blocks[0]!.text.slice(0, 220),
        blocks,
        createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
      });
    }
  }

  const portals: SioyekPortal[] = [];
  if (Array.isArray(obj.portals)) {
    for (const rawPortal of obj.portals) {
      if (!rawPortal || typeof rawPortal !== 'object') continue;
      const pr = rawPortal as Record<string, unknown>;
      if (
        typeof pr.sourcePaperId === 'string' &&
        typeof pr.sourceBlockId === 'string' &&
        typeof pr.targetPaperId === 'string' &&
        typeof pr.targetBlockId === 'string'
      ) {
        portals.push({
          id: typeof pr.id === 'string' ? pr.id : createSioyekId('portal'),
          sourcePaperId: pr.sourcePaperId,
          sourceBlockId: pr.sourceBlockId,
          targetPaperId: pr.targetPaperId,
          targetBlockId: pr.targetBlockId,
          label: typeof pr.label === 'string' && pr.label.trim() ? pr.label.trim() : 'Imported Portal',
          ...(typeof pr.note === 'string' && pr.note.trim() ? { note: pr.note.trim() } : {}),
          ...(pr.aiGenerated === true ? { aiGenerated: true } : {}),
          createdAt: typeof pr.createdAt === 'string' ? pr.createdAt : new Date().toISOString(),
        });
      }
    }
  }

  const highlights: SioyekHighlight[] = [];
  const validKinds = new Set<HighlightKind>(['a', 'b', 'c', 'd']);
  if (Array.isArray(obj.highlights)) {
    for (const rawHl of obj.highlights) {
      if (!rawHl || typeof rawHl !== 'object') continue;
      const h = rawHl as Record<string, unknown>;
      if (
        typeof h.paperId === 'string' &&
        typeof h.blockId === 'string' &&
        typeof h.quote === 'string'
      ) {
        const kind: HighlightKind =
          typeof h.kind === 'string' && validKinds.has(h.kind as HighlightKind)
            ? (h.kind as HighlightKind)
            : 'a';
        highlights.push({
          id: typeof h.id === 'string' ? h.id : createSioyekId('hl'),
          paperId: h.paperId,
          blockId: h.blockId,
          kind,
          quote: h.quote,
          note: typeof h.note === 'string' ? h.note : '',
          ...(h.aiGenerated === true ? { aiGenerated: true } : {}),
          createdAt: typeof h.createdAt === 'string' ? h.createdAt : new Date().toISOString(),
        });
      }
    }
  }

  const marks: SioyekMark[] = [];
  if (Array.isArray(obj.marks)) {
    for (const rawMark of obj.marks) {
      if (!rawMark || typeof rawMark !== 'object') continue;
      const m = rawMark as Record<string, unknown>;
      if (
        typeof m.symbol === 'string' &&
        /^[a-zA-Z0-9]$/.test(m.symbol) &&
        typeof m.paperId === 'string' &&
        typeof m.blockId === 'string'
      ) {
        marks.push({
          symbol: m.symbol,
          scope: /^[A-Z]$/.test(m.symbol) ? 'global' : 'local',
          paperId: m.paperId,
          blockId: m.blockId,
          label: typeof m.label === 'string' ? m.label : m.blockId,
          createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
        });
      }
    }
  }

  if (papers.length === 0 && portals.length === 0 && highlights.length === 0 && marks.length === 0) {
    throw new Error('JSON file did not contain any valid Sioyek papers, portals, highlights, or marks.');
  }

  return {
    papers,
    portals,
    highlights,
    marks,
    summary: `Imported ${papers.length} paper(s), ${portals.length} portal(s), ${highlights.length} highlight(s), and ${marks.length} mark(s).`,
  };
}

const VALID_BLOCK_KINDS = new Set<BlockKind>([
  'section',
  'paragraph',
  'definition',
  'theorem',
  'equation',
  'figure',
  'appendix',
  'citation',
]);

function sanitizeBlocks(rawBlocks: readonly unknown[], paperId: string): PaperBlock[] {
  const out: PaperBlock[] = [];
  for (let i = 0; i < rawBlocks.length; i += 1) {
    const item = rawBlocks[i];
    if (!item || typeof item !== 'object') continue;
    const b = item as Record<string, unknown>;
    if (typeof b.text !== 'string' || !b.text.trim()) continue;
    const kind: BlockKind =
      typeof b.kind === 'string' && VALID_BLOCK_KINDS.has(b.kind as BlockKind)
        ? (b.kind as BlockKind)
        : 'paragraph';
    out.push({
      id: typeof b.id === 'string' && b.id.trim() ? b.id.trim() : `${paperId}-b-${i + 1}`,
      kind,
      ...(typeof b.label === 'string' && b.label.trim() ? { label: b.label.trim() } : {}),
      ...(typeof b.heading === 'string' && b.heading.trim() ? { heading: b.heading.trim() } : {}),
      text: b.text.trim(),
      ...(typeof b.math === 'string' && b.math.trim() ? { math: b.math.trim() } : {}),
      page: typeof b.page === 'number' && Number.isFinite(b.page) ? Math.max(1, Math.floor(b.page)) : 1,
      ...(Array.isArray(b.refs)
        ? { refs: b.refs.filter((r): r is string => typeof r === 'string' && r.trim().length > 0) }
        : {}),
    });
  }
  return out;
}

export function exportSioyekBundleJson(state: SioyekWorkspaceState): string {
  const bundle: SioyekExportBundle = {
    format: 'sioyek-nimi-bundle-v1',
    exportedAt: new Date().toISOString(),
    papers: state.papers,
    portals: state.portals,
    highlights: state.highlights,
    marks: state.marks,
  };
  return JSON.stringify(bundle, null, 2);
}

export function exportStudyNotesMarkdown(
  paper: SioyekPaper,
  state: SioyekWorkspaceState,
): string {
  const paperPortals = state.portals.filter((p) => p.sourcePaperId === paper.id);
  const paperHighlights = state.highlights.filter((h) => h.paperId === paper.id);
  const paperMarks = state.marks.filter(
    (m) => m.paperId === paper.id || m.scope === 'global',
  );

  const lines: string[] = [
    `# ${paper.title}`,
    '',
    `- **Authors:** ${paper.authors}`,
    `- **Venue:** ${paper.venue} (${paper.year})`,
    `- **Portals:** ${paperPortals.length} | **Highlights:** ${paperHighlights.length} | **Marks:** ${paperMarks.length}`,
    '',
    '## Active Portals',
    '',
  ];

  if (paperPortals.length === 0) {
    lines.push('_No portals linked from this paper yet._', '');
  } else {
    for (const portal of paperPortals) {
      const resolved = resolvePortalTarget(state.papers, portal);
      if (!resolved) continue;
      const crossTag = resolved.isCrossPaper ? ` [Cross-Paper → ${resolved.targetPaper.shortTitle}]` : '';
      lines.push(
        `- **${portal.label}**${crossTag}`,
        `  - Source: \`${resolved.sourceBlock.label ?? resolved.sourceBlock.id}\` (p. ${resolved.sourceBlock.page})`,
        `  - Target: \`${resolved.targetBlock.label ?? resolved.targetBlock.id}\` (p. ${resolved.targetBlock.page}) — ${resolved.targetBlock.text.slice(0, 140)}`,
      );
      if (portal.note) lines.push(`  - Note: ${portal.note}`);
    }
    lines.push('');
  }

  lines.push('## Typed Study Highlights', '');
  if (paperHighlights.length === 0) {
    lines.push('_No highlights recorded for this paper yet._', '');
  } else {
    for (const hl of paperHighlights) {
      const meta = HIGHLIGHT_META[hl.kind];
      lines.push(`- **[${meta.shortcut.toUpperCase()} · ${meta.name}]** \`${hl.blockId}\`: "${hl.quote}"`);
      if (hl.note) lines.push(`  - _Note:_ ${hl.note}`);
    }
    lines.push('');
  }

  lines.push('## Marks', '');
  if (paperMarks.length === 0) {
    lines.push('_No marks set._', '');
  } else {
    for (const mark of paperMarks) {
      lines.push(`- \`'${mark.symbol}\` (${mark.scope}) → ${mark.label} (\`${mark.blockId}\`)`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
