/**
 * The setting kinds of the control contract: an older or malformed `pipeline.json` refuses every pipeline write before the Board is touched, while
 * the concurrency limit, stored elsewhere, is still set; and the Assistant's switch writes or removes `assistant: true`, switched off asking a live
 * Assistant to wind down in the same hold.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }          from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }    from '../../domain/tracker-model/@types/LogRecord.ts';
import {
  PIPELINE_DEFINITION_FORMAT_VERSION,
  PIPELINE_DRAFT_FORMAT_VERSION,
  type Pipeline,
  type PipelineDraftRecord
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { UnreadablePipelineRecordReading }                 from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { Board }                                                from '../../domain/tracker-model/Board.ts';
import { createLogger }                                         from '../../domain/tracker-model/Logger.ts';
import { PipelineFromDefinitionUtil }                           from '../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import type { ControlCommand }                                  from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal, type OperationRefusalDetail }        from '../../shared/OperationRefusal.ts';
import { boardWithAppliedPipeline, boardWithAppliedVersions }   from '../../testing/AppliedPipelineBoard.ts';
import { boardFixture, type BoardFixture, refusalDetailOf }     from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import { pipelineRecordsChanged }                               from '../../testing/PipelineRecordsOfPipeline.ts';
import { appliedPipelineShapeOf }                               from '../../testing/PipelineRecordsOfPipeline.ts';
import { pipelineRecordsOf }                                    from '../../testing/PipelineRecordsOfPipeline.ts';
import { pipelineVersionOf }                                    from '../../testing/StoredPipelineRecords.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import { ControlService }                                       from './ControlService.ts';

const CHANGED_AT = '2026-11-12T10:00:00+01:00';

const WORKSPACE = workspacePathsFor('/example-agency/storefront');
/** A pipeline refusal names where the transaction's records keep the pipeline. */
const PIPELINE_LOCATION = createFixtureRecordAllocation(boardFixture().board).locationOf({ record: 'pipeline' });

const STORED_PIPELINE: Pipeline = {
  version: 5,
  prepare: [],
  gates:   [{ name: 'types', run: 'bun run typecheck' }, { name: 'test', run: 'bun test' }],
  phases:  { build: ['types', 'test'], review: ['types'], merge: ['types', 'test'] },
};

const PIPELINE_WRITES: readonly ControlCommand[] = [
  { kind: 'pipeline-prepare-step-set', step: { name: 'install', run: 'bun install' } },
  { kind: 'pipeline-gate-add', gate: { name: 'lint', run: 'bun run lint' } },
  { kind: 'pipeline-gate-add', gate: { name: 'lint', run: 'bun run lint' }, phases: ['merge'] },
  { kind: 'pipeline-gate-order', phase: 'merge', names: ['test', 'types'] },
  { kind: 'pipeline-gates-none' },
  { kind: 'pipeline-gate-remove', name: 'test' },
  { kind: 'pipeline-approval-set', approval: 'merge', on: true },
  { kind: 'pipeline-assistant-set', on: true },
  { kind: 'pipeline-assistant-set', on: false },
];

const LIVE_ASSISTANT: Job = {
  id:                 'J900',
  kind:               'assistant',
  role:               'assistant',
  ticketIds:          [],
  parentJobId:        null,
  attempt:            1,
  target:             null,
  state:              'running',
  childInstance:      1,
  eventCursor:        { instance: 1, sequence: 0 },
  answeredRequestIds: [],
  crashResumes:       0,
};

/** A board whose Assistant is on, with one live. */
function boardWithALiveAssistant(): Pick<BoardFixture, 'board' | 'records'> {
  const records: LogRecord[] = [];
  const board = new Board({
    progress: {
      trackerId:  'example-tracker-id',
      project:    'Example Agency',
      startedAt:  CHANGED_AT,
      view:       { kind: 'auto' },
      nextTaskId: 1,
      nextJobId:  901,
      jobs:       [{ ...LIVE_ASSISTANT }],
      tasks:      [],
    },
    tickets:         [],
    epics:           [],
    logger:          createLogger((record) => records.push(record)),
    pipelineRecords: pipelineRecordsOf({ ...structuredClone(STORED_PIPELINE), assistant: true }),
  });
  return { board, records };
}

