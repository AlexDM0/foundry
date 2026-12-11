/**
 * User's gate profile kinds, applied as a hold applies them: a start queues the gate from the pipeline's one draft or the stored pipeline, with its
 * prepare steps, or is refused in its own words, and no role relays one.
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineDefinition }                              from '../../domain/tracker-model/@types/Pipeline.ts';
import type { UnreadablePipelineRecordReading }                 from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { BoardRefusal }                                         from '../../domain/tracker-model/BoardRefusal.ts';
import type { ControlCommand }                                  from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }                                     from '../../shared/OperationRefusal.ts';
import { boardFixture, type BoardFixture }                      from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import {
  definitionWithGates,
  exampleGateOf,
  examplePrepareStepOf,
  runShapeOf
} from '../../testing/PipelineRecordsOfDefinition.ts';
import type { BoardTransaction } from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }     from '../tracker/Workspace.ts';
import { Bouncer }               from './Bouncer.ts';
import { ControlService }        from './ControlService.ts';

const CHANGED_AT = '2026-11-12T10:00:00+01:00';

/** The file a refusal of an unreadable pipeline names. */
const UNREADABLE_PIPELINE_LOCATION = createFixtureRecordAllocation(boardFixture().board).locationOf({ record: 'pipeline' });

const REPOSITORY_ROOT = '/example-agency/storefront';

const STORED_PIPELINE: PipelineDefinition = definitionWithGates([exampleGateOf('gate-1', 'browser-tests', 'bun run test:browser', {
  fixCommand: 'bun run fix', folder: 'web', network: { kind: 'reaches', domains: ['registry.npmjs.org'] }, writesOutsideWorktree: ['~/.cache/ms-playwright']
})], { merge: ['gate-1'] }, (definition) => { definition.prepareSteps = [examplePrepareStepOf('prepare-1', 'install', 'bun install --frozen-lockfile')]; });

