/**
 * The board document a client reads is built from the same reading as the state of `GET /api/state`, field for field where both carry a
 * field, and the readings a view would recompute arrive finished.
 */
import { describe, expect, test } from 'bun:test';

import { BoardReadingMappingUtil }                                                                    from '../../adapters/board-document/utils/BoardReadingMappingUtil.ts';
import { PipelineRecordMappingUtil }                                                                  from '../../adapters/board-document/utils/PipelineRecordMappingUtil.ts';
import type { Hook, HookId, PipelineVersionRecord }                                                   from '../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                                                                     from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { pipelineVersionFixture }                                                                     from '../../testing/BoardFixtures.ts';
import { BoardDocumentAssembly }                                                                      from './BoardDocumentAssembly.ts';
import { BOARD_STATE_FIXTURE_APPLIED_VERSION, BOARD_STATE_FIXTURE_DRAFT, boardDocumentSourceFixture } from './testing/BoardStateFixture.ts';

/** The document's top-level fields the state holds at another path. */
const STATE_PATH_OF_DOCUMENT_FIELD: Readonly<Record<string, readonly string[]>> = {
  concurrency: ['page', 'payload', 'concurrency'],
  limits:      ['page', 'payload', 'limits'],
};

/** Filtered by the mapper, so its positions differ from the state's: its own spec holds it. */
const FIELDS_COMPARED_ELSEWHERE: ReadonlySet<string> = new Set(['notices']);

