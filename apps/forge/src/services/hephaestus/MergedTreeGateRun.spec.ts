/**
 * Hephaestus's gate run of a merged tree or a stale green: the pipeline runs once from the project folder, and no stored pipeline runs nothing
 * and stamps nothing.
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineStepRun }                                                         from '../../domain/tracker-model/@types/Job.ts';
import type { Pipeline }                                                                from '../../domain/tracker-model/@types/Pipeline.ts';
import { appliedPipelineOf }                                                            from '../../domain/tracker-model/testing/PipelineRecordsOfPipeline.ts';
import { AppliedPipelineUtil }                                                          from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import type { PipelineRunRequest, PipelineVerdict }                                     from '../lifecycle/GateRun.ts';
import { type MergedTreeGateRunRequest, type MergedTreeRunRequest, runMergedTreeGates } from './MergedTreeGateRun.ts';

const PROJECT_PREFIX = 'apps/example';

const LINE_RUN_MILLISECONDS = 1500;

const SINGLE_PIPELINE: Pipeline = {
  version: 5,
  prepare: [{ name: 'install', run: 'bun install' }],
  gates:   [{ name: 'verify', run: 'bun run verify' }],
  phases:  { build: ['verify'], review: ['verify'], merge: ['verify'] },
};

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
}

/** Records each single run it is handed, and fails the gate `redGate` names. */
function recordingRunner(redGate: string | null = null): { runs: RecordedRun[]; runOnePipeline: (pipelineRequest: PipelineRunRequest) => Promise<PipelineVerdict> } {
  const runs: RecordedRun[] = [];
  return {
    runs,
    runOnePipeline: (pipelineRequest) => {
      const gateNames = pipelineRequest.gates.map((gate) => gate.name);
      runs.push({
        childFolder: pipelineRequest.childFolder, projectPrefix: pipelineRequest.projectPrefix, prepare: pipelineRequest.prepare.map((step) => step.name), gates: gateNames
      });
      const stepRuns = gateNames.map((stepName): PipelineStepRun => ({
        stepKind: 'gate', stepName, runMilliseconds: LINE_RUN_MILLISECONDS, ending: stepName === redGate ? 'failed' : 'passed'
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

function requestOf(pipeline: Readonly<Pipeline> | null, runOnePipeline: MergedTreeGateRunRequest['runOnePipeline']): MergedTreeGateRunRequest {
  return {
    pipeline: pipeline === null ? null : appliedPipelineOf(pipeline), phase: 'merge', runRequest: RUN_REQUEST, projectPrefix: PROJECT_PREFIX, runOnePipeline
  };
}

describe('a merged tree\'s gate run', () => {
  test('is one run of the forge\'s own steps from the tracker\'s project folder', async () => {
    const runner = recordingRunner();

    const gate = await runMergedTreeGates(requestOf(SINGLE_PIPELINE, runner.runOnePipeline));

    expect(runner.runs).toEqual([{
      childFolder: RUN_FOLDER, projectPrefix: PROJECT_PREFIX, prepare: ['install'], gates: ['verify']
    }]);
    expect(gate).toEqual({
      outcome:  'passed',
      step:     null,
      output:   '',
      stamp:    AppliedPipelineUtil.gateRunStampOf(appliedPipelineOf(SINGLE_PIPELINE), 'merge'),
      stepRuns: {
        phase: 'merge',
        steps: [{
          stepKind: 'gate', stepName: 'verify', runMilliseconds: LINE_RUN_MILLISECONDS, ending: 'passed'
        }],
      },
    });
  });

  test('runs no step and stamps nothing when no pipeline is stored', async () => {
    const runner = recordingRunner();

    const gate = await runMergedTreeGates(requestOf(null, runner.runOnePipeline));

    expect(runner.runs).toEqual([{
      childFolder: RUN_FOLDER, projectPrefix: PROJECT_PREFIX, prepare: [], gates: []
    }]);
    expect(gate.stamp).toBeNull();
    expect(gate).not.toHaveProperty('stepRuns');
  });
});
