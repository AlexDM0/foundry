/**
 * The parts every detail form is built from: a track ticket's landing on the branch the forge names and the merge ticket it is delivered
 * with, the track's merge tickets naming the merge; a paused build's `since … · …` against the handed-in now; log lines claimed by ids or
 * a note's sentence; stamps as written.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardLogEntryDocument, BoardTicketDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import {
  EXAMPLE_DETAIL_FORMAT,
  exampleDetailRow,
  exampleDetailTicket,
  exampleStampAt
} from '../../testing/DetailBoardFixture.ts';
import { exampleTrack, exampleTrackEpic } from '../../testing/TrackBoardFixture.ts';
import { DetailFactsModel }               from './DetailFactsModel.ts';

describe('the track fact', () => {
  const epics = [
    exampleTrackEpic({ key: 'account', title: 'Example account', track: exampleTrack({ branch: 'example/track-account' }) }),
    exampleTrackEpic({ key: 'search', title: 'Example search', track: exampleTrack({ branch: 'track-search', state: 'merging-to-main', mergeTicketId: '040' }) }),
  ];
  const trackLandingOf = (ticket: BoardTicketDocument, form: 'ticket' | 'ticket-row' = 'ticket') => DetailFactsModel.trackLandingOf(ticket, epics, form);

  test('a ticket of a track lands on the branch the forge names, its namespace included, and is delivered with the track', () => {
    expect(trackLandingOf(exampleDetailTicket('003', { track: 'account', epics: ['account'] })))
      .toEqual({ branch: 'example/track-account', relation: 'lands-on-track', links: [] });
    expect(trackLandingOf(exampleDetailTicket('004', { track: 'account', status: 'reviewed' }))?.relation).toBe('landed-on-track');
  });

  test('while the track merges to main, its tickets link the merge ticket in the form the panel shows', () => {
    expect(trackLandingOf(exampleDetailTicket('007', { track: 'search', status: 'reviewed' }), 'ticket-row')?.links)
      .toEqual([{ text: '#040', item: { form: 'ticket-row', ticketId: '040' } }]);
  });

  test('the track\'s own merge tickets name the merge, not a delivery', () => {
    expect(trackLandingOf(exampleDetailTicket('040', { track: 'search', trackMerge: 'merge-to-main' }))).toEqual({ branch: 'track-search', relation: 'merge-to-main', links: [] });
    expect(trackLandingOf(exampleDetailTicket('041', { track: 'account', trackMerge: 'bring-main-in' }))?.relation).toBe('bring-main-in');
  });

  test('a ticket on the main line has no track fact', () => {
    expect(DetailFactsModel.trackLandingFactsOf(exampleDetailTicket('010', { epics: ['account'] }), epics, 'ticket')).toEqual([]);
  });
});

describe('the pause facts', () => {
  const pausedRow = exampleDetailRow(4, {
    ticket:  '004',
    status:  'paused',
    note:    'Waiting on the example vendor',
    history: [
      { status: 'in-progress', at: exampleStampAt('09:00') },
      { status: 'paused', at: exampleStampAt('10:00') },
      { status: 'in-progress', at: exampleStampAt('10:30') },
      { status: 'paused', at: exampleStampAt('11:45') },
    ],
  });

  test('count from the last pause against the handed-in now, the full stamp on hover, then the row note', () => {
    expect(DetailFactsModel.pauseFactsOf('paused', pausedRow, EXAMPLE_DETAIL_FORMAT)).toEqual([
      {
        kind: 'text', label: 'paused', text: 'since 11:45 · 1h 51m', title: '2026-09-18 11:45'
      },
      { kind: 'text', label: 'row note', text: 'Waiting on the example vendor' },
    ]);
  });

  test('are absent unless the Board shows the ticket paused', () => {
    expect(DetailFactsModel.pauseFactsOf('in-progress', pausedRow, EXAMPLE_DETAIL_FORMAT)).toEqual([]);
  });
});

describe('the task fact', () => {
  test('reads the row label and opens the row form of the ticket\'s row', () => {
    expect(DetailFactsModel.taskFactsOf(exampleDetailTicket('004', { task: 9 }))).toEqual([
      { kind: 'links', label: 'task', links: [{ text: '#004', item: { form: 'task-row', taskId: 9 } }] },
    ]);
  });
});

describe('the stamps', () => {
  test('are sliced as written and shortened against the viewer\'s day, the full stamp kept for the hover', () => {
    expect(DetailFactsModel.stampFactsOf([
      ['filed', '2025-12-31T23:48:00+01:00'],
      ['started', '2026-09-18T10:15:00-05:00'],
      ['finished', null],
    ], EXAMPLE_DETAIL_FORMAT)).toEqual([
      { kind: 'stamp', label: 'filed', stamp: { shortText: '2025-12-31 23:48', fullText: '2025-12-31 23:48' } },
      { kind: 'stamp', label: 'started', stamp: { shortText: '10:15', fullText: '2026-09-18 10:15' } },
    ]);
  });
});

describe('the log', () => {
  const log: readonly BoardLogEntryDocument[] = [
    {
      at: exampleStampAt('09:00'), text: 'Ticket #012 started', taskIds: [9], ticketIds: ['012']
    },
    {
      at: exampleStampAt('09:30'), text: 'Ticket #013 waits on #012', taskIds: [], ticketIds: ['013']
    },
    {
      at: exampleStampAt('10:00'), text: 'Note naming task #9 by its sentence', taskIds: null, ticketIds: null
    },
    {
      at: exampleStampAt('10:00'), text: 'Note naming ticket #0120 alone', taskIds: null, ticketIds: null
    },
    {
      at: exampleStampAt('08:00', '2026-09-17'), text: 'Backfilled line about the row', taskIds: [9], ticketIds: []
    },
  ];

  test('claims a line by its ids or, for a note, its sentence, never by a number an id-carrying line names, newest first', () => {
    expect(DetailFactsModel.logLinesOf(log, 9, '012', EXAMPLE_DETAIL_FORMAT).map((line) => [line.stamp.shortText, line.text])).toEqual([
      ['10:00', 'Note naming task #9 by its sentence'],
      ['09:00', 'Ticket #012 started'],
      ['09-17 08:00', 'Backfilled line about the row'],
    ]);
  });

  test('a ticket no line names has an empty log', () => {
    expect(DetailFactsModel.logLinesOf(log, null, '014', EXAMPLE_DETAIL_FORMAT)).toEqual([]);
  });
});
