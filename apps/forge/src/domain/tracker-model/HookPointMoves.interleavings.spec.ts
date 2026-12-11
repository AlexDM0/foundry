/**
 * Every hook point and every path into one, with a list the spec gives: the ticket waits there in the status it entered with, every path
 * that could start, queue, claim, launch, approve or update runs against it and is refused or passes it by, and once its hooks pass the
 * Playbook leaves it and the exit's move follows. So no ticket reaches the queue or a next phase on a path that does not check the state.
 */
import { describe, expect, test } from 'bun:test';

import { epicFixture, taskFixture, ticketFixture } from '../../testing/BoardFixtures.ts';
import { approveTheCodeOf }                        from '../../testing/CodeApprovalQueue.ts';
import { EXAMPLE_GREEN_TREE }                      from '../../testing/GreenQueue.ts';
import { versionOfTextFixture }                    from '../../testing/TicketDocumentFixtures.ts';
import type { HookPointName }                      from './@types/HookPoint.ts';
import type { PlaybookStep }                       from './@types/PlaybookStep.ts';
import type { TaskStatus }                         from './@types/Task.ts';
import type { TicketFrontmatter, TicketStatus }    from './@types/Ticket.ts';
import type { BranchTreeOf, MergeTargetOf }        from './AirlockClaims.ts';
import type { Board }                              from './Board.ts';
import { refusalIsBoardRefusal }                   from './BoardRefusal.ts';
import type { HookPointArrival }                   from './HookPointMoves.ts';
import type { DocumentMoveJudges }                 from './TicketDocuments.ts';
import {
  HOOK_POINT_AT,
  NO_BODY_GAPS,
  followPlaybookOnce,
  hookPointWorldOf,
  type HookPointWorld,
  type HookPointWorldOptions
} from './testing/HookPointWorld.ts';
import { TicketLineUtil } from './utils/TicketLineUtil.ts';

const AT = HOOK_POINT_AT;

const HEAD_COMMIT = 'c0ffee0123456789abcdef0123456789abcdef01';

const targetOf: MergeTargetOf = (line) => TicketLineUtil.targetBranchOf(line, { mainLine: 'main', trackBranchPrefix: 'track-' });

const branchTreeOf: BranchTreeOf = () => EXAMPLE_GREEN_TREE;

interface WaitingCase {
  name:        string;
  hookPoint:   HookPointName;
  status:      TicketStatus;
  ticket?:     Partial<TicketFrontmatter>;
  world?:      Omit<HookPointWorldOptions, 'tickets' | 'lists'>;
  /** The ticket's row is queued on a current green before the entry. */
  queued?:     boolean;
  /** The ticket's green is recorded current before the entry, as the gate run that ended its step left it. */
  green?:      boolean;
  enter:       (board: Board) => unknown;
  /** What the exit made of the ticket once it left. */
  afterLeave:  { status: TicketStatus; queued: boolean };
  /** The Playbook's launch at the pass after the leave, where the next phase starts by one. */
  nextLaunch?: PlaybookStep['kind'];
}

function arrivalOf(hookPoint: HookPointName, entry: HookPointArrival['entry'], withCode = false): HookPointArrival {
  return { hookPoint, entry, handedOver: withCode ? { commit: HEAD_COMMIT, tree: EXAMPLE_GREEN_TREE, target: 'main' } : null };
}

const rowStatusOf = (status: TicketStatus): TaskStatus => (status === 'draft' || status === 'ready-for-review' ? 'committed' : status);

