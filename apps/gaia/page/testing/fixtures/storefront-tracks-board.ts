/**
 * Example Storefront's board as the Tracks artboards draw it, at the five forges' read moment: three tracks (Gift cards ready to merge,
 * Payments v2 under way, the proto-track Search reindex with a kind switch waiting on one of its tickets), a former track, plain epics,
 * and the product owner's intake session proposing a new track for the storage engine rewrite. Test-only.
 */
import type { BoardDocument }                                                from '../../@types/board/BoardDocument.ts';
import type { BoardJobDocument }                                             from '../../@types/board/BoardJobDocuments.ts';
import type { BoardGateProfileRunDocument, BoardPipelineTrackGatesDocument } from '../../@types/board/BoardPipelineDocuments.ts';
import type { BoardTicketDocument, BoardTrackProposalDocument }              from '../../@types/board/BoardTicketDocuments.ts';
import type { BoardTicketStatus, BoardTrackKind }                            from '../../@types/board/BoardVocabulary.ts';
import { exampleAgentJob }                                                   from '../../board/testing/BoardStateFixture.ts';
import { productOwnerJob }                                                   from '../../board/testing/IntakeBoardFixture.ts';
import {
  exampleGate,
  protoTrackEditingBoardOf,
  protoTrackLiveBoardOf,
  type ProtoTrackFixtureLevel,
  withPipelineFacts
} from '../../board/testing/PipelineFixture.ts';
import {
  exampleDraft,
  exampleTicketsBoard,
  exampleTicketsTicket,
  type ExampleTicketsEpic
} from '../../board/testing/TicketsBoardFixture.ts';
import { exampleTrack, exampleTrackOffers } from '../../board/testing/TrackBoardFixture.ts';

/** The read moment, 2026-11-12T13:19:30Z, is 14:19:30 on this wall clock; every stamp keeps it, so a stamp's clock reads as written. */
const DAY = '2026-11-12';

function at(clock: string, day = DAY): string {
  return `${day}T${clock}+01:00`;
}

export const GIFT_CARDS_TRACK_KEY = 'gift-cards';
export const PAYMENTS_TRACK_KEY = 'payments-v2';
export const SEARCH_REINDEX_TRACK_KEY = 'search-reindex';
const STORAGE_ENGINE_TRACK_KEY = 'storage-engine-rewrite';

/** The product owner's session that proposes the storage engine track. */
export const STOREFRONT_INTAKE_JOB_ID = 'J5';

/** The pipeline agent's job of the update opened at Search reindex. */
export const STOREFRONT_TRACK_AGENT_JOB_ID = 'J41';

/** The ticket the review artboard opens, the first draft proposing the storage engine track. */
export const STOREFRONT_REVIEWED_TICKET_ID = '231';

const PLACEABLE_DRAFT_OFFERS: BoardTicketDocument['offers'] = { kinds: ['ticket-track-set', 'ticket-ready'], priorityChoices: [] };

/** The board's gates beside its own: unit-tests narrowed to search, a smoke test of the index, browser-tests off in the merge phase. */
const SEARCH_REINDEX_GATES: BoardPipelineTrackGatesDocument = {
  gates: [
    exampleGate('typecheck', 'bun run typecheck'),
    exampleGate('lint', 'bun run lint', { fix: 'bun run lint:fix' }),
    exampleGate('unit-tests', 'bun test search/'),
    exampleGate('index-smoke', 'bun run search:index-smoke'),
  ],
  phases: {
    build:  ['typecheck', 'lint', 'unit-tests', 'index-smoke'],
    review: ['typecheck', 'lint', 'unit-tests'],
    merge:  ['typecheck', 'unit-tests'],
  },
};

