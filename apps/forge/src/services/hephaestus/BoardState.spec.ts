/**
 * agent-dashboard's `GET /api/summary` document: `summaryOf` answers `summaryVersion: 3` in exactly the shape
 * `testing/fixtures/summary-v3.json` holds. A new shape is a new version and a new fixture, never an edit of this one.
 */
import { readFileSync }           from 'node:fs';
import { join }                   from 'node:path';
import { describe, expect, test } from 'bun:test';

import type { JobLiveFactsWithSilence }                         from '../../adapters/@types/BoardStateParts.ts';
import type { FullStatusDocument }                              from '../../adapters/@types/StatusDocument.ts';
import type { GateProfileRun, GateProfilesReading }             from '../../domain/tracker-model/@types/GateProfile.ts';
import type { LogRecord }                                       from '../../domain/tracker-model/@types/LogRecord.ts';
import type { GateId, Pipeline }                                from '../../domain/tracker-model/@types/Pipeline.ts';
import type { GateFields }                                      from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { MergeTargetOf }                                   from '../../domain/tracker-model/AirlockClaims.ts';
import { noStoredPipelineRecords }                              from '../../domain/tracker-model/BoardRecords.ts';
import { PICTURE_SIZE_LIMIT_BYTES, PICTURES_PER_MESSAGE_LIMIT } from '../../shared/constants/HephaestusLimits.ts';
import { boardFixture, pipelineVersionFixture, ticketFixture }  from '../../testing/BoardFixtures.ts';
import { EXAMPLE_AGENT_FACTS }                                  from '../../testing/ExampleAgentFacts.ts';
import { openedSetupOf }                                        from '../../testing/SetupDraftFixtures.ts';
import {
  BoardStateAssembly,
  type BoardState,
  type BoardStateReading,
  type MergeForecasting,
  type PipelineSources
} from './BoardState.ts';
import { GATE_STATISTICS_RUNS_COUNTED } from './GateStatistics.ts';
import { LaunchSettings }               from './LaunchSettings.ts';
import { liveJobFixture }               from './testing/LiveJobFixture.ts';

/** The assembly spreads the status document untouched, and no case here reads a field of it. */
const UNREAD_STATUS_DOCUMENT = {} as FullStatusDocument;

const SETUP_AT = '2026-11-10T09:30:00+01:00';

const E2E_GATE: GateFields = {
  name: 'e2e', folder: null, command: 'bun run e2e', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
};

const SUMMARY_FIXTURE_PATH = join(import.meta.dir, 'testing', 'fixtures', 'summary-v3.json');

const EXAMPLE_STATE = {
  ticketCountByStatus: { committed: 1, 'in-progress': 1 },
  page:                { payload: {}, tickets: [] },
  jobs:                [{
    id: 'J1', kind: 'build', ticketIds: ['001'], state: 'running', role: 'builder', attempt: 1, live: { tokens: 1200, toolCalls: 4 }
  }],
  decisions:  [{ id: 'D1' }],
  incidents:  [],
  notices:    [{ kind: 'new-code' }],
  mergeQueue: { queuedTicketIds: [], slots: [] },
  hephaestus: {
    state: 'serving', paused: false, url: 'http://127.0.0.1:4100/', generation: 2, codeVersion: 'code-example', installVersion: 17, restartWarning: null
  },
  usage: { resetsAt: null, window: null, windows: [] },
} as unknown as BoardState;

