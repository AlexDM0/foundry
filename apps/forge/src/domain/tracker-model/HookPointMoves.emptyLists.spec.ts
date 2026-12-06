/**
 * With empty lists every path runs through its hook point's entry and leave in one change: the ticket never waits, no hook point record
 * is written, and the records are those the path wrote before hook points existed. So a person notices nothing, and the frozen route of
 * one ticket holds with no amendment.
 */
import { describe, expect, test } from 'bun:test';

import { epicFixture, taskFixture, ticketFixture } from '../../testing/BoardFixtures.ts';
import { approveTheCodeOf }                        from '../../testing/CodeApprovalQueue.ts';
import { EXAMPLE_GREEN_TREE }                      from '../../testing/GreenQueue.ts';
import { versionOfTextFixture }                    from '../../testing/TicketDocumentFixtures.ts';
import type { LogRecord }                          from './@types/LogRecord.ts';
import type { TicketFrontmatter }                  from './@types/Ticket.ts';
import type { Board }                              from './Board.ts';
import type { HookPointArrival }                   from './HookPointMoves.ts';
import type { DocumentMoveJudges }                 from './TicketDocuments.ts';
import {
  HOOK_POINT_AT,
  hookPointWorldOf,
  NO_BODY_GAPS,
  type HookPointWorld,
  type HookPointWorldOptions
} from './testing/HookPointWorld.ts';

const AT = HOOK_POINT_AT;

const HEAD_COMMIT = 'c0ffee0123456789abcdef0123456789abcdef01';

interface EmptyListCase {
  name:          string;
  ticket:        Partial<TicketFrontmatter> & Pick<TicketFrontmatter, 'status'>;
  world?:        Omit<HookPointWorldOptions, 'tickets' | 'lists'>;
  green?:        boolean;
  queued?:       boolean;
  enter:         (board: Board) => unknown;
  /** The records the path wrote before hook points, in their order. */
  recordedKinds: readonly LogRecord['kind'][];
}

function arrivalOf(hookPoint: HookPointArrival['hookPoint'], entry: HookPointArrival['entry'], target = 'main'): HookPointArrival {
  return { hookPoint, entry, handedOver: { commit: HEAD_COMMIT, tree: EXAMPLE_GREEN_TREE, target } };
}

