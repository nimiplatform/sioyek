import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Highlighter,
  Loader2,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  HIGHLIGHT_META,
  type PaperBlock,
  type SioyekHighlight,
  type SioyekPaper,
  type SioyekPortal,
} from '@/core/types';
import {
  SIOYEK_AI_MAX_TOKENS,
  SLOT_PAPER_TUTOR,
  streamPaperTutorTurn,
  type RequireRuntimeFn,
} from '@/nimi/runtime';
import {
  buildPaperTutorMessages,
  buildSampleTutorQuestion,
  materializeTutorArtifacts,
  parseTutorOutput,
  type PaperTutorDraft,
} from '@/nimi/tutor';

export interface AiTutorDrawerProps {
  readonly open: boolean;
  readonly activePaper: SioyekPaper;
  readonly activeBlock: PaperBlock | undefined;
  readonly allPapers: readonly SioyekPaper[];
  readonly requireRuntimeFn?: RequireRuntimeFn;
  readonly onApplyPortalAndHighlight: (portal: SioyekPortal, highlight: SioyekHighlight) => void;
  readonly onClose: () => void;
}

export function AiTutorDrawer({
  open,
  activePaper,
  activeBlock,
  allPapers,
  requireRuntimeFn,
  onApplyPortalAndHighlight,
  onClose,
}: AiTutorDrawerProps) {
  const [question, setQuestion] = useState('');
  const [running, setRunning] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [draft, setDraft] = useState<PaperTutorDraft | null>(null);
  const [applied, setApplied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open && abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setRunning(false);
    }
  }, [open]);

  if (!open) return null;

  const focusedBlock = activeBlock ?? activePaper.blocks[0];

  const handleLoadSample = () => {
    setErrorMessage(null);
    setDraft(null);
    setApplied(false);
    setQuestion(buildSampleTutorQuestion(activePaper, focusedBlock));
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
  };

  const handleGenerate = async () => {
    if (running) {
      handleCancel();
      return;
    }

    const trimmed = question.trim();
    if (!trimmed) {
      setErrorMessage('Ask a question about the focused equation, theorem, or section first.');
      return;
    }
    if (!focusedBlock) {
      setErrorMessage('Select a block in the active paper first.');
      return;
    }

    setErrorMessage(null);
    setDraft(null);
    setApplied(false);
    setStreamPreview('');
    setRunning(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const messages = buildPaperTutorMessages(
      trimmed,
      activePaper,
      focusedBlock,
      allPapers,
    );

    const result = await streamPaperTutorTurn({
      feature: 'AI Paper Tutor',
      messages,
      maxTokens: SIOYEK_AI_MAX_TOKENS,
      signal: controller.signal,
      requireRuntimeFn,
      onDelta: (_chunk, fullText) => {
        setStreamPreview(fullText);
      },
    });

    abortRef.current = null;
    setRunning(false);

    if (result.status === 'connection-required' || result.status === 'canceled') {
      // Nimi shell owns the connection prompt; cancel quietly without redundant toast.
      return;
    }

    if (result.status === 'failed') {
      setErrorMessage(result.message);
      return;
    }

    const parsed = parseTutorOutput(
      result.text,
      allPapers,
      activePaper.id,
      focusedBlock.id,
    );
    if (!parsed.valid || !parsed.draft) {
      setErrorMessage(parsed.errorSummary ?? 'Unable to parse AI Paper Tutor response.');
      return;
    }

    setDraft(parsed.draft);
  };

  const handleApply = () => {
    if (!draft || !focusedBlock) return;
    const artifacts = materializeTutorArtifacts(
      draft,
      allPapers,
      activePaper.id,
      focusedBlock.id,
    );
    if (!artifacts) {
      setErrorMessage('Could not bind suggested portal target to the current library.');
      return;
    }
    onApplyPortalAndHighlight(artifacts.portal, artifacts.highlight);
    setApplied(true);
  };

  return (
    <aside
      data-testid="syk-ai-drawer"
      aria-label="AI Paper & Equation Tutor"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[440px] flex-col border-l"
      style={{
        backgroundColor: 'var(--syk-paper)',
        borderColor: 'var(--syk-border-strong)',
        boxShadow: 'var(--syk-shadow-drawer)',
      }}
    >
      {/* Drawer Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-4 py-3"
        style={{ borderColor: 'var(--syk-border)', backgroundColor: 'var(--syk-rail)' }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: 'var(--syk-accent)' }} />
          <div>
            <h2 className="text-sm font-semibold">AI Paper &amp; Equation Tutor</h2>
            <p className="text-[11px]" style={{ color: 'var(--syk-muted)' }}>
              Plain intuition + grounded Smart Portal &amp; highlight
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Tutor drawer"
          className="flex h-7 w-7 items-center justify-center rounded-md border"
          style={{ borderColor: 'var(--syk-border)', color: 'var(--syk-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* On-demand model picker pill — mounted ONLY inside this drawer */}
      <div
        className="flex items-center justify-between gap-2 border-b px-4 py-2 text-xs"
        style={{ borderColor: 'var(--syk-border)', backgroundColor: 'var(--syk-surface)' }}
      >
        <span className="text-[11px] font-medium" style={{ color: 'var(--syk-muted)' }}>
          Model slot
        </span>
        <nimi-model-pill slot-id={SLOT_PAPER_TUTOR}></nimi-model-pill>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {/* Focused Passage Context Card */}
        {focusedBlock && (
          <div
            className="rounded-lg border p-3"
            style={{
              borderColor: 'var(--syk-border)',
              backgroundColor: 'var(--syk-surface)',
            }}
          >
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold" style={{ color: 'var(--syk-accent)' }}>
                Focused Context · {focusedBlock.label ?? focusedBlock.kind}
              </span>
              <span className="truncate" style={{ color: 'var(--syk-muted)' }}>
                {activePaper.shortTitle}
              </span>
            </div>
            <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed" style={{ color: 'var(--syk-text-secondary)' }}>
              {focusedBlock.heading ? `${focusedBlock.heading}: ` : ''}
              {focusedBlock.text}
            </p>
            {focusedBlock.math && (
              <code
                className="mt-1.5 block truncate rounded px-2 py-1 font-mono text-[10.5px]"
                style={{ backgroundColor: 'var(--syk-math-bg)', color: 'var(--syk-text)' }}
              >
                {focusedBlock.math}
              </code>
            )}
          </div>
        )}

        {/* Question Composer */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="syk-ai-question" className="text-[11px] font-semibold">
              Ask about this equation, theorem, or passage
            </label>
            <button
              type="button"
              data-testid="syk-ai-sample-btn"
              onClick={handleLoadSample}
              className="rounded border px-2 py-0.5 text-[10.5px] font-medium transition-colors"
              style={{
                borderColor: 'var(--syk-border-strong)',
                backgroundColor: 'var(--syk-surface)',
                color: 'var(--syk-accent)',
              }}
            >
              Sample Question
            </button>
          </div>

          <textarea
            id="syk-ai-question"
            data-testid="syk-ai-input"
            rows={4}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., Why does Leader Completeness require both the up-to-date log check and quorum intersection?"
            className="w-full rounded-lg border p-2.5 text-xs leading-relaxed outline-none"
            style={{
              backgroundColor: 'var(--syk-surface)',
              borderColor: 'var(--syk-border-strong)',
              color: 'var(--syk-text)',
            }}
          />

          <button
            type="button"
            data-testid="syk-ai-generate-btn"
            onClick={() => void handleGenerate()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: running ? 'var(--syk-surface-hover)' : 'var(--syk-accent)',
              color: running ? 'var(--syk-text)' : 'var(--syk-accent-ink)',
            }}
          >
            {running ? (
              <>
                <Square className="h-3.5 w-3.5" />
                <span>Stop Generation</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Explain &amp; Suggest Portal</span>
              </>
            )}
          </button>
        </div>

        {/* Error Display */}
        {errorMessage && (
          <div
            data-testid="syk-ai-error"
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Live Streaming Preview */}
        {running && (
          <div
            className="rounded-lg border p-3"
            style={{
              borderColor: 'var(--syk-border)',
              backgroundColor: 'var(--syk-surface)',
            }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--syk-accent)' }}>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Analyzing passage &amp; candidate portal targets…</span>
            </div>
            {streamPreview && (
              <pre
                className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap font-mono text-[10.5px]"
                style={{ color: 'var(--syk-muted)' }}
              >
                {streamPreview}
              </pre>
            )}
          </div>
        )}

        {/* Structured AI Tutor Draft */}
        {draft && (
          <div className="space-y-3">
            <div
              className="rounded-xl border p-3.5"
              style={{
                borderColor: 'var(--syk-border-strong)',
                backgroundColor: 'var(--syk-surface)',
              }}
            >
              <div className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: 'var(--syk-accent)' }}>
                {draft.title}
              </div>
              <p className="font-paper mt-1.5 text-[13.5px] leading-relaxed" style={{ color: 'var(--syk-text)' }}>
                {draft.intuition}
              </p>
              {draft.keyTakeaways.length > 0 && (
                <ul className="mt-2.5 list-disc space-y-1 pl-4 text-[11.5px]" style={{ color: 'var(--syk-text-secondary)' }}>
                  {draft.keyTakeaways.map((point, idx) => (
                    <li key={idx}>{point}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* Proposed Smart Portal Card */}
            <div
              className="rounded-lg border p-3"
              style={{
                borderColor: 'var(--syk-accent)',
                backgroundColor: 'var(--syk-accent-soft)',
              }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--syk-accent)' }}>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Proposed Smart Portal</span>
              </div>
              <div className="mt-1 font-semibold" style={{ color: 'var(--syk-text)' }}>
                {draft.suggestedPortal.label}
              </div>
              <div className="mt-0.5 font-mono text-[10.5px]" style={{ color: 'var(--syk-muted)' }}>
                Target: {draft.suggestedPortal.targetLabel} ({draft.suggestedPortal.targetBlockId})
              </div>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--syk-text-secondary)' }}>
                {draft.suggestedPortal.note}
              </p>
            </div>

            {/* Proposed Typed Study Highlight Card */}
            <div className={`rounded-r-lg p-3 ${HIGHLIGHT_META[draft.suggestedHighlight.kind].bgClass}`}>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                <Highlighter className="h-3.5 w-3.5" />
                <span>
                  Proposed Highlight [{draft.suggestedHighlight.kind}:{' '}
                  {HIGHLIGHT_META[draft.suggestedHighlight.kind].name}]
                </span>
              </div>
              <p className="mt-1 text-[11.5px] italic" style={{ color: 'var(--syk-text)' }}>
                “{draft.suggestedHighlight.quote}”
              </p>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--syk-text-secondary)' }}>
                {draft.suggestedHighlight.note}
              </p>
            </div>

            <button
              type="button"
              data-testid="syk-ai-apply-btn"
              onClick={handleApply}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: 'var(--syk-accent)',
                color: 'var(--syk-accent-ink)',
              }}
            >
              {applied ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Portal Created &amp; Highlight Saved</span>
                </>
              ) : (
                <>
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Create Portal &amp; Save Highlight</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* AI Output Notice Footer */}
      <div
        className="border-t px-4 py-2 text-[10.5px]"
        style={{ borderColor: 'var(--syk-border)', color: 'var(--syk-muted)' }}
      >
        AI-generated explanations and portal links run via your selected Nimi model. Verify formal derivations against the primary text.
      </div>
    </aside>
  );
}