describe('BoardStateAssembly.questionHistoryOf', () => {
  test('keeps every decision and incident record and the records of session jobs alone, a pipeline agent\'s among them', () => {
    const at = '2026-10-29T20:00:00+01:00';
    const records = [
      {
        kind:   'job-launched',
        at,
        jobId:  'J1',
        fields: {
          kind: 'build', role: 'builder', ticketIds: ['001'], attempt: 1, target: 'main', parentJobId: null
        }
      },
      {
        kind:   'job-launched',
        at,
        jobId:  'J2',
        fields: {
          kind: 'product-owner', role: 'product-owner', ticketIds: [], attempt: 1, target: null, parentJobId: null
        }
      },
      {
        kind:   'job-launched',
        at,
        jobId:  'J3',
        fields: {
          kind: 'pipeline-agent', role: 'pipeline-agent', ticketIds: [], attempt: 1, target: null, parentJobId: null
        }
      },
      {
        kind: 'job-ended', at, jobId: 'J1', fields: { outcome: 'built' }
      },
      {
        kind: 'job-ended', at, jobId: 'J2', fields: { outcome: 'closed' }
      },
      {
        kind: 'decision-answered', at, decisionId: 'E1', fields: { answer: { 'Which?': 'Both' } }
      },
      {
        kind: 'incident-defaulted', at, incidentId: 'I1', fields: { move: 'ticket-park', cause: 'turn-closed' }
      },
      {
        kind: 'ticket-committed', at, ticketId: '005', fields: {}
      },
    ] as unknown as Parameters<typeof BoardStateAssembly.questionHistoryOf>[0];
    expect(BoardStateAssembly.questionHistoryOf(records).map((record) => ('jobId' in record ? `${record.kind} ${record.jobId}` : record.kind))).toEqual([
      'job-launched J2', 'job-launched J3', 'job-ended J2', 'decision-answered', 'incident-defaulted'
    ]);
  });
});

describe('BoardStateAssembly.endedJobsOf', () => {
  test('answers each ended job with its launch and newest ending, oldest first, a reopened job once in its newest ending\'s place', () => {
    const records = [
      {
        kind:   'job-launched',
        at:     '2026-10-29T20:00:00+01:00',
        jobId:  'J1',
        fields: {
          kind: 'assistant', role: 'assistant', ticketIds: [], attempt: 1, target: null, parentJobId: null
        }
      },
      {
        kind:   'job-launched',
        at:     '2026-10-29T20:00:01+01:00',
        jobId:  'J5',
        fields: {
          kind: 'merge', role: null, ticketIds: ['001'], attempt: 1, target: 'main', parentJobId: null
        }
      },
      {
        kind: 'job-ended', at: '2026-10-29T20:00:02+01:00', jobId: 'J1', fields: { outcome: 'stopped', cause: 'hephaestus-stopped' }
      },
      {
        kind: 'job-ended', at: '2026-10-29T20:00:03+01:00', jobId: 'J5', fields: { outcome: 'landed', commit: 'c0ffee' }
      },
      {
        kind: 'job-ended', at: '2026-10-29T20:00:04+01:00', jobId: 'J1', fields: { outcome: 'stopped' }
      },
    ] as unknown as Parameters<typeof BoardStateAssembly.endedJobsOf>[0];
    expect(BoardStateAssembly.endedJobsOf(records)).toEqual([
      {
        id: 'J5', kind: 'merge', role: null, ticketIds: ['001'], target: 'main', attempt: 1, state: 'ended', outcome: 'landed', cause: null, endedAt: '2026-10-29T20:00:03+01:00'
      },
      {
        id:        'J1',
        kind:      'assistant',
        role:      'assistant',
        ticketIds: [],
        target:    null,
        attempt:   1,
        state:     'ended',
        outcome:   'stopped',
        cause:     null,
        endedAt:   '2026-10-29T20:00:04+01:00'
      },
    ]);
  });
});

