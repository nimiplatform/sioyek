import type { HighlightKind, PaperColorMode } from './types';

export type ParsedCommand =
  | { readonly type: 'portal'; readonly targetQuery?: string }
  | { readonly type: 'mark'; readonly symbol: string }
  | { readonly type: 'goto'; readonly query: string }
  | { readonly type: 'highlight'; readonly kind: HighlightKind; readonly note?: string }
  | { readonly type: 'theme'; readonly mode: PaperColorMode }
  | { readonly type: 'invert' }
  | { readonly type: 'search'; readonly pattern: string }
  | { readonly type: 'open'; readonly query: string }
  | { readonly type: 'lock-portal' }
  | { readonly type: 'tutor' }
  | { readonly type: 'export' }
  | { readonly type: 'help' }
  | { readonly type: 'unknown'; readonly raw: string };

export interface CommandPaletteItem {
  readonly command: string;
  readonly shortcut?: string;
  readonly description: string;
}

export const COMMAND_PALETTE_CATALOG: readonly CommandPaletteItem[] = [
  { command: ':portal', shortcut: 'p', description: 'Create a live Portal from the focused block (or :portal <target>)' },
  { command: ':goto ', shortcut: 'g', description: 'Smart Jump to theorem, equation, figure, or mark (e.g. :goto Eq. (1))' },
  { command: ':mark ', shortcut: 'm', description: 'Drop a local (a-z) or global (A-Z) mark (e.g. :mark r)' },
  { command: ':highlight a', shortcut: 'h', description: 'Add typed highlight: a=Definition, b=Theorem, c=Claim, d=Question' },
  { command: ':search ', shortcut: '/', description: 'Regex search across the active paper or library' },
  { command: ':invert', shortcut: 'i', description: 'Toggle Dark / Light paper colorizer invert' },
  { command: ':theme sepia', description: 'Switch paper colorizer mode (dark | sepia | light)' },
  { command: ':lock', description: 'Lock or unlock Live Portal auto-teleport' },
  { command: ':open ', description: 'Switch active paper by title substring' },
  { command: ':tutor', description: 'Open the on-demand AI Paper & Equation Tutor drawer' },
  { command: ':export', description: 'Open Import / Export paper & study notes modal' },
];

const VALID_HIGHLIGHT_KINDS = new Set<HighlightKind>(['a', 'b', 'c', 'd']);
const VALID_COLOR_MODES = new Set<PaperColorMode>(['dark', 'sepia', 'light']);

/**
 * Parses Sioyek command bar (`:` or `/`) input into structured actions.
 */
export function parseSioyekCommand(input: string): ParsedCommand {
  const trimmed = input.trim();
  if (!trimmed) {
    return { type: 'help' };
  }

  if (trimmed.startsWith('/')) {
    return { type: 'search', pattern: trimmed.slice(1).trim() };
  }

  const normalized = trimmed.startsWith(':') ? trimmed.slice(1).trim() : trimmed;
  if (!normalized) return { type: 'help' };

  const spaceIdx = normalized.indexOf(' ');
  const verb = (spaceIdx === -1 ? normalized : normalized.slice(0, spaceIdx)).toLowerCase();
  const arg = spaceIdx === -1 ? '' : normalized.slice(spaceIdx + 1).trim();

  if (verb === 'p' || verb === 'portal' || verb === 'link') {
    return arg ? { type: 'portal', targetQuery: arg } : { type: 'portal' };
  }

  if (verb === 'm' || verb === 'mark') {
    const symbol = arg.slice(0, 1);
    if (/^[a-zA-Z0-9]$/.test(symbol)) {
      return { type: 'mark', symbol };
    }
    return { type: 'unknown', raw: trimmed };
  }

  if (verb === 'g' || verb === 'goto' || verb === 'jump' || verb === 'sj') {
    return arg ? { type: 'goto', query: arg } : { type: 'unknown', raw: trimmed };
  }

  if (verb === 'h' || verb === 'hl' || verb === 'highlight') {
    const parts = arg.split(/\s+/);
    const maybeKind = (parts[0] ?? 'a').toLowerCase() as HighlightKind;
    if (VALID_HIGHLIGHT_KINDS.has(maybeKind)) {
      const note = parts.slice(1).join(' ').trim();
      return note
        ? { type: 'highlight', kind: maybeKind, note }
        : { type: 'highlight', kind: maybeKind };
    }
    return { type: 'highlight', kind: 'a', note: arg || undefined };
  }

  if (verb === 'i' || verb === 'invert' || verb === 'toggle_dark_mode') {
    return { type: 'invert' };
  }

  if (verb === 'theme' || verb === 'color' || verb === 'paper') {
    const mode = arg.toLowerCase() as PaperColorMode;
    if (VALID_COLOR_MODES.has(mode)) {
      return { type: 'theme', mode };
    }
    return { type: 'unknown', raw: trimmed };
  }

  if (verb === 's' || verb === 'search' || verb === 'find') {
    return { type: 'search', pattern: arg };
  }

  if (verb === 'o' || verb === 'open' || verb === 'paper_open') {
    return arg ? { type: 'open', query: arg } : { type: 'unknown', raw: trimmed };
  }

  if (verb === 'lock' || verb === 'toggle_portal_lock') {
    return { type: 'lock-portal' };
  }

  if (verb === 'tutor' || verb === 'ai' || verb === 'explain') {
    return { type: 'tutor' };
  }

  if (verb === 'export' || verb === 'import' || verb === 'io') {
    return { type: 'export' };
  }

  if (verb === 'help' || verb === '?') {
    return { type: 'help' };
  }

  return { type: 'unknown', raw: trimmed };
}

export function filterCommandSuggestions(input: string): readonly CommandPaletteItem[] {
  const q = input.trim().toLowerCase().replace(/^:/, '');
  if (!q) return COMMAND_PALETTE_CATALOG;
  return COMMAND_PALETTE_CATALOG.filter(
    (item) =>
      item.command.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q),
  );
}
