/**
 * A track's merge to main: Merge to main and Bring main in file their ticket under the press checks and Merge to main freezes the track,
 * and the landing delivers every ticket landed on the track and turns the epic plain. A release reviews then delivers each ticket in the
 * order given and closes the in-progress review bars after the moves; the Board reads no name: a bar is a row with `reviewOf`.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardFixture } from '../../testing/BoardFixtures.ts';
import {
  boardFixture,
  epicFixture,
  refusalDetailOf,
  taskFixture,
  ticketFixture
}                              from '../../testing/BoardFixtures.ts';
import type { TicketStatus }     from './@types/Ticket.ts';
import type { Board }            from './Board.ts';
import { refusalIsBoardRefusal } from './BoardRefusal.ts';

const STARTED_AT  = '2026-09-18T10:00:00+02:00';
const FINISHED_AT = '2026-09-18T12:00:00+02:00';
const RELEASED_AT = '2026-09-18T15:00:00+02:00';

const RELEASE = { branch: 'ticket/example-checkout', commit: 'a1b2c3d4e5f6' } as const;

function ticketInReviewFixture(ticketId: string, taskId: number): ReturnType<typeof ticketFixture> {
  return ticketFixture({
    id:       ticketId,
    status:   'in-review',
    started:  STARTED_AT,
    finished: FINISHED_AT,
    task:     taskId,
  });
}

function rowInReviewFixture(taskId: number, ticketId: string): ReturnType<typeof taskFixture> {
  return taskFixture({
    id:     taskId,
    name:   `#${ticketId} Example checkout page`,
    status: 'in-review',
    start:  STARTED_AT,
    end:    FINISHED_AT,
    ticket: ticketId,
  });
}

function reviewBarFixture(taskId: number, ticketId: string, status: 'in-progress' | 'delivered'): ReturnType<typeof taskFixture> {
  return taskFixture({
    id:       taskId,
    name:     `Review 1 #${ticketId} — Example checkout page`,
    status,
    start:    FINISHED_AT,
    reviewOf: ticketId,
  });
}

function bundleInReviewFixture(): BoardFixture {
  return boardFixture({
    tasks: [
      rowInReviewFixture(1, '001'),
      rowInReviewFixture(2, '002'),
      reviewBarFixture(3, '001', 'delivered'),
      reviewBarFixture(4, '001', 'in-progress'),
      reviewBarFixture(5, '002', 'in-progress'),
      taskFixture({
        id:     6,
        name:   'Review 2 #001 — Example checkout page',
        status: 'in-progress',
        start:  FINISHED_AT,
      }),
    ],
    tickets: [ticketInReviewFixture('001', 1), ticketInReviewFixture('002', 2)],
  });
}

const TRACK = 'example-shop';

const MERGE_LANDING = { branch: 'ticket-009', commit: 'f60718293a4b5c6d7e8f901234567890123456ab' } as const;

/** Track `example-shop`: 001 and 002 landed on it (reviewed), 003 abandoned on it, 004 a reviewed ticket of the main line. */
function landedTrackFixture(overrides: { thirdStatus?: TicketStatus } = {}): BoardFixture {
  const trackTicket = (ticketId: string, taskId: number, status: TicketStatus): ReturnType<typeof ticketFixture> => ticketFixture({
    id:       ticketId,
    status,
    started:  STARTED_AT,
    finished: FINISHED_AT,
    task:     taskId,
    epics:    [TRACK],
  });
  return boardFixture({
    tasks: [1, 2, 3, 4].map((taskId) => taskFixture({
      id:     taskId,
      name:   `#00${taskId} Example checkout step`,
      status: 'reviewed',
      start:  STARTED_AT,
      end:    FINISHED_AT,
      ticket: `00${taskId}`,
    })),
    epics:   [epicFixture({ key: TRACK, title: 'Example shop', track: { kind: 'normal' } })],
    tickets: [
      trackTicket('001', 1, 'reviewed'),
      trackTicket('002', 2, 'reviewed'),
      trackTicket('003', 3, overrides.thirdStatus ?? 'abandoned'),
      ticketFixture({ id: '004', status: 'reviewed', task: 4 }),
    ],
  });
}

function mergeTicketDraft(ticketId = '009'): ReturnType<typeof ticketFixture> {
  return ticketFixture({
    id: ticketId, title: 'Merge track-example-shop into main', status: 'draft', entity: 'web'
  });
}

function fileAndStartMergeToMain(board: Board): void {
  board.fileTrackMergeTicket(TRACK, 'merge-to-main', mergeTicketDraft(), RELEASED_AT);
  board.moveTicket('009', 'in-progress', { checksLegality: true }, RELEASED_AT);
  board.moveTicket('009', 'in-review', { checksLegality: true }, RELEASED_AT);
}

