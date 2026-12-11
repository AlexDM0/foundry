/**
 * The editor against a fake relay and fake controls: it reads the artifacts and the file's text again on each `board` and `documents`
 * event, signs the spec off at the head it shows, keeps User's text through a failed read, opens a file past its step read only, shows
 * a hook's file with its changes since the version signed off and their toggle, shows the agent's questions where they were asked, and
 * keeps its primary at the head's right edge where the head wraps.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';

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

import type { BoardDocument }                               from '../../../@types/board/BoardDocument.ts';
import type { BoardEventDocument }                          from '../../../@types/board/BoardEventDocument.ts';
import type { GaiaTicketArtifactsDocument }                 from '../../../@types/board/TicketArtifactsDocuments.ts';
import { BoardRouter, type BoardRoute }                     from '../../../shared/BoardRouter.ts';
import { stylesheetRulesOf }                                from '../../../testing/BoardStyleChecks.ts';
import { silentBoardServicesOf }                            from '../../../testing/ShellSurroundingsAt.ts';
import type { BoardServices }                               from '../../@types/BoardServices.ts';
import type { EventStreamHandlers }                         from '../../api/BoardEventStreamClient.ts';
import type { TicketArtifactsRead }                         from '../../api/TicketArtifactsClient.ts';
import { exampleTicket, FIXTURE_TRACKER_ID }                from '../../testing/BoardStateFixture.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION } from '../../testing/FakeControls.ts';
import { onBoard }                                          from '../../testing/OnBoard.ts';
import {
  DOCUMENT_STATES,
  documentsBoardOf,
  documentsTicketOf,
  editedFileOf,
  FALLBACK_LINE,
  lineOf,
  SAVED_CHOICE_QUESTION,
  SPEC_AGENT_JOB_ID,
  SPEC_ASKS_DOCUMENTS,
  SPEC_MARKDOWN,
  SPEC_MARKDOWN_ASKS,
  SPEC_MARKDOWN_V6,
  SPEC_TRANSCRIPT_ASKS,
  SPEC_TRANSCRIPT_IDLE,
  SPEC_TRANSCRIPT_SPLIT,
  SPEC_TRANSCRIPT_WORKING,
  TEST_CRITERIA_STATES,
  versionHashOf,
  type EditedFileFixture
} from '../../testing/TicketDocumentsFixture.ts';
import { DiagramFrameAddressContext } from './DiagramFrame.tsx';
import {
  ArtifactEditorReaderContext,
  TicketDocumentsPage,
  TicketDocumentsView,
  type PageStateAtMount
} from './TicketDocumentsView.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

interface FakeArtifactsRelay {
  readonly reads:     string[];
  /** The relay's answers to a read of the list before it answers the fixture's list. */
  readonly answers:   TicketArtifactsRead<GaiaTicketArtifactsDocument>[];
  readonly fileReads: string[];
  fixture:            EditedFileFixture;
}

interface RenderOptions {
  readonly answers?:    readonly TicketArtifactsRead<GaiaTicketArtifactsDocument>[];
  readonly board?:      BoardDocument;
  readonly route?:      BoardRoute;
  readonly transcript?: typeof SPEC_TRANSCRIPT_WORKING;
}

const textEncoder = new TextEncoder();

function renderDocuments(fixture: EditedFileFixture, options: RenderOptions = {}) {
  const controls = fakeControls();
  const relay: FakeArtifactsRelay = {
    reads: [], answers: [...options.answers ?? []], fileReads: [], fixture
  };
  const streams: EventStreamHandlers[] = [];
  const followed: string[] = [];
  const services: BoardServices = {
    ...silentBoardServicesOf(FIXTURE_TRACKER_ID),
    openEventStream: (handlers) => {
      streams.push(handlers);
      return { close: () => undefined };
    },
    followTranscript: (jobId, handlers) => {
      followed.push(jobId);
      if (jobId === SPEC_AGENT_JOB_ID) queueMicrotask(() => handlers.onEntries(options.transcript ?? SPEC_TRANSCRIPT_WORKING));
      return { close: () => undefined };
    },
  };
  const reader = () => ({
    readArtifacts: (ticketId: string) => {
      relay.reads.push(ticketId);
      return Promise.resolve(relay.answers.shift() ?? { verdict: 'read', reading: relay.fixture.artifacts } as const);
    },
    readFile: (ticketId: string, fileName: string, version: string | null) => {
      relay.fileReads.push(`${ticketId}/${fileName}@${(version ?? 'current').slice(0, 4)}`);
      const text = version === null ? undefined : relay.fixture.texts[version];
      return Promise.resolve(text === undefined ? { verdict: 'unreadable' } as const : { verdict: 'read', reading: textEncoder.encode(text) } as const);
    },
  });
  const board = options.board ?? documentsBoardOf();
  const route = options.route ?? BoardRouter.documentsRouteOf('004', 'spec');
  controls.render(onBoard(
    <DiagramFrameAddressContext value={null}>
      <ArtifactEditorReaderContext value={reader}>
        <TicketDocumentsView board={board} route={route} connection="live" boardStore={{} as never} services={services} />
      </ArtifactEditorReaderContext>
    </DiagramFrameAddressContext>,
  ));
  const fire = (event: BoardEventDocument): void => act(() => streams.forEach((stream) => stream.onEvent(event)));
  return {
    controls, relay, fire, followed
  };
}

