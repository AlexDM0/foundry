/**
 * A bring-up's gates read from a scratch job folder. What matters: before its run starts every gate of the pipeline's phase waits, a kept
 * verdict stands as it was judged, the first gate with none runs while the job gates, a red gate leaves the later ones waiting, and a run
 * whose manifest cannot be read names no gates.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { GateRunManifest }                           from '../../adapters/gate-manifest/GateRunManifestIngestion.ts';
import { createGateRunManifestWriter }                    from '../../adapters/gate-manifest/GateRunManifestWriter.ts';
import { createStepVerdictWriter }                        from '../../adapters/step-verdict/StepVerdictWriter.ts';
import type { Job }                                       from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline }                           from '../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                         from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }                     from '../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import { appliedPipelineOf }                              from '../../testing/PipelineRecordsOfPipeline.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { BringUpGateReadings }                            from './BringUpGateReadings.ts';
import { JobGateRuns }                                    from './JobGateRuns.ts';

const PHASE_HASH = 'example-phase-hash';

const MANIFEST: GateRunManifest = {
  phase:     'review',
  phaseHash: PHASE_HASH,
  prepare:   [],
  gates:     [{ name: 'Example lint', run: 'bun run lint' }, { name: 'Example tests', run: 'bun test' }, { name: 'Example build', run: 'bun run build' }],
};

/** A pipeline whose Review gates place one gate, which a run that has not started reads its gates from. */
function pipelineWithAReviewGate(): AppliedPipeline {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.gates = [{
    gateId:                'gate-1',
    name:                  'Example tests',
    folder:                null,
    command:               'bun test',
    fixCommand:            null,
    network:               { kind: 'does-not-reach' },
    writesOutsideWorktree: [],
    definedBy:             [],
    forgeOnly:             false,
  }];
  definition.reviewPhase.reviewGates.placedGateIds = ['gate-1'];
  return appliedPipelineOf(PipelineFromDefinitionUtil.pipelineOf(definition, null));
}

function bringUpJobOf(state: Job['state']): Job {
  return {
    id:                 'J7',
    kind:               'bring-up',
    role:               'reviewer',
    ticketIds:          ['001'],
    parentJobId:        null,
    attempt:            1,
    target:             'main',
    state,
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
  };
}

let jobFolder = '';

beforeEach(() => {
  jobFolder = createScratchDirectory('bring-up-gates');
});

afterEach(() => {
  removeScratchDirectory(jobFolder);
});

function writeManifest(job: Readonly<Job>): void {
  createGateRunManifestWriter(join(jobFolder, JobGateRuns.gateRunManifestFileOf(JobGateRuns.ownGateRunOf(job)))).write(MANIFEST);
}

function writeVerdict(job: Readonly<Job>, gateIndex: number, outcome: 'passed' | 'failed'): void {
  const step = JobGateRuns.gateStepsOf(MANIFEST, JobGateRuns.ownGateRunOf(job))[gateIndex];
  if (step === undefined) throw new Error('expected the gate step');
  createStepVerdictWriter(join(jobFolder, JobGateRuns.stepVerdictFileOf(step))).write({
    phase: 'review', phaseHash: PHASE_HASH, treeId: 'a'.repeat(40), outcome, output: ''
  });
}

describe('a bring-up\'s gates', () => {
  test('all wait before its run starts, read from the pipeline\'s gates of its phase; with no pipeline none are named', () => {
    const job = bringUpJobOf('running');
    expect(BringUpGateReadings.bringUpGatesOf({ job, jobFolder, pipeline: pipelineWithAReviewGate() }))
      .toEqual({ phase: 'review', gates: [{ name: 'Example tests', standing: 'waiting' }] });
    expect(BringUpGateReadings.bringUpGatesOf({ job, jobFolder, pipeline: null })).toBeNull();
  });

  test('stand as their kept verdicts say, the first without one running while the job gates and the rest waiting', () => {
    const job = bringUpJobOf('gating');
    writeManifest(job);
    writeVerdict(job, 0, 'passed');
    expect(BringUpGateReadings.bringUpGatesOf({ job, jobFolder, pipeline: null })).toEqual({
      phase: 'review',
      gates: [{ name: 'Example lint', standing: 'passed' }, { name: 'Example tests', standing: 'running' }, { name: 'Example build', standing: 'waiting' }],
    });
  });

  test('after a red gate the later ones wait, and none runs once the job no longer gates', () => {
    const job = bringUpJobOf('running');
    writeManifest(job);
    writeVerdict(job, 0, 'failed');
    expect(BringUpGateReadings.bringUpGatesOf({ job, jobFolder, pipeline: null })?.gates.map((gate) => gate.standing)).toEqual(['failed', 'waiting', 'waiting']);
  });

  test('name none where the run\'s manifest cannot be read', () => {
    const job = bringUpJobOf('gating');
    const manifestPath = join(jobFolder, JobGateRuns.gateRunManifestFileOf(JobGateRuns.ownGateRunOf(job)));
    mkdirSync(jobFolder, { recursive: true });
    writeFileSync(manifestPath, 'not a manifest');
    expect(BringUpGateReadings.bringUpGatesOf({ job, jobFolder, pipeline: null })).toBeNull();
  });
});