function changeOf(fixture: BoardFixture, unreadablePipeline: UnreadablePipelineRecordReading | null = null): BoardTransaction {
  return {
    board:                          fixture.board,
    workspace:                      workspacePathsFor(REPOSITORY_ROOT),
    at:                             CHANGED_AT,
    records:                        createFixtureRecordAllocation(fixture.board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

function apply(fixture: BoardFixture, command: ControlCommand, unreadablePipeline: UnreadablePipelineRecordReading | null = null): unknown {
  return ControlService.apply(command, changeOf(fixture, unreadablePipeline), ECHOED_CONTROL_CONTEXT).result;
}

function refusalDetailOf(attempt: () => unknown): unknown {
  try {
    attempt();
  } catch (error) {
    if (error instanceof BoardRefusal || error instanceof OperationRefusal) return error.detail;
    throw error;
  }
  throw new Error('the command was not refused');
}

/** A stored pipeline and an open draft that is that pipeline with one more gate, placed in the build gates. */
function boardWithAnUpdate(): BoardFixture {
  const fixture = boardFixture({ definition: structuredClone(STORED_PIPELINE) });
  apply(fixture, {
    kind:     'pipeline-edit',
    revision: 0,
    edits:    [{
      kind: 'define-gate',
      gate: {
        name: 'typecheck', folder: null, command: 'bun run typecheck', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
      },
      placeInGateStep: 'build-gates',
    }],
  });
  return fixture;
}

function start(fromDraft: boolean, gateName: string, phase: 'build' | 'merge' = 'merge'): ControlCommand {
  return {
    kind: 'gate-profile-start', fromDraft, gateName, phase
  };
}

describe('a start', () => {
  test('from the draft queues the draft\'s gate in the phase by the id its Apply gives it, with the draft\'s prepare steps and never its writes', () => {
    const fixture = boardWithAnUpdate();

    apply(fixture, start(true, 'typecheck', 'build'));
    apply(fixture, start(true, 'browser-tests'));

    expect(fixture.board.gateProfileRuns()).toMatchObject([
      {
        profileRunId: 'P1',
        gateId:       'gate-2',
        fromDraft:    true,
        phase:        'build',
        gate:         { name: 'typecheck', run: 'bun run typecheck' },
        prepare:      runShapeOf(STORED_PIPELINE).prepare,
      },
      {
        profileRunId: 'P2',
        gateId:       'gate-1',
        fromDraft:    true,
        phase:        'merge',
        gate:         {
          name: 'browser-tests', run: 'bun run test:browser', in: 'web', network: ['registry.npmjs.org']
        },
      },
    ]);
    expect(Object.keys(fixture.board.gateProfileRuns()[1]?.gate ?? {})).toEqual(['name', 'run', 'in', 'network']);
  });

  test('not from the draft queues the stored pipeline\'s gate', () => {
    const fixture = boardFixture({ definition: structuredClone(STORED_PIPELINE) });

    apply(fixture, start(false, 'browser-tests'));

    expect(fixture.board.gateProfileRuns()).toMatchObject([{
      profileRunId: 'P1', gateId: 'gate-1', fromDraft: false, gate: { name: 'browser-tests' }
    }]);
  });

  test('of a gate and phase with a run not ended refuses gate-profile-running', () => {
    const fixture = boardWithAnUpdate();
    apply(fixture, start(true, 'browser-tests'));

    expect(refusalDetailOf(() => apply(fixture, start(true, 'browser-tests')))).toEqual({
      reason: 'gate-profile-running', gateName: 'browser-tests', phase: 'merge', profileRunId: 'P1'
    });
  });

  const unknownGateOfTheDraft = { reason: 'unknown-gate', gateName: 'lint', gateNames: ['browser-tests', 'typecheck'] };
  const olderPipelineRefusal = { kind: 'older-pipeline', filePath: createFixtureRecordAllocation(boardFixture().board).locationOf({ record: 'pipeline' }) };
  const malformedFieldOf = (field: string): object => ({ kind: 'malformed-setup-command', commandKind: 'gate-profile-start', field });
  const misshapen = (change: Record<string, unknown>): ControlCommand => ({ ...start(true, 'browser-tests'), ...change }) as unknown as ControlCommand;

  test.each([
    ['a gate the draft does not define', () => apply(boardWithAnUpdate(), start(true, 'lint')), unknownGateOfTheDraft],
    ['a gate with no pipeline stored', () => apply(boardFixture(), start(false, 'lint')), { reason: 'unknown-gate', gateName: 'lint', gateNames: [] }],
    ['a gate of a draft with none open', () => apply(boardFixture(), start(true, 'lint')), { reason: 'unknown-gate', gateName: 'lint', gateNames: [] }],
    ['a stored pipeline that is older', () => apply(boardFixture(), start(false, 'lint'), { verdict: 'older', location: UNREADABLE_PIPELINE_LOCATION }), olderPipelineRefusal],
    ['a phase that is none', () => apply(boardWithAnUpdate(), misshapen({ phase: 'deploy' })), malformedFieldOf('phase')],
    ['a draft switch that is no boolean', () => apply(boardWithAnUpdate(), misshapen({ fromDraft: 'yes' })), malformedFieldOf('fromDraft')],
  ])('refuses %s', (_case, attempt, detail) => {
    expect(refusalDetailOf(attempt)).toEqual(detail);
  });
});

test('a stop of a queued run stops it; an unknown run refuses unknown-profile-run', () => {
  const fixture = boardWithAnUpdate();
  apply(fixture, start(true, 'browser-tests'));

  apply(fixture, { kind: 'gate-profile-stop', profileRunId: 'P1' });

  expect(fixture.board.gateProfileRuns()[0]?.state).toBe('stopped');
  expect(refusalDetailOf(() => apply(fixture, { kind: 'gate-profile-stop', profileRunId: 'P7' }))).toEqual({ reason: 'unknown-profile-run', profileRunId: 'P7' });
});

test('no role relays a start or a stop: only User\'s press sends them', () => {
  const roles = ['builder', 'reviewer', 'product-owner', 'assistant', 'pipeline-agent'] as const;
  for (const role of roles) {
    for (const command of [start(false, 'browser-tests'), { kind: 'gate-profile-stop', profileRunId: 'P1' } as const]) {
      const job = {
        id: 'J12', role, ticketIds: [], filedTickets: [], deliveredIncidents: [], ticketIdsReadyForReviewOrCommitted: [], setupId: 'S1'
      };
      expect(Bouncer.verdictOf(job, command).verdict, `${role} ${command.kind}`).toBe('refused');
    }
  }
});