/** The pipeline agent's draft: lint off in the build phase, the index smoke test added to the review phase. */
const SEARCH_REINDEX_DRAFTED_GATES: BoardPipelineTrackGatesDocument = {
  ...SEARCH_REINDEX_GATES,
  phases: {
    ...SEARCH_REINDEX_GATES.phases,
    build:  ['typecheck', 'unit-tests', 'index-smoke'],
    review: ['typecheck', 'lint', 'unit-tests', 'index-smoke'],
  },
};

const SEARCH_REINDEX_LEVEL: ProtoTrackFixtureLevel = {
  epicKey: SEARCH_REINDEX_TRACK_KEY, title: 'Search reindex', gates: SEARCH_REINDEX_GATES, inFlightTicketIds: ['224', '225'],
};

const EPICS: readonly ExampleTicketsEpic[] = [
  { key: 'account-pages', title: 'Account pages', slot: 4 },
  {
    key:   GIFT_CARDS_TRACK_KEY,
    title: 'Gift cards',
    slot:  6,
    track: exampleTrack({
      branch: 'track-gift-cards', aheadOfMain: 17, behindMain: 9, mainLastInAt: at('10:12:00', '2026-11-10'),
    }),
  },
  { key: 'loyalty-points', title: 'Loyalty points', slot: 2 },
  {
    key:   PAYMENTS_TRACK_KEY,
    title: 'Payments v2',
    slot:  1,
    track: exampleTrack({
      branch:             'track-payments-v2',
      unsettledTicketIds: ['214', '215', '233'],
      aheadOfMain:        11,
      behindMain:         23,
      mainLastInAt:       at('16:40:00', '2026-11-11'),
      offers:             exampleTrackOffers({ 'track-merge-to-main': 'Waits on #214, #215 and #233.' }),
    }),
  },
  { key: 'performance', title: 'Performance', slot: 5 },
  {
    key:   SEARCH_REINDEX_TRACK_KEY,
    title: 'Search reindex',
    slot:  3,
    track: exampleTrack({
      kind:               'proto',
      branch:             'track-search-reindex',
      pendingKindSwitch:  { kind: 'normal', afterTicketId: '226' },
      unsettledTicketIds: ['224', '225', '226', '227', '228'],
      aheadOfMain:        4,
      behindMain:         2,
      mainLastInAt:       at('09:30:00', '2026-11-11'),
      ticketGateSets:     [
        { ticketId: '223', gateSet: 'current' },
        { ticketId: '224', gateSet: 'an-earlier-set' },
        { ticketId: '225', gateSet: 'none-yet' },
        { ticketId: '226', gateSet: 'none-yet' },
        { ticketId: '227', gateSet: 'none-yet' },
        { ticketId: '228', gateSet: 'none-yet' },
      ],
      dependenciesNotBroughtIn: [{ ticketId: '228', dependencyTicketId: '219' }],
      offers:                   exampleTrackOffers({ 'track-merge-to-main': 'Waits on #224, #225, #226, #227 and #228.' }),
    }),
  },
];

/** When the loyalty points track merged to main, which made it a plain epic. */
const LOYALTY_POINTS_MERGED_TO_MAIN_AT = at('11:02:00');

function onTrack(id: string, title: string, trackKey: string, status: BoardTicketStatus): BoardTicketDocument {
  return exampleTicketsTicket(id, {
    title, status, epics: [trackKey], track: trackKey, updated: at('09:00:00')
  });
}

function onMainLine(id: string, title: string, epicKey: string, status: BoardTicketStatus, deliveredAt = at('11:00:00')): BoardTicketDocument {
  return exampleTicketsTicket(id, {
    title, status, epics: [epicKey], updated: at('09:00:00'), delivered: status === 'delivered' ? deliveredAt : null
  });
}

