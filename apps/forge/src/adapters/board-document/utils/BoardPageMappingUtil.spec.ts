/**
 * The board's page and forge-wide figures against the contract's documents: tickets, rows, facts, epics and notices map field by field,
 * an absent optional field stays absent, and a field no reader names never reaches the document.
 */
import { describe, expect, test } from 'bun:test';

import type { EpicRollup }                           from '../../../domain/tracker-model/@types/Epic.ts';
import type { PageTicket }                           from '../../../shared/@types/PagePayload.ts';
import type { PagePayload }                          from '../../../shared/@types/PagePayload.ts';
import { BoardPageMappingUtil, type TicketReadings } from './BoardPageMappingUtil.ts';

const AT = '2026-11-19T10:00:00+01:00';

const PAGE_TICKET: PageTicket = {
  id:              '001',
  title:           'Example checkout page',
  type:            'bug',
  status:          'committed',
  priority:        'high',
  model:           'opus',
  effort:          'max',
  hold:            '',
  epics:           ['example-checkout'],
  introducedBy:    '000',
  branch:          'ticket-001',
  filed:           AT,
  updated:         AT,
  started:         null,
  finished:        null,
  delivered:       null,
  abandonedAt:     null,
  task:            null,
  bodyMarkdown:    'Example',
  sections:        [{ heading: 'Brief', markdown: 'Example brief.' }],
  acceptanceItems: [{ label: 'A1', text: 'The page loads.', waived: false }],
};

const EPIC: EpicRollup = {
  key:                 'example-checkout',
  title:               'Example checkout redesign',
  slot:                1,
  ticketIds:           ['001'],
  ticketCountByStatus: {
    'draft': 0, 'ready-for-review': 0, 'committed': 1, 'in-progress': 0, 'in-review': 0, 'reviewed': 0, 'delivered': 0, 'abandoned': 0
  },
  tokens:         0,
  span:           null,
  track:          null,
  mergedToMainAt: null,
};

const NO_TRACK_READINGS = { branchFacts: {}, commandRefusals: {} } as const;

function payloadWith(changes: Partial<PagePayload>): PagePayload {
  return {
    progress: {
      trackerId: 'example-tracker-id',
      project:   'Example Agency',
      startedAt: AT,
      view:      {
        kind: 'relative', from: '-2h', to: 'now', tickMinutes: null
      },
      nextTaskId: 2,
      version:    1,
      tasks:      [{
        id:      1,
        name:    'Example checkout page',
        status:  'committed',
        start:   null,
        end:     null,
        owner:   'Alex Example',
        note:    '',
        ticket:  '001',
        tokens:  null,
        history: [{ status: 'committed', at: AT }],
        agent:   '001',
      }],
      log: [{
        at: AT, text: 'Ticket #001 filed.', taskIds: [], ticketIds: ['001']
      }, { at: AT, text: 'A note.' }],
    },
    generatedAtEpochMilliseconds: 1,
    limits:                       {} as PagePayload['limits'],
    concurrency:                  { limit: 2, agentsInFlight: 0 },
    pageScriptFailure:            null,
    epicDescriptions:             [{ key: 'example-checkout', descriptionMarkdown: 'Epic' }],
    boardFacts:                   {
      rows:    [{ displayState: 'committed', deliveredRowCountsAsReviewed: false, ownRowPositionOfReviewedTicket: null }],
      tickets: [{
        ticketId: '001', ownRowPosition: 0, reviewBarPositions: [], displayState: 'committed', waitingOnTicketIds: []
      }],
      epics:        [EPIC],
      readyTickets: [{
        id: '001', priority: 'high', model: 'opus', effort: 'max', held: true
      }],
    },
    ...changes,
  };
}

const TICKET_READINGS = {
  facts: {
    resolvedPriority:                'high',
    settlesADependency:              false,
    settlesADependencyOnAnotherLine: false,
    isClosed:                        false,
    noAgentHasPickedItUp:            true,
    reviewRound:                     null,
    isRepeatReview:                  false,
  },
  offers:            { kinds: ['ticket-hold', 'ticket-park'], priorityChoices: ['normal', 'low'] },
  documents:         null,
  draft:             null,
  hookPoint:         null,
  approval:          null,
  waivers:           [],
  answeredQuestions: [],
  codeApproval:      null,
  movesByHand:       [],
  recordedCommits:   [],
} as const;

