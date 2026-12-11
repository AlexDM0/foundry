/**
 * What a merged tree's gate run records of its step lines. What matters: a ticket filed under an earlier version runs that version's gates, and
 * each step line keeps the id the run gave its gate through the kept outcome to its `pipeline-step-ran` record, so a later version that renamed
 * the gate and gave its run name to another gate does not move the run onto that other gate.
 */
import { join }                    from 'node:path';
import { afterEach, expect, test } from 'bun:test';

import { MergedTreeGateOutcomeIngestion }                     from '../../adapters/gate-outcome/MergedTreeGateOutcomeIngestion.ts';
import { createMergedTreeGateOutcomeWriter }                  from '../../adapters/gate-outcome/MergedTreeGateOutcomeWriter.ts';
import type { PipelineStepRun }                               from '../../domain/tracker-model/@types/Job.ts';
import { storedRecordsOfVersions }                            from '../../testing/AppliedPipelineBoard.ts';
import { boardFixture, ticketFixture }                        from '../../testing/BoardFixtures.ts';
import { definitionWithGates, exampleGateOf, firstVersionOf } from '../../testing/PipelineRecordsOfDefinition.ts';
import { createScratchDirectory, removeScratchDirectory }     from '../../testing/ScratchWorkspace.ts';
import type { PipelineRunRequest, PipelineVerdict }           from '../lifecycle/GateRun.ts';
import { runMergedTreeGates, type MergedTreeRunRequest }      from './MergedTreeGateRun.ts';
import { recordStepRuns }                                     from './MergedTreeGating.ts';

const AT = '2026-12-11T09:00:00+01:00';

const LINE_RUN_MILLISECONDS = 4200;

const LINT_OF_THE_FIRST_VERSION = definitionWithGates([exampleGateOf('gate-1', 'lint', 'bun run lint')], { merge: ['gate-1'] });

const LINT_RENAMED_AND_ITS_NAME_GIVEN_ON = definitionWithGates([
  exampleGateOf('gate-1', 'style', 'bun run lint'),
  exampleGateOf('gate-2', 'lint', 'bun run lint --strict'),
], { merge: ['gate-1', 'gate-2'] });

let scratchDirectory: string | null = null;

afterEach(() => {
  if (scratchDirectory !== null) removeScratchDirectory(scratchDirectory);
  scratchDirectory = null;
});

/** Stands in for the pipeline's run: each gate it is handed passes, its step run named as `GateRun.runPipeline` names it. */
function passingRunOf(pipelineRequest: PipelineRunRequest): Promise<PipelineVerdict> {
  const stepRuns = pipelineRequest.gates.map((gate): PipelineStepRun => ({
    stepKind: 'gate', stepName: gate.name, gateId: gate.gateId, runMilliseconds: LINE_RUN_MILLISECONDS, ending: 'passed'
  }));
  return Promise.resolve({
    outcome: 'passed', gatesRun: pipelineRequest.gates.map((gate) => gate.name), cacheReports: [], stepRuns
  });
}

function boardOfATicketOnTheFirstVersion(): ReturnType<typeof boardFixture> {
  return boardFixture({
    pipelineRecords: storedRecordsOfVersions([firstVersionOf(LINT_OF_THE_FIRST_VERSION, 1), firstVersionOf(LINT_RENAMED_AND_ITS_NAME_GIVEN_ON, 2)]),
    tickets:         [ticketFixture({ id: '001', status: 'in-review', pipelineVersion: 1 })],
  });
}

test('a merge of a ticket of an earlier version records its gate by the id that version gave, though a later version renamed it and gave its run name on', async () => {
  const { board, records } = boardOfATicketOnTheFirstVersion();
  scratchDirectory = createScratchDirectory('merged-tree-gating');
  const outcomeFilePath = join(scratchDirectory, 'outcome.json');

  const ranGate = await runMergedTreeGates({
    pipeline:       board.pipelineOfTicket('001'),
    phase:          'merge',
    runRequest:     {} as MergedTreeRunRequest,
    projectPrefix:  '',
    runOnePipeline: passingRunOf,
  });
  createMergedTreeGateOutcomeWriter(outcomeFilePath).write(ranGate);
  const kept = new MergedTreeGateOutcomeIngestion(outcomeFilePath).read();
  if (kept.verdict !== 'readable') throw new Error(`the kept outcome is ${kept.verdict}`);
  recordStepRuns({ board, at: AT }, kept.gate);

  expect(records.filter((record) => record.kind === 'pipeline-step-ran').map((record) => record.fields)).toEqual([{
    stepKind: 'gate', stepName: 'lint', gateId: 'gate-1', phase: 'merge', runMilliseconds: LINE_RUN_MILLISECONDS, ending: 'passed'
  }]);
});

test('the same step line named by its run name alone would be counted for the later version\'s gate', () => {
  const { board, records } = boardOfATicketOnTheFirstVersion();

  recordStepRuns({ board, at: AT }, {
    outcome:  'passed',
    step:     null,
    output:   '',
    stamp:    null,
    stepRuns: {
      phase: 'merge',
      steps: [{
        stepKind: 'gate', stepName: 'lint', runMilliseconds: LINE_RUN_MILLISECONDS, ending: 'passed'
      }]
    },
  });

  expect(records.filter((record) => record.kind === 'pipeline-step-ran').map((record) => ('gateId' in record.fields ? record.fields.gateId : undefined))).toEqual(['gate-2']);
});
