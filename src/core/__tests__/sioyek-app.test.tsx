import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { NimiLocalAppTextTurnEvent } from '@nimiplatform/sdk/app';
import { App } from '@/App';
import { createSeedWorkspaceState } from '@/core/seed';
import { SIOYEK_STORAGE_KEY } from '@/core/storage';

describe('Sioyek UI Workstation, AI Apply-Portal Flow & Disconnect Retention', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('opens immediately without login, keeps model pill out of main chrome, and toggles paper invert with i', () => {
    const seed = createSeedWorkspaceState('dark');
    const { container } = render(<App initialState={seed} />);

    expect(screen.getByTestId('syk-portal-pane')).toBeInTheDocument();
    expect(screen.getByTestId('syk-portal-count')).toHaveTextContent(String(seed.portals.length));
    expect(screen.queryByTestId('syk-ai-drawer')).not.toBeInTheDocument();
    // Zero intrusion: no <nimi-model-pill> outside the on-demand AI Tutor drawer
    expect(container.querySelector('nimi-model-pill')).toBeNull();

    // Verify `i` toggles Dark <-> Light paper colorizer mode
    expect(document.documentElement.dataset.paperMode).toBe('dark');
    fireEvent.keyDown(window, { key: 'i' });
    expect(document.documentElement.dataset.paperMode).toBe('light');
    fireEvent.keyDown(window, { key: 'i' });
    expect(document.documentElement.dataset.paperMode).toBe('dark');
  });

  it('completes the full AI Tutor drawer apply-portal flow and increments syk-portal-count', async () => {
    const seed = createSeedWorkspaceState('dark');
    const initialPortalCount = seed.portals.length;

    const tutorJson = JSON.stringify({
      title: 'Leader Completeness via Quorum Overlap',
      intuition:
        'A newly elected leader must contain all committed entries because its vote quorum intersects every prior commit quorum and voters reject stale logs.',
      keyTakeaways: [
        'Quorum intersection guarantees at least one shared voter.',
        'Up-to-date log check prevents outdated candidates from winning.',
      ],
      suggestedPortal: {
        targetPaperId: 'paper-raft',
        targetBlockId: 'raft-app-a',
        label: 'Election Rule → Appendix A Proof Sketch',
        note: 'Keep the contradiction proof visible alongside §5.2.',
      },
      suggestedHighlight: {
        kind: 'b',
        quote: 'Eq. (1) forces Election Safety while Figure 1 illustrates the full term transition automaton.',
        note: 'Verify inductive step in Appendix A.',
      },
    });

    const controller = new AbortController();
    const mockRequireRuntime = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: controller.signal,
        client: {
          ai: {
            text: {
              streamTurn: vi.fn(async () => {
                async function* gen(): AsyncGenerator<NimiLocalAppTextTurnEvent> {
                  yield {
                    type: 'delta',
                    sequence: '1',
                    traceId: 'trace-sioyek-ui',
                    itemIndex: 0,
                    text: '```json\n' + tutorJson + '\n```',
                  };
                  yield {
                    type: 'completed',
                    sequence: '2',
                    traceId: 'trace-sioyek-ui',
                    finishReason: 'stop',
                  };
                }
                return Object.assign(gen(), { cancel: vi.fn(async () => undefined) });
              }),
            },
          },
        },
      },
    }));

    const { container } = render(
      <App initialState={seed} requireRuntimeFn={mockRequireRuntime as never} />,
    );

    // Open AI Tutor drawer
    fireEvent.click(screen.getByTestId('syk-open-ai-btn'));
    const drawer = screen.getByTestId('syk-ai-drawer');
    expect(drawer).toBeInTheDocument();

    // <nimi-model-pill slot-id="paper_tutor"> is mounted inside the drawer
    const pill = container.querySelector('nimi-model-pill');
    expect(pill).not.toBeNull();
    expect(pill?.getAttribute('slot-id')).toBe('paper_tutor');

    // Load sample question and generate
    fireEvent.click(screen.getByTestId('syk-ai-sample-btn'));
    const input = screen.getByTestId('syk-ai-input') as HTMLTextAreaElement;
    expect(input.value.length).toBeGreaterThan(20);

    fireEvent.click(screen.getByTestId('syk-ai-generate-btn'));

    // Wait for apply button and click 1-click Create Portal & Save Highlight
    const applyBtn = await screen.findByTestId('syk-ai-apply-btn');
    fireEvent.click(applyBtn);

    await waitFor(() => {
      expect(screen.getByTestId('syk-portal-count')).toHaveTextContent(
        String(initialPortalCount + 1),
      );
    });

    // Newly created portal appears in the Live Portal Pane & persists to localStorage
    expect(screen.getByTestId('syk-portal-pane')).toHaveTextContent(
      'Election Rule → Appendix A Proof Sketch',
    );
    const persisted = JSON.parse(window.localStorage.getItem(SIOYEK_STORAGE_KEY) ?? '{}');
    expect(persisted.portals).toHaveLength(initialPortalCount + 1);
    expect(persisted.highlights).toHaveLength(seed.highlights.length + 1);
  });

  it('displays syk-ai-error when submitting empty question in AI Tutor drawer', () => {
    const seed = createSeedWorkspaceState('dark');
    render(<App initialState={seed} />);
    fireEvent.click(screen.getByTestId('syk-open-ai-btn'));
    fireEvent.click(screen.getByTestId('syk-ai-generate-btn'));
    expect(screen.getByTestId('syk-ai-error')).toBeInTheDocument();
  });

  it('retains all local papers, portals, highlights, and marks on transient disconnect', async () => {
    // Mount a sibling <nimi-shell> matching index.html
    const shell = document.createElement('nimi-shell');
    shell.setAttribute('app-id', 'io.github.nimiplatform.sioyek');
    document.body.appendChild(shell);

    try {
      const seed = createSeedWorkspaceState('dark');
      render(<App initialState={seed} />);

      // Create a local portal via keyboard shortcut `p` -> submit form
      fireEvent.keyDown(window, { key: 'p' });
      const createBtn = screen.getByRole('button', { name: 'Create Portal' });
      fireEvent.click(createBtn);

      const expectedCount = seed.portals.length + 1;
      expect(screen.getByTestId('syk-portal-count')).toHaveTextContent(String(expectedCount));

      // Dispatch transient disconnect with retained: true
      shell.dispatchEvent(
        new CustomEvent('nimi:scope-change', {
          detail: { scope: null, retained: true, reason: 'transient-disconnect' },
        }),
      );

      // All local portals, highlights, papers, and marks remain intact
      expect(screen.getByTestId('syk-portal-count')).toHaveTextContent(String(expectedCount));
      const persisted = JSON.parse(window.localStorage.getItem(SIOYEK_STORAGE_KEY) ?? '{}');
      expect(persisted.papers).toHaveLength(seed.papers.length);
      expect(persisted.portals).toHaveLength(expectedCount);
      expect(persisted.highlights).toHaveLength(seed.highlights.length);
      expect(persisted.marks).toHaveLength(seed.marks.length);
    } finally {
      shell.remove();
    }
  });
});
