import { useEffect, useRef, useState } from 'react';
import { Search, Terminal, X } from 'lucide-react';
import { filterCommandSuggestions, parseSioyekCommand, type ParsedCommand } from '@/core/commands';
import { searchBlocksRegex } from '@/core/portals';
import type { SioyekPaper } from '@/core/types';

export type CommandBarMode = 'command' | 'search' | null;

export interface CommandBarProps {
  readonly mode: CommandBarMode;
  readonly papers: readonly SioyekPaper[];
  readonly activePaperId: string;
  readonly onClose: () => void;
  readonly onExecuteCommand: (command: ParsedCommand) => string | null;
  readonly onJumpToBlock: (paperId: string, blockId: string) => void;
}

export function CommandBar({
  mode,
  papers,
  activePaperId,
  onClose,
  onExecuteCommand,
  onJumpToBlock,
}: CommandBarProps) {
  const [query, setQuery] = useState('');
  const [searchAllPapers, setSearchAllPapers] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mode) {
      setQuery(mode === 'command' ? ':' : '');
      setFeedback(null);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [mode]);

  if (!mode) return null;

  const isSearch = mode === 'search' || query.startsWith('/');
  const searchPattern = query.startsWith('/') ? query.slice(1) : query;
  const searchResult = isSearch
    ? searchBlocksRegex(papers, searchPattern, searchAllPapers ? 'all' : activePaperId)
    : null;
  const suggestions = !isSearch ? filterCommandSuggestions(query) : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSearch) {
      const firstHit = searchResult?.hits[0];
      if (firstHit) {
        onJumpToBlock(firstHit.paperId, firstHit.blockId);
        onClose();
      } else {
        setFeedback('No matching blocks found.');
      }
      return;
    }

    const parsed = parseSioyekCommand(query);
    if (parsed.type === 'search') {
      const res = searchBlocksRegex(papers, parsed.pattern, 'all');
      if (res.hits[0]) {
        onJumpToBlock(res.hits[0].paperId, res.hits[0].blockId);
        onClose();
      } else {
        setFeedback(`No matches for /${parsed.pattern}/`);
      }
      return;
    }

    const message = onExecuteCommand(parsed);
    if (message) {
      setFeedback(message);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t shadow-2xl"
      style={{
        backgroundColor: 'var(--syk-rail)',
        borderColor: 'var(--syk-accent)',
      }}
      role="dialog"
      aria-label={isSearch ? 'Regex Search' : 'Sioyek Command Palette'}
    >
      <div className="mx-auto max-w-3xl p-3">
        {/* Suggestions or Live Regex Search Hits */}
        <div className="mb-2 max-h-56 overflow-y-auto space-y-1">
          {isSearch && searchResult ? (
            <>
              <div className="flex items-center justify-between px-1 pb-1 text-[11px]" style={{ color: 'var(--syk-muted)' }}>
                <span>
                  {searchResult.regexError
                    ? `Literal fallback (regex: ${searchResult.regexError})`
                    : `${searchResult.hits.length} regex match(es)`}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchAllPapers((v) => !v)}
                  className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                  style={{ backgroundColor: 'var(--syk-surface-subtle)', color: 'var(--syk-text-secondary)' }}
                >
                  Scope: {searchAllPapers ? 'All Library' : 'Active Paper'}
                </button>
              </div>
              {searchResult.hits.slice(0, 10).map((hit) => (
                <button
                  key={`${hit.paperId}-${hit.blockId}`}
                  type="button"
                  onClick={() => {
                    onJumpToBlock(hit.paperId, hit.blockId);
                    onClose();
                  }}
                  className="flex w-full flex-col rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors hover:opacity-95"
                  style={{
                    borderColor: 'var(--syk-border)',
                    backgroundColor: 'var(--syk-surface)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="font-semibold" style={{ color: 'var(--syk-accent)' }}>
                      {hit.paperTitle} · {hit.label ?? hit.heading ?? hit.blockId}
                    </span>
                    <span className="font-mono" style={{ color: 'var(--syk-muted)' }}>
                      p.{hit.page} ({hit.matchCount})
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--syk-text-secondary)' }}>
                    {hit.excerpt}
                  </p>
                </button>
              ))}
            </>
          ) : (
            suggestions.slice(0, 6).map((item) => (
              <button
                key={item.command}
                type="button"
                onClick={() => {
                  setQuery(item.command);
                  inputRef.current?.focus();
                }}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:opacity-95"
                style={{ backgroundColor: 'var(--syk-surface)' }}
              >
                <span className="font-mono font-semibold" style={{ color: 'var(--syk-accent)' }}>
                  {item.command}
                </span>
                <span className="flex-1 truncate text-[11px]" style={{ color: 'var(--syk-text-secondary)' }}>
                  {item.description}
                </span>
                {item.shortcut && (
                  <kbd
                    className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                    style={{ backgroundColor: 'var(--syk-surface-subtle)', color: 'var(--syk-muted)' }}
                  >
                    {item.shortcut}
                  </kbd>
                )}
              </button>
            ))
          )}
        </div>

        {/* Input Row */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div
            className="flex flex-1 items-center gap-2 rounded-lg border px-3 py-2"
            style={{
              backgroundColor: 'var(--syk-paper)',
              borderColor: 'var(--syk-border-strong)',
            }}
          >
            {isSearch ? (
              <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--syk-accent)' }} />
            ) : (
              <Terminal className="h-4 w-4 shrink-0" style={{ color: 'var(--syk-accent)' }} />
            )}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setFeedback(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  onClose();
                }
              }}
              placeholder={
                isSearch
                  ? 'Regex pattern (e.g. quorum|RoPE|Pr\\^\\(1/3\\))…'
                  : ':portal, :goto Eq. (1), :mark r, :highlight b, :theme sepia, :tutor'
              }
              className="w-full bg-transparent font-mono text-xs outline-none"
              style={{ color: 'var(--syk-text)' }}
            />
          </div>

          <button
            type="submit"
            className="rounded-lg px-3.5 py-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--syk-accent)',
              color: 'var(--syk-accent-ink)',
            }}
          >
            Run
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close command bar"
            className="flex h-8 w-8 items-center justify-center rounded-lg border"
            style={{ borderColor: 'var(--syk-border)', color: 'var(--syk-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </form>

        {feedback && (
          <div className="mt-1.5 px-1 text-[11px]" style={{ color: 'var(--syk-accent)' }}>
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
}