const EMPTY_LIST_CASES: EmptyListCase[] = [
  {
    name:          'a submit with ticket review off commits',
    ticket:        { status: 'draft' },
    world:         { ticketReviewIsOn: false },
    enter:         (board) => board.submitDraftTickets(['001'], NO_BODY_GAPS, AT),
    recordedKinds: ['ticket-committed'],
  },
  {
    name:          'a submit with ticket review on puts the ticket before User\'s review',
    ticket:        { status: 'draft' },
    enter:         (board) => board.submitDraftTickets(['001'], NO_BODY_GAPS, AT),
    recordedKinds: ['ticket-submitted-for-review'],
  },
  {
    name:          'User\'s ready of a draft commits it',
    ticket:        { status: 'draft' },
    enter:         (board) => board.readyTicketsOfUser(['001'], NO_BODY_GAPS, AT),
    recordedKinds: ['ticket-committed'],
  },
  {
    name:          'User\'s ready of a ticket before review commits it',
    ticket:        { status: 'ready-for-review' },
    enter:         (board) => board.readyTicketsOfUser(['001'], NO_BODY_GAPS, AT),
    recordedKinds: ['ticket-committed'],
  },
  {
    name:          'a finder\'s abandon puts its draft finding before User\'s review',
    ticket:        { status: 'draft' },
    enter:         (board) => board.enterHookPoint('001', { hookPoint: 'after-the-spec-or-ticket-step', entry: 'finder-abandoned', handedOver: null }, AT),
    recordedKinds: ['ticket-submitted-for-review'],
  },
  {
    name:          'a reopen moves nothing further',
    ticket:        { status: 'committed', task: 1 },
    enter:         (board) => board.enterHookPoint('001', { hookPoint: 'after-the-ticket', entry: 'reopened', handedOver: null }, AT),
    recordedKinds: [],
  },
  {
    name:          'a build ended with the review phase on moves into review',
    ticket:        { status: 'in-progress', task: 1, branch: 'forge/001' },
    world:         { reviewIsOn: true },
    enter:         (board) => board.enterHookPoint('001', arrivalOf('after-the-build', 'built'), AT),
    recordedKinds: ['ticket-finished'],
  },
  {
    name:          'a build ended with the review phase off moves into review and is queued on its current green',
    ticket:        { status: 'in-progress', task: 1 },
    green:         true,
    enter:         (board) => board.enterHookPoint('001', arrivalOf('after-the-build', 'built'), AT),
    recordedKinds: ['ticket-finished', 'merge-queued'],
  },
  {
    name:          'a build ended on a green the pipeline changed under moves into review unqueued',
    ticket:        { status: 'in-progress', task: 1 },
    enter:         (board) => board.enterHookPoint('001', arrivalOf('after-the-build', 'built'), AT),
    recordedKinds: ['ticket-finished'],
  },
  {
    name:          'a review ended is queued on its current green',
    ticket:        { status: 'in-review', task: 1 },
    world:         { reviewIsOn: true },
    green:         true,
    enter:         (board) => board.enterHookPoint('001', arrivalOf('after-the-review', 'reviewed'), AT),
    recordedKinds: ['merge-queued'],
  },
  {
    name:          'a stale green gated green again is queued',
    ticket:        { status: 'in-review', task: 1 },
    world:         { reviewIsOn: true },
    green:         true,
    enter:         (board) => board.enterHookPoint('001', arrivalOf('after-the-review', 'regated'), AT),
    recordedKinds: ['merge-queued'],
  },
  {
    name:          'a green found current again with the review phase off is queued',
    ticket:        { status: 'in-review', task: 1 },
    green:         true,
    enter:         (board) => board.enterHookPoint('001', arrivalOf('after-the-build', 'requeued'), AT),
    recordedKinds: ['merge-queued'],
  },
  {
    name:          'a track\'s ticket queued while User approves the code passes the hook point after Approve the code at once',
    ticket:        { status: 'in-review', task: 1, epics: ['shop'] },
    world:         { reviewIsOn: true, mergeApprovalIsOn: true, epics: [epicFixture({ key: 'shop', title: 'Shop', track: { kind: 'normal' } })] },
    green:         true,
    enter:         (board) => board.enterHookPoint('001', arrivalOf('after-the-review', 'reviewed', 'track-shop'), AT),
    recordedKinds: ['merge-queued'],
  },
  {
    name:          'User\'s approval of the code records its review\'s start and the sign-off',
    ticket:        { status: 'in-review', task: 1 },
    world:         { mergeApprovalIsOn: true },
    queued:        true,
    enter:         (board) => approveTheCodeOf(board, '001', AT),
    recordedKinds: ['code-review-started', 'sign-off'],
  },
  {
    name:          'a delivery by hand moves nothing further',
    ticket:        { status: 'delivered', task: 1 },
    enter:         (board) => board.enterHookPoint('001', { hookPoint: 'after-the-merge', entry: 'delivered-by-hand', handedOver: null }, AT),
    recordedKinds: [],
  },
  {
    name:          'a landing delivers the ticket',
    ticket:        { status: 'in-review', task: 1 },
    enter:         (board) => board.releaseTickets(['001'], { branch: 'main', commit: HEAD_COMMIT }, AT),
    recordedKinds: ['ticket-approved', 'ticket-delivered'],
  },
];

describe.each(EMPTY_LIST_CASES)('with no hooks, $name', (emptyListCase) => {
  test('in the same change, writing no hook point record and storing no state', () => {
    const { status, ...fields } = emptyListCase.ticket;
    const world = hookPointWorldOf({
      tickets: [ticketFixture({ id: '001', status, ...fields })],
      tasks:   fields.task === undefined ? [] : [taskFixture({ id: 1, ticket: '001', status: status === 'draft' || status === 'ready-for-review' ? 'committed' : status })],
      ...(emptyListCase.world ?? {}),
    });
    if (emptyListCase.green === true || emptyListCase.queued === true) {
      world.board.recordPipelineJudgedBy('001', EXAMPLE_GREEN_TREE, world.board.gateRunStampOf('001', 'review'), AT);
    }
    if (emptyListCase.queued === true) world.board.queueTicketForMerge('001', 'main', EXAMPLE_GREEN_TREE, AT);
    const recordsBefore = world.records.length;
    emptyListCase.enter(world.board);
    expect(world.records.slice(recordsBefore).map((record) => record.kind)).toEqual([...emptyListCase.recordedKinds]);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
  });
});