const DOCUMENTS_SUMMARY = {
  spec:      { standing: 'approved', headNumber: 5, approvedNumber: 5 },
  plan:      { standing: 'changed-since-approval', headNumber: 3, approvedNumber: 2 },
  buildHeld: true,
} as const;

describe('BoardPageMappingUtil.pageOf', () => {
  const page = BoardPageMappingUtil.pageOf({ payload: payloadWith({}), tickets: [PAGE_TICKET] }, () => TICKET_READINGS, NO_TRACK_READINGS);

  test('maps a ticket field by field, its status committed, the fields it names kept and no other', () => {
    expect(page.tickets).toEqual([{
      id:                '001',
      title:             'Example checkout page',
      type:              'bug',
      status:            'committed',
      priority:          'high',
      hold:              '',
      epics:             ['example-checkout'],
      branch:            'ticket-001',
      introducedBy:      '000',
      task:              null,
      filed:             AT,
      updated:           AT,
      started:           null,
      finished:          null,
      delivered:         null,
      abandonedAt:       null,
      bodyMarkdown:      'Example',
      sections:          [{ heading: 'Brief', markdown: 'Example brief.' }],
      acceptanceItems:   [{ label: 'A1', text: 'The page loads.', waived: false }],
      facts:             TICKET_READINGS.facts,
      offers:            TICKET_READINGS.offers,
      waivers:           [],
      answeredQuestions: [],
      movesByHand:       [],
      recordedCommits:   [],
    }]);
    const fieldsNoReaderNames = [
      'model', 'effort', 'extra', 'contentHash', 'filePath', 'size', 'track', 'trackMerge', 'trackProposal', 'documents', 'commit', 'approval', 'codeApproval',
    ];
    expect(page.tickets[0] === undefined ? [] : Object.keys(page.tickets[0]).filter((field) => fieldsNoReaderNames.includes(field))).toEqual([]);
  });

  test('a ticket being written carries its draft as read', () => {
    const draft = {
      stage: 'spec-review', waitsOnUser: 'answer', agent: null, waitingSince: AT
    } as const;
    const pageWithDraft = BoardPageMappingUtil.pageOf({ payload: payloadWith({}), tickets: [PAGE_TICKET] }, () => ({ ...TICKET_READINGS, draft }), NO_TRACK_READINGS);
    expect(pageWithDraft.tickets[0]?.draft).toEqual(draft);
  });

  test('a ticket with a documents record carries its summary as read', () => {
    const withDocuments = (): TicketReadings => ({ ...TICKET_READINGS, documents: DOCUMENTS_SUMMARY });
    const pageWithDocuments = BoardPageMappingUtil.pageOf({ payload: payloadWith({}), tickets: [PAGE_TICKET] }, withDocuments, NO_TRACK_READINGS);
    expect(pageWithDocuments.tickets[0]?.documents).toEqual(DOCUMENTS_SUMMARY);
  });

  test('a ticket carries the commits its record holds as read, in their order', () => {
    const recordedCommits = [
      {
        moment: 'start',
        madeBy: {
          kind: 'step', step: 'builder', round: 1, jobId: 'J1'
        },
        commit:     'a'.repeat(40),
        returnedBy: null,
        at:         AT
      },
      {
        moment: 'end',
        madeBy: {
          kind: 'step', step: 'builder', round: 1, jobId: 'J1'
        },
        commit:     'b'.repeat(40),
        returnedBy: null,
        at:         AT
      },
    ] as const;
    const pageWithCommits = BoardPageMappingUtil.pageOf({ payload: payloadWith({}), tickets: [PAGE_TICKET] }, () => ({ ...TICKET_READINGS, recordedCommits }), NO_TRACK_READINGS);
    expect(pageWithCommits.tickets[0]?.recordedCommits).toEqual(recordedCommits);
  });

  test('a ticket at an approval carries each file it asks for with both versions, and since when it waits', () => {
    const approval = BoardPageMappingUtil.ticketApprovalOf({
      approvalRowId: 'approve-the-plan-and-test-criteria',
      files:         [
        {
          subject: { kind: 'artifact', fileName: 'plan.md' }, currentVersion: 'c'.repeat(64), signedVersion: 'd'.repeat(64), standing: 'asked-again'
        },
        {
          subject: { kind: 'code' }, currentVersion: 'e'.repeat(40), signedVersion: null, standing: 'to-sign-off'
        },
      ],
    }, AT, false);
    const pageAtApproval = BoardPageMappingUtil.pageOf({ payload: payloadWith({}), tickets: [PAGE_TICKET] }, () => ({ ...TICKET_READINGS, approval }), NO_TRACK_READINGS);
    expect(pageAtApproval.tickets[0]?.approval).toEqual({
      approvalRowId:   'approve-the-plan-and-test-criteria',
      waitingSince:    AT,
      movePastOffered: false,
      files:           [
        {
          subject: { kind: 'artifact', fileName: 'plan.md' }, currentVersion: 'c'.repeat(64), signedVersion: 'd'.repeat(64), standing: 'asked-again'
        },
        {
          subject: { kind: 'code' }, currentVersion: 'e'.repeat(40), signedVersion: null, standing: 'to-sign-off'
        },
      ],
    });
  });

  test('a ticket carries the waivers its record keeps, in its order, and the questions answered on it', () => {
    const waivers = BoardPageMappingUtil.ticketWaiversOf(new Map([[3, 'The example service has no sandbox.'], [1, 'Covered by A2.']]));
    const answeredQuestion = BoardPageMappingUtil.answeredQuestionOf({
      askedIn: 'E3', question: 'Which example store?', answer: 'Example Storefront', askedByJobKind: 'build', answeredAt: AT
    });
    const readings = (): TicketReadings => ({ ...TICKET_READINGS, waivers, answeredQuestions: [answeredQuestion] });
    const ticket = BoardPageMappingUtil.pageOf({ payload: payloadWith({}), tickets: [PAGE_TICKET] }, readings, NO_TRACK_READINGS).tickets[0];
    expect(ticket?.waivers).toEqual([{ acceptanceItem: 3, reason: 'The example service has no sandbox.' }, { acceptanceItem: 1, reason: 'Covered by A2.' }]);
    expect(ticket?.answeredQuestions).toEqual([{
      askedIn: 'E3', question: 'Which example store?', answer: 'Example Storefront', askedByJobKind: 'build', answeredAt: AT
    }]);
  });

  test('maps a row, its phases and its facts, leaving out the claim it was started by', () => {
    expect(page.payload.progress.tasks).toEqual([{
      id:      1,
      name:    'Example checkout page',
      status:  'committed',
      start:   null,
      end:     null,
      owner:   'Alex Example',
      note:    '',
      ticket:  '001',
      tokens:  null,
      history: [{ status: 'committed', at: AT }],
    }]);
    expect(page.payload.boardFacts.rows[0]?.displayState).toBe('committed');
    expect(page.payload.boardFacts.tickets[0]?.displayState).toBe('committed');
  });

  test('keeps the chart range as written and reads an unset Hephaestus setting as paused', () => {
    expect(page.payload.progress.view).toEqual({
      kind: 'relative', from: '-2h', to: 'now', tickMinutes: null
    });
    expect(page.payload.progress.hephaestusState).toBe('paused');
  });

  test('keeps a log entry\'s ids where its record names them, and none on a note', () => {
    expect(page.payload.progress.log).toEqual([{
      at: AT, text: 'Ticket #001 filed.', taskIds: [], ticketIds: ['001']
    }, { at: AT, text: 'A note.' }]);
  });

  test('counts an epic\'s committed tickets under committed, and a ready ticket keeps only its id and its hold', () => {
    expect(page.payload.boardFacts.epics[0]?.ticketCountByStatus.committed).toBe(1);
    expect(page.payload.boardFacts.readyTickets).toEqual([{ id: '001', held: true }]);
  });

  test('reads an absent draft list and absent draft requests as none', () => {
    expect(page.payload.boardFacts.drafts).toEqual([]);
    expect(page.payload.draftRequests).toEqual([]);
  });
});