describe('BoardStateAssembly.heldTicketsOf', () => {
  const heldAt = '2026-12-02T09:00:00+01:00';
  const heldRecord = (ticketId: string, verdict: string): LogRecord => ({
    at: heldAt, kind: 'ticket-record-held', ticketId, fields: { verdict }
  } as LogRecord);

  test('names each ticket the log holds since its newest hold, leaves out one released or cleared, and one the Board holds unlogged', () => {
    const readRecord = { formatVersion: 1, ticketNumber: '008', entries: [] };
    const { board } = boardFixture({ ticketRecordReadings: new Map([['007', { verdict: 'absent' }], ['008', { verdict: 'read', record: readRecord }]]) });
    const logRecords: LogRecord[] = [
      heldRecord('003', 'damaged'),
      { at: heldAt, kind: 'tracker-cleared', fields: {} } as unknown as LogRecord,
      heldRecord('005', 'damaged'),
      heldRecord('006', 'unreachable'),
      {
        at: heldAt, kind: 'ticket-record-released', ticketId: '006', fields: {}
      } as LogRecord,
    ];

    expect(BoardStateAssembly.heldTicketsOf(board, logRecords)).toEqual([
      { ticketId: '005', verdict: 'damaged', since: heldAt },
      { ticketId: '007', verdict: 'absent', since: null },
    ]);
  });
});

describe('BoardStateAssembly.summaryOf', () => {
  test('answers summaryVersion 3 exactly as the fixture holds it', () => {
    const fixture: unknown = JSON.parse(readFileSync(SUMMARY_FIXTURE_PATH, 'utf8'));
    expect(BoardStateAssembly.summaryOf(EXAMPLE_STATE, 'Example Agency', ['002'])).toEqual(fixture as ReturnType<typeof BoardStateAssembly.summaryOf>);
  });
});

const EXAMPLE_PIPELINE: Pipeline = {
  version: 5, prepare: [], gates: [{ name: 'test', run: 'bun test' }], phases: { build: ['test'], review: ['test'], merge: ['test'] }
};

const NO_PIPELINE_SOURCES: PipelineSources = {
  pipelineRecords:      { ...noStoredPipelineRecords(), versionsReading: { verdict: 'readable', versions: [pipelineVersionFixture()] } },
  pipelineFileText:     `${JSON.stringify(pipelineVersionFixture())}\n`,
  pipelineSetupReading: { verdict: 'absent' },
  gateProfilesReading:  { verdict: 'absent' },
  mainLine:             null,
  mainLineTexts:        BoardStateAssembly.NO_MAIN_LINE_TEXTS,
};