function changeOf(fixture: Pick<BoardFixture, 'board'>, unreadablePipeline: UnreadablePipelineRecordReading | null): BoardTransaction {
  return {
    board:                          fixture.board,
    workspace:                      WORKSPACE,
    at:                             CHANGED_AT,
    records:                        createFixtureRecordAllocation(fixture.board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

function refusalOf(attempt: () => unknown): OperationRefusal {
  try {
    attempt();
  } catch (error) {
    if (error instanceof OperationRefusal) return error;
    throw error;
  }
  throw new Error('the command was not refused');
}

describe('an unreadable pipeline.json', () => {
  test.each<[string, UnreadablePipelineRecordReading, OperationRefusalDetail]>([
    ['older', { verdict: 'older', location: PIPELINE_LOCATION }, { kind: 'older-pipeline', filePath: PIPELINE_LOCATION }],
    [
      'malformed',
      { verdict: 'malformed', location: PIPELINE_LOCATION, problem: { code: 'has-no-name', field: 'gates[0]' } },
      { kind: 'malformed-pipeline', filePath: PIPELINE_LOCATION, problem: { code: 'has-no-name', field: 'gates[0]' } },
    ],
  ])('an %s file refuses every pipeline write before the Board changes', (_case, reading, detail) => {
    for (const command of PIPELINE_WRITES) {
      const fixture = boardFixture();

      const refusal = refusalOf(() => ControlService.apply(command, changeOf(fixture, reading), ECHOED_CONTROL_CONTEXT));

      expect(refusal.status, command.kind).toBe('refused');
      expect(refusal.detail, command.kind).toEqual(detail);
      expect(pipelineRecordsChanged(fixture.board), command.kind).toBe(false);
      expect(fixture.records, command.kind).toEqual([]);
    }
  });

  test('the concurrency limit, which pipeline.json does not hold, is still set', () => {
    const fixture = boardFixture();

    ControlService.apply({ kind: 'concurrency-set', limit: 3 }, changeOf(fixture, { verdict: 'older', location: PIPELINE_LOCATION }), ECHOED_CONTROL_CONTEXT);

    expect(fixture.board.concurrency().limit).toBe(3);
  });
});

describe('the gate kinds on a readable pipeline', () => {
  test('a gate added with phases runs in those phases, and one added without runs in every phase', () => {
    const fixture = boardWithAppliedPipeline(structuredClone(STORED_PIPELINE));
    const change  = changeOf(fixture, null);

    ControlService.apply({ kind: 'pipeline-gate-add', gate: { name: 'lint', run: 'bun run lint' }, phases: ['review', 'merge'] }, change, ECHOED_CONTROL_CONTEXT);
    ControlService.apply({ kind: 'pipeline-gate-add', gate: { name: 'e2e', run: 'bun run e2e' } }, change, ECHOED_CONTROL_CONTEXT);

    expect(appliedPipelineShapeOf(fixture.board)?.phases).toEqual({ build: ['types', 'test', 'e2e'], review: ['types', 'lint', 'e2e'], merge: ['types', 'test', 'lint', 'e2e'] });
  });

  test('an order sets the run order of that phase and hands back the changed pipeline', () => {
    const fixture = boardWithAppliedPipeline(structuredClone(STORED_PIPELINE));

    const applied = ControlService.apply({ kind: 'pipeline-gate-order', phase: 'merge', names: ['test', 'types'] }, changeOf(fixture, null), ECHOED_CONTROL_CONTEXT);

    expect(applied.outcome).toBe('done');
    expect(PipelineFromDefinitionUtil.setupShapeOf(applied.result.appliedPipeline)?.phases).toEqual({ build: ['types', 'test'], review: ['types'], merge: ['test', 'types'] });
    expect(fixture.board.pipelineRecordWrites().appliedVersion).toMatchObject({ versionNumber: 2, application: 'update-pipeline', appliedThrough: 'command-line' });
  });

  test('a verb naming a name more than one gate holds is refused with their ids, and nothing is applied', () => {
    const version = pipelineVersionOf(structuredClone(STORED_PIPELINE));
    const [typesGate] = version.definition.gates;
    if (typesGate !== undefined) version.definition.gates.push({ ...typesGate, gateId: 'gate-3' });
    version.identifiersIssued.gates = 3;
    const { board } = boardWithAppliedVersions([version]);
    const removal: ControlCommand = { kind: 'pipeline-gate-remove', name: 'types' };

    const refused = refusalDetailOf(() => ControlService.apply(removal, changeOf({ board }, null), ECHOED_CONTROL_CONTEXT));

    expect(refused).toEqual({ reason: 'names-more-than-one-gate', name: 'types', gateIds: ['gate-1', 'gate-3'] });
    expect(board.pipelineRecordWrites().appliedVersion).toBeNull();
  });

  test('a verb on a draft made on an earlier version is refused, even one that leaves the draft as its base, and the draft stays', () => {
    const first = pipelineVersionOf(structuredClone(STORED_PIPELINE));
    const second = { ...structuredClone(first), versionNumber: 2 };
    second.definition.reviewPhase.enabled = !first.definition.reviewPhase.enabled;
    const [typesGate] = first.definition.gates;
    const draftDefinition = structuredClone(first.definition);
    if (typesGate !== undefined) draftDefinition.gates.push({ ...typesGate, gateId: 'gate-9', name: 'lint' });
    const draft: PipelineDraftRecord = {
      formatVersion:           PIPELINE_DRAFT_FORMAT_VERSION,
      definitionFormatVersion: PIPELINE_DEFINITION_FORMAT_VERSION,
      purpose:                 'edit',
      baseVersionNumber:       1,
      revision:                1,
      identifiersIssued:       { ...first.identifiersIssued, gates: 9 },
      definition:              draftDefinition,
      changes:                 [{
        changeNumber: 1, by: 'user', through: 'api', editKinds: ['define-gate'], rows: [], at: CHANGED_AT
      }],
      boardDocumentChanges: [],
      leftDialogs:          [],
    };
    const { board } = boardWithAppliedVersions([first, second], {
      pipelineRecords: {
        versionsReading:      { verdict: 'readable', versions: [first, second] },
        draftReading:         { verdict: 'readable', draft },
        boardSettingsReading: { verdict: 'absent' },
      },
    });

    const removal: ControlCommand = { kind: 'pipeline-gate-remove', name: 'lint' };
    const refused = refusalDetailOf(() => ControlService.apply(removal, changeOf({ board }, null), ECHOED_CONTROL_CONTEXT));

    expect(refused).toEqual({ reason: 'pipeline-draft-base-stale', baseVersionNumber: 1, appliedVersionNumber: 2 });
    expect(board.pipelineRecordWrites().draft).toEqual({ write: 'unchanged' });
    expect(board.pipelineDraft()).toEqual(draft);
  });
});

describe('the Assistant\'s switch', () => {
  test('on writes assistant: true and logs state on', () => {
    for (const pipeline of [structuredClone(STORED_PIPELINE)]) {
      const fixture = boardFixture({ pipeline });

      const applied = ControlService.apply({ kind: 'pipeline-assistant-set', on: true }, changeOf(fixture, null), ECHOED_CONTROL_CONTEXT);

      expect(applied.outcome).toBe('done');
      expect(applied.result.appliedPipeline.boardSettings.assistant).toBe(true);
      expect(fixture.board.assistantIsOn()).toBe(true);
      expect(fixture.records).toEqual([{ kind: 'pipeline-assistant-set', fields: { state: 'on' }, at: CHANGED_AT }]);
    }
  });

  test('off removes the key, logs state off and asks a live Assistant to wind down in the same hold', () => {
    const fixture = boardWithALiveAssistant();

    const applied = ControlService.apply({ kind: 'pipeline-assistant-set', on: false }, changeOf(fixture, null), ECHOED_CONTROL_CONTEXT);

    expect(applied.result.appliedPipeline.boardSettings).not.toHaveProperty('assistant');
    expect(fixture.board.assistantIsOn()).toBe(false);
    expect(fixture.board.jobById(LIVE_ASSISTANT.id)).toMatchObject({ state: 'running', stopRequest: 'wind-down' });
    expect(fixture.records).toEqual([
      { kind: 'pipeline-assistant-set', fields: { state: 'off' }, at: CHANGED_AT },
      {
        kind: 'job-stop-requested', jobId: LIVE_ASSISTANT.id, fields: { mode: 'wind-down' }, at: CHANGED_AT
      },
    ]);
    expect(applied.result.logged).toEqual(fixture.records);
  });

  test('off twice asks the wind-down once, and on leaves a live Assistant as it is', () => {
    const fixture = boardWithALiveAssistant();

    ControlService.apply({ kind: 'pipeline-assistant-set', on: true }, changeOf(fixture, null), ECHOED_CONTROL_CONTEXT);
    expect(fixture.board.jobById(LIVE_ASSISTANT.id)?.stopRequest).toBeUndefined();
    ControlService.apply({ kind: 'pipeline-assistant-set', on: false }, changeOf(fixture, null), ECHOED_CONTROL_CONTEXT);
    ControlService.apply({ kind: 'pipeline-assistant-set', on: false }, changeOf(fixture, null), ECHOED_CONTROL_CONTEXT);

    expect(fixture.records.filter((record) => record.kind === 'job-stop-requested')).toHaveLength(1);
  });

  test('with no stored pipeline it is refused assistant-without-pipeline, and nothing is written', () => {
    const fixture = boardFixture();

    const detail = refusalDetailOf(() => ControlService.apply({ kind: 'pipeline-assistant-set', on: true }, changeOf(fixture, null), ECHOED_CONTROL_CONTEXT));

    expect(detail).toEqual({ reason: 'assistant-without-pipeline' });
    expect(pipelineRecordsChanged(fixture.board)).toBe(false);
    expect(fixture.records).toEqual([]);
  });
});
