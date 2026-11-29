/**
 * "Where it lands" in a happy-dom document, against a fake command client: the proposal shows with its reason, Make ready sends the line
 * and then the ready in that order, joining an open track sends that track, and a new track with no name sends nothing.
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

import { ControlSurroundingsContext }                from '../../shared/commands/ControlAvailability.ts';
import { routedOnTab }                               from '../../testing/DetailRoutingFixture.ts';
import { fakeControlSurroundingsOf }                 from '../../testing/FakeControlSurroundings.ts';
import { exampleTicketsBoard, exampleTicketsTicket } from '../../testing/TicketsBoardFixture.ts';
import { exampleTrack }                              from '../../testing/TrackBoardFixture.ts';
import { WhereItLands }                              from './WhereItLands.tsx';
import { WhereItLandsModelUtil }                     from './WhereItLandsModel.ts';

const PROPOSING = exampleTicketsTicket('31', {
  status:        'ready-for-review',
  trackProposal: {
    epicKey: 'example-search', title: 'Example search', kind: 'normal', reason: 'Search lands apart from main.'
  },
  offers: { kinds: ['ticket-track-set', 'ticket-ready'], priorityChoices: [] },
});

const BOARD = exampleTicketsBoard({
  tickets: [PROPOSING],
  epics:   [{
    key: 'example-checkout', title: 'Example checkout track', slot: 3, track: exampleTrack()
  }],
});

afterEach(cleanup);

function renderWhereItLands() {
  const fake = fakeControlSurroundingsOf();
  render(
    <ControlSurroundingsContext.Provider value={fake.surroundings}>
      {routedOnTab('tickets', <WhereItLands ticketId="31" model={WhereItLandsModelUtil.whereItLandsOf(PROPOSING, BOARD)} />).element}
    </ControlSurroundingsContext.Provider>,
  );
  return fake;
}

async function clicked(element: HTMLElement): Promise<void> {
  await act(async () => {
    fireEvent.click(element);
    await Promise.resolve();
  });
}

describe('where it lands', () => {
  test('shows the product owner\'s proposal with its reason, and its branch to be', () => {
    renderWhereItLands();
    expect(within(screen.getByRole('region', { name: 'Proposed track' })).getByText('Search lands apart from main.')).toBeDefined();
    expect(screen.getByText('Its branch: track-example-search')).toBeDefined();
  });

  test('Make ready sends the proposed line, then the ready', async () => {
    const fake = renderWhereItLands();
    await clicked(screen.getByRole('button', { name: 'Make ready' }));
    expect(fake.sent.map((command) => command.kind)).toEqual(['ticket-track-set', 'ticket-ready']);
  });

  test('joining an open track sends that track', async () => {
    const fake = renderWhereItLands();
    fireEvent.change(screen.getByLabelText('Track'), { target: { value: 'example-checkout' } });
    await clicked(screen.getByRole('button', { name: 'Save' }));
    expect(fake.sent).toEqual([expect.objectContaining({ kind: 'ticket-track-set', line: { kind: 'track', epicKey: 'example-checkout' } })]);
  });

  test('Main line sends the main line', async () => {
    const fake = renderWhereItLands();
    await clicked(screen.getByRole('button', { name: 'Main line' }));
    await clicked(screen.getByRole('button', { name: 'Save' }));
    expect(fake.sent).toEqual([expect.objectContaining({ kind: 'ticket-track-set', line: { kind: 'main-line' } })]);
  });

  test('a new track with no name sends nothing', async () => {
    const fake = renderWhereItLands();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: '' } });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true);
    expect(fake.sent).toEqual([]);
  });
});