describe('filing a track-merge ticket', () => {
  test('Merge to main files the ticket committed, high, on the track and of no entity, and freezes the track', () => {
    const { board, records } = landedTrackFixture();
    const filed              = board.fileTrackMergeTicket(TRACK, 'merge-to-main', mergeTicketDraft(), RELEASED_AT);

    expect(filed.ticketId).toBe('009');
    expect(board.ticketByReference('009')?.frontmatter).toMatchObject({
      status: 'committed', priority: 'high', type: 'ticket', epics: [TRACK], trackMerge: 'merge-to-main',
    });
    expect(board.ticketByReference('009')?.frontmatter.entity).toBeUndefined();
    expect(board.ticketLineOf('009')).toEqual({ kind: 'track', epicKey: TRACK, merge: 'merge-to-main' });
    expect(board.trackIsFrozen(TRACK)).toBe(true);
    expect(board.trackFactsOf(TRACK)).toMatchObject({ state: 'merging-to-main', mergeTicketId: '009' });
    expect(records.map((record) => record.kind)).toEqual(['ticket-filed', 'ticket-committed', 'track-merge-filed']);
  });

  test('Merge to main is refused while a ticket of the track is unsettled, naming each', () => {
    const { board } = landedTrackFixture({ thirdStatus: 'in-review' });
    expect(refusalDetailOf(() => board.fileTrackMergeTicket(TRACK, 'merge-to-main', mergeTicketDraft(), RELEASED_AT)))
      .toEqual({ reason: 'track-has-unsettled-tickets', epicKey: TRACK, ticketIds: ['003'] });
  });

  test('Merge to main is refused for a plain epic, a frozen track and a track where nothing landed', () => {
    const plain = boardFixture({ epics: [epicFixture({ key: 'example-plain' })] });
    expect(refusalDetailOf(() => plain.board.fileTrackMergeTicket('example-plain', 'merge-to-main', mergeTicketDraft(), RELEASED_AT)))
      .toEqual({ reason: 'not-a-track', epicKey: 'example-plain' });

    const frozen = landedTrackFixture();
    frozen.board.fileTrackMergeTicket(TRACK, 'merge-to-main', mergeTicketDraft(), RELEASED_AT);
    expect(refusalDetailOf(() => frozen.board.fileTrackMergeTicket(TRACK, 'bring-main-in', mergeTicketDraft('010'), RELEASED_AT)))
      .toEqual({ reason: 'track-is-merging-to-main', epicKey: TRACK, mergeTicketId: '009' });

    const empty = boardFixture({
      epics:   [epicFixture({ key: TRACK, track: { kind: 'normal' } })],
      tickets: [ticketFixture({ id: '001', status: 'abandoned', epics: [TRACK] })],
    });
    expect(refusalDetailOf(() => empty.board.fileTrackMergeTicket(TRACK, 'merge-to-main', mergeTicketDraft(), RELEASED_AT)))
      .toEqual({ reason: 'track-has-nothing-landed', epicKey: TRACK });
  });

  test('Bring main in is filed while tickets are unsettled, locks Merge to main until it lands, and is refused a second time', () => {
    const { board } = landedTrackFixture({ thirdStatus: 'committed' });
    board.fileTrackMergeTicket(TRACK, 'bring-main-in', mergeTicketDraft(), RELEASED_AT);

    expect(board.trackFactsOf(TRACK)).toMatchObject({ state: 'open', bringMainInTicketId: '009', unsettledTicketIds: ['003', '009'] });
    expect(refusalDetailOf(() => board.fileTrackMergeTicket(TRACK, 'bring-main-in', mergeTicketDraft('010'), RELEASED_AT)))
      .toEqual({ reason: 'bring-main-in-already-open', epicKey: TRACK, ticketId: '009' });
    expect(board.trackCommandRefusalOf(TRACK, 'track-merge-to-main')).toEqual({ reason: 'track-has-unsettled-tickets', epicKey: TRACK, ticketIds: ['003', '009'] });
  });
});

