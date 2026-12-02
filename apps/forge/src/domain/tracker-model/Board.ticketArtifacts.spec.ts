/**
 * A ticket's artifacts in the Board: a row's hand-over matched against its Delivers, the withdrawal of a file a later hand-over no longer
 * holds, a name another row delivered, a file past its step, a held ticket and a granted waiver; each change only queued for the storage.
 */
import { describe, expect, test } from 'bun:test';

import { boardWithAppliedVersions }                                  from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf, ticketFixture }    from '../../testing/BoardFixtures.ts';
import type { TicketStatus }                                         from './@types/Ticket.ts';
import type { TicketRecordEntry, TicketRecordReading }               from './@types/TicketRecord.ts';
import type { ArtifactHandOver, HandedOverArtifact }                 from './TicketArtifactMoves.ts';
import { FIXTURE_LIMITS, FIXTURE_OBSERVATIONS, launchedTicketIdsOf } from './testing/LifecycleFixtures.ts';

const AT = '2026-12-02T10:00:00.000Z';
const TICKET_ID = '001';
const WAIVER_QUESTION = {
  question: 'Waive A2?', header: 'waiver', multiSelect: false, options: []
};

function fileOf(fileName: string, version: string): HandedOverArtifact {
  return {
    fileName, version, byteCount: 5, content: new TextEncoder().encode(fileName)
  };
}

function versionEntryOf(fileName: string, version: string, rowId: string): TicketRecordEntry {
  return {
    entry:       'artifact-version',
    fileName,
    version,
    byteCount:   5,
    at:          AT,
    deliveredBy: {
      kind: 'agent', rowId, runIdentity: 'run-0', jobId: 'J0'
    },
  };
}

/** A board whose builder delivers summary.md and risks.md, each exactly one, and any number of notes-*.md. */
function boardOf(status: TicketStatus, reading: TicketRecordReading = { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries: [] } }) {
  const version = pipelineVersionFixture();
  version.definition.buildPhase.builder.delivers = [
    { fileName: 'summary.md', expects: { kind: 'exactly-one' } },
    { fileName: 'risks.md', expects: { kind: 'exactly-one' } },
    { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } },
  ];
  return boardWithAppliedVersions([version], {
    tickets:              [ticketFixture({ id: TICKET_ID, status, pipelineVersion: 1 })],
    ticketRecordReadings: new Map([[TICKET_ID, reading]]),
  }).board;
}

function builderHandOver(files: readonly HandedOverArtifact[]): ArtifactHandOver {
  return {
    ticketId:    TICKET_ID,
    rowId:       'builder',
    runIdentity: 'run-1',
    deliverer:   {
      kind: 'agent', rowId: 'builder', runIdentity: 'run-1', jobId: 'J1'
    },
    files,
  };
}

