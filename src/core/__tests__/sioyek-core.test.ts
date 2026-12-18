import { describe, expect, it } from 'vitest';
import { filterCommandSuggestions, parseSioyekCommand } from '@/core/commands';
import {
  exportSioyekBundleJson,
  exportStudyNotesMarkdown,
  parseMarkdownOrTextPaper,
  parseSioyekJsonImport,
} from '@/core/importExport';
import {
  createPortalRecord,
  filterHighlights,
  resolveActivePortal,
  resolveMark,
  resolvePortalTarget,
  searchBlocksRegex,
  smartJumpResolve,
  upsertMark,
} from '@/core/portals';
import { createSeedWorkspaceState } from '@/core/seed';

describe('Sioyek Portal Engine & Core Domain', () => {
  it('resolves exact portals and proximity auto-teleport across sections and cross-paper targets', () => {
    const state = createSeedWorkspaceState('dark');

    // Exact match on raft-p-2 -> Theorem 5.4
    const exact = resolveActivePortal(state.papers, state.portals, 'paper-raft', 'raft-p-2');
    expect(exact).not.toBeNull();
    expect(exact?.matchType).toBe('exact');
    expect(exact?.isCrossPaper).toBe(false);
    expect(exact?.targetBlock.id).toBe('raft-thm-54');

    // Cross-paper exact match: raft-p-3 -> crdt-thm-21
    const cross = resolveActivePortal(state.papers, state.portals, 'paper-raft', 'raft-p-3');
    expect(cross).not.toBeNull();
    expect(cross?.isCrossPaper).toBe(true);
    expect(cross?.targetPaper.id).toBe('paper-crdt');
    expect(cross?.targetBlock.id).toBe('crdt-thm-21');

    // Proximity auto-teleport: raft-eq-1 (index 2) has no exact portal;
    // raft-p-2 (index 3, distance 1) is closer than raft-sec-1 (index 0, distance 2).
    const nearest = resolveActivePortal(state.papers, state.portals, 'paper-raft', 'raft-eq-1');
    expect(nearest).not.toBeNull();
    expect(nearest?.matchType).toBe('nearest');
    expect(nearest?.sourceBlock.id).toBe('raft-p-2');
    expect(nearest?.distance).toBe(1);

    // Create a new cross-paper portal from Attention Eq. (1) -> Thermal Eq. (1)
    const created = createPortalRecord(state.papers, {
      sourcePaperId: 'paper-attention',
      sourceBlockId: 'attn-eq-1',
      targetPaperId: 'paper-thermal',
      targetBlockId: 'thm-eq-1',
      label: 'Scaling Analogy → Blasius ODE',
      note: 'Compare dimensionless scaling structures.',
    });
    expect(created).not.toBeNull();
    const resolvedCreated = resolvePortalTarget(state.papers, created!);
    expect(resolvedCreated?.isCrossPaper).toBe(true);
    expect(resolvedCreated?.targetPaper.id).toBe('paper-thermal');
  });

  it('resolves Smart Jump references in active paper first and falls back across papers', () => {
    const state = createSeedWorkspaceState('dark');

    const localEq = smartJumpResolve(state.papers, 'paper-attention', 'Eq. (1)');
    expect(localEq?.paper.id).toBe('paper-attention');
    expect(localEq?.block.id).toBe('attn-eq-1');

    const crossPaperFig = smartJumpResolve(state.papers, 'paper-raft', 'Figure 4');
    expect(crossPaperFig?.paper.id).toBe('paper-thermal');
    expect(crossPaperFig?.block.id).toBe('thm-fig-4');

    const citation = smartJumpResolve(state.papers, 'paper-raft', '[Lamport 1998]');
    expect(citation?.block.id).toBe('raft-cit-1');
  });

  it('filters typed highlights (a/b/c/d) and manages local vs global Vim marks', () => {
    const state = createSeedWorkspaceState('dark');

    const defs = filterHighlights(state.highlights, { kind: 'a' });
    expect(defs.length).toBeGreaterThanOrEqual(2);
    expect(defs.every((h) => h.kind === 'a')).toBe(true);

    const raftQuestions = filterHighlights(state.highlights, {
      paperId: 'paper-raft',
      kind: 'd',
      query: 'replicas',
    });
    expect(raftQuestions).toHaveLength(1);
    expect(raftQuestions[0]?.blockId).toBe('raft-p-3');

    // Local mark overwrites only in the same paper; global mark overwrites globally
    let marks = upsertMark(state.marks, {
      symbol: 'a',
      paperId: 'paper-raft',
      blockId: 'raft-app-a',
      label: 'Appendix A Proof',
    });
    marks = upsertMark(marks, {
      symbol: 'a',
      paperId: 'paper-crdt',
      blockId: 'crdt-def-1',
      label: 'CRDT Semilattice',
    });
    expect(resolveMark(marks, 'a', 'paper-raft')?.blockId).toBe('raft-app-a');
    expect(resolveMark(marks, 'a', 'paper-crdt')?.blockId).toBe('crdt-def-1');

    marks = upsertMark(marks, {
      symbol: 'G',
      paperId: 'paper-thermal',
      blockId: 'thm-thm-32',
      label: 'Global Colburn Analogy',
    });
    expect(resolveMark(marks, 'G', 'paper-raft')?.paperId).toBe('paper-thermal');
    expect(resolveMark(marks, 'G', 'paper-raft')?.blockId).toBe('thm-thm-32');
  });

  it('supports regex search across papers with safe fallback for malformed regex', () => {
    const state = createSeedWorkspaceState('dark');
    const regexRes = searchBlocksRegex(state.papers, 'RoPE|Prandtl', 'all');
    expect(regexRes.regexUsed).toBe(true);
    expect(regexRes.regexError).toBeNull();
    expect(regexRes.hits.some((h) => h.paperId === 'paper-attention')).toBe(true);
    expect(regexRes.hits.some((h) => h.paperId === 'paper-thermal')).toBe(true);

    const badRegex = searchBlocksRegex(state.papers, 'Pr^(1/3', 'paper-thermal');
    expect(badRegex.regexUsed).toBe(false);
    expect(badRegex.regexError).not.toBeNull();
    expect(badRegex.hits.length).toBeGreaterThanOrEqual(1);
  });

  it('parses Sioyek command palette syntax cleanly', () => {
    expect(parseSioyekCommand(':portal')).toEqual({ type: 'portal' });
    expect(parseSioyekCommand(':portal Eq. (1)')).toEqual({
      type: 'portal',
      targetQuery: 'Eq. (1)',
    });
    expect(parseSioyekCommand(':mark G')).toEqual({ type: 'mark', symbol: 'G' });
    expect(parseSioyekCommand(':goto Theorem 5.4')).toEqual({
      type: 'goto',
      query: 'Theorem 5.4',
    });
    expect(parseSioyekCommand(':highlight b Check base case')).toEqual({
      type: 'highlight',
      kind: 'b',
      note: 'Check base case',
    });
    expect(parseSioyekCommand(':theme sepia')).toEqual({ type: 'theme', mode: 'sepia' });
    expect(parseSioyekCommand(':invert')).toEqual({ type: 'invert' });
    expect(parseSioyekCommand('/quorum\\s+intersection')).toEqual({
      type: 'search',
      pattern: 'quorum\\s+intersection',
    });
    expect(parseSioyekCommand(':tutor')).toEqual({ type: 'tutor' });
    expect(parseSioyekCommand(':export')).toEqual({ type: 'export' });
    expect(parseSioyekCommand(':nonexistent').type).toBe('unknown');
    expect(filterCommandSuggestions('port').length).toBeGreaterThanOrEqual(1);
  });

  it('imports Markdown papers and round-trips JSON bundles and Markdown study notes', () => {
    const md = [
      '# Spectral Graph Cheeger Inequalities',
      'Authors: Fan Chung',
      'Venue: AMS Monograph',
      'Year: 2025',
      '',
      '## 1. Normalized Laplacian',
      'We relate graph conductance to Eq. (1) and Theorem 1.',
      '',
      '$$lambda_2 / 2 <= h(G) <= sqrt(2 lambda_2)$$',
      '',
      '**Theorem 1**: Any d-regular expander satisfies bounded mixing time.',
    ].join('\n');

    const imported = parseMarkdownOrTextPaper(md, 'cheeger.md');
    expect(imported.title).toBe('Spectral Graph Cheeger Inequalities');
    expect(imported.authors).toBe('Fan Chung');
    expect(imported.year).toBe(2025);
    expect(imported.blocks.some((b) => b.kind === 'equation' && b.math?.includes('lambda_2'))).toBe(true);
    expect(imported.blocks.some((b) => b.kind === 'theorem' && b.label === 'Theorem 1')).toBe(true);
    expect(imported.blocks[0]?.refs).toContain('Eq. (1)');

    const state = createSeedWorkspaceState('dark');
    const jsonText = exportSioyekBundleJson(state);
    const parsedBundle = parseSioyekJsonImport(jsonText);
    expect(parsedBundle.papers).toHaveLength(state.papers.length);
    expect(parsedBundle.portals).toHaveLength(state.portals.length);
    expect(parsedBundle.highlights).toHaveLength(state.highlights.length);
    expect(parsedBundle.marks).toHaveLength(state.marks.length);

    const studyMd = exportStudyNotesMarkdown(state.papers[0]!, state);
    expect(studyMd).toContain('# In Search of an Understandable Consensus Algorithm');
    expect(studyMd).toContain('## Active Portals');
    expect(studyMd).toContain('## Typed Study Highlights');
    expect(studyMd).toContain('[Cross-Paper → CRDT Formal Foundations]');
  });
});