const TRACK_TICKETS: readonly BoardTicketDocument[] = [
  onTrack('201', 'Gift cards: issue a card at checkout', GIFT_CARDS_TRACK_KEY, 'reviewed'),
  onTrack('202', 'Gift cards: redeem a card against an order', GIFT_CARDS_TRACK_KEY, 'reviewed'),
  onTrack('203', 'Gift cards: balance page', GIFT_CARDS_TRACK_KEY, 'reviewed'),
  onTrack('204', 'Gift cards: email the card to its receiver', GIFT_CARDS_TRACK_KEY, 'reviewed'),
  { ...onTrack('205', 'Gift cards: printable card', GIFT_CARDS_TRACK_KEY, 'abandoned'), abandonedAt: at('16:00:00', '2026-11-10') },
  onTrack('211', 'Payments v2: new card form', PAYMENTS_TRACK_KEY, 'reviewed'),
  onTrack('212', 'Payments v2: saved cards', PAYMENTS_TRACK_KEY, 'reviewed'),
  onTrack('213', 'Payments v2: refunds through the new provider', PAYMENTS_TRACK_KEY, 'reviewed'),
  onTrack('214', 'Payments v2: 3-D Secure step', PAYMENTS_TRACK_KEY, 'in-review'),
  onTrack('215', 'Payments v2: move subscriptions over', PAYMENTS_TRACK_KEY, 'in-progress'),
  onTrack('223', 'Search: new tokenizer behind the indexer', SEARCH_REINDEX_TRACK_KEY, 'reviewed'),
  onTrack('224', 'Search: write the second index beside the first', SEARCH_REINDEX_TRACK_KEY, 'in-progress'),
  onTrack('225', 'Search: backfill the second index', SEARCH_REINDEX_TRACK_KEY, 'committed'),
  onTrack('226', 'Search: swap the query path to the new index', SEARCH_REINDEX_TRACK_KEY, 'committed'),
  onTrack('227', 'Search: relevance tests on the new index', SEARCH_REINDEX_TRACK_KEY, 'committed'),
  { ...onTrack('228', 'Search: drop the first index', SEARCH_REINDEX_TRACK_KEY, 'committed'), dependsOn: ['219'] },
];

const MAIN_LINE_TICKETS: readonly BoardTicketDocument[] = [
  onMainLine('216', 'Account pages: order history', 'account-pages', 'delivered'),
  onMainLine('217', 'Account pages: address book', 'account-pages', 'delivered'),
  onMainLine('218', 'Account pages: email preferences', 'account-pages', 'in-review'),
  onMainLine('219', 'Search: index schema v2', 'performance', 'delivered'),
  onMainLine('220', 'Performance: lazy product images', 'performance', 'in-progress'),
  onMainLine('221', 'Performance: cache the category pages', 'performance', 'committed'),
  ...['241', '242', '243', '244', '245', '246'].map((id, index) => (
    onMainLine(id, `Loyalty points: part ${index + 1}`, 'loyalty-points', 'delivered', LOYALTY_POINTS_MERGED_TO_MAIN_AT)
  )),
];

const STORAGE_ENGINE_DRAFT_TITLES: readonly (readonly [string, string])[] = [
  ['231', 'Storage engine: write-ahead log'],
  ['232', 'Storage engine: page cache over the log'],
  ['234', 'Storage engine: B-tree index pages'],
  ['235', 'Storage engine: crash recovery'],
  ['236', 'Storage engine: move orders onto the new engine'],
  ['237', 'Storage engine: move accounts onto the new engine'],
  ['238', 'Storage engine: compaction'],
  ['239', 'Storage engine: remove the old engine'],
];

function storageEngineProposalOf(kind: BoardTrackKind): BoardTrackProposalDocument {
  return {
    epicKey: STORAGE_ENGINE_TRACK_KEY,
    title:   'Storage engine rewrite',
    kind,
    reason:  'Eight tickets replace the storage engine. None before the last leaves the main line working, so they belong together on '
      + 'their own branch until the whole rewrite holds.',
  };
}

