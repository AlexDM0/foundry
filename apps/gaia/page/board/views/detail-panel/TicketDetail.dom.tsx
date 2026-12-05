/**
 * The tabbed ticket form in a happy-dom document, against a fake command client: section tabs as routed links with arrow, Home and End
 * keys; Activity; the Overview's state card with Flint's one slot and its lead; move rows that send nothing until confirmed and hand the
 * focus back; Priority, Next and Facts; refusals verbatim; and the live job's controls confirming in place before anything is sent.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardDocument }                           from '../../../@types/board/BoardDocument.ts';
import type { BoardJobDocument }                        from '../../../@types/board/BoardJobDocuments.ts';
import { QuestionPanelShownContext }                    from '../../shared/CoveringPanel.ts';
import { ControlSurroundingsContext }                   from '../../shared/commands/ControlAvailability.ts';
import type { ControlAvailability }                     from '../../shared/commands/ControlAvailability.ts';
import type { DetailItem }                              from '../../shared/routing/DetailRoute.ts';
import { boardHrefOf }                                  from '../../testing/BoardRouteSurroundings.tsx';
import { codeApprovalApprovalOf, codeApprovalTicketOf } from '../../testing/CodeApprovalFixture.ts';
import {
  EXAMPLE_DETAIL_FORMAT,
  exampleDetailBoard,
  exampleDetailIncident,
  exampleDetailJob,
  exampleDetailRow,
  exampleDetailTicket,
  exampleStampAt,
  exampleTicketForecast
} from '../../testing/DetailBoardFixture.ts';
import { routedOnTab }                        from '../../testing/DetailRoutingFixture.ts';
import { fakeControlSurroundingsOf }          from '../../testing/FakeControlSurroundings.ts';
import { hookWaitTicket, STAGING_SMOKE_WAIT } from '../../testing/HookWaitFixture.ts';
import { pipelineBoardStateOf }               from '../../testing/PipelineFixture.ts';
import { withArtifactsTicket }                from '../../testing/TicketArtifactsFixture.ts';
import { exampleTrack, exampleTrackEpic }     from '../../testing/TrackBoardFixture.ts';
import { DetailPanel }                        from './DetailPanel.tsx';

const BOARD = exampleDetailBoard({
  tickets: [
    exampleDetailTicket('004', {
      title: 'Example account pages', status: 'in-progress', started: exampleStampAt('12:41'), task: 4, epics: ['account'], track: 'account', branch: 'ticket-004'
    }),
    exampleDetailTicket('005', { title: 'Example delivery ETA', dependsOn: ['004'] }),
    exampleDetailTicket('013', { status: 'draft' }),
    exampleDetailTicket('015', { status: 'committed', hold: 'waiting on the example vendor' }),
    exampleDetailTicket('020', { status: 'in-review' }),
    exampleDetailTicket('021', { status: 'in-review' }),
  ],
  rows: [exampleDetailRow(4, {
    ticket: '004', status: 'in-progress', start: exampleStampAt('12:41'), history: [{ status: 'in-progress', at: exampleStampAt('12:41') }]
  })],
  jobs:       [exampleDetailJob('J4', '004')],
  incidents:  [exampleDetailIncident('I6', '004')],
  trackEpics: [exampleTrackEpic({ key: 'account', title: 'Example account', track: exampleTrack({ branch: 'track-account' }) })],
  log:        [
    {
      at: exampleStampAt('12:41'), text: 'Task #4 started', taskIds: [4], ticketIds: ['004']
    },
    {
      at: exampleStampAt('09:10'), text: 'Ticket #004 readied', taskIds: [], ticketIds: ['004']
    },
    {
      at: exampleStampAt('10:00'), text: 'Ticket #013 filed', taskIds: [], ticketIds: ['013']
    },
  ],
  ticketForecasts: [exampleTicketForecast('004', {
    steps: [
      { kind: 'build', attempt: 1, jobId: 'J4' },
      { kind: 'customs-and-gates', gateNames: ['tests'], jobId: null },
      { kind: 'review', round: 1, jobId: null },
      { kind: 'integrate', target: 'track-account', track: 'account' },
      { kind: 'await-merge-with-main', track: 'account' },
    ],
    currentStepIndex: 0,
    dependents:       [{ ticketId: '005', stillWaitingOnTicketIds: [] }],
  })],
  mergeTargets: [{
    target:          'main',
    waitingForMerge: [
      {
        ticketId: '020', priority: 'normal', againstTarget: 'clean', conflictedFiles: []
      },
      {
        ticketId: '021', priority: 'normal', againstTarget: 'conflicting', conflictedFiles: ['src/Example.ts']
      },
    ],
  }],
});

const BUILDING: DetailItem = { form: 'ticket', ticketId: '004' };

interface RenderedTicket {
  readonly sent:              ReturnType<typeof fakeControlSurroundingsOf>['sent'];
  readonly answerWith:        ReturnType<typeof fakeControlSurroundingsOf>['answerWith'];
  readonly showItem:          (item: DetailItem) => void;
  readonly followedFragments: readonly string[];
}

interface TicketSetting {
  readonly availability?:         ControlAvailability;
  readonly board?:                BoardDocument;
  /** False renders the panel sliding out after its item closed. */
  readonly itemIsRouted?:         boolean;
  readonly questionPanelIsShown?: boolean;
}