describe('delivering a track on its merge to main', () => {
  test('every ticket landed on the track is delivered with the merge ticket, the mark goes and mergedToMainAt is set', () => {
    const { board, records, tickets } = landedTrackFixture();
    fileAndStartMergeToMain(board);
    records.length = 0;
    board.deliverTrack(TRACK, '009', MERGE_LANDING, RELEASED_AT);

    expect(tickets.map((ticket) => [ticket.frontmatter.id, ticket.frontmatter.status])).toEqual([
      ['001', 'delivered'], ['002', 'delivered'], ['003', 'abandoned'], ['004', 'reviewed'], ['009', 'delivered'],
    ]);
    expect(board.epicByKey(TRACK)?.frontmatter.track).toBeUndefined();
    expect(board.epicByKey(TRACK)?.frontmatter.mergedToMainAt).toBe(RELEASED_AT);
    expect(board.trackFactsOf(TRACK)).toBeNull();
    expect(board.ticketLineOf('001')).toEqual({ kind: 'main-line' });
    expect(records.at(-1)).toMatchObject({ kind: 'track-merged-to-main', epicKey: TRACK, fields: { commit: MERGE_LANDING.commit, ticketIds: ['009', '001', '002'] } });
    expect(records.filter((record) => record.kind === 'ticket-approved').map((record) => 'ticketId' in record && record.ticketId)).toEqual(['009']);
  });

  test('a proto-track\'s own gate set leaves pipeline.json with its mark', () => {
    const { board, records, tickets } = landedTrackFixture();
    board.setNoGates(RELEASED_AT);
    board.setTrackKind(TRACK, 'proto', null, RELEASED_AT);
    expect(board.pipeline()?.tracks).toBeDefined();
    fileAndStartMergeToMain(board);
    board.deliverTrack(TRACK, '009', MERGE_LANDING, RELEASED_AT);

    expect(board.pipeline()?.tracks).toBeUndefined();
    expect(board.pipelineChanged()).toBe(true);
    expect(tickets.length).toBe(5);
    expect(records.some((record) => record.kind === 'track-merged-to-main')).toBe(true);
  });

  test('a former track is a plain epic that awaits its cleanup once no job works a ticket naming it', () => {
    const { board } = landedTrackFixture();
    fileAndStartMergeToMain(board);
    board.deliverTrack(TRACK, '009', MERGE_LANDING, RELEASED_AT);
    expect(board.mergedTrackKeysAwaitingCleanup()).toEqual([TRACK]);
    expect(refusalDetailOf(() => board.setTicketLine(['004'], { kind: 'new-track', proposal: { epicKey: TRACK, title: 'Again', kind: 'normal' } }, RELEASED_AT)))
      .toEqual({ reason: 'track-of-a-started-ticket', ticketId: '004', status: 'reviewed' });
  });
});

describe('releaseTickets', () => {
  test('a ticket is reviewed and then delivered, with the branch and the commit recorded, and its row follows', () => {
    const { board, progress, records } = boardFixture({ tasks: [rowInReviewFixture(1, '001')], tickets: [ticketInReviewFixture('001', 1)] });
    const released                     = board.releaseTickets(['001'], RELEASE, RELEASED_AT);

    expect(released.tickets[0]?.frontmatter).toMatchObject({
      status:    'delivered',
      finished:  FINISHED_AT,
      delivered: RELEASED_AT,
      branch:    RELEASE.branch,
      commit:    RELEASE.commit,
    });
    expect(progress.tasks[0]).toMatchObject({ status: 'delivered', reviewed: RELEASED_AT });
    expect(records.map((record) => record.kind)).toEqual(['ticket-approved', 'ticket-delivered']);
    expect(released.closedReviewBars).toEqual([]);
  });

  test('the log holds two moves per ticket in the order given, then one closure per review bar', () => {
    const { board, records } = bundleInReviewFixture();
    const released           = board.releaseTickets(['002', '001', '002'], RELEASE, RELEASED_AT);

    expect(released.tickets.map((ticket) => ticket.frontmatter.id)).toEqual(['002', '001']);
    expect(records.map((record) => [record.kind, 'ticketId' in record ? record.ticketId : null])).toEqual([
      ['ticket-approved', '002'],
      ['ticket-delivered', '002'],
      ['ticket-approved', '001'],
      ['ticket-delivered', '001'],
      ['review-bar-closed', '001'],
      ['review-bar-closed', '002'],
    ]);
    expect(released.logged).toEqual(records);
  });

  // The reviewer releases as the last step of its pass, so its bar ends here; the Board reads no name.
  test('every review bar of the bundle in progress is closed, and an earlier bar and a record without reviewOf are left alone', () => {
    const { board, progress } = bundleInReviewFixture();
    const earlierBar          = structuredClone(progress.tasks[2]);
    const released            = board.releaseTickets(['001', '002'], RELEASE, RELEASED_AT);

    expect(released.closedReviewBars.map((bar) => bar.id)).toEqual([4, 5]);
    expect(progress.tasks.filter((task) => task.id === 4 || task.id === 5).map((bar) => [bar.status, bar.end])).toEqual([
      ['delivered', RELEASED_AT],
      ['delivered', RELEASED_AT],
    ]);
    expect(progress.tasks[2]).toEqual(earlierBar);
    expect(progress.tasks[5]?.status).toBe('in-progress');
  });

  test('a ticket that cannot be released is a caller\'s mistake rather than a refusal, and nothing changes', () => {
    const {
      board,
      progress,
      tickets,
      records,
    } = boardFixture({ tickets: [ticketInReviewFixture('001', 1), ticketFixture({ id: '002', status: 'committed' })] });
    const progressBefore = structuredClone(progress);
    const ticketsBefore  = structuredClone(tickets);

    let thrown: unknown;
    try {
      board.releaseTickets(['001', '002'], RELEASE, RELEASED_AT);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);
    expect(refusalIsBoardRefusal(thrown)).toBe(false);
    expect(progress).toEqual(progressBefore);
    expect(tickets).toEqual(ticketsBefore);
    expect(records).toEqual([]);
  });
});