/** A draft User may place on a line, filed by the intake session unless the changes say otherwise; one in ticket review waits from its filing on. */
function filedDraftOf(id: string, title: string, status: 'draft' | 'ready-for-review', changes: Partial<BoardTicketDocument>): BoardTicketDocument {
  return exampleTicketsTicket(id, {
    title,
    status,
    filedByJob: STOREFRONT_INTAKE_JOB_ID,
    filed:      at('14:13:00'),
    updated:    at('14:13:00'),
    offers:     PLACEABLE_DRAFT_OFFERS,
    ...status === 'ready-for-review' ? { draft: exampleDraft({ stage: 'ticket-review', waitsOnUser: 'approval', waitingSince: at('14:13:00') }) } : {},
    ...changes,
  });
}

/** The intake session's drafts: eight proposing the storage engine track, and the migration notes on the main line. */
function intakeDraftsOf(status: 'draft' | 'ready-for-review', proposedKind: BoardTrackKind): BoardTicketDocument[] {
  const proposal = storageEngineProposalOf(proposedKind);
  return [
    ...STORAGE_ENGINE_DRAFT_TITLES.map(([id, title]) => filedDraftOf(id, title, status, { epics: ['performance'], trackProposal: proposal })),
    filedDraftOf('240', 'Docs: storage engine migration notes', status, {}),
  ];
}

const PAYMENTS_DRAFT = filedDraftOf('233', 'Checkout: retry declined cards once', 'ready-for-review', {
  epics:      [PAYMENTS_TRACK_KEY],
  track:      PAYMENTS_TRACK_KEY,
  filedByJob: 'J4',
  filed:      at('13:05:00'),
  updated:    at('13:05:00'),
  draft:      exampleDraft({ stage: 'ticket-review', waitsOnUser: 'approval', waitingSince: at('13:05:00') }),
});

const ACCOUNT_DRAFT = exampleTicketsTicket('229', {
  title: 'Account pages dark mode', status: 'draft', epics: ['account-pages'], filedByJob: 'J4', filed: at('12:40:00'), updated: at('12:40:00'),
});

function liveFactsWith(tokens: number): BoardJobDocument['live'] {
  return { ...exampleAgentJob({ id: 'J0' }).live, tokens };
}

const JOBS: readonly BoardJobDocument[] = [
  productOwnerJob({
    id:         STOREFRONT_INTAKE_JOB_ID,
    state:      'running',
    intake:     { text: 'Replace the storage engine', title: 'Replace the storage engine' },
    launchedAt: at('14:05:00'),
  }),
  exampleAgentJob({
    id: 'J21', ticketIds: ['215'], launchedAt: at('13:50:00'), live: liveFactsWith(61_000)
  }),
  exampleAgentJob({
    id: 'J22', kind: 'review', role: 'reviewer', ticketIds: ['214'], launchedAt: at('14:02:00'), live: liveFactsWith(27_000)
  }),
  exampleAgentJob({
    id: 'J23', ticketIds: ['224'], launchedAt: at('14:08:00'), live: liveFactsWith(18_000)
  }),
  exampleAgentJob({
    id: 'J24', ticketIds: ['220'], launchedAt: at('13:58:00'), live: liveFactsWith(42_000)
  }),
];

const PIPELINE_AGENT_JOB = exampleAgentJob({
  id: STOREFRONT_TRACK_AGENT_JOB_ID, kind: 'pipeline-agent', role: 'pipeline-agent', ticketIds: [], launchedAt: at('14:11:00')
});

/** Example Storefront with the given tickets and pipeline, the loyalty points epic stamped as a former track. */
function storefrontTracksBoardOf(tickets: readonly BoardTicketDocument[], pipelineBoard: BoardDocument, jobs: readonly BoardJobDocument[]): BoardDocument {
  const board = exampleTicketsBoard({
    tickets, epics: EPICS, jobs, waitingOn: { '228': ['219'] }
  });
  const epics = board.page.facts.epics.map((epic) => (epic.key === 'loyalty-points' ? { ...epic, mergedToMainAt: LOYALTY_POINTS_MERGED_TO_MAIN_AT } : epic));
  return {
    ...board,
    project:  'Example Storefront',
    pipeline: pipelineBoard.pipeline,
    limits:   pipelineBoard.limits,
    page:     { ...board.page, facts: { ...board.page.facts, epics } },
  };
}