function renderTicket(item: DetailItem, {
  availability = 'enabled', board = BOARD, itemIsRouted = true, questionPanelIsShown = false
}: TicketSetting = {}): RenderedTicket {
  const fake = fakeControlSurroundingsOf(availability);
  const followedFragments: string[] = [];
  const panelOf = (shownItem: DetailItem) => (
    <ControlSurroundingsContext.Provider value={fake.surroundings}>
      <QuestionPanelShownContext.Provider value={questionPanelIsShown}>
        {routedOnTab('gantt', (
          <DetailPanel
            board={board}
            item={shownItem}
            format={EXAMPLE_DETAIL_FORMAT}
            isClosing={!itemIsRouted}
            onClosed={() => undefined}
            onClose={() => undefined}
            focusesCloseOnOpen={() => false}
          />
        ), itemIsRouted ? shownItem : null, followedFragments).element}
      </QuestionPanelShownContext.Provider>
    </ControlSurroundingsContext.Provider>
  );
  const rendered = render(panelOf(item));
  return {
    sent: fake.sent, answerWith: fake.answerWith, showItem: (shownItem) => rendered.rerender(panelOf(shownItem)), followedFragments
  };
}

async function clicked(element: HTMLElement): Promise<void> {
  await act(async () => {
    fireEvent.click(element);
    await Promise.resolve();
  });
}

function sectionTabs(): HTMLElement[] {
  return within(screen.getByRole('navigation', { name: 'Ticket sections' })).getAllByRole('link');
}

function blockTitles(): string[] {
  return [...document.querySelectorAll('.design-system-block > [data-type-role="micro"]')].map((title) => title.textContent ?? '');
}

function region(name: string) {
  return within(screen.getByRole('region', { name }));
}

afterEach(cleanup);