describe('a hand-over', () => {
  test('stores what matches, ignores the rest and names what is missing', () => {
    const board = boardOf('in-progress');
    const recorded = board.recordArtifactHandOver(builderHandOver([fileOf('summary.md', 'a1'), fileOf('notes-a.md', 'b1'), fileOf('scratch.txt', 'c1')]), AT);
    expect(recorded.stored).toEqual(['notes-a.md', 'summary.md']);
    expect(recorded.matching.ignored).toEqual(['scratch.txt']);
    expect(recorded.matching.missing.map((count) => count.entry.fileName)).toEqual(['risks.md']);
    const [queued] = board.queuedArtifactWrites().tickets;
    expect(queued?.versions.map((version) => version.fileName)).toEqual(['notes-a.md', 'summary.md']);
    expect(queued?.entries.map((entry) => entry.entry)).toEqual(['artifact-version', 'artifact-version']);
  });

  test('withdraws a file the row delivered before and no longer holds, and adds no version for unchanged bytes', () => {
    const entries = [versionEntryOf('summary.md', 'a1', 'builder'), versionEntryOf('notes-a.md', 'b1', 'builder')];
    const board = boardOf('in-progress', { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries } });
    const recorded = board.recordArtifactHandOver(builderHandOver([fileOf('summary.md', 'a1'), fileOf('risks.md', 'r1')]), AT);
    expect(recorded.stored).toEqual(['risks.md']);
    expect(recorded.withdrawn).toEqual(['notes-a.md']);
    expect(board.queuedArtifactWrites().tickets[0]?.entries.at(-1)).toMatchObject({ entry: 'artifact-withdrawn', fileName: 'notes-a.md', rowId: 'builder' });
  });

  test('refuses a name another row of the ticket delivered', () => {
    const entries = [versionEntryOf('Summary.md', 'a1', 'ticket')];
    const board = boardOf('in-progress', { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries } });
    expect(refusalDetailOf(() => board.recordArtifactHandOver(builderHandOver([fileOf('summary.md', 'a2')]), AT)))
      .toEqual({
        reason: 'artifact-delivered-by-another-row', ticketId: TICKET_ID, fileName: 'summary.md', deliveringRowId: 'ticket'
      });
  });

  test('refuses a file past its step', () => {
    const board = boardOf('in-review');
    expect(refusalDetailOf(() => board.recordArtifactHandOver(builderHandOver([fileOf('summary.md', 'a1')]), AT)))
      .toEqual({
        reason: 'artifact-not-at-its-step', ticketId: TICKET_ID, fileName: 'summary.md', standing: 'past-its-step'
      });
    expect(board.queuedArtifactWrites().tickets).toEqual([]);
  });

  test('refuses every change to a held ticket', () => {
    const board = boardOf('in-progress', { verdict: 'damaged', problem: { code: 'seal-differs' } });
    expect(refusalDetailOf(() => board.recordArtifactHandOver(builderHandOver([fileOf('summary.md', 'a1')]), AT)))
      .toEqual({ reason: 'ticket-record-unusable', ticketId: TICKET_ID, verdict: 'damaged' });
    expect(board.ticketIdsWithAnUnusableRecord()).toEqual([TICKET_ID]);
  });

  test('a committed ticket whose record is damaged is held from dispatch, and one whose record reads is not', () => {
    const held = boardOf('committed', { verdict: 'damaged', problem: { code: 'seal-differs' } });
    expect(held.readyTickets().map((ticket) => ticket.frontmatter.id)).toEqual([]);
    expect(held.heldTicketIds()).toEqual([TICKET_ID]);
    const usable = boardOf('committed');
    expect(usable.heldTicketIds()).toEqual([]);
    expect(usable.readyTickets().map((ticket) => ticket.frontmatter.id)).toEqual([TICKET_ID]);
  });

  test('a pass logs the hold of a ticket whose record cannot be used once, and launches nothing for it', () => {
    const board = boardOf('committed', { verdict: 'damaged', problem: { code: 'seal-differs' } });
    const first = board.followPlaybook(FIXTURE_LIMITS, FIXTURE_OBSERVATIONS, () => ({ questions: [], context: '' }));
    expect(first.logged.filter((record) => record.kind === 'ticket-record-held').map((record) => [record.ticketId, record.fields]))
      .toEqual([[TICKET_ID, { verdict: 'damaged' }]]);
    expect(launchedTicketIdsOf(first.steps)).toEqual([]);
    const second = board.followPlaybook(FIXTURE_LIMITS, FIXTURE_OBSERVATIONS, () => ({ questions: [], context: '' }));
    expect(second.logged.filter((record) => record.kind === 'ticket-record-held')).toEqual([]);
  });

  test('a waiver answered on a ticket whose record is damaged waits: the pass is written and the review still awaits', () => {
    const board = boardOf('in-review', { verdict: 'damaged', problem: { code: 'seal-differs' } });
    const { job: review } = board.launchJob({
      kind: 'review', role: 'reviewer', ticketIds: [TICKET_ID], parentJobId: null, attempt: 1, target: 'main'
    }, AT);
    for (const state of ['preparing', 'running', 'in-customs', 'gating', 'awaiting-answer'] as const) board.moveJob(review.id, state, AT);
    const { decision } = board.openDecision({
      kind: 'waiver', ticketIds: [TICKET_ID], jobId: review.id, askedBy: 'reviewer', requestId: null, questions: [WAIVER_QUESTION], context: ''
    }, AT);
    board.answerDecision(decision?.id ?? '', ['Grant'], AT);
    const pass = board.followPlaybook(FIXTURE_LIMITS, FIXTURE_OBSERVATIONS, () => ({ questions: [], context: '' }));
    expect(pass.steps.filter((step) => step.kind === 'act-on-waiver-answer')).toEqual([]);
    expect(board.jobById(review.id)?.state).toBe('awaiting-answer');
  });
});

describe('a file\'s step', () => {
  test('the ticket\'s own document is at its step in draft and past it once committed', () => {
    expect(boardOf('draft').standingOfTicketFile(TICKET_ID, 'ticket.md').standing).toBe('at-its-step');
    expect(boardOf('committed').standingOfTicketFile(TICKET_ID, 'ticket.md').standing).toBe('past-its-step');
    expect(boardOf('draft').standingOfTicketFile(TICKET_ID, 'summary.md').standing).toBe('before-its-step');
    expect(boardOf('draft').standingOfTicketFile(TICKET_ID, 'meta.json').standing).toBe('past-its-step');
    expect(boardOf('draft').ownDocumentNameOf(TICKET_ID)).toBe('ticket.md');
  });

  test('a person\'s edit past its step is refused', () => {
    const board = boardOf('committed');
    expect(refusalDetailOf(() => board.editTicketArtifact({ ticketId: TICKET_ID, fileName: 'ticket.md', file: { version: 'v2', byteCount: 1, content: new Uint8Array([1]) } }, AT)))
      .toMatchObject({ reason: 'artifact-not-at-its-step', standing: 'past-its-step' });
  });
});

describe('the pipeline a ticket runs on', () => {
  function boardOverTwoRoutes(filedUnder: number) {
    const filedVersion = pipelineVersionFixture();
    filedVersion.definition.buildPhase.builder.delivers = [{ fileName: 'own-route.md', expects: { kind: 'exactly-one' } }];
    const appliedVersion = pipelineVersionFixture({ versionNumber: 2 });
    appliedVersion.definition.buildPhase.builder.delivers = [{ fileName: 'applied.md', expects: { kind: 'exactly-one' } }];
    if (filedUnder === 1) filedVersion.definition.ticketPhase.route = 'spec-then-plan';
    return boardWithAppliedVersions([filedVersion, appliedVersion], { tickets: [ticketFixture({ id: TICKET_ID, status: 'in-progress', pipelineVersion: filedUnder })], }).board;
  }

  test('takes every later phase from the version it was filed under when that version\'s route is another', () => {
    expect(boardOverTwoRoutes(1).ticketPipelineViewOf(TICKET_ID).buildPhase.builder.delivers.map((entry) => entry.fileName)).toEqual(['own-route.md']);
  });

  test('takes every later phase from the applied version when the routes are one', () => {
    expect(boardOverTwoRoutes(2).ticketPipelineViewOf(TICKET_ID).buildPhase.builder.delivers.map((entry) => entry.fileName)).toEqual(['applied.md']);
  });
});
