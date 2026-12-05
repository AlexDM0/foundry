/**
 * The pipeline agent beside a board document against fake relays: started under "Ask first" or "Auto-apply", messaged, a selection sent as
 * a comment, comments with their states, a proposed edit applied or discarded, an applied one, none beside forge's default, and the
 * setup's constitution before and after its first draft.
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
import { createElement, useState, type ReactElement } from 'react';

import type { BoardArtifactsReadingDocument }                                   from '../../../@types/board/BoardArtifactsDocuments.ts';
import type { BoardDocument }                                                   from '../../../@types/board/BoardDocument.ts';
import type { BoardArtifactAgentDocument, BoardPipelineDraftReadingDocument }   from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardRoute }                                                      from '../../../shared/BoardRouter.ts';
import { BoardDocumentRoute, type BoardDocumentRouteTarget }                    from '../../shared/routing/BoardDocumentRoute.ts';
import { CONSTITUTION_TEXT, EXAMPLE_BOARD_ARTIFACTS, fakeBoardArtifactsClient } from '../../testing/BoardArtifactsFixture.ts';
import { exampleAgentJob }                                                      from '../../testing/BoardStateFixture.ts';
import {
  clickSettled,
  fakeControls,
  fakeTranscripts,
  SENT_COMMAND_VERSION
} from '../../testing/FakeControls.ts';
import { onAddressedBoard, onBoard }                                              from '../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineDraftReadingOf }                           from '../../testing/PipelineFixture.ts';
import { exampleTranscriptEntry }                                                 from '../../testing/TranscriptEntryFixture.ts';
import { BoardDocumentReaderContext, BoardDocumentView, SetupConstitutionEditor } from './BoardDocumentView.tsx';
import { DocumentDraftReaderContext, type DocumentDraftReader }                   from './DocumentAgentPanel.tsx';
import type { DocumentSelection }                                                 from './DocumentAgentPanelModel.ts';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const AGENT_JOB_ID = 'J9';

const BASE_BOARD = pipelineBoardStateOf('view-mode-with-draft');

const BOARD: BoardDocument = { ...BASE_BOARD, jobs: [exampleAgentJob({ id: AGENT_JOB_ID, kind: 'pipeline-agent', role: 'pipeline-agent' })] };

const PROPOSED_TEXT = CONSTITUTION_TEXT.markdown.replace('- Use TypeScript in strict mode.', '- Use TypeScript in its strictest mode.');

function routeOf(changes: Partial<BoardDocumentRouteTarget>): BoardRoute {
  return BoardDocumentRoute.editorRouteOf({
    document: { kind: 'constitution' }, mode: 'edit', origin: { kind: 'board-artifacts' }, comparesTheDefaults: false, earlierCommit: null, ...changes,
  });
}

function agentBeside(changes: Partial<BoardArtifactAgentDocument> = {}): BoardArtifactAgentDocument {
  return {
    jobId: AGENT_JOB_ID, artifact: { kind: 'constitution' }, writes: 'ask-first', proposedEdit: null, ...changes,
  };
}

function draftWith(agent: BoardArtifactAgentDocument | null): BoardPipelineDraftReadingDocument {
  const reading = pipelineDraftReadingOf(BOARD);
  return reading.readingVerdict === 'readable' ? { ...reading, draft: { ...reading.draft, artifactAgent: agent } } : reading;
}

type SelectionTaker = (selection: DocumentSelection) => void;

function artifactsWithDraftText(text: typeof CONSTITUTION_TEXT): BoardArtifactsReadingDocument {
  const constitution = { ...EXAMPLE_BOARD_ARTIFACTS.constitution, inDraft: { change: 'write' as const, text } };
  return { readingVerdict: 'readable', artifacts: { ...EXAMPLE_BOARD_ARTIFACTS, constitution } };
}

async function readsSettled(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
  });
}

interface Rendered {
  readonly controls:    ReturnType<typeof fakeControls>;
  readonly transcripts: ReturnType<typeof fakeTranscripts>;
}

type DraftRead = Awaited<ReturnType<ReturnType<DocumentDraftReader>['readDraft']>>;

async function renderWithRelays(element: ReactElement, draftRead: DraftRead, artifacts?: BoardArtifactsReadingDocument): Promise<ReturnType<typeof fakeControls>> {
  const controls = fakeControls();
  const client = fakeBoardArtifactsClient(artifacts);
  const draftReader = () => ({ readDraft: () => Promise.resolve(draftRead) });
  controls.render(createElement(BoardDocumentReaderContext, { value: () => client }, createElement(DocumentDraftReaderContext, { value: draftReader }, element)));
  await readsSettled();
  return controls;
}

function draftReadWith(agent: BoardArtifactAgentDocument | null): DraftRead {
  return { verdict: 'read', reading: draftWith(agent) };
}

async function renderEditor(agent: BoardArtifactAgentDocument | null | DraftRead, route: BoardRoute = routeOf({})): Promise<Rendered> {
  const transcripts = fakeTranscripts();
  const view = onAddressedBoard(route, (shown) => createElement(BoardDocumentView, { board: BOARD, route: shown, followTranscript: transcripts.follow }));
  const draftRead = agent !== null && 'verdict' in agent ? agent : draftReadWith(agent);
  return { controls: await renderWithRelays(view, draftRead), transcripts };
}

function panel(): HTMLElement {
  return screen.getByRole('complementary', { name: 'Pipeline agent' });
}

describe('the pipeline agent not started', () => {
  test('says so, takes no message, and starts beside the document under "Ask first"', async () => {
    const { controls } = await renderEditor(null);
    expect(within(panel()).getByText('Not started')).toBeDefined();
    expect(within(panel()).getByRole('textbox', { name: 'Message the pipeline agent' }).getAttribute('placeholder')).toBe('Message, or select text to comment');
    await clickSettled(within(panel()).getByRole('button', { name: 'Start the pipeline agent' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-document-agent-start', artifact: { kind: 'constitution' }, writes: 'ask-first'
    }]);
  });

  test('starts under "Auto-apply" once chosen', async () => {
    const { controls } = await renderEditor(null);
    await clickSettled(within(panel()).getByRole('button', { name: 'Auto-apply' }));
    await clickSettled(within(panel()).getByRole('button', { name: 'Start the pipeline agent' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-document-agent-start', artifact: { kind: 'constitution' }, writes: 'auto-apply'
    }]);
  });

  test('starts beside a copy of instructions too', async () => {
    const { controls } = await renderEditor(null, routeOf({ document: { kind: 'instructions-copy', agentStep: 'builder' }, origin: { kind: 'step', stepKey: 'builder' } }));
    await clickSettled(within(panel()).getByRole('button', { name: 'Start the pipeline agent' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-document-agent-start', artifact: { kind: 'instructions-copy', agentStep: 'builder' }, writes: 'ask-first'
    }]);
  });

  test('stands beside no forge\'s default', async () => {
    await renderEditor(null, routeOf({ document: { kind: 'forge-default', agentStep: 'plan' }, origin: { kind: 'step', stepKey: 'plan' } }));
    expect(within(screen.getByRole('banner')).getByText('Forge\'s default')).toBeDefined();
    expect(screen.queryByRole('complementary', { name: 'Pipeline agent' })).toBeNull();
  });

  test('with a draft Gaia cannot read, says so and offers no start', async () => {
    await renderEditor({ verdict: 'refused', refusal: 'The draft is unreadable.' });
    expect(within(panel()).getByText('The draft is unreadable.')).toBeDefined();
    expect(within(panel()).queryByRole('button', { name: 'Start the pipeline agent' })).toBeNull();
  });

  test('beside another document of the draft, says so and offers no start here', async () => {
    await renderEditor(agentBeside({ artifact: { kind: 'hook-instructions', hookId: 'hook-1' } }));
    expect(within(panel()).getByText('The pipeline agent works beside another document of the draft. It starts here once it ends there.')).toBeDefined();
    expect(within(panel()).queryByRole('button', { name: 'Start the pipeline agent' })).toBeNull();
  });
});

describe('under "Ask first"', () => {
  test('a proposed edit shows its lines with Discard and Apply, and the head says the proposal is ready', async () => {
    const { controls } = await renderEditor(agentBeside({ proposedEdit: { markdown: PROPOSED_TEXT, at: '2026-11-12T10:00:00Z' } }));
    expect(within(panel()).getByText('Proposal ready')).toBeDefined();
    const edit = within(panel()).getByRole('region', { name: 'Proposed edit' });
    expect(within(edit).getByText('- Use TypeScript in strict mode.').tagName).toBe('DEL');
    expect(within(edit).getByText('- Use TypeScript in its strictest mode.')).toBeDefined();
    expect(within(edit).getByText('line 4')).toBeDefined();
    await clickSettled(within(edit).getByRole('button', { name: 'Apply' }));
    await clickSettled(within(edit).getByRole('button', { name: 'Discard' }));
    expect(controls.sent).toEqual([
      { ...SENT_COMMAND_VERSION, kind: 'pipeline-document-agent-proposal', move: 'apply' },
      { ...SENT_COMMAND_VERSION, kind: 'pipeline-document-agent-proposal', move: 'discard' },
    ]);
  });

  test('switching to "Auto-apply" tells forge', async () => {
    const { controls } = await renderEditor(agentBeside());
    await clickSettled(within(panel()).getByRole('button', { name: 'Auto-apply' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-document-agent-writes', writes: 'auto-apply' }]);
  });
});

describe('under "Auto-apply"', () => {
  test('the agent\'s write shows as an applied edit once the document is read again', async () => {
    const controls = fakeControls();
    let text = CONSTITUTION_TEXT;
    const client = {
      ...fakeBoardArtifactsClient(),
      readArtifacts: () => Promise.resolve({ verdict: 'read' as const, reading: artifactsWithDraftText(text) }),
    };
    const draftReader = () => ({ readDraft: () => Promise.resolve({ verdict: 'read' as const, reading: draftWith(agentBeside({ writes: 'auto-apply' })) }) });
    const shown: { setBoard: (board: BoardDocument) => void } = { setBoard: () => undefined };
    const followTranscript = fakeTranscripts().follow;

    function Harness() {
      const [board, setBoard] = useState(BOARD);
      shown.setBoard = setBoard;
      return onAddressedBoard(routeOf({}), (route) => createElement(BoardDocumentView, { board, route, followTranscript }));
    }
    controls.render(createElement(BoardDocumentReaderContext, { value: () => client }, createElement(DocumentDraftReaderContext, { value: draftReader }, createElement(Harness))));
    await readsSettled();
    expect((within(panel()).getByRole('button', { name: 'Auto-apply' })).getAttribute('aria-pressed')).toBe('true');
    expect(within(panel()).queryByRole('region', { name: 'Applied edit' })).toBeNull();
    text = { markdown: PROPOSED_TEXT, contentHash: 'c0de0000' };
    const standing = BOARD.pipeline.record.draft;
    const nextStanding = standing.readingVerdict === 'readable' ? { ...standing, draft: { ...standing.draft, revision: standing.draft.revision + 1 } } : standing;
    const revised = { ...BOARD, pipeline: { ...BOARD.pipeline, record: { ...BOARD.pipeline.record, draft: nextStanding } } };
    act(() => shown.setBoard(revised));
    await readsSettled();
    const edit = within(panel()).getByRole('region', { name: 'Applied edit' });
    expect(within(edit).getByText('- Use TypeScript in its strictest mode.')).toBeDefined();
    expect(within(edit).queryByRole('button', { name: 'Apply' })).toBeNull();
  });
});

describe('the conversation', () => {
  test('a message goes to the agent beside the document', async () => {
    const { controls } = await renderEditor(agentBeside());
    fireEvent.change(within(panel()).getByRole('textbox', { name: 'Message the pipeline agent' }), { target: { value: 'Add a rule on commits.' } });
    await clickSettled(within(panel()).getByRole('button', { name: 'Send' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-document-agent-message', text: 'Add a rule on commits.' }]);
  });

  test('a comment shows as its anchor with its state, and as its chip after the text it quotes', async () => {
    const { transcripts } = await renderEditor(agentBeside());
    transcripts.feed(AGENT_JOB_ID, [
      exampleTranscriptEntry({
        cursor: '1.1', role: 'user', clientAct: 'chat', sentBy: 'user', text: 'Comment on line 5: "Name every identifier in full words."\n\nAlso for files.'
      }),
    ]);
    await readsSettled();
    expect(within(panel()).getByRole('button', { name: 'C1 · line 5' })).toBeDefined();
    expect(within(panel()).getByText('waiting')).toBeDefined();
    expect(within(panel()).getByText('Also for files.')).toBeDefined();
    expect(screen.getByRole('main').textContent).toContain('C1 · waiting');
    transcripts.feed(AGENT_JOB_ID, [
      exampleTranscriptEntry({ cursor: '1.2', role: 'assistant', text: 'Adding file names to the rule.' }),
      exampleTranscriptEntry({ cursor: '1.3', role: 'turn-end', text: '' }),
    ]);
    await readsSettled();
    expect(within(panel()).getByText('applied')).toBeDefined();
    expect(within(panel()).getByText('Adding file names to the rule.')).toBeDefined();
  });

  test('text selected in the document becomes the composer\'s chip, and the message is sent as a comment on its line', async () => {
    const { controls } = await renderEditor(agentBeside());
    const quoted = screen.getByText('Put each spec beside its module.', { exact: false });
    const range = document.createRange();
    range.selectNodeContents(quoted);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    fireEvent.mouseUp(screen.getByRole('main'));
    expect(within(panel()).getByText('About line 8')).toBeDefined();
    fireEvent.change(within(panel()).getByRole('textbox', { name: 'Message the pipeline agent' }), { target: { value: 'Name the folder too.' } });
    await clickSettled(within(panel()).getByRole('button', { name: 'Send' }));
    const comment = 'Comment on line 8: "Put each spec beside its module."\n\nName the folder too.';
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-document-agent-message', text: comment }]);
  });
});

describe('the setup\'s constitution', () => {
  const setupBoard = pipelineBoardStateOf('A3b');

  const setupAgentJobId = setupBoard.pipeline.setup?.record.agentJobId ?? 'no setup agent';

  async function renderSetupEditor(agentWrites: boolean, artifacts: BoardArtifactsReadingDocument, onSelectText: SelectionTaker = () => undefined) {
    const transcripts = fakeTranscripts();
    const editor = createElement(SetupConstitutionEditor, {
      board: setupBoard, agentWrites, onSelectText, followTranscript: transcripts.follow,
    });
    await renderWithRelays(onBoard(editor), draftReadWith(null), artifacts);
    return transcripts;
  }

  const absentConstitution = { path: 'forge/constitution.md', onMainLine: null, inDraft: null };

  const NO_CONSTITUTION: BoardArtifactsReadingDocument = { readingVerdict: 'readable', artifacts: { ...EXAMPLE_BOARD_ARTIFACTS, constitution: absentConstitution } };

  const DRAFTED: BoardArtifactsReadingDocument = {
    readingVerdict: 'readable',
    artifacts:      { ...EXAMPLE_BOARD_ARTIFACTS, constitution: { path: 'forge/constitution.md', onMainLine: null, inDraft: { change: 'write', text: CONSTITUTION_TEXT } } },
  };

  test('before its first draft, the bar says "Drafting", the view switch is disabled and the editor says the agent writes it', async () => {
    await renderSetupEditor(true, NO_CONSTITUTION);
    const head = screen.getByRole('banner');
    expect(within(head).getByText('forge/constitution.md')).toBeDefined();
    expect(within(head).getByText('Drafting')).toBeDefined();
    expect((within(head).getByRole('button', { name: 'Code' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Writing the first draft')).toBeDefined();
  });

  test('once drafted, the draft opens with its version and "Draft saved", with no breadcrumb, no sources, no readers and no footer', async () => {
    await renderSetupEditor(true, DRAFTED);
    const head = screen.getByRole('banner');
    expect(within(head).getByRole('button', { name: 'Earlier versions of forge/constitution.md' }).textContent).toBe('9b3e');
    expect(within(head).getByText('Draft saved')).toBeDefined();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByText('Read by')).toBeNull();
    expect(screen.queryByText('Sources')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    expect(screen.queryByRole('complementary', { name: 'Pipeline agent' })).toBeNull();
  });

  test('each comment sent to the setup\'s agent shows its chip and state: waiting, answering, then applied', async () => {
    const transcripts = await renderSetupEditor(false, DRAFTED);
    const commentEntry = exampleTranscriptEntry({
      cursor: '1.1', role: 'user', clientAct: 'chat', sentBy: 'user', text: 'Comment on line 4: "Use TypeScript in strict mode."\n\nAlso in scripts.'
    });
    transcripts.feed(setupAgentJobId, [commentEntry]);
    await readsSettled();
    expect(screen.getByRole('main').textContent).toContain('C1 · waiting');
    transcripts.feed(setupAgentJobId, [exampleTranscriptEntry({ cursor: '1.2', role: 'assistant', text: 'Reading the scripts.' })]);
    await readsSettled();
    expect(screen.getByRole('main').textContent).toContain('C1 · answering');
    transcripts.feed(setupAgentJobId, [exampleTranscriptEntry({ cursor: '1.3', role: 'turn-end', text: '' })]);
    await readsSettled();
    expect(screen.getByRole('main').textContent).toContain('C1 · applied');
    await clickSettled(within(screen.getByRole('banner')).getByRole('button', { name: 'Code' }));
    expect(screen.getByRole('main').textContent).toContain('C1 · applied');
  });

  test('a selection is handed to the setup\'s agent', async () => {
    const selections: DocumentSelection[] = [];
    await renderSetupEditor(false, DRAFTED, (selection) => selections.push(selection));
    const range = document.createRange();
    range.selectNodeContents(screen.getByText('Use TypeScript in strict mode.', { exact: false }));
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    fireEvent.mouseUp(screen.getByRole('main'));
    expect(selections).toEqual([{ line: 4, quote: 'Use TypeScript in strict mode.' }]);
  });
});