describe('BoardPageMappingUtil.hephaestusOf', () => {
  const hephaestus = {
    state: 'serving', paused: true, url: 'http://127.0.0.1:4100/', generation: 3, codeVersion: 'code-example', installVersion: 36, unreadableFiles: []
  } as const;

  test('names the state, the pause and the code version, and the Hephaestus lock warning that reads as one', () => {
    const restartWarning = { successorCodeVersion: 'code-next', step: 'handover', error: 'Example failure.' };
    expect(BoardPageMappingUtil.hephaestusOf({ ...hephaestus, restartWarning })).toEqual({
      state: 'serving', paused: true, codeVersion: 'code-example', restartWarning
    });
  });

  test('reads a Hephaestus lock warning that does not read as one as none', () => {
    expect(BoardPageMappingUtil.hephaestusOf({ ...hephaestus, restartWarning: { step: 3 } }).restartWarning).toBeNull();
  });
});

describe('a track on the page', () => {
  const TRACK_EPIC: EpicRollup = {
    ...EPIC,
    track: {
      epicKey:                  'example-checkout',
      kind:                     'proto',
      pendingKindSwitch:        { kind: 'normal', afterTicketId: '001' },
      state:                    'open',
      ticketIds:                ['001', '002'],
      unsettledTicketIds:       ['001'],
      mergeTicketId:            null,
      bringMainInTicketId:      '002',
      mainLastInAt:             AT,
      ticketGateSets:           [{ ticketId: '001', gateSet: 'an-earlier-set' }],
      dependenciesNotBroughtIn: [{ ticketId: '001', dependencyTicketId: '000' }],
    },
  };
  const PROPOSING_TICKET: PageTicket = {
    ...PAGE_TICKET,
    id:            '002',
    epics:         ['example-search'],
    trackMerge:    'bring-main-in',
    trackProposal: { epicKey: 'example-search', title: 'Example search', kind: 'normal' },
  };
  const TRACK_READINGS = {
    branchFacts:     { 'example-checkout': { branch: 'forge/web/track-example-checkout', aheadOfMain: 3, behindMain: 1 } },
    commandRefusals: {
      'example-checkout': {
        'track-merge-to-main':      { reason: 'track-has-unsettled-tickets', epicKey: 'example-checkout', ticketIds: ['001'] },
        'track-bring-main-in':      { reason: 'bring-main-in-already-open', epicKey: 'example-checkout', ticketId: '002' },
        'track-kind-set':           null,
        'track-kind-switch-cancel': null,
      },
    },
  } as const;
  const page = BoardPageMappingUtil.pageOf(
    { payload: payloadWith({ boardFacts: { ...payloadWith({}).boardFacts, epics: [TRACK_EPIC] } }), tickets: [PAGE_TICKET, PROPOSING_TICKET] },
    () => TICKET_READINGS,
    TRACK_READINGS,
  );

  test('a ticket names its track epic, and a track-merge ticket and a proposal carry their own fields', () => {
    expect(page.tickets[0]?.track).toBe('example-checkout');
    expect(page.tickets[1]?.track).toBeUndefined();
    expect(page.tickets[1]?.trackMerge).toBe('bring-main-in');
    expect(page.tickets[1]?.trackProposal).toEqual({ epicKey: 'example-search', title: 'Example search', kind: 'normal' });
  });

  test('an epic that is a track carries its facts, its branch as git names it and each command with the sentence it would be refused with', () => {
    expect(page.payload.boardFacts.epics[0]?.track).toEqual({
      kind:                     'proto',
      branch:                   'forge/web/track-example-checkout',
      pendingKindSwitch:        { kind: 'normal', afterTicketId: '001' },
      state:                    'open',
      mergeTicketId:            null,
      bringMainInTicketId:      '002',
      unsettledTicketIds:       ['001'],
      aheadOfMain:              3,
      behindMain:               1,
      mainLastInAt:             AT,
      ticketGateSets:           [{ ticketId: '001', gateSet: 'an-earlier-set' }],
      dependenciesNotBroughtIn: [{ ticketId: '001', dependencyTicketId: '000' }],
      offers:                   [
        { kind: 'track-merge-to-main', offered: false, refusal: { reason: 'track-has-unsettled-tickets', text: 'Waits on #001.' } },
        { kind: 'track-bring-main-in', offered: false, refusal: { reason: 'bring-main-in-already-open', text: 'Track example-checkout already brings main in with #002.' } },
        { kind: 'track-kind-set', offered: true },
        { kind: 'track-kind-switch-cancel', offered: true },
      ],
    });
    expect(page.payload.boardFacts.epics[0]?.mergedToMainAt).toBeNull();
  });

  test('a track whose facts the reading lacks names its branch without a namespace, counts nothing and offers no command', () => {
    const bare = BoardPageMappingUtil.pageOf(
      { payload: payloadWith({ boardFacts: { ...payloadWith({}).boardFacts, epics: [TRACK_EPIC] } }), tickets: [] },
      () => TICKET_READINGS,
      NO_TRACK_READINGS,
    );
    const track = bare.payload.boardFacts.epics[0]?.track;
    expect([track?.branch, track?.aheadOfMain, track?.behindMain]).toEqual(['track-example-checkout', null, null]);
    expect(track?.offers.every((offer) => !offer.offered && offer.refusal === undefined)).toBe(true);
  });
});
