/**
 * Hephaestus's gate run of a merged tree or a stale green: the pipeline runs once from the project folder, each gate handed with its id so its
 * step run names that gate whatever its run name, no stored pipeline runs nothing and stamps nothing, and a prepare step past the run's own
 * stop reads as could not run.
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineStepRun }         from '../../domain/tracker-model/@types/Job.ts';
import type { PipelineDefinition }      from '../../domain/tracker-model/@types/Pipeline.ts';
import { AppliedPipelineUtil }          from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { LINE_TIME_BOUND_MILLISECONDS } from '../../shared/constants/HephaestusLimits.ts';
import {
  appliedPipelineOf,
  definitionWithGates,
  definitionWithGatesInEveryPhase,
  exampleGateOf,
  examplePrepareStepOf
} from '../../testing/PipelineRecordsOfDefinition.ts';
import type { PipelineRunRequest, PipelineVerdict }                                     from '../lifecycle/GateRun.ts';
import { type MergedTreeGateRunRequest, type MergedTreeRunRequest, runMergedTreeGates } from './MergedTreeGateRun.ts';

const PROJECT_PREFIX = 'apps/example';

const LINE_RUN_MILLISECONDS = 1500;

const SINGLE_PIPELINE: PipelineDefinition = definitionWithGatesInEveryPhase([
  exampleGateOf('gate-1', 'verify', 'bun run verify'),
], (definition) => { definition.prepareSteps = [examplePrepareStepOf('prepare-1', 'install', 'bun install')]; });

const RUN_FOLDER = '/example/board/merge-gates/0123456789abcdef';

const RUN_REQUEST = {
  directory:      '/example/repository/.example-worktrees/merge-main',
  environment:    {},
  childFolder:    RUN_FOLDER,
  runLine:        () => Promise.reject(new Error('unused')),
  confinedLineOf: () => ({ verdict: 'refused', reason: 'unused' }),
} as unknown as MergedTreeRunRequest;

interface RecordedRun {
  childFolder:   string;
  projectPrefix: string | undefined;
  prepare:       string[];
  gates:         string[];
  gateIds:       string[];
}

/** Records each single run it is handed, and fails the gate `redGate` names. */
function recordingRunner(redGate: string | null = null): { runs: RecordedRun[]; runOnePipeline: (pipelineRequest: PipelineRunRequest) => Promise<PipelineVerdict> } {
  const runs: RecordedRun[] = [];
  return {
    runs,
    runOnePipeline: (pipelineRequest) => {
      const gateNames = pipelineRequest.gates.map((gate) => gate.name);
      runs.push({
        childFolder:   pipelineRequest.childFolder,
        projectPrefix: pipelineRequest.projectPrefix,
        prepare:       pipelineRequest.prepare.map((step) => step.name),
        gates:         gateNames,
        gateIds:       pipelineRequest.gates.map((gate) => gate.gateId),
      });
      const stepRuns = pipelineRequest.gates.map((gate): PipelineStepRun => ({
        stepKind: 'gate', stepName: gate.name, gateId: gate.gateId, runMilliseconds: LINE_RUN_MILLISECONDS, ending: gate.name === redGate ? 'failed' : 'passed'
      }));
      if (redGate !== null && gateNames.includes(redGate)) return Promise.resolve({
        outcome: 'failed', gate: redGate, output: 'expected 2, received 3', gatesRun: gateNames, cacheReports: [], stepRuns
      });
      return Promise.resolve({
        outcome: 'passed', gatesRun: gateNames, cacheReports: [], stepRuns
      });
    },
  };
}

function requestOf(pipeline: Readonly<PipelineDefinition> | null, runOnePipeline: MergedTreeGateRunRequest['runOnePipeline']): MergedTreeGateRunRequest {
  return {
    pipeline: pipeline === null ? null : appliedPipelineOf(pipeline), phase: 'merge', runRequest: RUN_REQUEST, projectPrefix: PROJECT_PREFIX, runOnePipeline
  };
}

describe('a merged tree\'s gate run', () => {
  test('is one run of the forge\'s own steps from the tracker\'s project folder', async () => {
    const runner = recordingRunner();

    const gate = await runMergedTreeGates(requestOf(SINGLE_PIPELINE, runner.runOnePipeline));

    expect(runner.runs).toEqual([{
      childFolder: RUN_FOLDER, projectPrefix: PROJECT_PREFIX, prepare: ['install'], gates: ['verify'], gateIds: ['gate-1']
    }]);
    expect(gate).toEqual({
      outcome:  'passed',
      step:     null,
      output:   '',
      stamp:    AppliedPipelineUtil.gateRunStampOf(appliedPipelineOf(SINGLE_PIPELINE), 'merge'),
      stepRuns: {
        phase: 'merge',
        steps: [{
          stepKind: 'gate', stepName: 'verify', gateId: 'gate-1', runMilliseconds: LINE_RUN_MILLISECONDS, ending: 'passed'
        }],
      },
    });
  });

  test('hands each gate with its definition\'s id, whatever its run name and place, so the outcome\'s step runs name the gates the run ran', async () => {
    const runner = recordingRunner();
    const reorderedPipeline = definitionWithGates([
      exampleGateOf('gate-1', 'verify', 'bun run verify'),
      exampleGateOf('gate-2', 'lint', 'bun run lint'),
    ], { merge: ['gate-2', 'gate-1'] });

    const gate = await runMergedTreeGates(requestOf(reorderedPipeline, runner.runOnePipeline));

    expect(runner.runs.map((run) => run.gateIds)).toEqual([['gate-2', 'gate-1']]);
    expect(gate.stepRuns?.steps.map(({ stepName, gateId }) => ({ stepName, gateId }))).toEqual([
      { stepName: 'lint', gateId: 'gate-2' }, { stepName: 'verify', gateId: 'gate-1' },
    ]);
  });

  test('runs no step and stamps nothing when no pipeline is stored', async () => {
    const runner = recordingRunner();

    const gate = await runMergedTreeGates(requestOf(null, runner.runOnePipeline));

    expect(runner.runs).toEqual([{
      childFolder: RUN_FOLDER, projectPrefix: PROJECT_PREFIX, prepare: [], gates: [], gateIds: []
    }]);
    expect(gate.stamp).toBeNull();
    expect(gate).not.toHaveProperty('stepRuns');
  });

  test.each(['merge', 'build'] as const)('in the %s phase reads a prepare step past the run\'s own stop as could not run on that step, never a setup failure', async (phase) => {
    const stoppedPrepare: PipelineStepRun = {
      stepKind: 'prepare', stepName: 'install', runMilliseconds: LINE_TIME_BOUND_MILLISECONDS, ending: 'time-bound'
    };
    const runOnePipeline = (): Promise<PipelineVerdict> => Promise.resolve({
      outcome: 'cannot-run', gate: 'install', output: 'example output\n', gatesRun: [], cacheReports: [], stepRuns: [stoppedPrepare]
    });

    const gate = await runMergedTreeGates({ ...requestOf(SINGLE_PIPELINE, runOnePipeline), phase });

    expect(gate).toMatchObject({ outcome: 'cannot-run', step: 'install', stepRuns: { phase, steps: [stoppedPrepare] } });
  });
});
