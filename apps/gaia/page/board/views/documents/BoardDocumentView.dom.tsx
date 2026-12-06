/**
 * The editor of a board document against a fake relay and fake controls: the constitution and a copy change only in edit mode, each save
 * one edit of the draft, with the pipeline agent beside them; forge's default and a document from view mode are read only; the notice,
 * the comparison, "Copy and change" and an earlier version each lead where the specification says.
 */
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';
import { createElement } from 'react';

import type { BoardRoute }                                   from '../../../shared/BoardRouter.ts';
import { BoardDocumentRoute, type BoardDocumentRouteTarget } from '../../shared/routing/BoardDocumentRoute.ts';
import { fakeBoardArtifactsClient }                          from '../../testing/BoardArtifactsFixture.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION }  from '../../testing/FakeControls.ts';
import { onAddressedBoard }                                  from '../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineDraftReadingOf }      from '../../testing/PipelineFixture.ts';
import { BoardDocumentReaderContext, BoardDocumentView }     from './BoardDocumentView.tsx';
import { DocumentDraftReaderContext }                        from './DocumentAgentPanel.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const BOARD = pipelineBoardStateOf('view-mode-with-draft');

/** The draft's revision the board names, which every edit carries. */
const DRAFT_REVISION = BOARD.pipeline.record.draft.readingVerdict === 'readable' ? BOARD.pipeline.record.draft.draft.revision : 0;

function routeOf(changes: Partial<BoardDocumentRouteTarget>): BoardRoute {
  return BoardDocumentRoute.editorRouteOf({
    document: { kind: 'constitution' }, mode: 'edit', origin: { kind: 'board-artifacts' }, comparesTheDefaults: false, earlierCommit: null, ...changes,
  });
}

/** Lets the relay's reads, which answer at once, reach the page. */
async function readsSettled(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function renderAt(route: BoardRoute) {
  const controls = fakeControls();
  const client = fakeBoardArtifactsClient();
  const view = onAddressedBoard(route, (shown) => createElement(BoardDocumentView, { board: BOARD, route: shown, followTranscript: () => ({ close: () => undefined }) }));
  const draftReader = () => ({ readDraft: () => Promise.resolve({ verdict: 'read' as const, reading: pipelineDraftReadingOf(BOARD) }) });
  controls.render(createElement(BoardDocumentReaderContext, { value: () => client }, createElement(DocumentDraftReaderContext, { value: draftReader }, view)));
  await readsSettled();
  return controls;
}

function hashOf(route: BoardRoute): string {
  return `#forge/example-tracker/${route.tab}/${route.item ?? ''}`;
}

describe('the constitution in edit mode', () => {
  test('opens by its path and version with the pipeline agent beside it, and Done leads back to the Board artifacts panel', async () => {
    await renderAt(routeOf({}));
    const head = screen.getByRole('banner');
    expect(within(head).getByText('forge/constitution.md')).toBeDefined();
    expect(within(head).getByRole('button', { name: 'Earlier versions of forge/constitution.md' }).textContent).toBe('9b3e');
    expect(within(head).queryByText('Read only')).toBeNull();
    expect(screen.getByRole('complementary', { name: 'Pipeline agent' })).toBeDefined();
    expect([...screen.getByRole('navigation', { name: 'Breadcrumb' }).querySelectorAll('a')].map((link) => link.textContent)).toEqual(['Pipeline', 'Board artifacts']);
    await clickSettled(screen.getByRole('button', { name: 'Done' }));
    expect(window.location.hash).toBe(hashOf({ tab: 'pipeline', item: 'edit/board-artifacts' }));
  });

  test('a save in Code sends the whole text as one edit of the draft', async () => {
    const controls = await renderAt(routeOf({}));
    await clickSettled(screen.getByRole('button', { name: 'Code' }));
    const textarea = screen.getByRole('textbox', { name: 'forge/constitution.md markdown' });
    await act(async () => {
      fireEvent.change(textarea, { target: { value: '# Changed\n' } });
      fireEvent.blur(textarea);
      await Promise.resolve();
    });
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION,
      kind:     'pipeline-edit',
      revision: DRAFT_REVISION,
      edits:    [{ kind: 'write-board-document', document: { kind: 'constitution' }, markdown: '# Changed\n' }],
    }]);
  });

  test('an earlier version opens read only under its strip, with no agent, and leads back to the current version', async () => {
    await renderAt(routeOf({}));
    await clickSettled(screen.getByRole('button', { name: 'Earlier versions of forge/constitution.md' }));
    await readsSettled();
    const items = within(screen.getByRole('dialog', { name: 'Earlier versions of forge/constitution.md' })).getAllByRole('button');
    expect(items.map((item) => item.textContent)).toEqual(['9b3e · applied 2026-11-12 08:30', 'a71f · applied 2026-11-03 09:00']);
    await clickSettled(items[1] as HTMLElement);
    const earlierRoute = routeOf({ earlierCommit: '1a2b3c4d' });
    expect(window.location.hash).toBe(hashOf(earlierRoute));
    cleanup();
    await renderAt(earlierRoute);
    await readsSettled();
    expect(screen.getByRole('status').textContent).toContain('Version a71f of forge/constitution.md. Read only.');
    expect(screen.getByText('Read only')).toBeDefined();
    expect(screen.queryByRole('complementary', { name: 'Pipeline agent' })).toBeNull();
    await clickSettled(screen.getByRole('button', { name: 'Back to the current version' }));
    expect(window.location.hash).toBe(hashOf(routeOf({})));
  });
});

