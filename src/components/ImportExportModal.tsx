import { useRef, useState } from 'react';
import { Check, Copy, Download, FileUp, X } from 'lucide-react';
import {
  exportSioyekBundleJson,
  exportStudyNotesMarkdown,
  parseMarkdownOrTextPaper,
  parseSioyekJsonImport,
  type ParsedImportResult,
} from '@/core/importExport';
import type { SioyekPaper, SioyekWorkspaceState } from '@/core/types';

export interface ImportExportModalProps {
  readonly open: boolean;
  readonly state: SioyekWorkspaceState;
  readonly activePaper: SioyekPaper;
  readonly onImportResult: (result: ParsedImportResult) => void;
  readonly onClose: () => void;
}

function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ImportExportModal({
  open,
  state,
  activePaper,
  onImportResult,
  onClose,
}: ImportExportModalProps) {
  const [tab, setTab] = useState<'import' | 'export'>('import');
  const [rawInput, setRawInput] = useState('');
  const [filenameHint, setFilenameHint] = useState('Imported Paper.md');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedKind, setCopiedKind] = useState<'json' | 'md' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleImportText = (text: string, fname: string) => {
    setErrorMessage(null);
    setStatusMessage(null);
    const trimmed = text.trim();
    if (!trimmed) {
      setErrorMessage('Paste Markdown, plain text, or a Sioyek JSON bundle first.');
      return;
    }

    try {
      const looksJson = fname.toLowerCase().endsWith('.json') || trimmed.startsWith('{');
      if (looksJson) {
        const res = parseSioyekJsonImport(trimmed);
        onImportResult(res);
        setStatusMessage(res.summary);
      } else {
        const paper = parseMarkdownOrTextPaper(trimmed, fname);
        const res: ParsedImportResult = {
          papers: [paper],
          portals: [],
          highlights: [],
          marks: [],
          summary: `Imported "${paper.title}" (${paper.blocks.length} structured blocks).`,
        };
        onImportResult(res);
        setStatusMessage(res.summary);
      }
      setRawInput('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to parse input.');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setFilenameHint(file.name);
    handleImportText(text, file.name);
    e.target.value = '';
  };

  const jsonBundle = exportSioyekBundleJson(state);
  const studyMarkdown = exportStudyNotesMarkdown(activePaper, state);

  const handleCopy = async (kind: 'json' | 'md', content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedKind(kind);
      setTimeout(() => setCopiedKind(null), 1800);
    } catch {
      // Clipboard fallback ignored in non-secure environments
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Import and Export Papers, Portals & Highlights"
    >
      <div
        className="w-full max-w-2xl rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--syk-paper)',
          borderColor: 'var(--syk-border-strong)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--syk-border)' }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('import')}
              className="rounded-md px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: tab === 'import' ? 'var(--syk-accent-soft)' : 'transparent',
                color: tab === 'import' ? 'var(--syk-accent)' : 'var(--syk-muted)',
              }}
            >
              Import Paper (.md / .txt / .json)
            </button>
            <button
              type="button"
              onClick={() => setTab('export')}
              className="rounded-md px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: tab === 'export' ? 'var(--syk-accent-soft)' : 'transparent',
                color: tab === 'export' ? 'var(--syk-accent)' : 'var(--syk-muted)',
              }}
            >
              Export Portals &amp; Notes
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Import/Export modal"
            style={{ color: 'var(--syk-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 text-xs">
          {tab === 'import' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p style={{ color: 'var(--syk-text-secondary)' }}>
                  Import a local <code>.md</code>, <code>.txt</code>, or Sioyek <code>.json</code> bundle into your library.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,.markdown,.txt,.json"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
                  style={{
                    borderColor: 'var(--syk-border-strong)',
                    backgroundColor: 'var(--syk-surface)',
                    color: 'var(--syk-text)',
                  }}
                >
                  <FileUp className="h-3.5 w-3.5" style={{ color: 'var(--syk-accent)' }} />
                  <span>Choose Local File</span>
                </button>
              </div>

              <textarea
                rows={8}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder={'# My Research Paper\nAuthors: Ada Lovelace\n\n## 1. Formulation\nTheorem 1: Every convergent sequence is bounded.\n\n$$||x_n - x|| < epsilon$$'}
                className="w-full rounded-lg border p-3 font-mono text-xs outline-none"
                style={{
                  backgroundColor: 'var(--syk-surface)',
                  borderColor: 'var(--syk-border)',
                  color: 'var(--syk-text)',
                }}
              />

              {errorMessage && (
                <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-400">
                  {errorMessage}
                </div>
              )}
              {statusMessage && (
                <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-emerald-400">
                  {statusMessage}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border px-3 py-1.5"
                  style={{ borderColor: 'var(--syk-border)', color: 'var(--syk-muted)' }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleImportText(rawInput, filenameHint)}
                  className="rounded-md px-3.5 py-1.5 font-semibold"
                  style={{
                    backgroundColor: 'var(--syk-accent)',
                    color: 'var(--syk-accent-ink)',
                  }}
                >
                  Import into Library
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className="rounded-lg border p-3"
                style={{ borderColor: 'var(--syk-border)', backgroundColor: 'var(--syk-surface)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">Study Dossier Markdown ({activePaper.shortTitle})</div>
                    <div className="text-[11px]" style={{ color: 'var(--syk-muted)' }}>
                      Portals, typed highlights (a–d), and Vim marks for the active paper.
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopy('md', studyMarkdown)}
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]"
                      style={{ borderColor: 'var(--syk-border-strong)' }}
                    >
                      {copiedKind === 'md' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerTextDownload(`${activePaper.id}-notes.md`, studyMarkdown, 'text/markdown')
                      }
                      className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--syk-accent)',
                        color: 'var(--syk-accent-ink)',
                      }}
                    >
                      <Download className="h-3 w-3" />
                      <span>Download .md</span>
                    </button>
                  </div>
                </div>
              </div>

              <div
                className="rounded-lg border p-3"
                style={{ borderColor: 'var(--syk-border)', backgroundColor: 'var(--syk-surface)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">Full Sioyek Workspace JSON Bundle</div>
                    <div className="text-[11px]" style={{ color: 'var(--syk-muted)' }}>
                      {state.papers.length} papers · {state.portals.length} portals · {state.highlights.length} highlights · {state.marks.length} marks
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopy('json', jsonBundle)}
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]"
                      style={{ borderColor: 'var(--syk-border-strong)' }}
                    >
                      {copiedKind === 'json' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerTextDownload('sioyek-workspace.json', jsonBundle, 'application/json')
                      }
                      className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--syk-accent)',
                        color: 'var(--syk-accent-ink)',
                      }}
                    >
                      <Download className="h-3 w-3" />
                      <span>Download .json</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