const WAITING_CASES: WaitingCase[] = [
  {
    name:       'a draft its filer submitted, ticket review off, waits after its ticket step, then commits',
    hookPoint:  'after-the-spec-or-ticket-step',
    status:     'draft',
    world:      { ticketReviewIsOn: false },
    enter:      (board) => board.submitDraftTickets(['001'], NO_BODY_GAPS, AT),
    afterLeave: { status: 'committed', queued: false },
    nextLaunch: 'launch-build',
  },
  {
    name:       'a draft User readied waits after its ticket step, then commits',
    hookPoint:  'after-the-spec-or-ticket-step',
    status:     'draft',
    enter:      (board) => board.readyTicketsOfUser(['001'], NO_BODY_GAPS, AT),
    afterLeave: { status: 'committed', queued: false },
    nextLaunch: 'launch-build',
  },
  {
    name:       'a draft finding of an abandoned finder waits after its ticket step, then goes before User\'s review',
    hookPoint:  'after-the-spec-or-ticket-step',
    status:     'draft',
    enter:      (board) => board.enterHookPoint('001', arrivalOf('after-the-spec-or-ticket-step', 'finder-abandoned'), AT),
    afterLeave: { status: 'ready-for-review', queued: false },
  },
  {
    name:       'a committed ticket waits after the ticket, and its build launches only once it left',
    hookPoint:  'after-the-ticket',
    status:     'draft',
    enter:      (board) => board.readyDraftTickets(['001'], NO_BODY_GAPS, AT),
    afterLeave: { status: 'committed', queued: false },
    nextLaunch: 'launch-build',
  },
  {
    name:       'a reopened ticket waits after the ticket',
    hookPoint:  'after-the-ticket',
    status:     'committed',
    enter:      (board) => board.enterHookPoint('001', arrivalOf('after-the-ticket', 'reopened'), AT),
    afterLeave: { status: 'committed', queued: false },
    nextLaunch: 'launch-build',
  },
  {
    name:       'a build ended with the review phase on waits after the build in progress, then moves into review for its reviewer',
    hookPoint:  'after-the-build',
    status:     'in-progress',
    world:      { reviewIsOn: true },
    ticket:     { branch: 'forge/001' },
    enter:      (board) => board.enterHookPoint('001', arrivalOf('after-the-build', 'built', true), AT),
    afterLeave: { status: 'in-review', queued: false },
    nextLaunch: 'launch-review',
  },
  {
    name:       'a build ended with the review phase off waits after the build, then moves into review and is queued on its green',
    hookPoint:  'after-the-build',
    status:     'in-progress',
    green:      true,
    enter:      (board) => board.enterHookPoint('001', arrivalOf('after-the-build', 'built', true), AT),
    afterLeave: { status: 'in-review', queued: true },
  },
  {
    name:       'a ticket out of the queue, its green found current again with the review phase off, waits after the build, then is queued',
    hookPoint:  'after-the-build',
    status:     'in-review',
    green:      true,
    enter:      (board) => board.enterHookPoint('001', arrivalOf('after-the-build', 'requeued', true), AT),
    afterLeave: { status: 'in-review', queued: true },
  },
  {
    name:       'a review ended waits after the review in review, then is queued',
    hookPoint:  'after-the-review',
    status:     'in-review',
    world:      { reviewIsOn: true },
    green:      true,
    enter:      (board) => board.enterHookPoint('001', arrivalOf('after-the-review', 'reviewed', true), AT),
    afterLeave: { status: 'in-review', queued: true },
  },
  {
    name:       'a stale green gated green again waits after the review, then is queued',
    hookPoint:  'after-the-review',
    status:     'in-review',
    world:      { reviewIsOn: true },
    green:      true,
    enter:      (board) => board.enterHookPoint('001', arrivalOf('after-the-review', 'regated', true), AT),
    afterLeave: { status: 'in-review', queued: true },
  },
  {
    name:       'a ticket whose code User approved waits after Approve the code, and is a merge candidate only once it left',
    hookPoint:  'after-approve-the-code',
    status:     'in-review',
    world:      { mergeApprovalIsOn: true },
    queued:     true,
    enter:      (board) => approveTheCodeOf(board, '001', AT),
    afterLeave: { status: 'in-review', queued: true },
  },
  {
    name:       'a delivered ticket waits after the merge, holding nothing',
    hookPoint:  'after-the-merge',
    status:     'in-review',
    enter:      (board) => board.releaseTickets(['001'], { branch: 'main', commit: HEAD_COMMIT }, AT),
    afterLeave: { status: 'delivered', queued: false },
  },
  {
    name:       'a ticket delivered by hand waits after the merge',
    hookPoint:  'after-the-merge',
    status:     'delivered',
    enter:      (board) => board.enterHookPoint('001', arrivalOf('after-the-merge', 'delivered-by-hand'), AT),
    afterLeave: { status: 'delivered', queued: false },
  },
];