describe('BoardStateAssembly.boardStateOf', () => {
  const targetOf: MergeTargetOf = (line) => (line.kind === 'main-line' ? 'main' : `track-${line.epicKey}`);

  function readingOf(
    mergeForecasting: MergeForecasting | null,
    logRecords: readonly LogRecord[] = [],
    agentTakesPictures = true,
    pipelineSources: PipelineSources = NO_PIPELINE_SOURCES,
    gateProfiles: GateProfilesReading = { verdict: 'absent' },
  ): BoardStateReading {
    const { board, progress, tickets } = boardFixture({
      tickets:  [ticketFixture({ id: '001', status: 'committed' }), ticketFixture({ id: '002', status: 'committed', dependsOn: ['001'] })],
      pipeline: EXAMPLE_PIPELINE,
      gateProfiles,
    });
    return {
      statusDocument: UNREAD_STATUS_DOCUMENT,
      board,
      progress,
      tickets,
      epics:          [],
      drafts:         [],
      logRecords,
      generatedAt:    new Date('2026-11-10T10:00:00+01:00'),
      liveFactsOf:    () => ({}) as JobLiveFactsWithSilence,
      notices:        [],
      hephaestus:     EXAMPLE_STATE.hephaestus,
      usage:          EXAMPLE_STATE.usage,
      mergeForecasting,
      agentTakesPictures,
      pipelineSources,
      agent:          { ...EXAMPLE_AGENT_FACTS },
    };
  }

  test('carries each open ticket\'s forecast with the targets the merge forecasting names', () => {
    const forecasting: MergeForecasting = { targetOf, branchTreeOf: () => null, forecastsOf: () => ({ againstTarget: {}, pairwiseConflicts: [] }) };
    const { ticketForecasts } = BoardStateAssembly.boardStateOf(readingOf(forecasting));
    expect(ticketForecasts.map((forecast) => forecast.ticketId)).toEqual(['001', '002']);
    expect(ticketForecasts[0]?.steps.at(-1)).toEqual({ kind: 'land', target: 'main' });
    expect(ticketForecasts[0]?.dependents).toEqual([{ ticketId: '002', stillWaitingOnTicketIds: [] }]);
  });

  test('names no target in a forecast when the reading carries no merge forecasting', () => {
    const { ticketForecasts } = BoardStateAssembly.boardStateOf(readingOf(null));
    expect(ticketForecasts[0]?.steps.at(-1)).toEqual({ kind: 'land', target: null });
  });

  function launched(jobId: string, at: string): LogRecord {
    return {
      kind:   'job-launched',
      jobId,
      fields: {
        kind: 'build', role: 'builder', ticketIds: ['001'], attempt: 1, target: 'main', parentJobId: null
      },
      at,
    };
  }

  test('carries the launch slots, as many as the concurrency counts, and the in-progress tickets no job names', () => {
    const reading = readingOf(null);
    reading.progress.jobs = [
      liveJobFixture({ id: 'J1', ticketIds: ['001'] }),
      liveJobFixture({
        id: 'J2', kind: 'assistant', role: 'assistant', target: null
      }),
    ];
    const ticket = reading.board.ticketByReference('002');
    if (ticket !== undefined) ticket.frontmatter.status = 'in-progress';
    const { launchSlots } = BoardStateAssembly.boardStateOf(reading);
    expect(launchSlots).toEqual({ limit: reading.board.concurrency().limit, slotJobIds: ['J1'], inProgressTicketIdsWithoutJob: ['002'] });
    expect(launchSlots.slotJobIds).toHaveLength(reading.board.concurrency().agentsInFlight);
  });

  // A reopened job launches again: the elapsed time shown is the newest launch's.
  test('stamps each job with its newest launch record, and a job whose launch the log lost with null', () => {
    const reading = readingOf(null, [launched('J1', '2026-11-10T09:00:00+01:00'), launched('J1', '2026-11-10T09:30:00+01:00')]);
    reading.progress.jobs = [liveJobFixture({ id: 'J1', ticketIds: ['001'] }), liveJobFixture({ id: 'J2', ticketIds: ['002'] })];
    expect(BoardStateAssembly.boardStateOf(reading).jobs.map(({ id, launchedAt }) => ({ id, launchedAt }))).toEqual([
      { id: 'J1', launchedAt: '2026-11-10T09:30:00+01:00' },
      { id: 'J2', launchedAt: null },
    ]);
  });

  test('serves the picture limits as facts when the agent takes pictures, and null when it does not', () => {
    expect(BoardStateAssembly.boardStateOf(readingOf(null)).pictureLimits).toEqual({
      perMessage:     PICTURES_PER_MESSAGE_LIMIT,
      sizeLimitBytes: PICTURE_SIZE_LIMIT_BYTES,
      mediaTypes:     ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
    });
    expect(BoardStateAssembly.boardStateOf(readingOf(null, [], false)).pictureLimits).toBeNull();
  });

  test('carries the pipeline facts beside the status keys: the stored pipeline, its live flow, every model and effort and the pipeline agent\'s defaults', () => {
    const state = BoardStateAssembly.boardStateOf(readingOf(null));
    expect(state.pipeline.readingVerdict).toBe('readable');
    expect(state.pipelineSetup).toBeNull();
    expect(state.pipelineFlow?.toolbarStage).toBe('live');
    expect(state.profileRuns).toEqual([]);
    expect(state.pipelineChoices).toEqual({ models: ['haiku', 'sonnet', 'opus', 'fable'], efforts: ['low', 'medium', 'high', 'xhigh', 'max'] });
    expect(state.pipelineAgentDefaults).toEqual(LaunchSettings.defaultAgentPairOf('pipelineAgent'));
  });

  test('reads the gates\' statistics from the applied version\'s gates and the log\'s gate runs', () => {
    const gateRan: LogRecord = {
      kind:   'pipeline-step-ran',
      at:     '2026-11-10T09:00:00+01:00',
      fields: {
        stepKind: 'gate', stepName: 'test', phase: 'build', runMilliseconds: 4200, ending: 'failed'
      },
    };
    const reading = readingOf(null, [gateRan]);
    const appliedGateIds = reading.board.appliedPipelineDefinition()?.gates.map(({ gateId }) => gateId) ?? [];
    const { gateStatistics } = BoardStateAssembly.boardStateOf(reading);

    expect(gateStatistics.runsCountedAtMost).toBe(GATE_STATISTICS_RUNS_COUNTED);
    expect(appliedGateIds).not.toEqual([]);
    expect(gateStatistics.gates.map(({ gateId }) => gateId)).toEqual(appliedGateIds);
    expect(gateStatistics.gates.find((gate) => gate.source === 'runs')).toMatchObject({ typicalMilliseconds: 4200, redCount: 1, runsCounted: 1 });
  });

  /** A setup opened over the applied version, its draft given one new gate, `e2e`; the reading's board holds it. */
  function readingWithASetupGate(gateProfiles: GateProfilesReading = { verdict: 'absent' }): BoardStateReading {
    const reading = readingOf(null, [], true, NO_PIPELINE_SOURCES, gateProfiles);
    openedSetupOf(reading.board, SETUP_AT);
    reading.board.editPipelineDraft({
      by:                          'user',
      through:                     'command-line',
      revision:                    null,
      edits:                       [{ kind: 'define-gate', gate: E2E_GATE, placeInGateStep: null }],
      boardDocumentsOnTheMainLine: [],
    }, () => null, SETUP_AT);
    return reading;
  }

  function setupGateIdOf(reading: BoardStateReading): GateId | undefined {
    return reading.board.pipelineSetupDraft()?.definition.gates.find((gate) => gate.name === E2E_GATE.name)?.gateId;
  }

  test('serves a gate of the setup\'s draft the applied version lacks, after the applied gates, with none before its benchmark', () => {
    const reading = readingWithASetupGate();
    const appliedGateIds = reading.board.appliedPipelineDefinition()?.gates.map(({ gateId }) => gateId) ?? [];
    const { gates } = BoardStateAssembly.boardStateOf(reading).gateStatistics;
    const servedGateIds: string[] = gates.map(({ gateId }) => gateId);
    expect(servedGateIds).toEqual([...appliedGateIds, setupGateIdOf(reading) ?? 'no-gate']);
    expect(gates.at(-1)).toMatchObject({ source: 'none', typicalMilliseconds: null, runsCounted: 0 });
  });

  test('serves the benchmark of a gate of the setup\'s draft before Apply, which has run on no ticket', () => {
    const setupGateId = setupGateIdOf(readingWithASetupGate()) ?? 'gate-1';
    const benchmark: GateProfileRun = {
      profileRunId:        'P1',
      gateId:              setupGateId,
      fromDraft:           true,
      phase:               'build',
      gate:                { name: E2E_GATE.name, run: E2E_GATE.command },
      gateHash:            'example-gate-hash',
      prepare:             [],
      state:               'passed',
      stopRequested:       false,
      elapsedMilliseconds: 61_000,
    };
    const gateProfiles: GateProfilesReading = {
      verdict:  'readable',
      profiles: {
        formatVersion: 2, nextRunNumber: 2, runs: [benchmark], extra: []
      }
    };
    const { gates } = BoardStateAssembly.boardStateOf(readingWithASetupGate(gateProfiles)).gateStatistics;
    expect(gates.find(({ gateId }) => gateId === setupGateId)).toMatchObject({ source: 'benchmark', typicalMilliseconds: 61_000 });
  });
});
