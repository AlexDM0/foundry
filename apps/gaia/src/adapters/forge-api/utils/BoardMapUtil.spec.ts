/**
 * The board mapper on parts the recorded board does not hold: absent fields read as `null` or empty, every forecast step keeps its kind, a
 * track keeps every fact and an offer's refusal its sentence, a job and a refusal keep their values, the spec-then-plan board keeps its
 * documents, drafts and questions, and a ticket at an approval keeps each file with both versions, its waivers and its answered questions.
 */
import { describe, expect, test }  from 'bun:test';
import type { ForgeBoardDocument } from 'forge-contracts/ForgeBoardDocument';

import type { ResumeWaitsOfJobs }     from '../@types/ResumeWaitsOfJobs.ts';
import { BoardStateIngestion }        from '../BoardStateIngestion.ts';
import { recordedBoardDocumentOf }    from '../testing/BoardDocuments.ts';
import {
  RECORDED_BOOKSHOP_TRACKER_ID,
  RECORDED_TICKET_IDS,
  recordedQuestionBoardDocumentOf,
  recordedSpecThenPlanBoardDocument
} from '../testing/TicketDocumentsRecordings.ts';
import { BoardMapUtil }    from './BoardMapUtil.ts';
import { PipelineMapUtil } from './PipelineMapUtil.ts';

const EXAMPLE_TRACKER_ID = 'example-tracker';

async function recordedDocument(): Promise<ForgeBoardDocument> {
  return structuredClone(await recordedBoardDocumentOf('board-at-work')) as ForgeBoardDocument;
}

function boardOf(document: ForgeBoardDocument, resumeWaits: ResumeWaitsOfJobs = new Map()) {
  return BoardMapUtil.boardOf(EXAMPLE_TRACKER_ID, document, PipelineMapUtil.pipelineFactsOf(document), resumeWaits);
}

