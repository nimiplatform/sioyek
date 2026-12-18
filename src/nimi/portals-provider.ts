import {
  getNimiShell,
  requireNimiRuntime,
  waitForNimiShell,
  type NimiAppScope,
  type NimiRequireRuntimeOptions,
  type NimiRequireRuntimeResult,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import {
  filterHighlights,
  findBlockById,
  listAllResolvedPortals,
} from '@/core/portals';
import { loadWorkspaceState } from '@/core/storage';
import {
  HIGHLIGHT_META,
  type HighlightKind,
  type SioyekWorkspaceState,
} from '@/core/types';

export const SIOYEK_PORTALS_INTEGRATION_ID = 'io.github.nimiplatform.sioyek.portals.v1';
export const SIOYEK_PORTALS_DISPLAY_NAME = 'Sioyek · Research Portals & Highlights';
export const SIOYEK_PORTALS_LIST_OP = 'portals.list';
export const SIOYEK_HIGHLIGHTS_LIST_OP = 'highlights.list';

export interface PortalsListInput {
  readonly paperId?: string;
  readonly sourceBlockId?: string;
  readonly crossPaperOnly?: boolean;
  readonly query?: string;
  readonly limit?: number;
}

export interface PortalSnapshotRecord {
  readonly id: string;
  readonly label: string;
  readonly sourcePaperId: string;
  readonly sourcePaperTitle: string;
  readonly sourceBlockId: string;
  readonly sourceLabel: string;
  readonly targetPaperId: string;
  readonly targetPaperTitle: string;
  readonly targetBlockId: string;
  readonly targetLabel: string;
  readonly targetExcerpt: string;
  readonly isCrossPaper: boolean;
  readonly note?: string;
  readonly createdAt: string;
}

export interface PortalsListOutput {
  readonly totalPortals: number;
  readonly paperCount: number;
  readonly portals: readonly PortalSnapshotRecord[];
}

export interface HighlightsListInput {
  readonly paperId?: string;
  readonly kind?: HighlightKind;
  readonly query?: string;
  readonly limit?: number;
}

export interface HighlightSnapshotRecord {
  readonly id: string;
  readonly paperId: string;
  readonly paperTitle: string;
  readonly blockId: string;
  readonly blockLabel: string;
  readonly kind: HighlightKind;
  readonly kindName: string;
  readonly quote: string;
  readonly note: string;
  readonly createdAt: string;
}

export interface HighlightsListOutput {
  readonly totalHighlights: number;
  readonly highlights: readonly HighlightSnapshotRecord[];
}

export interface SioyekPortalsStoreBridge {
  readonly readState: () => SioyekWorkspaceState;
}

const PORTALS_LIST_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    paperId: { type: 'string', maxLength: 80 },
    sourceBlockId: { type: 'string', maxLength: 80 },
    crossPaperOnly: { type: 'boolean' },
    query: { type: 'string', maxLength: 160 },
    limit: { type: 'integer', minimum: 1, maximum: 100 },
  },
});

const PORTAL_RECORD_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    label: { type: 'string' },
    sourcePaperId: { type: 'string' },
    sourcePaperTitle: { type: 'string' },
    sourceBlockId: { type: 'string' },
    sourceLabel: { type: 'string' },
    targetPaperId: { type: 'string' },
    targetPaperTitle: { type: 'string' },
    targetBlockId: { type: 'string' },
    targetLabel: { type: 'string' },
    targetExcerpt: { type: 'string' },
    isCrossPaper: { type: 'boolean' },
    note: { type: 'string' },
    createdAt: { type: 'string' },
  },
  required: [
    'id',
    'label',
    'sourcePaperId',
    'sourcePaperTitle',
    'sourceBlockId',
    'sourceLabel',
    'targetPaperId',
    'targetPaperTitle',
    'targetBlockId',
    'targetLabel',
    'targetExcerpt',
    'isCrossPaper',
    'createdAt',
  ],
};

