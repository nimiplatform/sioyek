import type { NimiLocalAppTextMessage } from '@nimiplatform/sdk/app';
import {
  createPortalRecord,
  createSioyekId,
  findBlockById,
  smartJumpResolve,
} from '@/core/portals';
import type {
  HighlightKind,
  PaperBlock,
  SioyekHighlight,
  SioyekPaper,
  SioyekPortal,
} from '@/core/types';
import { SIOYEK_AI_MAX_TOKENS } from './runtime';

export { SIOYEK_AI_MAX_TOKENS };

export const SAMPLE_TUTOR_QUESTION =
  'Explain this passage and its core equation/theorem in plain intuition, and recommend one concrete Smart Portal link to the most helpful supporting equation or theorem plus a concise typed study highlight.';

export function buildSampleTutorQuestion(
  paper: SioyekPaper | undefined,
  block: PaperBlock | undefined,
): string {
  if (!paper || !block) return SAMPLE_TUTOR_QUESTION;
  const focusName = block.label ?? block.heading ?? 'this section';
  return `Explain ${focusName} in "${paper.shortTitle}" in plain geometric/systems intuition, show why its prerequisites matter, and propose one Smart Portal link to the best supporting equation, theorem, or figure plus a typed study highlight.`;
}

export interface TutorSuggestedPortal {
  readonly targetPaperId: string;
  readonly targetBlockId: string;
  readonly targetLabel: string;
  readonly label: string;
  readonly note: string;
}

export interface TutorSuggestedHighlight {
  readonly kind: HighlightKind;
  readonly quote: string;
  readonly note: string;
}

export interface PaperTutorDraft {
  readonly title: string;
  readonly intuition: string;
  readonly keyTakeaways: readonly string[];
  readonly suggestedPortal: TutorSuggestedPortal;
  readonly suggestedHighlight: TutorSuggestedHighlight;
}

export interface ParsedTutorResult {
  readonly valid: boolean;
  readonly draft: PaperTutorDraft | null;
  readonly errorSummary: string | null;
}

const VALID_HIGHLIGHT_KINDS = new Set<HighlightKind>(['a', 'b', 'c', 'd']);