describe('a step\'s instructions', () => {
  const COPY = routeOf({ document: { kind: 'instructions-copy', agentStep: 'builder' }, origin: { kind: 'step', stepKey: 'builder' } });

  test('a copy whose default changed says so, and "See what changed" opens forge\'s default against the one it was copied from', async () => {
    await renderAt(COPY);
    expect(screen.getByText('Your copy')).toBeDefined();
    expect(screen.getByText('forge/agents/builder.md')).toBeDefined();
    expect(screen.getByText('Forge\'s default changed since you copied it.')).toBeDefined();
    expect([...screen.getByRole('navigation', { name: 'Breadcrumb' }).querySelectorAll('a')].map((link) => link.textContent)).toEqual(['Pipeline', 'Builder']);
    await clickSettled(screen.getByRole('button', { name: 'See what changed' }));
    const comparisonRoute = routeOf({ document: { kind: 'forge-default', agentStep: 'builder' }, origin: { kind: 'step', stepKey: 'builder' }, comparesTheDefaults: true });
    expect(window.location.hash).toBe(hashOf(comparisonRoute));
    cleanup();
    await renderAt(comparisonRoute);
    expect(screen.getByText('.forge/agents/builder.md')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Changes since a71f' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('status').map((notice) => notice.textContent)).toContain('Forge\'s default changed since you copied it. +1, ~1');
    expect(screen.queryByRole('complementary', { name: 'Pipeline agent' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Back to forge\'s default' })).toBeNull();
    await clickSettled(screen.getByRole('button', { name: 'Back to your copy' }));
    expect(window.location.hash).toBe(hashOf(COPY));
  });

  test('"Back to forge\'s default" takes the copy out of the draft and returns to the step\'s dialog', async () => {
    const controls = await renderAt(COPY);
    await clickSettled(screen.getByRole('button', { name: 'Back to forge\'s default' }));
    await readsSettled();
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: DRAFT_REVISION, edits: [{ kind: 'return-instructions-to-default', agentStep: 'builder' }],
    }]);
    expect(window.location.hash).toBe(hashOf({ tab: 'pipeline', item: 'edit/step/builder' }));
  });

  test('forge\'s default is read only, and "Copy and change" makes the copy in the draft and opens it', async () => {
    const controls = await renderAt(routeOf({ document: { kind: 'forge-default', agentStep: 'plan' }, origin: { kind: 'step', stepKey: 'plan' } }));
    expect(screen.getByText('.forge/agents/planner.md')).toBeDefined();
    expect(screen.getByText('Read only')).toBeDefined();
    expect(screen.queryByRole('complementary', { name: 'Pipeline agent' })).toBeNull();
    await clickSettled(screen.getByRole('button', { name: 'Copy and change' }));
    await readsSettled();
    expect(controls.sent.map((command) => ('edits' in command ? command.edits : null))).toEqual([[{ kind: 'copy-instructions', agentStep: 'plan' }]]);
    expect(window.location.hash).toBe(hashOf(routeOf({ document: { kind: 'instructions-copy', agentStep: 'plan' }, origin: { kind: 'step', stepKey: 'plan' } })));
  });

  test('a hook\'s own instructions are named by the hook, in view mode read only with no agent', async () => {
    await renderAt(routeOf({ document: { kind: 'hook-instructions', hookId: 'hook-2' }, mode: 'view' }));
    expect(screen.getByText('Architecture check instructions')).toBeDefined();
    expect(screen.getByText('This board\'s')).toBeDefined();
    expect(screen.getByText('Read only')).toBeDefined();
    expect(screen.queryByRole('complementary', { name: 'Pipeline agent' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    await clickSettled(screen.getByRole('button', { name: 'Back' }));
    expect(window.location.hash).toBe(hashOf({ tab: 'pipeline', item: 'board-artifacts' }));
  });

  test('a hook with no instructions yet opens empty in edit mode to be written', async () => {
    await renderAt(routeOf({ document: { kind: 'hook-instructions', hookId: 'hook-4' } }));
    expect(screen.getByText('Changelog note instructions')).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Earlier versions/u })).toBeNull();
    expect(screen.getByRole('complementary', { name: 'Pipeline agent' })).toBeDefined();
  });
});
