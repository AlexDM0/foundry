/**
 * The Tracks section and a track's page against fake controls: the card leads the Epics tab, a refused Merge to main keeps the forge's
 * sentence, Bring main in sends, the kind switch waits for its ticket, Remove cancels it, and the tickets say which gate set each ran.
 */
import {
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
import type { ReactElement } from 'react';

import { FinishedWorkWindowContext }                 from '../../shared/FinishedWorkWindow.ts';
import { boardHrefOf }                               from '../../testing/BoardRouteSurroundings.tsx';
import { ticketCountByStatusOf }                     from '../../testing/BoardStateFixture.ts';
import { routedOnTab }                               from '../../testing/DetailRoutingFixture.ts';
import { clickSettled, fakeControls }                from '../../testing/FakeControls.ts';
import { exampleTicketsBoard, exampleTicketsTicket } from '../../testing/TicketsBoardFixture.ts';
import { exampleTrack, exampleTrackOffers }          from '../../testing/TrackBoardFixture.ts';
import { EpicsView }                                 from './EpicsView.tsx';
import { TrackPage }                                 from './TrackPage.tsx';

const NOW = new Date('2026-10-28T12:00:00').getTime();

const TICKETS = [
  exampleTicketsTicket('226', { status: 'in-progress', epics: ['example-checkout'], track: 'example-checkout' }),
  exampleTicketsTicket('227', { status: 'reviewed', epics: ['example-checkout'], track: 'example-checkout' }),
];

function boardOf(trackChanges: Parameters<typeof exampleTrack>[0] = {}) {
  const board = exampleTicketsBoard({
    tickets: TICKETS,
    epics:   [
      { key: 'billing', title: 'Example billing', slot: 4 },
      {
        key:   'example-checkout',
        title: 'Example checkout track',
        slot:  3,
        track: exampleTrack({
          unsettledTicketIds: ['226'],
          ticketGateSets:     [{ ticketId: '226', gateSet: 'current' }, { ticketId: '227', gateSet: 'an-earlier-set' }],
          offers:             exampleTrackOffers({ 'track-merge-to-main': 'Waits on #226.' }),
          ...trackChanges,
        }),
      },
    ],
  });
  const epics = board.page.facts.epics.map((epic) => (epic.track === null ? epic : { ...epic, ticketCountByStatus: ticketCountByStatusOf({ 'in-progress': 1, 'reviewed': 1 }) }));
  return { ...board, page: { ...board.page, facts: { ...board.page.facts, epics } } };
}

function windowed(element: ReactElement) {
  const finishedWorkWindow = {
    choice: 'all', cutoffEpochMilliseconds: 0, nowEpochMilliseconds: NOW, showAll: () => undefined
  } as const;
  return <FinishedWorkWindowContext.Provider value={finishedWorkWindow}>{element}</FinishedWorkWindowContext.Provider>;
}

afterEach(cleanup);

describe('the Tracks section', () => {
  test('leads the Epics tab with a card per track, and the track leaves the epic cards', () => {
    fakeControls().render(windowed(routedOnTab('epics', <EpicsView board={boardOf()} pointedEpicKey={null} connection="live" />).element));
    const tracks = within(screen.getByRole('region', { name: 'Tracks' }));
    expect(tracks.getByRole('article', { name: 'Example checkout track' })).toBeDefined();
    expect(screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'))).toEqual(['Example checkout track', 'Example billing']);
  });

  test('a refused Merge to main stays disabled with the forge\'s own sentence; Bring main in sends its command', async () => {
    const controls = fakeControls();
    controls.render(windowed(routedOnTab('epics', <EpicsView board={boardOf()} pointedEpicKey={null} connection="live" />).element));
    const card = within(screen.getByRole('article', { name: 'Example checkout track' }));
    expect(card.getByRole<HTMLButtonElement>('button', { name: 'Merge to main' }).disabled).toBe(true);
    expect(card.getByText('Waits on #226.')).toBeDefined();
    await clickSettled(card.getByRole('button', { name: 'Bring main in' }));
    expect(controls.sent).toEqual([expect.objectContaining({ kind: 'track-bring-main-in', epicKey: 'example-checkout' })]);
  });
});

describe('a track\'s page', () => {
  function renderPage(board = boardOf()) {
    const controls = fakeControls();
    controls.render(windowed(routedOnTab('epics', <TrackPage board={board} queuedTicketIds={[]} epicKey="example-checkout" />).element));
    return controls;
  }

  test('the kind switch sends the other kind after the ticket chosen', async () => {
    const controls = renderPage();
    fireEvent.change(screen.getByLabelText('When'), { target: { value: '226' } });
    await clickSettled(screen.getByRole('button', { name: 'Switch to a proto-track' }));
    expect(controls.sent).toEqual([expect.objectContaining({
      kind: 'track-kind-set', epicKey: 'example-checkout', trackKind: 'proto', afterTicketId: '226'
    })]);
  });

  test('a waiting switch reads as when it fires, and Remove cancels it', async () => {
    const controls = renderPage(boardOf({ pendingKindSwitch: { kind: 'proto', afterTicketId: '226' } }));
    expect(screen.getByText('Becomes a proto-track after #226 lands')).toBeDefined();
    await clickSettled(screen.getByRole('button', { name: 'Remove' }));
    expect(controls.sent).toEqual([expect.objectContaining({ kind: 'track-kind-switch-cancel', epicKey: 'example-checkout' })]);
  });

  test('each ticket says which gate set it ran, and a delivered dependency the track lacks is named', () => {
    renderPage(boardOf({ dependenciesNotBroughtIn: [{ ticketId: '226', dependencyTicketId: '219' }] }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows.map((row) => row.querySelector('.board-track-tickets-gate-set')?.textContent)).toEqual(['the board\'s gates', 'an earlier gate set: regates']);
    expect(screen.getByRole('note').textContent).toBe('#226 waits on #219, delivered to main after main last came into this track: Bring main in to build with it.');
  });

  test('a ticket opens over the track\'s page and keeps it, so closing the panel goes back to the page', () => {
    const opened = routedOnTab('epics', <TrackPage board={boardOf()} queuedTicketIds={[]} epicKey="example-checkout" />, null, [], 'track/example-checkout');
    fakeControls().render(windowed(opened.element));
    const ticketLink = within(screen.getByRole('table')).getAllByRole('link')[0];
    expect(ticketLink?.getAttribute('href')).toBe(boardHrefOf('epics/track/example-checkout/ticket/226'));
  });

  test('a key that names no track says so', () => {
    fakeControls().render(windowed(routedOnTab('epics', <TrackPage board={boardOf()} queuedTicketIds={[]} epicKey="billing" />).element));
    expect(screen.getByRole('heading', { name: 'No such track' })).toBeDefined();
  });
});