const PORTALS_LIST_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalPortals: { type: 'integer' },
    paperCount: { type: 'integer' },
    portals: { type: 'array', items: PORTAL_RECORD_SCHEMA },
  },
  required: ['totalPortals', 'paperCount', 'portals'],
});

const HIGHLIGHTS_LIST_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    paperId: { type: 'string', maxLength: 80 },
    kind: { type: 'string', enum: ['a', 'b', 'c', 'd'] },
    query: { type: 'string', maxLength: 160 },
    limit: { type: 'integer', minimum: 1, maximum: 100 },
  },
});

const HIGHLIGHT_RECORD_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    paperId: { type: 'string' },
    paperTitle: { type: 'string' },
    blockId: { type: 'string' },
    blockLabel: { type: 'string' },
    kind: { type: 'string', enum: ['a', 'b', 'c', 'd'] },
    kindName: { type: 'string' },
    quote: { type: 'string' },
    note: { type: 'string' },
    createdAt: { type: 'string' },
  },
  required: [
    'id',
    'paperId',
    'paperTitle',
    'blockId',
    'blockLabel',
    'kind',
    'kindName',
    'quote',
    'note',
    'createdAt',
  ],
};

const HIGHLIGHTS_LIST_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalHighlights: { type: 'integer' },
    highlights: { type: 'array', items: HIGHLIGHT_RECORD_SCHEMA },
  },
  required: ['totalHighlights', 'highlights'],
});