function worldOf(waitingCase: WaitingCase): HookPointWorld {
  const ticket = ticketFixture({ id: '001', status: waitingCase.status, ...(waitingCase.ticket ?? {}) });
  const rowed = waitingCase.status !== 'draft';
  if (rowed) ticket.frontmatter.task = 1;
  const world = hookPointWorldOf({
    tickets: [ticket],
    tasks:   rowed ? [taskFixture({ id: 1, ticket: '001', status: rowStatusOf(waitingCase.status) })] : [],
    lists:   { [waitingCase.hookPoint]: ['hook-1'] },
    ...(waitingCase.world ?? {}),
  });
  if (waitingCase.green === true || waitingCase.queued === true) world.board.recordPipelineJudgedBy('001', EXAMPLE_GREEN_TREE, world.board.gateRunStampOf('001', 'review'), AT);
  if (waitingCase.queued === true) world.board.queueTicketForMerge('001', 'main', EXAMPLE_GREEN_TREE, AT);
  return world;
}

/** A path refused leaves the ticket waiting; one let through must be one the rule lets pass. */
function refusalOf(change: () => unknown): string | null {
  try {
    change();
    return null;
  } catch (error) {
    if (refusalIsBoardRefusal(error)) return error.detail.reason;
    throw error;
  }
}

function stepsNamingTheTicket(steps: readonly PlaybookStep[]): PlaybookStep['kind'][] {
  return steps.filter((step) => 'ticketId' in step && step.ticketId === '001').map((step) => step.kind);
}

describe.each(WAITING_CASES)('$name', (waitingCase) => {
  test('the ticket waits there in the status it entered with, and its entry alone is logged', () => {
    const world = worldOf(waitingCase);
    waitingCase.enter(world.board);
    expect(world.board.hookPointOfTicket('001')?.hookPoint).toBe(waitingCase.hookPoint);
    expect(world.records.filter((record) => record.kind === 'hook-point-entered' || record.kind === 'hook-point-left').map((record) => record.kind))
      .toEqual(['hook-point-entered']);
  });

  test('every path that would move it on is refused, and the Playbook launches only its hook\'s run, parking and leaving nothing', () => {
    const world = worldOf(waitingCase);
    waitingCase.enter(world.board);
    const { board } = world;
    const statusBefore = world.tickets[0]?.frontmatter.status;
    const choked = [
      refusalOf(() => board.launchJob({
        kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
      }, AT)),
      refusalOf(() => board.launchJob({
        kind: 'merge', role: null, ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
      }, AT)),
      refusalOf(() => board.queueTicketForMerge('001', 'main', EXAMPLE_GREEN_TREE, AT)),
      refusalOf(() => board.moveTicket('001', 'in-review', { checksLegality: true }, AT)),
      refusalOf(() => board.readyDraftTickets(['001'], NO_BODY_GAPS, AT)),
      refusalOf(() => board.submitDraftTickets(['001'], NO_BODY_GAPS, AT)),
      refusalOf(() => board.readyTicketsOfUser(['001'], NO_BODY_GAPS, AT)),
      refusalOf(() => board.enterHookPoint('001', arrivalOf('after-the-ticket', 'reopened'), AT)),
    ];
    expect(choked).toEqual(choked.map(() => 'ticket-at-a-hook-point'));
    // A claim judges the status before the state, so a ticket no builder may take is refused for its status.
    expect(refusalOf(() => board.claimTickets(['001'], {}, AT))).toBeOneOf(['ticket-at-a-hook-point', 'unclaimable-status']);
    expect(board.mergeCandidatesOf('main', targetOf, branchTreeOf, () => null)).toEqual([]);
    expect(board.ticketsAwaitingGreenOf('main', targetOf, branchTreeOf)).toEqual([]);
    expect(board.ticketOffersOf('001').kinds.filter((kind) => kind === 'ticket-ready')).toEqual([]);
    expect(stepsNamingTheTicket(followPlaybookOnce(board))).toEqual(['launch-hook-run']);
    expect(world.tickets[0]?.frontmatter.status).toBe(statusBefore);
    expect(board.hookPointOfTicket('001')?.hookPoint).toBe(waitingCase.hookPoint);
  });

  test('a held ticket keeps its hook point until it is released, its hooks passed or not; a delivered one is never held', () => {
    const world = worldOf(waitingCase);
    waitingCase.enter(world.board);
    world.passed.add('hook-1');
    if (world.tickets[0]?.frontmatter.status === 'delivered') {
      expect(refusalOf(() => world.board.holdTicket('001', 'Example hold', AT))).toBe('hold-of-a-settled-ticket');
      expect(world.board.hookPointOfTicket('001')?.hookPoint).toBe(waitingCase.hookPoint);
      return;
    }
    world.board.holdTicket('001', 'Example hold', AT);
    expect(stepsNamingTheTicket(followPlaybookOnce(world.board))).toEqual([]);
    expect(world.board.hookPointOfTicket('001')).not.toBeNull();
    world.board.unholdTicket('001', AT);
    expect(stepsNamingTheTicket(followPlaybookOnce(world.board))).toContain('leave-hook-point');
  });

  test('once its hooks have passed the Playbook leaves it and the exit\'s move follows in the same change, the next phase at the pass after', () => {
    const world = worldOf(waitingCase);
    waitingCase.enter(world.board);
    world.passed.add('hook-1');
    const leavingSteps = stepsNamingTheTicket(followPlaybookOnce(world.board));
    expect(leavingSteps).toEqual(['leave-hook-point']);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
    expect(world.tickets[0]?.frontmatter.status).toBe(waitingCase.afterLeave.status);
    expect(world.board.ticketIsMergeQueued('001')).toBe(waitingCase.afterLeave.queued);
    expect(world.records.findLast((record) => record.kind === 'hook-point-left')?.fields).toEqual({ hookPoint: waitingCase.hookPoint, how: 'passed' });
    const nextSteps = stepsNamingTheTicket(followPlaybookOnce(world.board));
    expect<readonly string[]>(nextSteps.filter((kind) => kind !== 'await-machine-slot')).toEqual(waitingCase.nextLaunch === undefined ? [] : [waitingCase.nextLaunch]);
  });
});