const LIVE_PIPELINE_BOARD = protoTrackLiveBoardOf(SEARCH_REINDEX_LEVEL);

const EVERY_TRACK_TICKET = [...TRACK_TICKETS, ...MAIN_LINE_TICKETS];

/** Ticket review: the session's drafts waiting, the storage engine proposed as a normal track, beside a Payments v2 draft and a plain epic's. */
export const STOREFRONT_TICKET_REVIEW_BOARD: BoardDocument = storefrontTracksBoardOf(
  [...intakeDraftsOf('ready-for-review', 'normal'), PAYMENTS_DRAFT, ACCOUNT_DRAFT, ...EVERY_TRACK_TICKET],
  LIVE_PIPELINE_BOARD,
  JOBS,
);

/** The intake: the session still running, its drafts proposing the storage engine as a proto-track, the migration notes on the main line. */
export const STOREFRONT_INTAKE_BOARD: BoardDocument = storefrontTracksBoardOf(
  [...intakeDraftsOf('draft', 'proto'), PAYMENTS_DRAFT, ...EVERY_TRACK_TICKET],
  LIVE_PIPELINE_BOARD,
  JOBS,
);

/** Epics and a track's page: the tracks and epics on a live board running Search reindex's own gates. */
export const STOREFRONT_TRACKS_BOARD: BoardDocument = storefrontTracksBoardOf([PAYMENTS_DRAFT, ...EVERY_TRACK_TICKET], LIVE_PIPELINE_BOARD, JOBS);

/** The track's unit-tests, profiled once in the build phase on the track branch. */
const UNIT_TESTS_PROFILED_ON_THE_TRACK: BoardGateProfileRunDocument = {
  profileRunId: 'P7', entity: null, track: SEARCH_REINDEX_TRACK_KEY, gateName: 'unit-tests', phase: 'build', state: 'passed', elapsedMilliseconds: 41_000, cacheReport: null,
};

/** The track's pipeline level: an update open at Search reindex, the pipeline agent's two edits in its draft, unit-tests profiled on its branch. */
export const STOREFRONT_TRACK_GATES_EDITING_BOARD: BoardDocument = storefrontTracksBoardOf(
  [PAYMENTS_DRAFT, ...EVERY_TRACK_TICKET],
  withPipelineFacts(protoTrackEditingBoardOf(SEARCH_REINDEX_LEVEL, {
    gates:      SEARCH_REINDEX_DRAFTED_GATES,
    changeList: [
      { field: `track:${SEARCH_REINDEX_TRACK_KEY}/phase-order:build`, changeKind: 'changed', editId: 'E1' },
      { field: `track:${SEARCH_REINDEX_TRACK_KEY}/phase-order:review`, changeKind: 'changed', editId: 'E2' },
    ],
    edits: [
      {
        editId:  'E1',
        by:      'agent',
        field:   `track:${SEARCH_REINDEX_TRACK_KEY}/phase-order:build`,
        summary: 'Lint is off in the build phase on this track.',
        undone:  false,
        batch:   null,
      },
      {
        editId:  'E2',
        by:      'agent',
        field:   `track:${SEARCH_REINDEX_TRACK_KEY}/phase-order:review`,
        summary: 'index-smoke runs in the review phase on this track.',
        undone:  false,
        batch:   null,
      },
    ],
    agentJobId: STOREFRONT_TRACK_AGENT_JOB_ID,
  }), { profileRuns: [UNIT_TESTS_PROFILED_ON_THE_TRACK] }),
  [...JOBS, PIPELINE_AGENT_JOB],
);