function renderPage(fixture: EditedFileFixture, transcript: typeof SPEC_TRANSCRIPT_IDLE, atMount: PageStateAtMount) {
  const controls = fakeControls();
  const { artifact, signedOffText } = editedFileOf(fixture);
  controls.render(onBoard(
    <DiagramFrameAddressContext value={null}>
      <TicketDocumentsPage project="Example Storefront" ticket={documentsTicketOf()} artifact={artifact} signedOffText={signedOffText} transcript={transcript} atMount={atMount} />
    </DiagramFrameAddressContext>,
  ));
  return controls;
}

/** The fixture with a newer head of the spec, as the agent's applied edit leaves it. */
function withNewerSpec(fixture: EditedFileFixture, markdown: string): EditedFileFixture {
  const { listing } = fixture.artifacts;
  if (listing.verdict !== 'listed') return fixture;
  const newerVersion = versionHashOf('5e09');
  const artifacts = listing.artifacts.map((artifact) => (artifact.fileName !== 'spec.md' || artifact.currentVersion === null ? artifact : {
    ...artifact,
    earlierVersions: [...artifact.earlierVersions, artifact.currentVersion],
    currentVersion:  { ...artifact.currentVersion, number: artifact.currentVersion.number + 1, version: newerVersion },
  }));
  return { ...fixture, artifacts: { ...fixture.artifacts, listing: { verdict: 'listed', artifacts } }, texts: { ...fixture.texts, [newerVersion]: markdown } };
}

