import { describe, expect, it, vi } from 'vitest';
import type { NimiRequireRuntimeOptions, NimiShellElement } from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiLocalAppTextTurnEvent,
} from '@nimiplatform/sdk/app';
import { createSeedWorkspaceState } from '@/core/seed';
import {
  dispatchSioyekPortalsOperation,
  requestSioyekIntegrationRuntime,
  resolveIntegrationProviderFromScope,
  serveSioyekPortalsIntegrationScope,
  SIOYEK_HIGHLIGHTS_LIST_OP,
  SIOYEK_PORTALS_INTEGRATION_ID,
  SIOYEK_PORTALS_LIST_OP,
  SIOYEK_PORTALS_OPERATIONS,
} from '@/nimi/portals-provider';
import {
  attachPassiveNimiLifecycle,
  NIMI_CONNECTION_REQUIRED_REASON_CODE,
  registerActiveNimiOperation,
  SIOYEK_AI_MAX_TOKENS,
  SLOT_PAPER_TUTOR,
  streamPaperTutorTurn,
} from '@/nimi/runtime';
import {
  buildPaperTutorMessages,
  extractFencedJson,
  materializeTutorArtifacts,
  parseTutorOutput,
} from '@/nimi/tutor';

describe('Sioyek Nimi AI Paper Tutor & Portals Integration', () => {
  it('parses fenced and lenient AI Paper Tutor JSON and materializes valid portals + highlights', () => {
    const state = createSeedWorkspaceState('dark');
    const paper = state.papers[0]!;
    const block = paper.blocks[3]!; // raft-p-2

    const messages = buildPaperTutorMessages(
      'Explain leader election safety',
      paper,
      block,
      state.papers,
    );
    expect(messages).toHaveLength(2);
    expect(messages[0]?.role).toBe('system');
    expect(messages[1]?.text).toContain('raft-eq-1');
    expect(SIOYEK_AI_MAX_TOKENS).toBe(2048);

    const fencedReply = [
      'Here is your structured tutor breakdown:',
      '```json',
      JSON.stringify(
        {
          title: 'Quorum Overlap Prevents Split Leaders',
          intuition:
            'Because each server grants at most one vote per term and any two majorities share a node, two distinct candidates cannot simultaneously collect > N/2 votes in the same term.',
          keyTakeaways: [
            'One vote per server per term enforces mutual exclusion.',
            'Randomized timeouts break symmetric split votes rapidly.',
          ],
          suggestedPortal: {
            targetPaperId: 'paper-raft',
            targetBlockId: 'raft-eq-1',
            label: 'Election Safety → Eq. (1) Quorum Intersection',
            note: 'Keep the majority overlap inequality visible next to §5.2.',
          },
          suggestedHighlight: {
            kind: 'b',
            quote: 'each server grants at most one vote per term on a first-come-first-served basis',
            note: 'Core pigeonhole argument for Election Safety.',
          },
        },
        null,
        2,
      ),
      '```',
    ].join('\n');

    expect(extractFencedJson(fencedReply)).not.toBeNull();
    const parsed = parseTutorOutput(fencedReply, state.papers, paper.id, block.id);
    expect(parsed.valid).toBe(true);
    expect(parsed.draft?.suggestedPortal.targetBlockId).toBe('raft-eq-1');
    expect(parsed.draft?.suggestedHighlight.kind).toBe('b');

    const artifacts = materializeTutorArtifacts(
      parsed.draft!,
      state.papers,
      paper.id,
      block.id,
    );
    expect(artifacts).not.toBeNull();
    expect(artifacts?.portal.sourceBlockId).toBe('raft-p-2');
    expect(artifacts?.portal.targetBlockId).toBe('raft-eq-1');
    expect(artifacts?.portal.aiGenerated).toBe(true);
    expect(artifacts?.highlight.kind).toBe('b');

    // Resolves Smart Jump target label when model supplies "Theorem 5.4" instead of blockId
    const labelTargetReply = JSON.stringify({
      intuition: 'Leader completeness ensures committed entries survive elections.',
      suggestedPortal: {
        targetBlockId: 'Theorem 5.4',
        label: 'Check Theorem 5.4',
      },
      suggestedHighlight: { kind: 'c', quote: 'Election Safety' },
    });
    const parsedByLabel = parseTutorOutput(labelTargetReply, state.papers, paper.id, block.id);
    expect(parsedByLabel.valid).toBe(true);
    expect(parsedByLabel.draft?.suggestedPortal.targetBlockId).toBe('raft-thm-54');

    // Invalid output returns clean error
    const bad = parseTutorOutput('No json here at all.', state.papers, paper.id, block.id);
    expect(bad.valid).toBe(false);
    expect(bad.errorSummary).toContain('Could not parse');
  });

  it('streams AI Paper Tutor turns with slotId paper_tutor and maxTokens 2048', async () => {
    const streamTurn = vi.fn(async () => {
      async function* gen(): AsyncGenerator<NimiLocalAppTextTurnEvent> {
        yield {
          type: 'delta',
          sequence: '1',
          traceId: 'trace-sioyek-1',
          itemIndex: 0,
          text: '{"intuition":',
        };
        yield {
          type: 'delta',
          sequence: '2',
          traceId: 'trace-sioyek-1',
          itemIndex: 0,
          text: '"Clear intuition"}',
        };
        yield {
          type: 'completed',
          sequence: '3',
          traceId: 'trace-sioyek-1',
          finishReason: 'stop',
        };
      }
      const iter = gen();
      return Object.assign(iter, { cancel: vi.fn(async () => undefined) });
    });

    const controller = new AbortController();
    const requireRuntimeFn = vi.fn(async (opts?: NimiRequireRuntimeOptions) => {
      expect(opts?.slotId).toBe(SLOT_PAPER_TUTOR);
      expect(opts?.feature).toBe('AI Paper Tutor');
      return {
        ok: true as const,
        scope: {
          signal: controller.signal,
          client: { ai: { text: { streamTurn } } },
        },
      };
    });

    const deltas: string[] = [];
    const result = await streamPaperTutorTurn({
      messages: [{ role: 'user', text: 'Explain Eq. (1)' }],
      requireRuntimeFn: requireRuntimeFn as never,
      onDelta: (chunk) => deltas.push(chunk),
    });

    expect(result).toEqual({
      status: 'completed',
      text: '{"intuition":"Clear intuition"}',
    });
    expect(deltas).toHaveLength(2);
    expect(streamTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        selection: { slotId: 'paper_tutor' },
        maxTokens: 2048,
      }),
    );

    // Cleanly returns connection-required when user cancels Nimi prompt
    const blocked = await streamPaperTutorTurn({
      messages: [{ role: 'user', text: 'Explain' }],
      requireRuntimeFn: (async () => ({
        ok: false,
        reason: 'disconnected',
        reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
        prompted: true,
      })) as never,
    });
    expect(blocked).toEqual({ status: 'connection-required' });
  });

  it('serves io.github.nimiplatform.sioyek.portals.v1 read operations and omits action in integration runtime request', async () => {
    const state = createSeedWorkspaceState('dark');
    const store = { readState: () => state };

    // Verify operation metadata contract
    expect(SIOYEK_PORTALS_INTEGRATION_ID).toBe('io.github.nimiplatform.sioyek.portals.v1');
    expect(SIOYEK_PORTALS_OPERATIONS.map((op) => op.name)).toEqual([
      SIOYEK_PORTALS_LIST_OP,
      SIOYEK_HIGHLIGHTS_LIST_OP,
    ]);
    for (const op of SIOYEK_PORTALS_OPERATIONS) {
      expect(op.effect).toBe('read');
      expect(op.retryPolicy).toBe('none');
      expect(op.supportsCancel).toBe(false);
    }

    // Dispatch portals.list (cross-paper filter)
    const crossPortals = dispatchSioyekPortalsOperation(
      store,
      SIOYEK_PORTALS_LIST_OP,
      JSON.stringify({ crossPaperOnly: true }),
    ) as { totalPortals: number; portals: { isCrossPaper: boolean; targetPaperId: string }[] };
    expect(crossPortals.totalPortals).toBe(state.portals.length);
    expect(crossPortals.portals.length).toBeGreaterThanOrEqual(2);
    expect(crossPortals.portals.every((p) => p.isCrossPaper)).toBe(true);

    // Dispatch highlights.list (kind filter)
    const defs = dispatchSioyekPortalsOperation(
      store,
      SIOYEK_HIGHLIGHTS_LIST_OP,
      JSON.stringify({ kind: 'a' }),
    ) as { totalHighlights: number; highlights: { kind: string; kindName: string }[] };
    expect(defs.totalHighlights).toBe(state.highlights.length);
    expect(defs.highlights.every((h) => h.kind === 'a' && h.kindName === 'Definition')).toBe(true);

    // Invalid input & unsupported operation errors
    expect(() => dispatchSioyekPortalsOperation(store, SIOYEK_PORTALS_LIST_OP, '{bad')).toThrow(
      'SIOYEK_INVALID_INPUT',
    );
    expect(() => dispatchSioyekPortalsOperation(store, 'portals.delete', '{}')).toThrow(
      'SIOYEK_UNSUPPORTED_OPERATION',
    );

    // Verify requestSioyekIntegrationRuntime omits `action`
    let capturedOpts: Record<string, unknown> | undefined;
    await requestSioyekIntegrationRuntime({
      silent: true,
      requireRuntimeFn: (async (opts?: NimiRequireRuntimeOptions) => {
        capturedOpts = opts as Record<string, unknown> | undefined;
        return { ok: false, reason: 'disconnected' };
      }) as never,
    });
    expect(capturedOpts?.feature).toBe('Sioyek Portals Integration');
    expect('action' in (capturedOpts ?? {})).toBe(false);

    // Full serve loop register -> poll -> complete -> unregister
    const abort = new AbortController();
    const completed: { callId: string; resultJson: string; errorCode: string }[] = [];
    let pollCount = 0;

    const fakeProvider = {
      registerProvider: vi.fn(async () => ({ targetRef: 'target-sioyek-1' })),
      unregisterProvider: vi.fn(async () => ({})),
      pollProvider: vi.fn(async () => {
        pollCount += 1;
        if (pollCount === 1) {
          return {
            calls: [
              {
                callId: 'call-1',
                targetRef: 'target-sioyek-1',
                operation: SIOYEK_PORTALS_LIST_OP,
                inputJson: JSON.stringify({ paperId: 'paper-raft' }),
              },
            ],
            canceledCallIds: [],
          };
        }
        abort.abort();
        return { calls: [], canceledCallIds: [] };
      }),
      completeProvider: vi.fn(async (payload: { callId: string; resultJson: string; errorCode: string }) => {
        completed.push(payload);
        return {};
      }),
    } as unknown as NimiAppIntegrationProvider;

    expect(
      resolveIntegrationProviderFromScope({
        client: { integration: fakeProvider },
      } as never),
    ).toBe(fakeProvider);

    await serveSioyekPortalsIntegrationScope(fakeProvider, store, abort.signal);
    expect(fakeProvider.registerProvider).toHaveBeenCalledTimes(1);
    expect(completed).toHaveLength(1);
    expect(completed[0]?.errorCode).toBe('');
    expect(JSON.parse(completed[0]!.resultJson).portals.length).toBeGreaterThanOrEqual(3);
    expect(fakeProvider.unregisterProvider).toHaveBeenCalledWith({
      targetRef: 'target-sioyek-1',
    });
  });

  it('aborts in-flight AI work while retaining local state on transient disconnect', () => {
    const fakeShell = document.createElement('div') as unknown as NimiShellElement;
    const cancelSpy = vi.fn();
    const unregister = registerActiveNimiOperation(cancelSpy);

    const onTransientDisconnect = vi.fn();
    const onAccountSessionCleared = vi.fn();

    const detach = attachPassiveNimiLifecycle(
      { onTransientDisconnect, onAccountSessionCleared },
      { shell: fakeShell },
    );

    fakeShell.dispatchEvent(
      new CustomEvent('nimi:scope-change', {
        detail: { scope: null, retained: true, reason: 'transient-disconnect' },
      }),
    );

    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(onTransientDisconnect).toHaveBeenCalledTimes(1);
    expect(onAccountSessionCleared).not.toHaveBeenCalled();

    unregister();
    detach();
  });
});