describe('boardOf', () => {
  test('fills a ticket\'s absent fields and keeps the ones it names', async () => {
    const document = await recordedDocument();
    const [recordedTicket] = document.page.tickets;
    if (recordedTicket === undefined) throw new Error('The recorded board holds a ticket.');
    const named = {
      ...recordedTicket, priority: 'high', hold: '', epics: ['example-track', 'example-epic'], track: 'example-track', trackMerge: 'bring-main-in', introducedBy: '009'
    } as const;
    const mapped = boardOf({ ...document, page: { ...document.page, tickets: [recordedTicket, named] } }).page.tickets;
    expect(mapped[0]).toMatchObject({
      priority: null, size: null, hold: null, epics: [], track: null, trackMerge: null, trackProposal: null, dependsOn: []
    });
    expect(mapped[0]).toMatchObject({ introducedBy: null, foundInReview: null });
    expect(mapped[1]).toMatchObject({
      priority: 'high', hold: '', epics: ['example-track', 'example-epic'], track: 'example-track', trackMerge: 'bring-main-in', introducedBy: '009'
    });
  });

  test('keeps a track proposal, an absent reason as `null`, and whether the ticket settles a dependent on another line', async () => {
    const document = await recordedDocument();
    const [recordedTicket] = document.page.tickets;
    if (recordedTicket === undefined) throw new Error('The recorded board holds a ticket.');
    const proposing = {
      ...recordedTicket,
      trackProposal: { epicKey: 'example-track', title: 'Example track', kind: 'proto' },
      facts:         { ...recordedTicket.facts, settlesADependency: true, settlesADependencyOnAnotherLine: false },
    } as const;
    const reasoned = {
      ...recordedTicket,
      trackProposal: {
        epicKey: 'example-track', title: 'Example track', kind: 'normal', reason: 'The checkout lands together.'
      }
    } as const;
    const [mappedProposing, mappedReasoned] = boardOf({ ...document, page: { ...document.page, tickets: [proposing, reasoned] } }).page.tickets;
    expect(mappedProposing?.trackProposal).toEqual({
      epicKey: 'example-track', title: 'Example track', kind: 'proto', reason: null
    });
    expect(mappedProposing?.facts).toMatchObject({ settlesADependency: true, settlesADependencyOnAnotherLine: false });
    expect(mappedReasoned?.trackProposal?.reason).toBe('The checkout lands together.');
  });

  test('keeps a track epic\'s every fact, an offer\'s refusal as the forge\'s sentence, and `null` for a plain epic', async () => {
    const document = await recordedDocument();
    const plainEpic = {
      key:                 'example-epic',
      title:               'Example epic',
      slot:                0,
      ticketIds:           ['001'],
      ticketCountByStatus: {
        'draft': 0, 'ready-for-review': 0, 'committed': 1, 'in-progress': 0, 'in-review': 0, 'reviewed': 0, 'delivered': 0, 'abandoned': 0
      },
      tokens:         0,
      span:           null,
      track:          null,
      mergedToMainAt: '2026-11-21T01:00:00+01:00',
    } as const;
    const refusal = { reason: 'track-has-unsettled-tickets', text: 'Waits on #227 and #233.' };
    const trackEpic = {
      ...plainEpic,
      key:            'example-track',
      mergedToMainAt: null,
      track:          {
        kind:                     'proto',
        branch:                   'example/track-example-track',
        pendingKindSwitch:        { kind: 'normal', afterTicketId: '226' },
        state:                    'open',
        mergeTicketId:            null,
        bringMainInTicketId:      '230',
        unsettledTicketIds:       ['227', '233'],
        aheadOfMain:              4,
        behindMain:               null,
        mainLastInAt:             '2026-11-20T09:00:00+01:00',
        ticketGateSets:           [{ ticketId: '227', gateSet: 'an-earlier-set' }, { ticketId: '233', gateSet: 'none-yet' }],
        dependenciesNotBroughtIn: [{ ticketId: '228', dependencyTicketId: '219' }],
        offers:                   [{ kind: 'track-merge-to-main', offered: false, refusal }, { kind: 'track-bring-main-in', offered: true }],
      },
    } as const;
    const payload = { ...document.page.payload, boardFacts: { ...document.page.payload.boardFacts, epics: [plainEpic, trackEpic] } };
    const [mappedPlain, mappedTrack] = boardOf({ ...document, page: { ...document.page, payload } }).page.facts.epics;
    expect(mappedPlain).toMatchObject({ key: 'example-epic', track: null, mergedToMainAt: '2026-11-21T01:00:00+01:00' });
    expect(mappedTrack?.mergedToMainAt).toBeNull();
    expect(mappedTrack?.track).toEqual({
      ...trackEpic.track,
      offers: [
        { kind: 'track-merge-to-main', offered: false, refusalText: 'Waits on #227 and #233.' },
        { kind: 'track-bring-main-in', offered: true, refusalText: null },
      ],
    });
  });

  test('keeps a row\'s phases, `null` for a row filed before phases were kept, and a log note without id lists', async () => {
    const document = await recordedDocument();
    const { progress } = document.page.payload;
    const [row] = progress.tasks;
    if (row === undefined) throw new Error('The recorded board holds a row.');
    const { history: _history, ...rowWithoutPhases } = row;
    const changedProgress = {
      ...progress,
      tasks: [row, rowWithoutPhases],
      log:   [{ at: '2026-11-21T01:00:00+01:00', text: 'Example note' }, {
        at: '2026-11-21T01:00:01+01:00', text: 'Example record', taskIds: [1], ticketIds: []
      }],
      view: {
        kind: 'relative', from: '-2h', to: 'now', tickMinutes: null
      },
    } as const;
    const mapped = boardOf({ ...document, page: { ...document.page, payload: { ...document.page.payload, progress: changedProgress } } }).page.progress;
    expect(mapped.tasks[0]?.history).toEqual([{ status: 'committed', at: expect.any(String) }]);
    expect(mapped.tasks[1]?.history).toBeNull();
    expect(mapped.log.map(({ taskIds, ticketIds }) => ({ taskIds, ticketIds }))).toEqual([{ taskIds: null, ticketIds: null }, { taskIds: [1], ticketIds: [] }]);
    expect(mapped.view).toEqual({
      kind: 'relative', from: '-2h', to: 'now', tickMinutes: null
    });
  });

  test('keeps every kind of forecast step', async () => {
    const document = await recordedDocument();
    const steps = [
      { kind: 'build', attempt: 2, jobId: 'J7' },
      { kind: 'customs-and-gates', gateNames: ['unit'], jobId: null },
      { kind: 'review', round: 1, jobId: null },
      { kind: 'merge-approval', target: 'main' },
      { kind: 'land', target: null },
      { kind: 'integrate', target: 'example/track-example-track', track: 'example-track' },
      { kind: 'await-merge-with-main', track: 'example-track' },
    ] as const;
    const forecast = {
      ticketId: '002', steps, currentStepIndex: 0, dependents: [{ ticketId: '003', stillWaitingOnTicketIds: ['002'] }]
    };
    expect(boardOf({ ...document, ticketForecasts: [forecast] }).ticketForecasts).toEqual([forecast]);
  });

  test('keeps an interrupted job\'s cause, its lost line, the Airlock phase it holds and what presence says it waits for', async () => {
    const document = await recordedDocument();
    const [job] = document.jobs;
    if (job === undefined) throw new Error('The recorded board holds a job.');
    const interrupted = {
      ...job, state: 'interrupted', interruption: 'network-outage', lostLine: { line: 'gate', cause: 'reboot' }, airlock: { phase: 'merging' }
    } as const;
    expect(boardOf({ ...document, jobs: [interrupted] }, new Map([[job.id, 'instruction']])).jobs[0]).toMatchObject({
      state:        'interrupted',
      interruption: 'network-outage',
      lostLine:     { line: 'gate', cause: 'reboot' },
      airlockPhase: 'merging',
      waitsFor:     'instruction',
    });
    expect(boardOf({ ...document, jobs: [interrupted] }).jobs[0]?.waitsFor).toBeNull();
  });
});