/** A track's ticket whose review ended, handing over the code that lands on its track. */
const TRACK_CODE = { commit: HEAD_COMMIT, tree: EXAMPLE_GREEN_TREE, target: 'track-shop' };

const TRACK_REVIEWED: HookPointArrival = { hookPoint: 'after-the-review', entry: 'reviewed', handedOver: TRACK_CODE };

describe('a ticket landing on its track', () => {
  function trackWorld(mergeApprovalIsOn: boolean): HookPointWorld {
    const ticket = ticketFixture({
      id: '001', status: 'in-review', task: 1, epics: ['shop']
    });
    const world = hookPointWorldOf({
      tickets:    [ticket],
      tasks:      [taskFixture({ id: 1, ticket: '001', status: 'in-review' })],
      epics:      [epicFixture({ key: 'shop', title: 'Shop', track: { kind: 'normal' } })],
      reviewIsOn: true,
      mergeApprovalIsOn,
      lists:      { 'after-approve-the-code': ['hook-1'] },
    });
    world.board.recordPipelineJudgedBy('001', EXAMPLE_GREEN_TREE, world.board.gateRunStampOf('001', 'review'), AT);
    return world;
  }

  test('enters the hook point after Approve the code at its queue, with no approval before it, while User approves the code', () => {
    const world = trackWorld(true);
    world.board.enterHookPoint('001', TRACK_REVIEWED, AT);
    expect(world.board.ticketIsMergeQueued('001')).toBe(true);
    expect(world.board.hookPointOfTicket('001')).toMatchObject({ hookPoint: 'after-approve-the-code', entry: 'track-queued', handedOver: { target: 'track-shop' } });
    expect(world.board.mergeCandidatesOf('track-shop', targetOf, branchTreeOf, () => null)).toEqual([]);
    world.passed.add('hook-1');
    followPlaybookOnce(world.board);
    expect(world.board.mergeCandidatesOf('track-shop', targetOf, branchTreeOf, () => null).map((candidate) => candidate.ticketId)).toEqual(['001']);
  });

  test('passes that hook point by under "Airlock only", where it is dormant', () => {
    const world = trackWorld(false);
    world.board.enterHookPoint('001', TRACK_REVIEWED, AT);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
    expect(world.board.mergeCandidatesOf('track-shop', targetOf, branchTreeOf, () => null).map((candidate) => candidate.ticketId)).toEqual(['001']);
  });
});