async function settled(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('the editor of the spec', () => {
  test('reads the ticket\'s artifacts, the spec\'s text at its listed version, and follows its agent\'s transcript', async () => {
    const { relay, followed } = renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    expect([relay.reads, relay.fileReads]).toEqual([['004'], ['004/spec.md@5e04']]);
    expect(followed).toEqual([SPEC_AGENT_JOB_ID]);
    expect(screen.getByText('Reading package.json for C2')).toBeTruthy();
    expect(screen.getByText('Saved 13:05')).toBeTruthy();
  });

  test('Flint, the spec agent, stands in the one strip slot of the page, 60 by 50 px, on the page ground', async () => {
    renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    const flint = screen.getByRole('img', { name: 'Flint, the spec agent' });
    expect([flint.dataset['size'], flint.dataset['ground']]).toEqual(['60x50', 'page']);
    expect(document.querySelectorAll('.design-system-flint-slot')).toHaveLength(1);
  });

  test('reads them again on the board and on its documents part, and not on another part', async () => {
    const { relay, fire } = renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    fire({ boardVersion: 6, kind: 'part-changed', part: 'job' });
    await settled();
    fire({ boardVersion: 6, kind: 'board-changed' });
    await settled();
    fire({ boardVersion: 6, kind: 'part-changed', part: 'documents' });
    await settled();
    expect(relay.reads).toEqual(['004', '004', '004']);
  });

  test('Sign off signs the file off at the head version it shows', async () => {
    const { controls } = renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    await clickSettled(screen.getByRole('button', { name: 'Sign off spec.md' }));
    const headVersion = editedFileOf(DOCUMENT_STATES.specWorking).artifact.head?.version ?? null;
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'ticket-sign-off', ticketId: '004', signOffs: [{ file: 'spec.md', version: headVersion }],
    }]);
  });

  test('a refused approval reads the forge\'s sentence verbatim', async () => {
    const { controls } = renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    controls.answerNextWith({ verdict: 'refused', refusal: 'The spec\'s Acceptance is not numbered yet.' });
    await clickSettled(screen.getByRole('button', { name: 'Sign off spec.md' }));
    expect(screen.getByRole('status').textContent).toBe('The spec\'s Acceptance is not numbered yet.');
  });

  test('past its step the spec opens read only: no comment, no agent, no sign-off, and its Code takes no edit', async () => {
    renderDocuments(DOCUMENT_STATES.specPastItsStep);
    await settled();
    expect(screen.getByText('Read only')).toBeTruthy();
    expect([screen.queryByRole('button', { name: /^Sign off/u }), screen.queryByRole('complementary', { name: 'Spec agent' })]).toEqual([null, null]);
    expect(screen.queryByRole('button', { name: /^Comments/u })).toBeNull();
    expect(document.querySelectorAll('.board-document-chip')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Code' }));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'spec.md markdown' }).readOnly).toBe(true);
  });

  test('Comments counts the file\'s comments and scrolls the agent\'s chat into view', async () => {
    const scrolled: string[] = [];
    const scrollIntoViewBefore = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function recordScroll(this: Element) {
      scrolled.push(this.className);
    };
    try {
      renderDocuments(DOCUMENT_STATES.specWorking);
      await settled();
      fireEvent.click(screen.getByRole('button', { name: 'Comments 2' }));
      expect(scrolled).toEqual(['board-document-chat']);
    } finally {
      Element.prototype.scrollIntoView = scrollIntoViewBefore;
    }
  });

  test('a comment\'s card in the chat jumps to Preview', async () => {
    renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    fireEvent.click(screen.getByRole('button', { name: 'Code' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show C2 · § 4 Acceptance › A3 · line 29 · Preview' }));
    expect(screen.getByRole('article', { name: 'spec.md' })).toBeTruthy();
  });

  test('offers no effect reading and no effect pane', async () => {
    const { controls } = renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    expect(screen.queryByRole('button', { name: 'Show effect in repo' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Effect in repo' })).toBeNull();
    expect(controls.sent).toEqual([]);
  });

  test('a read that fails after the documents were read keeps the page and what User typed, with the failure over it', async () => {
    const { relay, fire } = renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    fireEvent.click(screen.getByRole('button', { name: 'Code' }));
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'spec.md markdown' });
    fireEvent.change(editor, { target: { value: `${editor.value}\n- Typed.` } });
    relay.answers.push({ verdict: 'unreachable' });
    fire({ boardVersion: 6, kind: 'part-changed', part: 'documents' });
    await settled();
    expect(screen.getByRole('status').textContent).toBe('Gaia could not be reached. The file is read again once it answers.');
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'spec.md markdown' }).value.endsWith('\n- Typed.')).toBe(true);
    fire({ boardVersion: 6, kind: 'part-changed', part: 'documents' });
    await settled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('a new version read while Preview shows leaves Sign off open, though Code was opened on the version before', async () => {
    const { relay, fire } = renderDocuments(DOCUMENT_STATES.specWorking);
    await settled();
    fireEvent.click(screen.getByRole('button', { name: 'Code' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    relay.fixture = withNewerSpec(DOCUMENT_STATES.specWorking, `${SPEC_MARKDOWN}\n- Applied by the agent.`);
    fire({ boardVersion: 6, kind: 'part-changed', part: 'documents' });
    await settled();
    expect(screen.getByText('5e09')).toBeTruthy();
    expect((screen.getByRole<HTMLButtonElement>('button', { name: 'Sign off spec.md' })).disabled).toBe(false);
    expect(screen.queryByText(/editing/u)).toBeNull();
  });

  test('a comment\'s card scrolls to its lines at each press, and a later view change scrolls nowhere', async () => {
    const scrolled: string[] = [];
    const scrollIntoViewBefore = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function recordScroll(this: Element) {
      scrolled.push(this.getAttribute('data-from-line') ?? '');
    };
    try {
      renderDocuments(DOCUMENT_STATES.specWorking);
      await settled();
      const card = screen.getByRole('button', { name: 'Show C2 · § 4 Acceptance › A3 · line 29 · Preview' });
      fireEvent.click(card);
      fireEvent.click(card);
      expect(scrolled.filter((line) => line !== '')).toHaveLength(2);
      fireEvent.click(screen.getByRole('button', { name: 'Code' }));
      fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
      expect(scrolled.filter((line) => line !== '')).toHaveLength(2);
    } finally {
      Element.prototype.scrollIntoView = scrollIntoViewBefore;
    }
  });

  test('a page opened jumped to lines scrolls to them once, as a press on their comment\'s card does', () => {
    const scrolled: string[] = [];
    const scrollIntoViewBefore = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function recordScroll(this: Element) {
      scrolled.push(this.getAttribute('data-from-line') ?? '');
    };
    try {
      const contrastLine = lineOf(SPEC_MARKDOWN, '**A3**');
      renderPage(DOCUMENT_STATES.specIdle, SPEC_TRANSCRIPT_IDLE, { jumpedTo: { from: contrastLine, to: contrastLine } });
      expect(scrolled).toEqual([String(contrastLine)]);
    } finally {
      Element.prototype.scrollIntoView = scrollIntoViewBefore;
    }
  });

  test('while the agent answers C3, made on v5, User typing on line 34 reads that its edit lands on User\'s text', () => {
    const sentence = 'You changed line 34 while the agent works. It proposes against v6, so its edit to lines 17–23 lands on your text, not over it.';
    renderPage(DOCUMENT_STATES.specSplit, SPEC_TRANSCRIPT_SPLIT, { view: 'split' });
    const chat = screen.getByRole('log', { name: 'Chat with the spec agent' });
    expect(within(chat).getByText(/^You changed spec.md while the agent works\./u)).toBeTruthy();
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'spec.md markdown' });
    const typed = SPEC_MARKDOWN_V6.replace('(ticket #011)', '(ticket #012)');
    fireEvent.change(editor, { target: { value: typed } });
    const caret = typed.indexOf('#012');
    editor.setSelectionRange(caret, caret);
    fireEvent.select(editor);
    expect(within(chat).getByText(sentence)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(within(chat).getByText(/^You changed spec.md while the agent works\./u)).toBeTruthy();
  });

  test('a refused read of the ticket\'s artifacts shows the forge\'s refusal', async () => {
    renderDocuments(DOCUMENT_STATES.specWorking, { answers: [{ verdict: 'refused', refusal: 'No ticket 004 on this board.' }] });
    await settled();
    expect(screen.getByRole('status').textContent).toBe('No ticket 004 on this board.');
  });

  test('a route to a file the ticket has not delivered says so', async () => {
    renderDocuments(DOCUMENT_STATES.specWorking, { route: BoardRouter.documentsRouteOf('004', 'plan') });
    await settled();
    expect(screen.getByRole('status').textContent).toBe('Ticket 004 has no plan.md to open.');
  });
});

describe('a hook\'s file changed since it was signed off', () => {
  const route = BoardRouter.artifactEditorRouteOf('004', 'test-criteria.md');

  test('opens by its file name with the changes since the version signed off shown, and the notice names the hook and the counts', async () => {
    const { relay } = renderDocuments(TEST_CRITERIA_STATES.changed, { route });
    await settled();
    expect(relay.fileReads).toEqual(['004/test-criteria.md@7d02', '004/test-criteria.md@51ab']);
    const toggle = screen.getByRole('button', { name: 'Changes since 51ab' });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Test criteria ran again · +2, ~1')).toBeTruthy();
    expect([...document.querySelectorAll<HTMLElement>('.board-document-change-line')].map((line) => line.dataset['sign'])).toEqual(['changed', 'added', 'added']);
  });

  test('the toggle hides the changes and the notice and keeps the comments\' chips, and shows them again', async () => {
    renderDocuments(TEST_CRITERIA_STATES.changed, { route });
    await settled();
    fireEvent.click(screen.getByRole('button', { name: 'Changes since 51ab' }));
    expect([screen.queryByText('Test criteria ran again · +2, ~1'), document.querySelector('.board-document-change-line')]).toEqual([null, null]);
    expect([...document.querySelectorAll('.board-document-chip')].map((chip) => chip.textContent)).toEqual(['C1']);
    fireEvent.click(screen.getByRole('button', { name: 'Changes since 51ab' }));
    expect(screen.getByText('Test criteria ran again · +2, ~1')).toBeTruthy();
  });

  test('Sign off signs the file off at its approval, at the version it shows', async () => {
    const { controls } = renderDocuments(TEST_CRITERIA_STATES.changed, { route });
    await settled();
    await clickSettled(screen.getByRole('button', { name: 'Sign off test-criteria.md' }));
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'ticket-sign-off', ticketId: '004', signOffs: [{ file: 'test-criteria.md', version: '7d02'.padEnd(64, '0') }]
    }]);
  });

  test('names its hook and offers its sign-off by the ticket\'s own pipeline, though the board applies no version it can read', async () => {
    const board = documentsBoardOf();
    const unreadable = { ...board, pipeline: { ...board.pipeline, record: { ...board.pipeline.record, appliedVersion: { readingVerdict: 'older' } as const } } };
    renderDocuments(TEST_CRITERIA_STATES.changed, { route, board: unreadable });
    await settled();
    expect(screen.getByText('Test criteria ran again · +2, ~1')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign off test-criteria.md' })).toBeTruthy();
  });

  test('its agent is the editing agent, with neither Compact nor Clear, and the sign-off waits while the agent\'s edit does', async () => {
    renderDocuments(TEST_CRITERIA_STATES.proposalReady, { route });
    await settled();
    expect(screen.getByRole('complementary', { name: 'Editing agent' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Compact the conversation' })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Sign off test-criteria.md. Apply or discard the agent\'s edit first' }).disabled).toBe(true);
    expect(screen.getByText('1 edit proposed')).toBeTruthy();
  });
});

/** The asking board: #004 waits on User's answer to `E7` since 13:05, and, with `otherDraftWaits`, #007's plan for its approval since 12:00. */
function asksBoardOf(otherDraftWaits: boolean): BoardDocument {
  const asking = {
    ...documentsTicketOf(),
    draft: {
      stage: 'spec', waitsOnUser: 'answer', agent: null, waitingSince: '2026-11-24T13:05:00'
    },
  } as const;
  const approving = exampleTicket({
    id:        '007',
    title:     'Order history export',
    status:    'draft',
    documents: { spec: { standing: 'approved', headNumber: 2, approvedNumber: 2 }, plan: { standing: 'awaiting-review', headNumber: 1, approvedNumber: null }, buildHeld: false, },
    draft:     {
      stage: 'plan-review', waitsOnUser: 'approval', agent: null, waitingSince: '2026-11-24T12:00:00'
    },
  });
  const board = documentsBoardOf(asking);
  return {
    ...board,
    decisions: [SAVED_CHOICE_QUESTION],
    page:      { ...board.page, tickets: otherDraftWaits ? [...board.page.tickets, approving] : board.page.tickets },
  };
}

describe('the spec agent asks User on the spec (artboard 11)', () => {
  test('the breadcrumb leads back to the board, Tickets, the In draft segment and the ticket\'s detail', async () => {
    renderDocuments(SPEC_ASKS_DOCUMENTS, { board: asksBoardOf(false) });
    await settled();
    const crumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getAllByRole('link');
    expect(crumbs.map((crumb) => [crumb.textContent, crumb.getAttribute('href')])).toEqual([
      ['Example Storefront', `#forge/${FIXTURE_TRACKER_ID}`],
      ['Tickets', `#forge/${FIXTURE_TRACKER_ID}/tickets`],
      ['In draft', `#forge/${FIXTURE_TRACKER_ID}/tickets/in-draft`],
      ['#004 Account pages dark mode', `#forge/${FIXTURE_TRACKER_ID}/tickets/ticket/004`],
    ]);
    expect(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('spec.md').getAttribute('aria-current')).toBe('page');
  });

  test('Next waiting on you goes to the next draft that waits, oldest wait first and round to the first, and shows none with no other', async () => {
    renderDocuments(SPEC_ASKS_DOCUMENTS, { board: asksBoardOf(true) });
    await settled();
    expect(screen.getByRole('link', { name: 'Next waiting on you ›' }).getAttribute('href')).toBe(`#forge/${FIXTURE_TRACKER_ID}/documents/ticket/007/plan`);
    cleanup();
    renderDocuments(SPEC_ASKS_DOCUMENTS, { board: asksBoardOf(false) });
    await settled();
    expect(screen.queryByRole('link', { name: 'Next waiting on you ›' })).toBeNull();
  });

  test('the question is marked on its line with its solid chip and lists in the document\'s Open questions, and E8, settled by its turn, leaves both', async () => {
    renderDocuments(SPEC_ASKS_DOCUMENTS, { board: asksBoardOf(false) });
    await settled();
    const article = screen.getByRole('article', { name: 'spec.md' });
    const chip = within(article).getByTitle('Question E7 for you');
    expect([chip.textContent, chip.hasAttribute('data-asks')]).toEqual(['E7', true]);
    expect(chip.closest<HTMLElement>('[data-from-line]')?.dataset['fromLine']).toBe(String(lineOf(SPEC_MARKDOWN_ASKS, 'The theme resolves once')));
    expect(article.querySelector('.board-document-questioned')?.textContent).toBe('With no setting the page falls back to light.');
    const answered = within(article).getByTitle('Question E8, answered');
    expect([answered.textContent, answered.hasAttribute('data-asks'), answered.hasAttribute('data-applied')]).toEqual(['✓ E8', false, true]);
    const openQuestions = within(article).getByRole('list', { name: 'The agent\'s questions' });
    expect(openQuestions.textContent).toBe('E7 Does this ticket add the saved theme choice? waiting on you');
  });

  test('Answer sends the option chosen after User\'s own words by its letter alone, and nothing is chosen as the card opens, the recommended option included', async () => {
    const { controls } = renderDocuments(SPEC_ASKS_DOCUMENTS, { board: asksBoardOf(false) });
    await settled();
    const card = screen.getByRole('region', { name: 'Question E7' });
    expect(within(card).getByRole('button', { name: 'Show line of E7' }).textContent).toBe(`E7 · § 3 Behaviour · line ${FALLBACK_LINE}`);
    expect(within(card).getByText('The answer goes on the ticket and to the agent.')).toBeTruthy();
    expect(within(card).getAllByRole<HTMLInputElement>('radio').map((radio) => radio.checked)).toEqual([false, false, false, false]);
    expect((within(card).getByRole<HTMLButtonElement>('button', { name: 'Answer' })).disabled).toBe(true);
    const ownWords = within(card).getByRole('textbox', { name: 'Your answer in your own words' });
    act(() => ownWords.focus());
    fireEvent.change(ownWords, { target: { value: 'The cookie can go.' } });
    fireEvent.click(within(card).getByRole('radio', { name: 'b. No, follow the system only' }));
    expect(within(card).getByRole<HTMLInputElement>('radio', { name: 'Or answer in your own words' }).checked).toBe(false);
    await clickSettled(within(card).getByRole('button', { name: 'Answer B' }));
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'decision-answer', decisionId: 'E7', answer: { form: 'letters', choices: ['b'] }
    }]);
  });

  test('the words of User\'s own are an option of their own, chosen by clicking into them, and answer alone', async () => {
    const [asked] = SAVED_CHOICE_QUESTION.questions;
    if (asked === undefined) throw new Error('no question');
    const unrecommended = { ...SAVED_CHOICE_QUESTION, questions: [{ ...asked, options: asked.options.map((option) => ({ ...option, recommended: false })) }] };
    const board = { ...asksBoardOf(false), decisions: [unrecommended] };
    const { controls } = renderDocuments(SPEC_ASKS_DOCUMENTS, { board });
    await settled();
    const card = screen.getByRole('region', { name: 'Question E7' });
    expect((within(card).getByRole<HTMLButtonElement>('button', { name: 'Answer' })).disabled).toBe(true);
    const ownWords = within(card).getByRole('textbox', { name: 'Your answer in your own words' });
    act(() => ownWords.focus());
    expect(within(card).getByRole<HTMLInputElement>('radio', { name: 'Or answer in your own words' }).checked).toBe(true);
    fireEvent.change(ownWords, { target: { value: 'Ask me again after #011.' } });
    await clickSettled(within(card).getByRole('button', { name: 'Answer' }));
    expect<unknown[]>(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'decision-answer', decisionId: 'E7', answer: { form: 'text', text: 'Ask me again after #011.' }
    }]);
  });

  test('the answered question says what User chose and offers no change, the agent\'s reply after it', async () => {
    renderDocuments(SPEC_ASKS_DOCUMENTS, { board: asksBoardOf(false), transcript: SPEC_TRANSCRIPT_ASKS });
    await settled();
    const card = screen.getByRole('region', { name: 'Question E8, answered' });
    expect(card.textContent).toContain('You answered Keep their colours, as A4 says');
    expect(within(card).queryByRole('button', { name: 'Change' })).toBeNull();
    expect(within(screen.getByRole('log', { name: 'Chat with the spec agent' })).getByText(/^Keeping the images as they are/u)).toBeTruthy();
  });

  test('Sign off waits while the question is open, saying how many beside it, and sends nothing', async () => {
    const { controls } = renderDocuments(SPEC_ASKS_DOCUMENTS, { board: asksBoardOf(false) });
    await settled();
    const approve = screen.getByRole<HTMLButtonElement>('button', { name: 'Sign off spec.md. Answer the open questions first.' });
    expect(approve.disabled).toBe(true);
    expect(screen.getByText('1 question open')).toBeTruthy();
    expect(screen.getByRole('tooltip').textContent).toBe('Answer the open questions first.');
    fireEvent.click(approve);
    expect(controls.sent).toEqual([]);
  });

  test('a question asked after the page read the board reads the forge\'s refusal of the sign-off verbatim', async () => {
    const refusal = 'The spec of #004 waits on the answer to E7, so it cannot be approved yet: answer it first. Nothing was written.';
    const { controls } = renderDocuments(SPEC_ASKS_DOCUMENTS, { board: { ...asksBoardOf(false), decisions: [] } });
    await settled();
    controls.answerNextWith({ verdict: 'refused', refusal });
    await clickSettled(screen.getByRole('button', { name: 'Sign off spec.md' }));
    expect(screen.getByRole('status').textContent).toBe(refusal);
  });

  test('a route naming a line opens the question there unfolded and the others folded, and a folded one unfolds on a press', async () => {
    const imagesLine = lineOf(SPEC_MARKDOWN_ASKS, '**A4**');
    const second = { ...SAVED_CHOICE_QUESTION, id: 'E9', placement: { from: imagesLine, to: imagesLine } };
    const board = { ...asksBoardOf(false), decisions: [SAVED_CHOICE_QUESTION, second] };
    renderDocuments(SPEC_ASKS_DOCUMENTS, { board, route: BoardRouter.documentsRouteOf('004', 'spec', imagesLine) });
    await settled();
    expect(screen.getByRole('region', { name: 'Question E9' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Question E7' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open question E7: Does this ticket add the saved theme choice?' }));
    expect(screen.getByRole('region', { name: 'Question E7' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Question E9' })).toBeNull();
  });

  test('a route naming a question unfolds that question, though another shares its line or its own lines are gone', async () => {
    const sharing = { ...SAVED_CHOICE_QUESTION, id: 'E9' };
    const gone = { ...SAVED_CHOICE_QUESTION, id: 'E10', placement: null };
    const board = { ...asksBoardOf(false), decisions: [SAVED_CHOICE_QUESTION, sharing, gone] };
    renderDocuments(SPEC_ASKS_DOCUMENTS, { board, route: BoardRouter.documentsRouteOf('004', 'spec', FALLBACK_LINE, 'E9') });
    await settled();
    expect([screen.queryByRole('region', { name: 'Question E9' }) !== null, screen.queryByRole('region', { name: 'Question E7' })]).toEqual([true, null]);
    cleanup();
    renderDocuments(SPEC_ASKS_DOCUMENTS, { board, route: BoardRouter.documentsRouteOf('004', 'spec', 2, 'E10') });
    await settled();
    expect([screen.queryByRole('region', { name: 'Question E10' }) !== null, screen.queryByRole('region', { name: 'Question E7' })]).toEqual([true, null]);
  });
});

describe('the head on a narrow line', () => {
  test('where the head wraps, the primary keeps to the right edge by an auto margin, as the gap keeps it on one line', () => {
    const stylesheetPath = join(import.meta.dir, '..', '..', '..', 'styles', 'board', 'documents.css');
    const primaryRules = stylesheetRulesOf('documents.css', readFileSync(stylesheetPath, 'utf8')).filter((rule) => rule.selector === '.board-document-primary');
    const declarations = primaryRules.flatMap((rule) => rule.declarations.map((declaration) => `${declaration.property}: ${declaration.value}`));
    expect(declarations).toContain('margin-left: auto');
  });
});