describe('with no hooks, a track\'s merge ticket', () => {
  test('is filed committed with the records it always had, and waits nowhere', () => {
    const world = hookPointWorldOf({ tickets: [], epics: [epicFixture({ key: 'shop', title: 'Shop', track: { kind: 'normal' } })] });
    world.board.fileTrackMergeTicket('shop', 'bring-main-in', ticketFixture({ id: '001', status: 'draft' }), AT);
    expect(world.records.map((record) => record.kind)).toEqual(['ticket-filed', 'ticket-committed', 'track-merge-filed']);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
  });
});

describe('with no hooks, a document its agent called ready', () => {
  const SPEC_LINES = ['# Example spec', '', '## Acceptance', '', 'A1. The basket shows two items.'];

  const judges: DocumentMoveJudges = {
    bodyGapsOf:       (body) => (/^A\d+\./mu.test(body) ? [] : ['acceptance-unnumbered']),
    conflictNoticeOf: (proposal) => `Example notice: ${proposal.proposalId} conflicted.`,
    versionOfText:    (text) => ({ contentHash: versionOfTextFixture(text), content: new TextEncoder().encode(text) }),
  };

  /** Draft `004` of the spec-then-plan route once its agent called its spec ready, and the records that ready wrote. */
  function specReadyWorld(specReviewIsOn: boolean): { world: HookPointWorld; readyKinds: readonly LogRecord['kind'][] } {
    const ticket = ticketFixture({ id: '004', status: 'draft' });
    ticket.request = '## Report\n\nThe basket is empty.\n';
    const world = hookPointWorldOf({
      tickets:              [ticket],
      route:                'spec-then-plan',
      specReviewIsOn,
      ticketRecordReadings: new Map([['004', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '004', entries: [] } }]]),
    });
    const documents = world.board.ticketDocuments();
    documents.open('004', AT);
    documents.propose('004', 'spec', 'J4', {
      baseNumber: null,
      edits:      [{
        fromLine: 1, toLine: 0, originalLines: [], replacementLines: SPEC_LINES
      }],
      summary: 'First spec'
    }, judges, AT);
    const recordsBefore = world.records.length;
    documents.markReady('004', 'spec', judges, AT);
    expect(world.board.hookPointOfTicket('004')).toBeNull();
    return { world, readyKinds: world.records.slice(recordsBefore).map((record) => record.kind) };
  }

  test('with the spec\'s review on waits for User\'s approval and writes nothing', () => {
    expect(specReadyWorld(true).readyKinds).toEqual([]);
  });

  test('with the spec\'s review on reads the hook point after the spec as passed with no list while it waits for User\'s approval', () => {
    const { world } = specReadyWorld(true);
    const { hookPoints } = world.board.ticketPipelineViewOf('004');
    expect(hookPoints['after-the-spec-or-ticket-step']).toEqual({ pipelineVersion: null, hooks: [] });
    expect(hookPoints['after-the-plan'].pipelineVersion).not.toBeNull();
  });

  test('with the spec\'s review off is approved by the pipeline in the same change', () => {
    expect(specReadyWorld(false).readyKinds).toEqual(['ticket-document-approved']);
  });

  test('passes the hook point after the plan too, the plan waiting for User\'s approval and writing nothing', () => {
    const ticket = ticketFixture({ id: '004', status: 'draft' });
    ticket.request = '## Report\n\nThe basket is empty.\n';
    const world = hookPointWorldOf({
      tickets:              [ticket],
      route:                'spec-then-plan',
      specReviewIsOn:       false,
      ticketRecordReadings: new Map([['004', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '004', entries: [] } }]]),
    });
    const documents = world.board.ticketDocuments();
    documents.open('004', AT);
    let recordsBefore = 0;
    for (const [document, lines] of [['spec', SPEC_LINES], ['plan', ['# Example plan', '', 'Step 1. Show the items.']]] as const) {
      documents.propose('004', document, 'J4', {
        baseNumber: null,
        edits:      [{
          fromLine: 1, toLine: 0, originalLines: [], replacementLines: [...lines]
        }],
        summary: 'First version'
      }, judges, AT);
      recordsBefore = world.records.length;
      documents.markReady('004', document, judges, AT);
    }
    expect(world.records.slice(recordsBefore).map((record) => record.kind)).toEqual([]);
    expect(world.board.hookPointOfTicket('004')).toBeNull();
  });
});