describe('a track\'s merge ticket filed by User', () => {
  function filedWorld(): HookPointWorld {
    const world = hookPointWorldOf({
      tickets: [],
      epics:   [epicFixture({ key: 'shop', title: 'Shop', track: { kind: 'normal' } })],
      lists:   { 'after-the-ticket': ['hook-1'] },
    });
    world.board.fileTrackMergeTicket('shop', 'bring-main-in', ticketFixture({ id: '001', status: 'draft' }), AT);
    return world;
  }

  test('waits after the ticket, committed, and its build launches only once it left', () => {
    const world = filedWorld();
    expect(world.board.hookPointOfTicket('001')).toMatchObject({ hookPoint: 'after-the-ticket', entry: 'track-merge-filed' });
    expect(world.board.ticketByReference('001')?.frontmatter.status).toBe('committed');
    expect(refusalOf(() => world.board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'track-shop'
    }, AT))).toBe('ticket-at-a-hook-point');
    expect(stepsNamingTheTicket(followPlaybookOnce(world.board))).toEqual(['launch-hook-run']);
    world.board.endJob(world.board.jobs().find((job) => job.hookId === 'hook-1')?.id ?? '', { outcome: 'said-yes' }, AT);
    world.passed.add('hook-1');
    expect(stepsNamingTheTicket(followPlaybookOnce(world.board))).toEqual(['leave-hook-point']);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
    expect(stepsNamingTheTicket(followPlaybookOnce(world.board)).filter((kind) => kind !== 'await-machine-slot')).toEqual(['launch-build']);
  });
});

describe('a move by hand on a waiting ticket', () => {
  function committedWorld(): HookPointWorld {
    const world = hookPointWorldOf({
      tickets: [ticketFixture({ id: '001', status: 'draft' })],
      lists:   { 'after-the-ticket': ['hook-1'] },
    });
    world.board.readyDraftTickets(['001'], NO_BODY_GAPS, AT);
    return world;
  }

  test('User\'s unready clears the hook point first, so the draft enters again at its next ready', () => {
    const world = committedWorld();
    world.board.clearHookPoint('001', { how: 'unreadied' }, AT);
    world.board.unreadyTicket('001', AT);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
    expect(world.tickets[0]?.frontmatter.status).toBe('draft');
    world.board.readyDraftTickets(['001'], NO_BODY_GAPS, AT);
    expect(world.board.hookPointOfTicket('001')?.entry).toBe('committed');
  });

  test('a finder\'s abandon moves its committed finding back, clearing the hook point it waits at first', () => {
    const finder = ticketFixture({ id: '002', status: 'in-progress', task: 2 });
    const finding = ticketFixture({
      id: '001', status: 'draft', filedByJob: 'J1', dependsOn: ['002']
    });
    const world = hookPointWorldOf({
      tickets: [finding, finder],
      tasks:   [taskFixture({ id: 2, ticket: '002', status: 'in-progress' })],
      lists:   { 'after-the-ticket': ['hook-1'] },
    });
    world.progress.jobs = [{
      id:                 'J1',
      kind:               'build',
      role:               'builder',
      ticketIds:          ['002'],
      parentJobId:        null,
      attempt:            1,
      target:             'main',
      state:              'running',
      childInstance:      1,
      eventCursor:        { instance: 1, sequence: 0 },
      answeredRequestIds: [],
      crashResumes:       0,
    }];
    world.board.readyDraftTickets(['001'], NO_BODY_GAPS, AT);
    world.board.moveTicket('002', 'abandoned', { checksLegality: true, reason: 'Example reason' }, AT);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
    expect(world.tickets[0]?.frontmatter.status).toBe('ready-for-review');
    expect(world.records.findLast((record) => record.kind === 'hook-point-left')?.fields).toEqual({ hookPoint: 'after-the-ticket', how: 'moved-back' });
  });
});