describe('refusalOf and questionAnswerOf', () => {
  test('keep a refusal\'s code, fields and sentence unchanged', () => {
    const refusal = { code: 'example-refusal', fields: { setupId: 'S1', reasons: ['equal-homes'], count: 2 }, sentence: 'Example sentence.' };
    expect(BoardMapUtil.refusalOf(refusal)).toEqual(refusal);
  });

  test('tell chosen letters from free text, and keep an open question open', () => {
    const answeredAt = '2026-11-21T01:00:00+01:00';
    expect(BoardMapUtil.questionAnswerOf({ letters: ['a', 'c'], answeredAt })).toEqual({ form: 'letters', letters: ['a', 'c'], answeredAt });
    expect(BoardMapUtil.questionAnswerOf({ text: 'Example', answeredAt })).toEqual({ form: 'text', text: 'Example', answeredAt });
    expect(BoardMapUtil.questionAnswerOf(null)).toBeNull();
  });
});

describe('the board in the spec-then-plan route', () => {
  test('keeps the documents summary of the ticket that has documents, and adds no key to a ticket that has none', async () => {
    const reading = new BoardStateIngestion().boardOf(RECORDED_BOOKSHOP_TRACKER_ID, await recordedSpecThenPlanBoardDocument());
    if (reading.board === null) throw new Error(`The spec-then-plan board does not ingest: ${reading.reason.invalidKeys.join(', ')}`);
    const ticketsById = new Map(reading.board.page.tickets.map((ticket) => [ticket.id, ticket]));
    expect(ticketsById.get(RECORDED_TICKET_IDS.withDocuments)?.documents).toEqual({
      spec:      { standing: 'drafting', headNumber: 1, approvedNumber: null },
      plan:      { standing: 'unwritten', headNumber: null, approvedNumber: null },
      buildHeld: false,
    });
    expect(Object.hasOwn(ticketsById.get(RECORDED_TICKET_IDS.withoutDocuments) ?? {}, 'documents')).toBe(false);
  });

  test('keeps each draft\'s stage, what waits on User, its agent and when the wait began, and no wait once nothing waits', async () => {
    const reading = new BoardStateIngestion().boardOf(RECORDED_BOOKSHOP_TRACKER_ID, await recordedQuestionBoardDocumentOf('ticket-documents-question-open'));
    if (reading.board === null) throw new Error(`The board with a question does not ingest: ${reading.reason.invalidKeys.join(', ')}`);
    const draftOf = (ticketId: string) => reading.board?.page.tickets.find((ticket) => ticket.id === ticketId)?.draft;
    const [question] = reading.board.decisions;
    expect(draftOf(RECORDED_TICKET_IDS.withDocuments)).toEqual({
      stage:       'spec',
      waitsOnUser: 'answer',
      agent:       {
        jobId: question?.jobId ?? '', role: 'spec-agent', tokens: 0, since: question?.openedAt ?? ''
      },
      waitingSince: question?.openedAt ?? '',
    });
    expect(draftOf(RECORDED_TICKET_IDS.withoutDocuments)).toEqual({
      stage: 'spec', waitsOnUser: null, agent: null, waitingSince: null
    });
  });

  test('keeps a spec agent\'s question with its lettered options, its document, its anchor and where its line stands on the head', async () => {
    const reading = new BoardStateIngestion().boardOf(RECORDED_BOOKSHOP_TRACKER_ID, await recordedQuestionBoardDocumentOf('ticket-documents-question-open'));
    const [question] = reading.board?.decisions ?? [];
    expect(question?.questions[0]?.options.map((option) => [option.letter, option.recommended])).toEqual([['a', true], ['b', false], ['c', false]]);
    expect([question?.document, question?.placement, question?.jobId]).toEqual(['spec', { from: 3, to: 3 }, 'J1']);
    expect(question?.anchor).toEqual({
      view:             'code',
      versionNumber:    1,
      lines:            { from: 3, to: 3 },
      columns:          null,
      sectionPath:      ['Search by author'],
      quote:            null,
      surroundingLines: { from: 1, to: 5 },
      diagram:          null,
    });
  });

  test('a decision no document agent asked names no document, anchor or placement', async () => {
    const reading = new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, await recordedDocument());
    const decision = reading.board?.decisions[0];
    expect([decision?.document, decision?.anchor, decision?.placement]).toEqual([null, null, null]);
  });

  test('reads the default instructions of the spec and plan agents as of every other role', async () => {
    const reading = new BoardStateIngestion().boardOf(RECORDED_BOOKSHOP_TRACKER_ID, await recordedSpecThenPlanBoardDocument());
    expect(reading.board?.limits.defaultInstructionsOfRole.planAgent).toEqual([{ kind: 'constitution' }, { kind: 'default-brief', role: 'planAgent' }]);
  });
});