describe('the section tabs', () => {
  test('are Overview, Timeline, Activity and Description in order, Overview current when the route names no section', () => {
    renderTicket(BUILDING);
    expect(sectionTabs().map((tab) => tab.textContent)).toEqual(['Overview', 'Timeline', 'Activity2', 'Description']);
    expect(sectionTabs().map((tab) => tab.getAttribute('aria-current'))).toEqual(['page', null, null, null]);
  });

  test('each links to its own route over the same board tab, and a routed section shows only that section', () => {
    renderTicket({ form: 'ticket', ticketId: '004', section: 'timeline' });
    expect(sectionTabs().map((tab) => tab.getAttribute('href'))).toEqual([
      boardHrefOf('progress/gantt/ticket/004'),
      boardHrefOf('progress/gantt/ticket/004/timeline'),
      boardHrefOf('progress/gantt/ticket/004/activity'),
      boardHrefOf('progress/gantt/ticket/004/description'),
    ]);
    expect(screen.getByRole('link', { name: 'Timeline' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('list', { name: 'Time spent in each state' })).toBeTruthy();
    expect(blockTitles()).toEqual([]);
    expect(document.querySelector('iframe')).toBeNull();
  });

  test('the arrow keys, Home and End move between the sections and go to them', () => {
    const { followedFragments } = renderTicket(BUILDING);
    const [overview] = sectionTabs();
    overview?.focus();
    act(() => {
      fireEvent.keyDown(overview ?? document, { key: 'ArrowRight' });
    });
    expect(followedFragments.at(-1)).toBe(boardHrefOf('progress/gantt/ticket/004/timeline'));
    expect(document.activeElement?.textContent).toBe('Timeline');
    act(() => {
      fireEvent.keyDown(document.activeElement ?? document, { key: 'End' });
    });
    expect(followedFragments.at(-1)).toBe(boardHrefOf('progress/gantt/ticket/004/description'));
    act(() => {
      fireEvent.keyDown(document.activeElement ?? document, { key: 'Home' });
    });
    expect(followedFragments.at(-1)).toBe(boardHrefOf('progress/gantt/ticket/004'));
  });

  test('a new section starts the body at its top', () => {
    const { showItem } = renderTicket(BUILDING);
    const body = document.querySelector('.design-system-side-panel-scroll') as HTMLElement;
    body.scrollTop = 120;
    expect(body.scrollTop).toBe(120);
    showItem({ form: 'ticket', ticketId: '004', section: 'timeline' });
    expect([body.isConnected, body.scrollTop]).toEqual([true, 0]);
  });

  test('Description holds the body in its sandboxed frame', () => {
    renderTicket({ form: 'ticket', ticketId: '004', section: 'description' });
    expect(document.querySelector('iframe')?.getAttribute('title')).toBe('Description of Example account pages');
  });
});

describe('Activity', () => {
  test('counts the lines naming the ticket or its row, and lists them newest first', () => {
    renderTicket({ form: 'ticket', ticketId: '004', section: 'activity' });
    expect(screen.getByRole('link', { name: 'Activity, 2 log lines' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['12:41Task #4 started', '09:10Ticket #004 readied']);
  });

  test('a ticket no line names shows no count and says so', () => {
    renderTicket({ form: 'ticket', ticketId: '015', section: 'activity' });
    expect(screen.getByRole('link', { name: 'Activity' }).textContent).toBe('Activity');
    expect(screen.getByText('No log line names this ticket or its row.')).toBeTruthy();
  });
});

describe('the Overview', () => {
  test('a running build shows its state card, Flint\'s slot in it, and leads with the link Watch J4 to its transcript on Agents', () => {
    renderTicket(BUILDING);
    const card = document.querySelector('.board-detail-state-card');
    expect(card?.getAttribute('data-state')).toBe('in-progress');
    const flint = card?.querySelector('.design-system-flint-slot');
    expect(['data-size', 'data-ground', 'aria-hidden'].map((name) => flint?.getAttribute(name))).toEqual(['100', 'strip', 'true']);
    expect([...(card?.querySelectorAll('h3, p') ?? [])].map((part) => part.textContent)).toEqual([
      'Building',
      'J4, builder, attempt 1, since 12:41 (55m)',
      '0 / 150 calls · no tool call yet',
    ]);
    const watch = screen.getByRole('link', { name: 'Watch J4' });
    expect(watch.getAttribute('href')).toBe(boardHrefOf('agents/J4'));
    expect(screen.getByText('Opens J4\'s transcript on Agents.')).toBeTruthy();
  });

  test('the state card holds the page\'s one Flint slot while its item is routed, a question open or not, and none once the question panel shows over its slide out', () => {
    const flintSlots = (): number => document.querySelectorAll('.design-system-flint-slot').length;
    renderTicket(BUILDING, { questionPanelIsShown: true });
    expect(flintSlots()).toBe(1);
    cleanup();
    renderTicket(BUILDING, { itemIsRouted: false, questionPanelIsShown: true });
    expect([document.querySelector('.board-detail-state-card') === null, flintSlots()]).toEqual([false, 0]);
    cleanup();
    renderTicket(BUILDING, { itemIsRouted: false });
    expect(flintSlots()).toBe(1);
  });

  test('a draft leads with Ready, which posts ticket-ready; a held ticket leads with Unhold', async () => {
    const draft = renderTicket({ form: 'ticket', ticketId: '013' });
    await clicked(screen.getByRole('button', { name: 'Ready' }));
    expect(draft.sent).toEqual([{ boardCommandVersion: 6, kind: 'ticket-ready', ticketIds: ['013'] }]);
    cleanup();
    const held = renderTicket({ form: 'ticket', ticketId: '015' });
    expect(screen.getByText('Held: waiting on the example vendor')).toBeTruthy();
    await clicked(screen.getByRole('button', { name: 'Unhold' }));
    expect(held.sent).toEqual([{ boardCommandVersion: 6, kind: 'ticket-unhold', ticketId: '015' }]);
  });

  test('a ticket waiting for merge offers neither Accept nor Update branch, and lists the files git predicts to conflict', () => {
    renderTicket({ form: 'ticket', ticketId: '020' });
    expect([screen.queryByRole('button', { name: 'Accept' }), screen.queryByRole('button', { name: 'Update branch' })]).toEqual([null, null]);
    cleanup();
    renderTicket({ form: 'ticket', ticketId: '021' });
    expect(within(screen.getByRole('list', { name: 'Conflicted files' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['src/Example.ts']);
  });

  test('a ticket at Approve the code leads to its page, and its move past by hand asks why before it is sent', async () => {
    const atTheCode = codeApprovalTicketOf('notes-written', { id: '032', approval: { ...codeApprovalApprovalOf(), movePastOffered: true } });
    const panel = renderTicket({ form: 'ticket', ticketId: '032' }, { board: exampleDetailBoard({ tickets: [atTheCode] }) });
    expect(screen.getByRole('link', { name: 'Approve the code' }).getAttribute('href')).toBe(boardHrefOf('artifacts/ticket/032'));
    await clicked(region('Other moves').getByRole('button', { name: 'Move past Approve the code…' }));
    const group = within(screen.getByRole('group', { name: 'Move past with a reason' }));
    expect(group.getByRole<HTMLButtonElement>('button', { name: 'Move past' }).disabled).toBe(true);
    act(() => {
      fireEvent.change(group.getByRole('textbox', { name: 'Reason' }), { target: { value: ' Reviewed outside forge. ' } });
    });
    await clicked(group.getByRole('button', { name: 'Move past' }));
    expect(panel.sent).toEqual([{
      boardCommandVersion: 6, kind: 'ticket-approval-move-past', ticketId: '032', reason: 'Reviewed outside forge.'
    }]);
  });

  test('every move by hand on the ticket shows with who and why', () => {
    const moved = exampleDetailTicket('033', {
      movesByHand: [{
        move: 'move-past-hook', hookId: 'hook-9', by: 'USER', reason: 'Staging was down.', at: exampleStampAt('09:00')
      }],
    });
    renderTicket({ form: 'ticket', ticketId: '033' }, { board: exampleDetailBoard({ tickets: [moved] }) });
    expect(region('Moves by hand').getByRole('list', { name: 'Moves by hand' }).textContent).toContain('Moved past hook-9 by USERStaging was down.');
  });

  test('Park… opens the reason row; Park posts ticket-park with the typed reason, and Cancel closes it with nothing sent', async () => {
    const panel = renderTicket(BUILDING);
    expect(screen.queryByRole('textbox', { name: 'Reason' })).toBeNull();
    expect(region('Other moves').getByText(/J4 runs on to its end/u)).toBeTruthy();
    await clicked(screen.getByRole('button', { name: 'Park…' }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Park' }).disabled).toBe(true);
    await clicked(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox', { name: 'Reason' })).toBeNull();
    expect(panel.sent).toEqual([]);
    await clicked(screen.getByRole('button', { name: 'Park…' }));
    act(() => {
      fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'waiting on the example vendor' } });
    });
    await clicked(screen.getByRole('button', { name: 'Park' }));
    expect(panel.sent).toEqual([{
      boardCommandVersion: 6, kind: 'ticket-park', ticketId: '004', reason: 'waiting on the example vendor', incidentId: null
    }]);
  });

  test('Delivered by hand… opens its confirmation; Record delivered posts ticket-deliver-by-hand with the typed branch; not offered while a job runs', async () => {
    const reviewed = renderTicket({ form: 'ticket', ticketId: '020' });
    await clicked(screen.getByRole('button', { name: 'Delivered by hand…' }));
    act(() => {
      fireEvent.change(screen.getByRole('textbox', { name: 'Branch' }), { target: { value: 'ticket-020' } });
    });
    await clicked(screen.getByRole('button', { name: 'Record delivered' }));
    expect(reviewed.sent).toEqual([{
      boardCommandVersion: 6, kind: 'ticket-deliver-by-hand', ticketId: '020', branch: 'ticket-020', commit: null
    }]);
    cleanup();
    renderTicket(BUILDING);
    expect(screen.queryByRole('button', { name: 'Delivered by hand…' })).toBeNull();
  });

  test('Hold… on a draft opens its reason row too, and its Park names no job', async () => {
    const draft = renderTicket({ form: 'ticket', ticketId: '013' });
    expect(region('Other moves').queryByText(/runs on to its end/u)).toBeNull();
    await clicked(screen.getByRole('button', { name: 'Hold…' }));
    act(() => {
      fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'waiting on the example vendor' } });
    });
    await clicked(screen.getByRole('button', { name: 'Hold' }));
    expect(draft.sent).toEqual([{
      boardCommandVersion: 6, kind: 'ticket-hold', ticketId: '013', reason: 'waiting on the example vendor'
    }]);
  });

  test('a ticket ready for review leads with Ready; a committed ticket offers Hold…, whose Hold with no reason posts ticket-hold', async () => {
    const board = exampleDetailBoard({ tickets: [exampleDetailTicket('016', { status: 'ready-for-review' }), exampleDetailTicket('017', { status: 'committed' })], });
    const forReview = renderTicket({ form: 'ticket', ticketId: '016' }, { board });
    await clicked(screen.getByRole('button', { name: 'Ready' }));
    expect(forReview.sent).toEqual([{ boardCommandVersion: 6, kind: 'ticket-ready', ticketIds: ['016'] }]);
    cleanup();
    const pending = renderTicket({ form: 'ticket', ticketId: '017' }, { board });
    expect(screen.queryByRole('button', { name: 'Ready' })).toBeNull();
    await clicked(region('Other moves').getByRole('button', { name: 'Hold…' }));
    await clicked(screen.getByRole('button', { name: 'Hold' }));
    expect(pending.sent).toEqual([{
      boardCommandVersion: 6, kind: 'ticket-hold', ticketId: '017', reason: ''
    }]);
  });

  test('Priority… opens one row of the priorities the forge serves; each posts ticket-priority, and the row closes once applied', async () => {
    const board = exampleDetailBoard({ tickets: [exampleDetailTicket('018', { status: 'committed', priority: 'low' })] });
    const pending = renderTicket({ form: 'ticket', ticketId: '018' }, { board });
    expect(screen.queryByRole('group', { name: 'Priority' })).toBeNull();
    await clicked(region('Other moves').getByRole('button', { name: 'Priority…' }));
    const row = within(screen.getByRole('group', { name: 'Priority' }));
    expect(row.getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual(['Priority high', 'Priority normal', 'Cancel']);
    await clicked(row.getByRole('button', { name: 'Priority high' }));
    expect(pending.sent).toEqual([{
      boardCommandVersion: 6, kind: 'ticket-priority', ticketId: '018', priority: 'high'
    }]);
    expect(screen.queryByRole('group', { name: 'Priority' })).toBeNull();
  });

  test('a refused priority shows verbatim in its row, which stays open; Cancel closes it with nothing more sent', async () => {
    const board = exampleDetailBoard({ tickets: [exampleDetailTicket('019', { status: 'committed' })] });
    const pending = renderTicket({ form: 'ticket', ticketId: '019' }, { board });
    pending.answerWith({ verdict: 'refused', refusal: 'Ticket 019 is already at priority low.' });
    await clicked(region('Other moves').getByRole('button', { name: 'Priority…' }));
    await clicked(screen.getByRole('button', { name: 'Priority low' }));
    expect(within(screen.getByRole('group', { name: 'Priority' })).getByRole('status').textContent).toBe('Ticket 019 is already at priority low.');
    await clicked(within(screen.getByRole('group', { name: 'Priority' })).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Priority' })).toBeNull();
    expect(pending.sent).toEqual([{
      boardCommandVersion: 6, kind: 'ticket-priority', ticketId: '019', priority: 'low'
    }]);
  });

  test('a closed move row hands the focus back to its opener, on Cancel and once its command applied', async () => {
    renderTicket(BUILDING);
    await clicked(screen.getByRole('button', { name: 'Park…' }));
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    cancel.focus();
    await clicked(cancel);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Park…' }));
    cleanup();
    const board = exampleDetailBoard({ tickets: [exampleDetailTicket('018', { status: 'committed', priority: 'low' })] });
    renderTicket({ form: 'ticket', ticketId: '018' }, { board });
    await clicked(region('Other moves').getByRole('button', { name: 'Priority…' }));
    const high = screen.getByRole('button', { name: 'Priority high' });
    high.focus();
    await clicked(high);
    expect(document.activeElement).toBe(region('Other moves').getByRole('button', { name: 'Priority…' }));
  });

  test('a ticket the forge offers no priority change shows no Priority…', () => {
    const board = exampleDetailBoard({ tickets: [exampleDetailTicket('022', { status: 'in-progress', offers: { kinds: ['ticket-park'], priorityChoices: [] } })] });
    renderTicket({ form: 'ticket', ticketId: '022' }, { board });
    expect(screen.queryByRole('button', { name: 'Priority…' })).toBeNull();
    expect(region('Other moves').getAllByRole('button').map((button) => button.textContent)).toEqual(['Park…']);
  });

  test('Next lists the forecast\'s steps with exactly one current, its ticket links opening the ticket form on the same tab', () => {
    renderTicket(BUILDING);
    const steps = region('Next').getAllByRole('listitem');
    expect(steps.map((step) => step.hasAttribute('data-current'))).toEqual([true, false, false, false, false]);
    expect(steps.at(-2)?.textContent).toBe('It lands on track-account; #005 Example delivery ETA can start.');
    expect(steps.at(-1)?.textContent).toBe('It waits for its track\'s merge to main.');
    expect(region('Next').getByRole('link', { name: '#005' }).getAttribute('href')).toBe(boardHrefOf('progress/gantt/ticket/005'));
  });

  test('a board with no forecast shows no Next', () => {
    renderTicket(BUILDING, { board: { ...BOARD, ticketForecasts: [] } });
    expect(blockTitles()).toEqual(['Artifacts', 'Other moves', 'Facts']);
  });

  test('Facts is a grid, the track\'s branch as Track\'s value with when it is delivered under it, and the attempt under Started', () => {
    renderTicket(BUILDING);
    const facts = region('Facts');
    expect(document.querySelector('.design-system-facts')?.getAttribute('data-layout')).toBe('grid');
    const valueOf = (label: string) => facts.getByText(label).nextElementSibling?.textContent;
    expect(valueOf('track')).toBe('track-accountlands there; delivered when the track merges to main');
    expect(valueOf('started')).toBe('12:41attempt 1');
    expect(valueOf('task')).toBe('#004row of this ticket');
  });
});

describe('the Hooks block', () => {
  test('shows the hook point the ticket waits at, each run with how it ended and User\'s move with why, and the hook points ahead', () => {
    const ticket = hookWaitTicket(STAGING_SMOKE_WAIT);
    renderTicket({ form: 'ticket', ticketId: ticket.id }, { board: withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft'), ticket) });
    const waitingHere = screen.getByRole('region', { name: 'After Approve the code, waiting here' });
    expect(within(waitingHere).getByText('Said no')).toBeDefined();
    const runs = within(waitingHere).getByRole('list', { name: 'Runs of Staging smoke' }).textContent;
    expect(['J40 · Could not run', 'It ran past its bound of 10 minutes.', 'J42 · Said no', 'The checkout page answered 502 on staging.'].filter((shown) => !runs?.includes(shown)))
      .toEqual([]);
    expect(within(waitingHere).getByRole('list', { name: 'Moves by hand on Staging smoke' }).textContent).toContain('Run again by User');
    expect(screen.getByRole('region', { name: 'After the merge, ahead' })).toBeDefined();
  });
});

describe('the live job\'s controls', () => {
  function moreButton(): HTMLElement {
    return screen.getByRole('button', { name: 'More controls for J4 and #004' });
  }

  function stopMenu(): HTMLElement | null {
    return screen.queryByRole('dialog', { name: 'Controls that stop work' });
  }

  function withJob(job: BoardJobDocument): BoardDocument {
    return { ...BOARD, jobs: [job] };
  }

  test('a building ticket names its open incident, then under Watch J4 the message box and More, and no Hold or Park among them', () => {
    renderTicket(BUILDING);
    expect(screen.getByText(/^Open incident/u).textContent).toBe('Open incident I6 on this ticket: sandbox-unavailable, default gate-retry.');
    const group = screen.getByRole('group', { name: 'Builder J4 controls' });
    expect(within(group).getAllByRole('textbox').map((box) => box.getAttribute('aria-label'))).toEqual(['Message J4']);
    expect(within(group).getAllByRole('button').map((button) => button.textContent)).toEqual(['Send message', 'More ···']);
    const lead = document.querySelector('.board-detail-lead');
    expect(lead?.compareDocumentPosition(group)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByText('job')).toBeNull();
  });

  test('Send message posts job-message with the typed text and clears the box', async () => {
    const panel = renderTicket(BUILDING);
    const box = screen.getByRole<HTMLInputElement>('textbox', { name: 'Message J4' });
    act(() => {
      fireEvent.change(box, { target: { value: 'Rebase onto main first' } });
    });
    await clicked(screen.getByRole('button', { name: 'Send message' }));
    expect(panel.sent).toEqual([{
      boardCommandVersion: 6, kind: 'job-message', jobId: 'J4', text: 'Rebase onto main first', pictures: [], incidentId: null
    }]);
    expect(box.value).toBe('');
  });

  test('More lists Wind down, Stop and Fresh agent; Stop J4 is confirmed in place, naming the ticket, its branch and its hold, before it posts', async () => {
    const panel = renderTicket(BUILDING);
    await clicked(moreButton());
    expect(within(stopMenu() as HTMLElement).getAllByRole('button').map((item) => item.firstChild?.textContent)).toEqual(['Wind down J4', 'Stop J4', 'Fresh agent']);
    await clicked(screen.getByRole('button', { name: 'Stop J4' }));
    const confirmation = screen.getByRole('group', { name: 'Confirm stopping J4' });
    expect(confirmation.textContent).toContain('Stop J4 now?');
    expect(confirmation.textContent).toContain('Ends J4\'s session on #004 Example account pages in the middle of its turn.');
    expect(confirmation.textContent).toContain('Branch ticket-004 and its worktree stay as they are.');
    expect(confirmation.textContent).toContain('#004 is held stopped by User (J4) until User unholds it.');
    expect(panel.sent).toEqual([]);
    await clicked(within(confirmation).getByRole('button', { name: 'Stop J4' }));
    expect(panel.sent).toEqual([{
      boardCommandVersion: 6, kind: 'job-stop', jobId: 'J4', mode: 'stop'
    }]);
    expect(stopMenu()).toBeNull();
  });

  test('Wind down and Fresh agent post their own commands once confirmed', async () => {
    const panel = renderTicket(BUILDING);
    await clicked(moreButton());
    await clicked(screen.getByRole('button', { name: 'Wind down J4' }));
    await clicked(within(screen.getByRole('group', { name: 'Confirm winding down J4' })).getByRole('button', { name: 'Wind down J4' }));
    await clicked(moreButton());
    await clicked(screen.getByRole('button', { name: 'Fresh agent' }));
    await clicked(within(screen.getByRole('group', { name: 'Confirm a fresh agent for J4' })).getByRole('button', { name: 'Start fresh agent' }));
    expect(panel.sent).toEqual([
      {
        boardCommandVersion: 6, kind: 'job-stop', jobId: 'J4', mode: 'wind-down'
      },
      {
        boardCommandVersion: 6, kind: 'job-fresh', jobId: 'J4', incidentId: null
      },
    ]);
  });

  test('Cancel puts the item back with nothing sent and the focus on it; Esc closes the menu and hands the focus back to More', async () => {
    const panel = renderTicket(BUILDING);
    await clicked(moreButton());
    await clicked(screen.getByRole('button', { name: 'Stop J4' }));
    await clicked(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Confirm stopping J4' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Stop J4' }));
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(stopMenu()).toBeNull();
    expect(document.activeElement).toBe(moreButton());
    expect(panel.sent).toEqual([]);
  });

  test('a refused stop shows the forge\'s sentence verbatim beside the confirm', async () => {
    const panel = renderTicket(BUILDING);
    panel.answerWith({ verdict: 'refused', refusal: 'Job J4 is already stopping.' });
    await clicked(moreButton());
    await clicked(screen.getByRole('button', { name: 'Stop J4' }));
    const confirmation = screen.getByRole('group', { name: 'Confirm stopping J4' });
    await clicked(within(confirmation).getByRole('button', { name: 'Stop J4' }));
    expect(within(confirmation).getByRole('status').textContent).toBe('Job J4 is already stopping.');
  });

  test('a stopping job shows Stopping. and no controls', () => {
    renderTicket(BUILDING, { board: withJob(exampleDetailJob('J4', '004', { stopRequest: 'stop' })) });
    expect(screen.getByText('Stopping.')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Builder J4 controls' })).toBeNull();
  });

  test('a review job\'s controls are the reviewer\'s, and a ticket with no job has none', () => {
    renderTicket(BUILDING, { board: withJob(exampleDetailJob('J9', '004', { kind: 'review', role: 'reviewer' })) });
    expect(screen.getByRole('group', { name: 'Reviewer J9 controls' })).toBeTruthy();
    cleanup();
    renderTicket({ form: 'ticket', ticketId: '013' });
    expect(screen.queryByRole('button', { name: /^More controls/u })).toBeNull();
    expect(screen.queryByText(/^Open incident/u)).toBeNull();
  });
});

describe('the controls', () => {
  test('a refused move shows the forge\'s sentence verbatim beside the control that drew it', async () => {
    const draft = renderTicket({ form: 'ticket', ticketId: '013' });
    draft.answerWith({ verdict: 'refused', refusal: 'Ticket 013 has no Brief: it cannot be readied.' });
    await clicked(screen.getByRole('button', { name: 'Ready' }));
    const ready = screen.getByRole('button', { name: 'Ready' }).closest('.board-control') as HTMLElement;
    expect(within(ready).getByRole('status').textContent).toBe('Ticket 013 has no Brief: it cannot be readied.');
  });

  test('every command button is disabled while the stream is down, but Watch J4 still leads to the transcript', () => {
    renderTicket({ form: 'ticket', ticketId: '013' }, { availability: 'stream-down' });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Ready' }).disabled).toBe(true);
    cleanup();
    renderTicket(BUILDING, { availability: 'stream-down' });
    expect(screen.getByRole('link', { name: 'Watch J4' }).getAttribute('href')).toBe(boardHrefOf('agents/J4'));
  });
});

describe('what User said on the ticket', () => {
  const ANSWERED = exampleDetailBoard({
    tickets: [exampleDetailTicket('030', {
      acceptanceItems:   [{ label: 'A1', text: 'Retries five times', waived: false }, { label: 'A2', text: 'Logs each retry', waived: true }],
      waivers:           [{ acceptanceItem: 1, reason: 'The vendor caps retries at three.' }],
      answeredQuestions: [{
        askedIn: 'D4', question: 'Which retry cap?', answer: 'Ten minutes.', askedByJobKind: 'plan', answeredAt: exampleStampAt('11:20'),
      }],
    })],
  });

  test('the Overview shows each answered question with who asked, and each waived item with why', () => {
    renderTicket({ form: 'ticket', ticketId: '030' }, { board: ANSWERED });
    const answered = within(screen.getByRole('list', { name: 'Answered questions' }));
    expect(answered.getByText('Which retry cap?')).toBeTruthy();
    expect(answered.getByText('Ten minutes.')).toBeTruthy();
    expect(answered.getByText(/^Asked in D4 by its plan job · answered/u)).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Waived Acceptance items' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'A2 · Logs each retryWaived in the ticket',
      'A1 · Retries five timesWaived by you: The vendor caps retries at three.',
    ]);
  });

  test('a ticket with neither shows neither block, and its facts name no commit', () => {
    renderTicket(BUILDING);
    expect([screen.queryByRole('list', { name: 'Answered questions' }), screen.queryByRole('list', { name: 'Waived Acceptance items' })]).toEqual([null, null]);
    expect(screen.queryByText('commit')).toBeNull();
  });

  test('a ticket waiting for User\'s sign-off leads to its files to sign off', () => {
    const approval = {
      approvalRowId: 'approve-the-spec', waitingSince: exampleStampAt('09:00'), files: [], movePastOffered: false
    };
    const waiting = exampleDetailBoard({ tickets: [exampleDetailTicket('031', { approval })] });
    renderTicket({ form: 'ticket', ticketId: '031' }, { board: waiting });
    expect(screen.getByRole('link', { name: 'Sign off the files' }).getAttribute('href')).toBe(boardHrefOf('artifacts/ticket/031'));
  });
});

describe('a delivery by hand', () => {
  test('a commit that does not resolve is refused in forge\'s words beside Record delivered, and the row stays open', async () => {
    const refusal = 'Commit 0000000 does not resolve in this repository, so ticket #020 was not recorded as delivered. Nothing was written.';
    const reviewed = renderTicket({ form: 'ticket', ticketId: '020' });
    reviewed.answerWith({ verdict: 'refused', refusal });
    await clicked(screen.getByRole('button', { name: 'Delivered by hand…' }));
    act(() => {
      fireEvent.change(screen.getByRole('textbox', { name: 'Commit' }), { target: { value: '0000000' } });
    });
    await clicked(screen.getByRole('button', { name: 'Record delivered' }));
    expect(reviewed.sent.map((command) => (command.kind === 'ticket-deliver-by-hand' ? command.commit : null))).toEqual(['0000000']);
    const group = within(screen.getByRole('group', { name: 'Delivered by hand' }));
    expect(group.getByRole('status').textContent).toBe(refusal);
  });
});