describe('a document its agent called ready', () => {
  const SPEC_LINES = ['# Example spec', '', '## Acceptance', '', 'A1. The basket shows two items.'];

  const judges: DocumentMoveJudges = {
    bodyGapsOf:       (body) => (/^A\d+\./mu.test(body) ? [] : ['acceptance-unnumbered']),
    conflictNoticeOf: (proposal) => `Example notice: ${proposal.proposalId} conflicted.`,
    versionOfText:    (text) => ({ contentHash: versionOfTextFixture(text), content: new TextEncoder().encode(text) }),
  };

  /** Draft `004` of the spec-then-plan route, its spec written by its agent and waiting after the spec with the spec's review as asked. */
  function readySpecWorld(specReviewIsOn: boolean, furtherLists: HookPointWorldOptions['lists'] = {}): HookPointWorld {
    const ticket = ticketFixture({ id: '004', status: 'draft' });
    ticket.request = '## Report\n\nThe basket is empty.\n\n## Wanted\n\nThe basket shows its items.\n';
    const world = hookPointWorldOf({
      tickets:              [ticket],
      route:                'spec-then-plan',
      specReviewIsOn,
      ticketRecordReadings: new Map([['004', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '004', entries: [] } }]]),
      lists:                { 'after-the-spec-or-ticket-step': ['hook-1'], ...furtherLists },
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
    documents.markReady('004', 'spec', judges, AT);
    return world;
  }

  /** User's approval of the document the ticket waits for: the sign-off of every open file at its approval. */
  function signOffEveryOpenFile(world: HookPointWorld): ReturnType<HookPointWorld['board']['signOffAtApproval']> {
    return world.board.signOffAtApproval('004', 'every-open-file', judges.bodyGapsOf, AT);
  }

  test('waits after the spec, where no approval of it waits on User yet and no agent of the ticket is launched', () => {
    const world = readySpecWorld(true);
    expect(world.board.hookPointOfTicket('004')).toMatchObject({ hookPoint: 'after-the-spec-or-ticket-step', entry: 'document-ready' });
    expect(refusalOf(() => signOffEveryOpenFile(world))).toBe('no-approval-waits');
    expect(followPlaybookOnce(world.board).filter((step) => step.kind === 'launch-document-agent')).toEqual([]);
  });

  test('with the spec\'s review on leaves for User\'s approval, which is taken once it left', () => {
    const world = readySpecWorld(true);
    world.passed.add('hook-1');
    followPlaybookOnce(world.board);
    expect(world.board.hookPointOfTicket('004')).toBeNull();
    expect(signOffEveryOpenFile(world).changed).toBe(true);
    expect(world.board.ticketDocuments().standingOf('004', 'spec')).toBe('approved');
  });

  test('waits after the plan once its agent called the plan ready, and User\'s approval of the plan, once it left, commits the ticket', () => {
    const world = readySpecWorld(false, { 'after-the-plan': ['hook-2'] });
    world.passed.add('hook-1');
    followPlaybookOnce(world.board);
    const documents = world.board.ticketDocuments();
    documents.propose('004', 'plan', 'J5', {
      baseNumber: null,
      edits:      [{
        fromLine: 1, toLine: 0, originalLines: [], replacementLines: ['# Example plan', '', 'Step 1. Show the items.']
      }],
      summary: 'First plan'
    }, judges, AT);
    documents.markReady('004', 'plan', judges, AT);
    expect(world.board.hookPointOfTicket('004')).toMatchObject({ hookPoint: 'after-the-plan', entry: 'document-ready' });
    expect(refusalOf(() => signOffEveryOpenFile(world))).toBe('no-approval-waits');
    expect(followPlaybookOnce(world.board).filter((step) => step.kind === 'launch-document-agent')).toEqual([]);
    world.passed.add('hook-2');
    followPlaybookOnce(world.board);
    expect(world.board.hookPointOfTicket('004')).toBeNull();
    expect(signOffEveryOpenFile(world).changed).toBe(true);
    expect(world.tickets[0]?.frontmatter.status).toBe('committed');
  });

  test('with the spec\'s review off is approved by the pipeline as it leaves, not at the ready', () => {
    const world = readySpecWorld(false);
    const approvalsLogged = (): number => world.records.filter((record) => record.kind === 'ticket-document-approved').length;
    expect(approvalsLogged()).toBe(0);
    world.passed.add('hook-1');
    followPlaybookOnce(world.board);
    expect(world.records.findLast((record) => record.kind === 'ticket-document-approved')?.fields).toMatchObject({ document: 'spec', number: 1, by: 'pipeline' });
    expect(approvalsLogged()).toBe(1);
  });
});