describe('a ticket waiting at a hook point', () => {
  const HOOK_DOCUMENT = {
    hookId:       'hook-2',
    name:         'Example check',
    workDoneBy:   'script',
    command:      'scripts/example-check.sh',
    reads:        [],
    codeAccess:   'none',
    delivers:     [{ fileName: 'report.md', expects: { kind: 'exactly-one' } }],
    network:      { kind: 'does-not-reach' },
    boundMinutes: 1,
    secrets:      [],
    whenItSaysNo: { kind: 'halts-for-you' },
  } as const;
  const WAIT_AT_THE_HOOK_POINT = {
    hookPoint:       'after-the-build',
    enteredAt:       '2026-12-04T10:00:00+01:00',
    pipelineVersion: 3,
    hooks:           [{
      hook:     HOOK_DOCUMENT,
      standing: 'could-not-run',
      cause:    'time-bound',
      findings: [],
      runs:     [{
        jobId: 'J7', launchedAt: '2026-12-04T10:00:00+01:00', outcome: 'could-not-run', cause: 'time-bound', findings: [], endedAt: '2026-12-04T10:01:00+01:00'
      }],
      movesByHand: [{
        kind: 'ticket-hook-run-again', by: 'USER', reason: 'The example service is back.', at: '2026-12-04T10:02:00+01:00'
      }],
      offers:       ['ticket-hook-run-again', 'ticket-hook-move-past'],
      redsAccepted: [],
    }],
  } as const;

  test('ingests its wait, each hook with its runs, User\'s moves and the moves offered, and the forecast\'s hook steps', async () => {
    const document = await recordedDocument();
    const [firstTicket, ...otherTickets] = document.page.tickets;
    if (firstTicket === undefined) throw new Error('The recorded board holds a ticket.');
    const steps = [
      { kind: 'at-hook-point', hookPoint: 'after-the-build' },
      {
        kind: 'hook-run', hookPoint: 'after-the-build', hookId: 'hook-2', jobId: null
      },
    ] as const;
    const waiting: ForgeBoardDocument = {
      ...document,
      page:            { ...document.page, tickets: [{ ...firstTicket, hookPoint: WAIT_AT_THE_HOOK_POINT }, ...otherTickets] },
      ticketForecasts: [{
        ticketId: firstTicket.id, steps, currentStepIndex: null, dependents: []
      }],
    };
    const reading = new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, waiting);
    if (reading.board === null) throw new Error(`The waiting board does not ingest: ${reading.reason.invalidKeys.join(', ')}`);
    const [mappedTicket, ...otherMappedTickets] = reading.board.page.tickets;
    const mappedHook = expect.objectContaining({ hookId: 'hook-2', name: 'Example check' });
    expect(mappedTicket?.hookPoint).toEqual({ ...WAIT_AT_THE_HOOK_POINT, hooks: [{ ...WAIT_AT_THE_HOOK_POINT.hooks[0], hook: mappedHook }] });
    expect(otherMappedTickets.filter((ticket) => 'hookPoint' in ticket)).toEqual([]);
    expect(reading.board.ticketForecasts[0]?.steps).toEqual(steps);
  });

  test('refuses a hook standing the forge does not name', async () => {
    const document = await recordedDocument();
    const [firstTicket, ...otherTickets] = document.page.tickets;
    if (firstTicket === undefined) throw new Error('The recorded board holds a ticket.');
    const unknownStanding = { ...WAIT_AT_THE_HOOK_POINT, hooks: [{ ...WAIT_AT_THE_HOOK_POINT.hooks[0], standing: 'example-standing' }] };
    const waiting = { ...document, page: { ...document.page, tickets: [{ ...firstTicket, hookPoint: unknownStanding }, ...otherTickets] } };
    expect(new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, waiting as unknown as ForgeBoardDocument).board).toBeNull();
  });
});