export function extractFencedJson(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fencedMatches = [...trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  for (const match of fencedMatches) {
    const inner = match[1]?.trim();
    if (inner && inner.startsWith('{') && inner.endsWith('}')) {
      return inner;
    }
  }
  for (const match of fencedMatches) {
    const inner = match[1]?.trim();
    if (inner) {
      const first = inner.indexOf('{');
      const last = inner.lastIndexOf('}');
      if (first !== -1 && last > first) {
        return inner.slice(first, last + 1);
      }
    }
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return null;
}

function repairControlCharsInJsonStrings(jsonText: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < jsonText.length; i += 1) {
    const ch = jsonText[i]!;
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

function parseJsonObjectLenient(rawText: string): Record<string, unknown> | null {
  const candidates: string[] = [];
  const extracted = extractFencedJson(rawText);
  if (extracted) {
    candidates.push(extracted);
    candidates.push(repairControlCharsInJsonStrings(extracted));
  }
  const trimmed = rawText.trim();
  if (trimmed && trimmed !== extracted) {
    candidates.push(trimmed);
    candidates.push(repairControlCharsInJsonStrings(trimmed));
  }
  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

/**
 * Builds grounded prompts for the AI Paper & Equation Portal Tutor.
 * Supplies the active passage plus valid candidate target block IDs in the active
 * and sibling papers so the proposed Smart Portal binds cleanly.
 */
export function buildPaperTutorMessages(
  question: string,
  activePaper: SioyekPaper,
  activeBlock: PaperBlock,
  allPapers: readonly SioyekPaper[],
): readonly NimiLocalAppTextMessage[] {
  const samePaperBlocks = activePaper.blocks.map((b) => ({
    paperId: activePaper.id,
    blockId: b.id,
    kind: b.kind,
    label: b.label ?? b.heading ?? b.id,
    heading: b.heading ?? '',
    excerpt: b.text.slice(0, 180),
    math: b.math ?? null,
  }));

  const crossPaperHighlights = allPapers
    .filter((p) => p.id !== activePaper.id)
    .flatMap((p) =>
      p.blocks
        .filter((b) => b.kind === 'theorem' || b.kind === 'equation' || b.kind === 'definition')
        .slice(0, 3)
        .map((b) => ({
          paperId: p.id,
          paperTitle: p.shortTitle,
          blockId: b.id,
          label: b.label ?? b.heading ?? b.id,
          heading: b.heading ?? '',
        })),
    );

  const systemPrompt = [
    'You are the Sioyek AI Paper & Equation Portal Tutor.',
    'Explain the selected research-paper theorem, equation, or section in crisp, plain intuition without hand-waving, and propose ONE grounded Smart Portal link (from the active block to a real supporting blockId from the provided candidate list) plus ONE typed study highlight.',
    'Highlight kinds: "a" = Definition, "b" = Theorem / Proof, "c" = Key Claim, "d" = Question.',
    'Return ONLY a strict ```json``` fenced block matching this exact JSON object schema:',
    '{',
    '  "title": "Concise conceptual title",',
    '  "intuition": "Plain-language explanation connecting the math/logic to concrete intuition (2-4 crisp sentences).",',
    '  "keyTakeaways": ["Takeaway 1", "Takeaway 2"],',
    '  "suggestedPortal": {',
    '    "targetPaperId": "<exact paperId from candidate list>",',
    '    "targetBlockId": "<exact blockId from candidate list, preferably different from active block>",',
    '    "label": "Short arrow label e.g. Election Rule -> Eq. (1) Quorum Intersection",',
    '    "note": "Why keeping this target open side-by-side clarifies the passage."',
    '  },',
    '  "suggestedHighlight": {',
    '    "kind": "b",',
    '    "quote": "Short verbatim or crisp takeaway phrase from the active passage.",',
    '    "note": "Actionable study note explaining the significance."',
    '  }',
    '}',
    'Escape newlines inside JSON strings as \\n.',
  ].join('\n');

  const userMessage = [
    `Active Paper: ${activePaper.title} (${activePaper.authors}, ${activePaper.year}) [paperId: ${activePaper.id}]`,
    `Focused Block: [${activeBlock.id}] ${activeBlock.label ?? ''} ${activeBlock.heading ?? ''}`,
    `Focused Text: ${activeBlock.text}`,
    ...(activeBlock.math ? [`Focused Math: ${activeBlock.math}`] : []),
    '',
    `Reader Question:\n${question.trim()}`,
    '',
    `Active Paper Blocks:\n${JSON.stringify(samePaperBlocks, null, 2)}`,
    '',
    `Cross-Paper Reference Candidates:\n${JSON.stringify(crossPaperHighlights, null, 2)}`,
  ].join('\n');

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userMessage },
  ];
}

function pickFallbackTarget(
  papers: readonly SioyekPaper[],
  activePaperId: string,
  activeBlockId: string,
): { readonly paper: SioyekPaper; readonly block: PaperBlock } | null {
  const activePaper = papers.find((p) => p.id === activePaperId) ?? papers[0];
  if (!activePaper) return null;

  const preferred = activePaper.blocks.find(
    (b) =>
      b.id !== activeBlockId &&
      (b.kind === 'theorem' || b.kind === 'equation' || b.kind === 'definition' || b.kind === 'figure'),
  );
  if (preferred) return { paper: activePaper, block: preferred };

  const other = activePaper.blocks.find((b) => b.id !== activeBlockId) ?? activePaper.blocks[0];
  return other ? { paper: activePaper, block: other } : null;
}

/**
 * Parses and validates the AI Paper & Equation Tutor JSON output, resolving the
 * proposed Smart Portal target against real paper/block IDs (or Smart Jump labels).
 */
export function parseTutorOutput(
  rawText: string,
  papers: readonly SioyekPaper[],
  activePaperId: string,
  activeBlockId: string,
): ParsedTutorResult {
  const obj = parseJsonObjectLenient(rawText);
  if (!obj) {
    return {
      valid: false,
      draft: null,
      errorSummary:
        'Could not parse a structured JSON explanation from the AI Paper Tutor response. Please retry.',
    };
  }

  const intuition =
    typeof obj.intuition === 'string' && obj.intuition.trim()
      ? obj.intuition.trim()
      : typeof obj.explanation === 'string' && obj.explanation.trim()
        ? obj.explanation.trim()
        : '';

  if (!intuition) {
    return {
      valid: false,
      draft: null,
      errorSummary: 'AI Paper Tutor response must include a non-empty `intuition` explanation.',
    };
  }

  const activeBlockFound = findBlockById(papers, activePaperId, activeBlockId);
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : `Intuition: ${activeBlockFound?.block.label ?? activeBlockFound?.block.heading ?? 'Active Passage'}`;

  const keyTakeaways = Array.isArray(obj.keyTakeaways)
    ? obj.keyTakeaways
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, 5)
    : [];

  // Resolve suggested portal target cleanly
  const rawPortal =
    obj.suggestedPortal && typeof obj.suggestedPortal === 'object'
      ? (obj.suggestedPortal as Record<string, unknown>)
      : {};

  let resolvedTarget: { readonly paper: SioyekPaper; readonly block: PaperBlock } | null = null;
  const reqPaperId =
    typeof rawPortal.targetPaperId === 'string' ? rawPortal.targetPaperId.trim() : activePaperId;
  const reqBlockId =
    typeof rawPortal.targetBlockId === 'string' ? rawPortal.targetBlockId.trim() : '';

  if (reqBlockId) {
    const exact = findBlockById(papers, reqPaperId, reqBlockId);
    if (exact) {
      resolvedTarget = { paper: exact.paper, block: exact.block };
    } else {
      // Try finding blockId in any paper, or resolving via Smart Jump label
      for (const p of papers) {
        const b = p.blocks.find((blk) => blk.id === reqBlockId);
        if (b) {
          resolvedTarget = { paper: p, block: b };
          break;
        }
      }
      if (!resolvedTarget) {
        const jumped = smartJumpResolve(papers, activePaperId, reqBlockId);
        if (jumped) resolvedTarget = { paper: jumped.paper, block: jumped.block };
      }
    }
  }

  if (!resolvedTarget && typeof rawPortal.targetLabel === 'string' && rawPortal.targetLabel.trim()) {
    const jumped = smartJumpResolve(papers, activePaperId, rawPortal.targetLabel);
    if (jumped) resolvedTarget = { paper: jumped.paper, block: jumped.block };
  }

  if (!resolvedTarget) {
    resolvedTarget = pickFallbackTarget(papers, activePaperId, activeBlockId);
  }

  if (!resolvedTarget) {
    return {
      valid: false,
      draft: null,
      errorSummary: 'No valid target block available in the current library to bind a portal.',
    };
  }

  const targetLabel =
    resolvedTarget.block.label ?? resolvedTarget.block.heading ?? resolvedTarget.block.id;
  const sourceLabel =
    activeBlockFound?.block.label ?? activeBlockFound?.block.heading ?? 'Passage';
  const portalLabel =
    typeof rawPortal.label === 'string' && rawPortal.label.trim()
      ? rawPortal.label.trim()
      : `${sourceLabel} → ${targetLabel}`;
  const portalNote =
    typeof rawPortal.note === 'string' && rawPortal.note.trim()
      ? rawPortal.note.trim()
      : `Suggested by AI Tutor to cross-reference ${targetLabel} side-by-side.`;

  // Resolve suggested highlight
  const rawHl =
    obj.suggestedHighlight && typeof obj.suggestedHighlight === 'object'
      ? (obj.suggestedHighlight as Record<string, unknown>)
      : {};
  const rawKind = typeof rawHl.kind === 'string' ? rawHl.kind.trim().toLowerCase() : 'b';
  const kind: HighlightKind = VALID_HIGHLIGHT_KINDS.has(rawKind as HighlightKind)
    ? (rawKind as HighlightKind)
    : 'b';
  const quote =
    typeof rawHl.quote === 'string' && rawHl.quote.trim()
      ? rawHl.quote.trim()
      : (activeBlockFound?.block.text ?? intuition).slice(0, 140);
  const hlNote =
    typeof rawHl.note === 'string' && rawHl.note.trim()
      ? rawHl.note.trim()
      : intuition.slice(0, 180);

  return {
    valid: true,
    draft: {
      title,
      intuition,
      keyTakeaways,
      suggestedPortal: {
        targetPaperId: resolvedTarget.paper.id,
        targetBlockId: resolvedTarget.block.id,
        targetLabel,
        label: portalLabel,
        note: portalNote,
      },
      suggestedHighlight: {
        kind,
        quote,
        note: hlNote,
      },
    },
    errorSummary: null,
  };
}

/**
 * Converts a validated PaperTutorDraft into a concrete SioyekPortal + SioyekHighlight
 * ready to persist into the active paper on 1-click Apply.
 */
export function materializeTutorArtifacts(
  draft: PaperTutorDraft,
  papers: readonly SioyekPaper[],
  activePaperId: string,
  activeBlockId: string,
  now = new Date(),
): { readonly portal: SioyekPortal; readonly highlight: SioyekHighlight } | null {
  const portal = createPortalRecord(
    papers,
    {
      sourcePaperId: activePaperId,
      sourceBlockId: activeBlockId,
      targetPaperId: draft.suggestedPortal.targetPaperId,
      targetBlockId: draft.suggestedPortal.targetBlockId,
      label: draft.suggestedPortal.label,
      note: draft.suggestedPortal.note,
      aiGenerated: true,
    },
    now,
  );
  if (!portal) return null;

  const highlight: SioyekHighlight = {
    id: createSioyekId('hl'),
    paperId: activePaperId,
    blockId: activeBlockId,
    kind: draft.suggestedHighlight.kind,
    quote: draft.suggestedHighlight.quote,
    note: draft.suggestedHighlight.note,
    aiGenerated: true,
    createdAt: now.toISOString(),
  };

  return { portal, highlight };
}