export const SIOYEK_PORTALS_OPERATIONS: readonly NimiIntegrationProviderOperation[] =
  Object.freeze([
    {
      name: SIOYEK_PORTALS_LIST_OP,
      displayName: 'List Sioyek research portals',
      description:
        'List same-paper and cross-paper Portals from the local Sioyek workstation with resolved source and target excerpts.',
      inputSchemaJson: PORTALS_LIST_INPUT_SCHEMA,
      outputSchemaJson: PORTALS_LIST_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
    {
      name: SIOYEK_HIGHLIGHTS_LIST_OP,
      displayName: 'List Sioyek typed highlights',
      description:
        'List typed study highlights (Definition, Theorem/Proof, Key Claim, Question) from the local Sioyek library.',
      inputSchemaJson: HIGHLIGHTS_LIST_INPUT_SCHEMA,
      outputSchemaJson: HIGHLIGHTS_LIST_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
  ]);

export function selectPortalsListSnapshot(
  state: SioyekWorkspaceState,
  input: PortalsListInput = {},
): PortalsListOutput {
  const limit =
    typeof input.limit === 'number' && Number.isFinite(input.limit)
      ? Math.max(1, Math.min(100, Math.floor(input.limit)))
      : 50;
  const q = input.query?.trim().toLowerCase() ?? '';

  const resolved = listAllResolvedPortals(state.papers, state.portals);
  const filtered = resolved.filter((item) => {
    if (input.paperId && item.portal.sourcePaperId !== input.paperId && item.portal.targetPaperId !== input.paperId) {
      return false;
    }
    if (input.sourceBlockId && item.portal.sourceBlockId !== input.sourceBlockId) {
      return false;
    }
    if (input.crossPaperOnly && !item.isCrossPaper) {
      return false;
    }
    if (q) {
      const hay = [
        item.portal.label,
        item.portal.note,
        item.sourcePaper.title,
        item.targetPaper.title,
        item.targetBlock.label,
        item.targetBlock.text,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return {
    totalPortals: state.portals.length,
    paperCount: state.papers.length,
    portals: filtered.slice(0, limit).map((item) => ({
      id: item.portal.id,
      label: item.portal.label,
      sourcePaperId: item.sourcePaper.id,
      sourcePaperTitle: item.sourcePaper.shortTitle,
      sourceBlockId: item.sourceBlock.id,
      sourceLabel: item.sourceBlock.label ?? item.sourceBlock.heading ?? item.sourceBlock.id,
      targetPaperId: item.targetPaper.id,
      targetPaperTitle: item.targetPaper.shortTitle,
      targetBlockId: item.targetBlock.id,
      targetLabel: item.targetBlock.label ?? item.targetBlock.heading ?? item.targetBlock.id,
      targetExcerpt: item.targetBlock.text.slice(0, 200),
      isCrossPaper: item.isCrossPaper,
      ...(item.portal.note ? { note: item.portal.note } : {}),
      createdAt: item.portal.createdAt,
    })),
  };
}

const VALID_KINDS = new Set<HighlightKind>(['a', 'b', 'c', 'd']);

export function selectHighlightsListSnapshot(
  state: SioyekWorkspaceState,
  input: HighlightsListInput = {},
): HighlightsListOutput {
  const limit =
    typeof input.limit === 'number' && Number.isFinite(input.limit)
      ? Math.max(1, Math.min(100, Math.floor(input.limit)))
      : 50;

  const filtered = filterHighlights(state.highlights, {
    paperId: input.paperId,
    kind: input.kind && VALID_KINDS.has(input.kind) ? input.kind : undefined,
    query: input.query,
  });

  return {
    totalHighlights: state.highlights.length,
    highlights: filtered.slice(0, limit).map((hl) => {
      const loc = findBlockById(state.papers, hl.paperId, hl.blockId);
      return {
        id: hl.id,
        paperId: hl.paperId,
        paperTitle: loc?.paper.shortTitle ?? hl.paperId,
        blockId: hl.blockId,
        blockLabel: loc?.block.label ?? loc?.block.heading ?? hl.blockId,
        kind: hl.kind,
        kindName: HIGHLIGHT_META[hl.kind].name,
        quote: hl.quote,
        note: hl.note,
        createdAt: hl.createdAt,
      };
    }),
  };
}

export function createDefaultSioyekPortalsStore(): SioyekPortalsStoreBridge {
  return {
    readState: () => loadWorkspaceState(),
  };
}

export function dispatchSioyekPortalsOperation(
  store: SioyekPortalsStoreBridge,
  operation: string,
  inputJson: string,
): unknown {
  let parsed: unknown = {};
  if (inputJson && inputJson.trim()) {
    try {
      parsed = JSON.parse(inputJson);
    } catch {
      throw new Error('SIOYEK_INVALID_INPUT');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('SIOYEK_INVALID_INPUT');
  }
  const obj = parsed as Record<string, unknown>;

  if (operation === SIOYEK_PORTALS_LIST_OP) {
    return selectPortalsListSnapshot(store.readState(), {
      paperId: typeof obj.paperId === 'string' ? obj.paperId : undefined,
      sourceBlockId: typeof obj.sourceBlockId === 'string' ? obj.sourceBlockId : undefined,
      crossPaperOnly: typeof obj.crossPaperOnly === 'boolean' ? obj.crossPaperOnly : undefined,
      query: typeof obj.query === 'string' ? obj.query : undefined,
      limit: typeof obj.limit === 'number' ? obj.limit : undefined,
    });
  }

  if (operation === SIOYEK_HIGHLIGHTS_LIST_OP) {
    return selectHighlightsListSnapshot(store.readState(), {
      paperId: typeof obj.paperId === 'string' ? obj.paperId : undefined,
      kind:
        typeof obj.kind === 'string' && VALID_KINDS.has(obj.kind as HighlightKind)
          ? (obj.kind as HighlightKind)
          : undefined,
      query: typeof obj.query === 'string' ? obj.query : undefined,
      limit: typeof obj.limit === 'number' ? obj.limit : undefined,
    });
  }

  throw new Error('SIOYEK_UNSUPPORTED_OPERATION');
}

export async function serveSioyekPortalsIntegrationScope(
  provider: NimiAppIntegrationProvider,
  store: SioyekPortalsStoreBridge,
  signal: AbortSignal,
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: SIOYEK_PORTALS_INTEGRATION_ID,
    displayName: SIOYEK_PORTALS_DISPLAY_NAME,
    skill:
      'List live research Portals (same-paper and cross-paper equation/theorem links) and typed study highlights (Definition, Theorem/Proof, Key Claim, Question) from the local Sioyek workstation.',
    operations: [...SIOYEK_PORTALS_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }

      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('SIOYEK_TARGET_MISMATCH');
          }
          const payload = dispatchSioyekPortalsOperation(
            store,
            call.operation,
            call.inputJson,
          );
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^SIOYEK_[A-Z_]+$/.test(cause.message)
              ? cause.message
              : 'SIOYEK_OPERATION_FAILED';
        }
        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider
      .unregisterProvider({ targetRef: target.targetRef })
      .catch(() => undefined);
  }
}

/**
 * Resolves the integration provider directly from `scope.client.integration`
 * without runtime imports from `@nimiplatform/sdk/app`.
 */
export function resolveIntegrationProviderFromScope(
  scope: NimiAppScope,
): NimiAppIntegrationProvider | null {
  const candidate = (
    scope.client as { integration?: Partial<NimiAppIntegrationProvider> }
  ).integration;
  if (
    candidate &&
    typeof candidate.registerProvider === 'function' &&
    typeof candidate.unregisterProvider === 'function' &&
    typeof candidate.pollProvider === 'function' &&
    typeof candidate.completeProvider === 'function'
  ) {
    return candidate as NimiAppIntegrationProvider;
  }
  return null;
}

/**
 * On-demand runtime helper for integration operations.
 * Intentionally omits `action` when calling `requireNimiRuntime` per Nimi integration contract.
 */
export async function requestSioyekIntegrationRuntime(
  options: {
    readonly feature?: string;
    readonly silent?: boolean;
    readonly signal?: AbortSignal;
    readonly requireRuntimeFn?: (
      opts?: NimiRequireRuntimeOptions,
    ) => Promise<NimiRequireRuntimeResult>;
  } = {},
): Promise<NimiRequireRuntimeResult> {
  const requireFn = options.requireRuntimeFn ?? requireNimiRuntime;
  return requireFn({
    feature: options.feature ?? 'Sioyek Portals Integration',
    ...(options.silent !== undefined ? { silent: options.silent } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

/**
 * Passively attaches to `<nimi-shell>` and serves `io.github.nimiplatform.sioyek.portals.v1`
 * whenever a connected Runtime scope exposes `scope.client.integration`.
 */
export function attachSioyekPortalsIntegrationProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly store?: SioyekPortalsStoreBridge;
  } = {},
): () => void {
  const store = options.store ?? createDefaultSioyekPortalsStore();

  let disposed = false;
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;
  let boundShell: NimiShellElement | null = null;

  const stopCurrent = (): void => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const startForScope = (scope: NimiAppScope | null | undefined): void => {
    if (disposed) return;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const provider = resolveIntegrationProviderFromScope(scope);
    if (!provider) return;

    const controller = new AbortController();
    activeController = controller;
    activeScopeRef = scope;

    const onScopeAbort = () => controller.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveSioyekPortalsIntegrationScope(provider, store, controller.signal)
      .catch(() => undefined)
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === controller) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const onScopeChange = (event: Event): void => {
    const detail = (event as CustomEvent<{ scope?: NimiAppScope | null }>).detail;
    startForScope(detail?.scope ?? null);
  };

  const onDisconnected = (): void => {
    stopCurrent();
  };

  const onRevoked = (): void => {
    stopCurrent();
  };

  const bind = (shell: NimiShellElement): void => {
    if (disposed || boundShell === shell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:disconnected', onDisconnected);
    shell.addEventListener('nimi:revoked', onRevoked);
    startForScope(shell.scope);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 15_000 })
      .then((shell) => bind(shell))
      .catch(() => undefined);
  }

  return () => {
    disposed = true;
    stopCurrent();
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:disconnected', onDisconnected);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}