describe('a ticket at an approval', () => {
  const APPROVAL = {
    approvalRowId:   'approve-the-plan-and-test-criteria',
    waitingSince:    '2026-12-04T10:00:00+01:00',
    movePastOffered: false,
    files:           [
      {
        subject: { kind: 'artifact', fileName: 'plan.md' }, currentVersion: 'c'.repeat(64), signedVersion: 'd'.repeat(64), standing: 'asked-again'
      },
      {
        subject: { kind: 'code' }, currentVersion: 'e'.repeat(40), signedVersion: null, standing: 'to-sign-off'
      },
    ],
  } as const;
  const WAIVERS = [{ acceptanceItem: 2, reason: 'The example service has no sandbox.' }] as const;
  const ANSWERED_QUESTIONS = [{
    askedIn: 'E3', question: 'Which example store?', answer: 'Example Storefront', askedByJobKind: 'build', answeredAt: '2026-12-04T09:00:00+01:00'
  }] as const;

  async function atTheApproval(approval: unknown): Promise<ForgeBoardDocument> {
    const document = await recordedDocument();
    const [firstTicket, ...otherTickets] = document.page.tickets;
    if (firstTicket === undefined) throw new Error('The recorded board holds a ticket.');
    const waiting = {
      ...firstTicket, approval, waivers: WAIVERS, answeredQuestions: ANSWERED_QUESTIONS
    };
    return { ...document, page: { ...document.page, tickets: [waiting, ...otherTickets] } } as unknown as ForgeBoardDocument;
  }

  test('ingests each file it asks for with both versions and its standing, its waivers and its answered questions, and serves no commit', async () => {
    const reading = new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, await atTheApproval(APPROVAL));
    if (reading.board === null) throw new Error(`The board at an approval does not ingest: ${reading.reason.invalidKeys.join(', ')}`);
    const [mappedTicket, ...otherMappedTickets] = reading.board.page.tickets;
    expect([mappedTicket?.approval, mappedTicket?.waivers, mappedTicket?.answeredQuestions]).toEqual([APPROVAL, WAIVERS, ANSWERED_QUESTIONS]);
    expect(otherMappedTickets.filter((ticket) => 'approval' in ticket)).toEqual([]);
    expect(reading.board.page.tickets.filter((ticket) => 'commit' in ticket)).toEqual([]);
  });

  test('refuses a file standing the forge does not name, and a subject that is neither a file nor the code', async () => {
    const unknownStanding = { ...APPROVAL, files: [{ ...APPROVAL.files[0], standing: 'example-standing' }] };
    const unknownSubject = { ...APPROVAL, files: [{ ...APPROVAL.files[0], subject: { kind: 'example-subject' } }] };
    expect(new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, await atTheApproval(unknownStanding)).board).toBeNull();
    expect(new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, await atTheApproval(unknownSubject)).board).toBeNull();
  });
});