interface FieldComparison {
  path:          string;
  documentValue: unknown;
  stateValue:    unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function stateValueAt(state: unknown, path: readonly string[]): { found: boolean; value: unknown } {
  let value = state;
  for (const field of path) {
    if (!isRecord(value) || !Object.hasOwn(value, field)) return { found: false, value: undefined };
    value = value[field];
  }
  return { found: true, value };
}

/** Every leaf of the document whose path the state also holds, beside the state's value there. */
function sharedLeavesOf(document: unknown, state: unknown, documentPath: readonly string[], statePath: readonly string[]): FieldComparison[] {
  if (isRecord(document) && Object.keys(document).length > 0) {
    return Object.entries(document).flatMap(([field, value]) => {
      const nextStatePath = documentPath.length === 0 ? STATE_PATH_OF_DOCUMENT_FIELD[field] ?? [field] : [...statePath, field];
      return sharedLeavesOf(value, state, [...documentPath, field], nextStatePath);
    });
  }
  const { found, value } = stateValueAt(state, statePath);
  return found ? [{ path: documentPath.join('.'), documentValue: document, stateValue: value }] : [];
}

function scriptHookOf(hookId: HookId): Hook {
  const fields = PipelineDefinitionUtil.newHookFieldsOf('script', `Example script ${hookId}`);
  if (fields.workDoneBy !== 'script') throw new Error('a new script hook is done by a script');
  return { hookId, ...fields, command: 'scripts/example-check.sh' };
}

function versionWithBuildHooks(versionNumber: number, hookIds: readonly HookId[]): PipelineVersionRecord {
  const version = pipelineVersionFixture({ versionNumber });
  version.definition.hookPoints['after-the-build'] = hookIds.map(scriptHookOf);
  return version;
}

describe('BoardDocumentAssembly.boardDocumentOf', () => {
  const source = boardDocumentSourceFixture();
  const { state } = source;
  const document = BoardDocumentAssembly.boardDocumentOf(source);

  test('every field the document and the state both carry holds the state\'s value', () => {
    const comparisons = Object.entries(document)
      .filter(([field]) => !FIELDS_COMPARED_ELSEWHERE.has(field))
      .flatMap(([field, value]) => sharedLeavesOf({ [field]: value }, state, [], []));
    expect(comparisons.length).toBeGreaterThan(200);
    const differing = comparisons.filter((comparison) => !Bun.deepEquals(comparison.documentValue, comparison.stateValue));
    expect(differing).toEqual([]);
  });

  test('reads each part of the scratch board: the ticket, the job, the decision, the incident and the open setup', () => {
    expect(document.page.tickets.map((ticket) => [ticket.id, ticket.status])).toEqual([['001', 'committed'], ['002', 'in-progress']]);
    expect(document.jobs.map((job) => [job.id, job.interruption, job.live.tokens])).toEqual([['J1', 'network-outage', 48_000]]);
    expect(document.decisions.map((decision) => decision.questions[0]?.options.map((option) => option.recommended))).toEqual([[true, false]]);
    expect(document.incidents.map((incident) => incident.facts)).toEqual([{ reason: 'The registry is down.' }]);
    expect(document.pipelineSetup?.record.setupId).toBe('S1');
    expect(document.pipelineRecord.appliedVersion.readingVerdict).toBe('readable');
  });

  test('carries the applied version with where the draft stands, and the board settings beside it', () => {
    expect(document.boardSettings).toEqual({ billing: null, assistantIsOn: false });
    expect(document.pipelineRecord).toEqual({
      appliedVersion: { readingVerdict: 'readable', version: PipelineRecordMappingUtil.versionOf(BOARD_STATE_FIXTURE_APPLIED_VERSION) },
      draft:          {
        readingVerdict: 'readable',
        draft:          {
          purpose: 'setup', baseVersionNumber: 1, revision: 1, changeCount: BOARD_STATE_FIXTURE_DRAFT.changes.length, differs: true
        },
      },
      hookRules:      PipelineRecordMappingUtil.hookRulesOf(),
      gateStatistics: {
        runsCountedAtMost: 30,
        gates:             BOARD_STATE_FIXTURE_APPLIED_VERSION.definition.gates.map(({ gateId }) => ({
          gateId, source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0
        })),
      },
      prepareStepStatistics: BOARD_STATE_FIXTURE_APPLIED_VERSION.definition.prepareSteps.map(({ prepareStepId }) => ({
        prepareStepId, source: 'none', typicalMilliseconds: null, failedCount: 0, runsCounted: 0
      })),
      prepareStepsRun: 'once-per-worktree-and-after-each-merge-of-the-main-line',
    });
    expect(document.pipelineRecord.appliedVersion).toMatchObject({ version: { application: 'rollback', appliedThrough: 'api', rolledBackTo: 1 } });
  });

  test('serves the limits and the concurrency at the top level, as the state\'s page holds them', () => {
    expect(document.limits).toEqual({ ...state.page.payload.limits, ...BoardReadingMappingUtil.ruleLimitsOf() });
    expect(document.concurrency).toEqual(state.page.payload.concurrency);
  });

  test('carries the notices that name a kind, with their facts', () => {
    expect(document.notices).toEqual([{ kind: 'attribution-found', facts: { ticketId: '002' }, sentence: 'ticket #002 carries an AI attribution' }]);
  });

  test('leaves out the model\'s fields no reader names', () => {
    const [ticket] = document.page.tickets;
    expect(ticket === undefined ? [] : ['model', 'extra', 'contentHash', 'filePath'].filter((field) => Object.hasOwn(ticket, field))).toEqual([]);
    expect(Object.hasOwn(document, 'flintBrain') || Object.hasOwn(document, 'ticketCountByStatus')).toBe(false);
    expect(Object.hasOwn(document.mergeQueue, 'slots')).toBe(false);
  });

  test('serves no gate cache mark and no pipeline agent default, which no client reads', () => {
    expect(['gateCacheMarks', 'pipelineAgentDefaults'].filter((field) => Object.hasOwn(document, field))).toEqual([]);
  });

  test('serves each ticket\'s recorded commits from its record, and none on a ticket whose record cannot be used', () => {
    const [recordedId, heldId] = source.state.page.tickets.map((ticket) => ticket.id);
    const commit = 'c'.repeat(40);
    const board: typeof source.board = Object.assign(Object.create(source.board) as typeof source.board, {
      ticketRecordReadingsAsWritten: () => new Map([
        [recordedId ?? '', {
          verdict: 'read',
          record:  {
            formatVersion: 2,
            ticketNumber:  recordedId ?? '',
            entries:       [{
              entry:  'commit-recorded',
              moment: 'start',
              madeBy: {
                kind: 'step', rowId: 'builder', runIdentity: 'run-1', round: 1, jobId: 'J1'
              },
              commit,
              returnedBy: null,
              at:         '2026-11-19T09:30:00+01:00',
            }],
          },
        }],
        [heldId ?? '', { verdict: 'older-format', formatVersion: 1 }],
      ]),
    });
    const withCommits = BoardDocumentAssembly.boardDocumentOf({ ...source, board });
    expect(withCommits.page.tickets.map((ticket) => ticket.recordedCommits)).toEqual([
      [{
        moment: 'start',
        madeBy: {
          kind: 'step', step: 'builder', round: 1, jobId: 'J1'
        },
        commit,
        returnedBy: null,
        at:         '2026-11-19T09:30:00+01:00'
      }],
      [],
    ]);
  });

  test('serves each ticket\'s facts and the commands it accepts now, as the Board offers them', () => {
    const firstTicketOfferKinds = ['ticket-hold', 'ticket-park', 'ticket-network', 'ticket-priority', 'ticket-track-set', 'ticket-deliver-by-hand'] as const;
    expect(document.page.tickets.map((ticket) => [ticket.id, ticket.facts.resolvedPriority, ticket.facts.noAgentHasPickedItUp, ticket.offers])).toEqual([
      ['001', 'high', true, { kinds: firstTicketOfferKinds, priorityChoices: ['normal', 'low'] }],
      ['002', 'normal', false, { kinds: ['ticket-hold', 'ticket-park', 'ticket-priority'], priorityChoices: ['high'] }],
    ]);
  });

  test('serves each job\'s stop holds and the controls it takes', () => {
    expect(document.jobs.map((job) => [job.stopHolds, job.offers])).toEqual([[
      { stop: 'stopped by User (J1)', windDown: 'wound down by User (J1)' },
      { stopModes: ['stop', 'wind-down'], takesFresh: true, takesMessage: true },
    ]]);
  });

  test('serves what waits on User with the thing each entry opens, and the open decisions in answering order', () => {
    expect(document.attention.map((entry) => [entry.key, entry.target])).toEqual([
      ['decision:E1', { subject: 'decision', id: 'E1' }],
      ['draft:D1', { subject: 'draft', id: 'D1' }],
    ]);
    expect([document.openDecisionIds, document.escalatedDecisionIds, document.warnings]).toEqual([['E1'], [], []]);
  });

  test('serves a ticket that waits on User at a hook as a hook-wait entry opening the ticket, and no hook point on a ticket at none', () => {
    const ticketId = source.state.page.tickets[0]?.id ?? '';
    const board: typeof source.board = Object.assign(Object.create(source.board) as typeof source.board, {
      signOffWaitsOf: () => [],
      hookWaitsOf:    () => [{
        ticketId, hookPoint: 'after-the-build', hookId: 'hook-1', hookName: 'Example check', waitsFor: 'could-not-run', cause: 'time-bound', findings: [], since: ''
      }],
    });
    const waiting = BoardDocumentAssembly.boardDocumentOf({ ...source, board });
    expect(waiting.attention.filter((entry) => entry.kind === 'hook-wait').map((entry) => [entry.key, entry.target]))
      .toEqual([[`hook-wait:${ticketId}`, { subject: 'ticket', id: ticketId }]]);
    expect(waiting.page.tickets.filter((ticket) => Object.hasOwn(ticket, 'hookPoint'))).toEqual([]);
  });

  test('serves a ticket at an approval with each file it asks for, waiting since its hook point was entered, and its record\'s waivers', () => {
    const ticketId = source.state.page.tickets[0]?.id ?? '';
    const enteredAt = '2026-11-19T09:30:00+01:00';
    const signedVersion = 'a'.repeat(64);
    const board: typeof source.board = Object.assign(Object.create(source.board) as typeof source.board, {
      signOffWaitsOf: () => [{
        ticketId, hookId: 'hook-2', hookName: 'Example sign-off', since: enteredAt
      }],
      approvalWaitOf: (candidate: string) => (candidate !== ticketId ? null : {
        approvalRowId: 'hook-2',
        files:         [{
          subject: { kind: 'artifact', fileName: 'plan.md' }, currentVersion: signedVersion, signedVersion, standing: 'signed-off'
        }],
      }),
      waiversOfTicket: (candidate: string) => new Map(candidate === ticketId ? [[2, 'The example service has no sandbox.']] : []),
    });
    const waiting = BoardDocumentAssembly.boardDocumentOf({ ...source, board });
    const [first, ...others] = waiting.page.tickets;
    expect([first?.approval, first?.waivers]).toEqual([
      {
        approvalRowId:   'hook-2',
        waitingSince:    enteredAt,
        movePastOffered: true,
        files:           [{
          subject: { kind: 'artifact', fileName: 'plan.md' }, currentVersion: signedVersion, signedVersion, standing: 'signed-off'
        }],
      },
      [{ acceptanceItem: 2, reason: 'The example service has no sandbox.' }],
    ]);
    expect(others.filter((ticket) => Object.hasOwn(ticket, 'approval') || ticket.waivers.length > 0)).toEqual([]);
  });

  test('serves a ticket at an approval step of the flow as waiting since its last change, as no hook point was entered', () => {
    const ticket = source.state.page.tickets[0];
    if (ticket === undefined) throw new Error('The board fixture holds a ticket.');
    const board: typeof source.board = Object.assign(Object.create(source.board) as typeof source.board, {
      signOffWaitsOf: () => [],
      approvalWaitOf: (candidate: string) => (candidate !== ticket.id ? null : { approvalRowId: 'approve-the-ticket', files: [] }),
    });
    const [first] = BoardDocumentAssembly.boardDocumentOf({ ...source, board }).page.tickets;
    expect(first?.approval).toEqual({
      approvalRowId: 'approve-the-ticket', waitingSince: ticket.updated, files: [], movePastOffered: true
    });
  });

  test('serves a ticket at Approve the code with its standing, what git read of its branch and its moves, and no move past during a bring-up', () => {
    const ticket = source.state.page.tickets[0];
    if (ticket === undefined) throw new Error('The board fixture holds a ticket.');
    const branchCommit = '1'.repeat(40);
    const board: typeof source.board = Object.assign(Object.create(source.board) as typeof source.board, {
      signOffWaitsOf:           () => [],
      approvalWaitOf:           (candidate: string) => (candidate !== ticket.id ? null : { approvalRowId: 'approve-the-code', files: [] }),
      ticketIsAtApproveTheCode: (candidate: string) => candidate === ticket.id,
      codeApprovalStandingOf:   () => ({ stage: 'bringing-up', review: 1, jobId: 'J9' }),
      codeApprovalOffersOf:     () => [],
    });
    const codeApprovalGitReads = {
      branchReadingOf: () => ({ branchCommit, commitsBehind: 3 }),
      summaryOf:       () => ({
        branch:                  'ticket-001',
        target:                  'main',
        branchReading:           { branchCommit, commitsBehind: 3 },
        branchTree:              null,
        change:                  null,
        uncommittedPaths:        [],
        descendsFromReviewStart: null,
      }),
      resolutionOf: () => null,
    };
    const [first, ...others] = BoardDocumentAssembly.boardDocumentOf({ ...source, board, codeApprovalGitReads }).page.tickets;
    expect([first?.codeApproval?.stage, first?.codeApproval?.bringUpJobId, first?.codeApproval?.summary?.commitsBehind, first?.codeApproval?.offers])
      .toEqual(['bringing-up', 'J9', 3, []]);
    expect(first?.approval?.movePastOffered).toBe(false);
    expect(others.filter((other) => Object.hasOwn(other, 'codeApproval'))).toEqual([]);
  });

  test('serves the moves User made by hand on a ticket, as the Board reads them back, and none on a ticket the log names no move for', () => {
    const ticket = source.state.page.tickets[0];
    if (ticket === undefined) throw new Error('The board fixture holds a ticket.');
    const at = '2026-11-19T09:45:00+01:00';
    const moved = {
      kind: 'approval-moved-past', ticketId: ticket.id, fields: { approval: 'approve-the-ticket', by: 'USER', reason: 'Reviewed outside forge.' }, at,
    } as const;
    const board: typeof source.board = Object.assign(Object.create(source.board) as typeof source.board, {
      movesByHandOf: (candidate: string) => (candidate !== ticket.id ? [] : [{
        move: 'move-past-approval', approval: 'approve-the-ticket', commit: null, by: 'USER', reason: 'Reviewed outside forge.', at
      }]),
    });
    const [first, ...others] = BoardDocumentAssembly.boardDocumentOf({ ...source, board, logRecords: [...source.logRecords, moved] }).page.tickets;
    expect(first?.movesByHand).toEqual([{
      move: 'move-past-approval', approval: 'approve-the-ticket', commit: null, by: 'USER', reason: 'Reviewed outside forge.', at
    }]);
    expect(others.flatMap((other) => other.movesByHand)).toEqual([]);
  });

  test('lists a waiting ticket\'s hooks from the version it entered with, not from a version applied since', () => {
    const entered = versionWithBuildHooks(1, ['hook-1', 'hook-2']);
    const appliedSince = versionWithBuildHooks(2, ['hook-3']);
    const [firstTicket, ...otherTickets] = source.state.page.tickets;
    if (firstTicket === undefined) throw new Error('the scratch board holds a ticket');
    const waitingTicket = {
      ...firstTicket,
      hookPoint: {
        hookPoint: 'after-the-build', entry: 'built', pipelineVersion: entered.versionNumber, enteredAt: '2026-11-19T10:00:00+01:00', handedOver: null
      },
    } as const;
    const board: typeof source.board = Object.assign(Object.create(source.board) as typeof source.board, {
      signOffWaitsOf:   () => [],
      hookWaitsOf:      () => [],
      pipelineVersions: () => [entered, appliedSince],
      hookOfRun:        ({ hookId }: { hookId?: string }) => entered.definition.hookPoints['after-the-build'].find((hook) => hook.hookId === hookId) ?? null,
    });
    const page = { ...source.state.page, tickets: [waitingTicket, ...otherTickets] };
    const waiting = BoardDocumentAssembly.boardDocumentOf({ ...source, board, state: { ...source.state, page } });
    const hookPoint = waiting.page.tickets.find((ticket) => ticket.id === firstTicket.id)?.hookPoint;
    expect([hookPoint?.hookPoint, hookPoint?.pipelineVersion, hookPoint?.hooks.map((hook) => [hook.hook.hookId, hook.standing])]).toEqual([
      'after-the-build', entered.versionNumber, [['hook-1', 'due'], ['hook-2', 'due']],
    ]);
  });

  test('dates today\'s figures by the reading\'s clock', () => {
    expect(document.today.calendarDate).toBe('2026-11-19');
    const nextDay = BoardDocumentAssembly.boardDocumentOf({ ...source, now: new Date('2026-11-21T12:00:00+01:00') });
    expect(nextDay.today.calendarDate).toBe('2026-11-21');
  });

  test('serves the refusal an Apply of the draft meets now, worded as the command words it', () => {
    expect([document.pipelineSetup?.applyRefusal?.code, document.pipelineSetup?.applyRefusal?.fields['setupId']]).toEqual(['pipeline-moved', 'S1']);
    expect(document.pipelineSetup?.applyRefusal?.sentence).toContain('pipeline setup S1');
  });

  test('serves a stored option\'s isRecommended as recommended, with its label unchanged', () => {
    expect(document.decisions[0]?.questions[0]?.options.map((option) => [option.label, option.recommended])).toEqual([['CSV', true], ['JSON', false]]);
  });
});