describe('a ticket at Approve the code', () => {
  const SIGNED_COMMIT = '1'.repeat(40);
  const PUT_BEFORE_USER = '2'.repeat(40);
  const CHANGE = {
    fromCommit: SIGNED_COMMIT,
    toCommit:   PUT_BEFORE_USER,
    commits:    [{ commit: PUT_BEFORE_USER, subject: 'Resolve the conflict in the delivery worker', authorName: 'Reviewer' }],
    files:      [{ path: 'src/worker.ts', linesAdded: 612, linesRemoved: 188 }, { path: 'assets/logo.png', linesAdded: null, linesRemoved: null }],
  } as const;
  const CODE_APPROVAL = {
    stage:        'in-review',
    review:       2,
    bringUpJobId: null,
    stall:        null,
    bringUpGates: null,
    reviewStart:  { how: 'up-to-date', commit: PUT_BEFORE_USER, startedAt: '2026-12-04T10:00:00+01:00' },
    askedAgain:   {
      because:        'agent-change-at-the-merge',
      signedCommit:   SIGNED_COMMIT,
      putBeforeUser:  PUT_BEFORE_USER,
      mergeCommit:    '3'.repeat(40),
      changedLines:   800,
      thresholdLines: 50,
      resolution:     CHANGE,
    },
    abandonedBringUp: null,
    signedCommit:     null,
    movedByHandAt:    null,
    gates:            { greenPhase: 'merge', greenIsCurrent: true },
    summary:          {
      branch:                  'ticket-001',
      target:                  'main',
      branchCommit:            PUT_BEFORE_USER,
      commitsBehind:           0,
      change:                  CHANGE,
      uncommittedPaths:        [],
      descendsFromReviewStart: 'descends',
    },
    earlierNotes: [{
      review: 1, fileName: 'code-approval-notes-1.md', signedCommit: SIGNED_COMMIT, signedAt: '2026-12-04T09:00:00+01:00'
    }],
    offers: ['code-approve', 'ticket-approval-move-past'],
  } as const;
  const MOVES_BY_HAND = [
    {
      move: 'accept-red', hookId: 'hook-2', jobId: 'J7', by: 'USER', reason: 'Fails on an unrelated file.', at: '2026-12-04T08:00:00+01:00'
    },
    {
      move: 'move-past-approval', approval: 'approve-the-code', commit: SIGNED_COMMIT, by: 'USER', reason: 'Reviewed outside forge.', at: '2026-12-04T08:30:00+01:00'
    },
  ] as const;

  async function atApproveTheCode(codeApproval: unknown, movesByHand: unknown): Promise<ForgeBoardDocument> {
    const document = await recordedDocument();
    const [firstTicket, ...otherTickets] = document.page.tickets;
    if (firstTicket === undefined) throw new Error('The recorded board holds a ticket.');
    return { ...document, page: { ...document.page, tickets: [{ ...firstTicket, codeApproval, movesByHand }, ...otherTickets] } } as unknown as ForgeBoardDocument;
  }

  test('ingests its stage, the review asked again with the agent\'s change, the summary git read and its offers, and the moves by hand', async () => {
    const reading = new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, await atApproveTheCode(CODE_APPROVAL, MOVES_BY_HAND));
    if (reading.board === null) throw new Error(`The board at Approve the code does not ingest: ${reading.reason.invalidKeys.join(', ')}`);
    const [mappedTicket, ...otherMappedTickets] = reading.board.page.tickets;
    expect([mappedTicket?.codeApproval, mappedTicket?.movesByHand]).toEqual([CODE_APPROVAL, MOVES_BY_HAND]);
    expect(otherMappedTickets.filter((ticket) => 'codeApproval' in ticket)).toEqual([]);
  });

  test('refuses a stage, an offer or a move by hand the forge does not name', async () => {
    const unknownStage = { ...CODE_APPROVAL, stage: 'example-stage' };
    const retiredOffer = { ...CODE_APPROVAL, offers: ['merge-accept'] };
    const unknownMove = [{ ...MOVES_BY_HAND[0], move: 'example-move' }];
    expect(new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, await atApproveTheCode(unknownStage, [])).board).toBeNull();
    expect(new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, await atApproveTheCode(retiredOffer, [])).board).toBeNull();
    expect(new BoardStateIngestion().boardOf(EXAMPLE_TRACKER_ID, await atApproveTheCode(CODE_APPROVAL, unknownMove)).board).toBeNull();
  });
});
