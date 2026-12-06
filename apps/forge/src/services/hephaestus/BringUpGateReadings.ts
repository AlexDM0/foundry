/**
 * The gates a bring-up runs again, read from its job folder as the board is read: the run's manifest once its run started, the pipeline's
 * gates of its phase before, and each gate's kept verdict. It only reads: a gate whose line ended but whose verdict is not kept yet reads as
 * running until the next pass judges it.
 */
import { join } from 'node:path';

import type { BringUpGateFacts, BringUpGateStanding } from '../../adapters/@types/CodeApprovalParts.ts';
import { GateRunManifestIngestion }                   from '../../adapters/gate-manifest/GateRunManifestIngestion.ts';
import { StepVerdictIngestion }                       from '../../adapters/step-verdict/StepVerdictIngestion.ts';
import type { Job }                                   from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline }                       from '../../domain/tracker-model/@types/Pipeline.ts';
import { JobGateRuns }                                from './JobGateRuns.ts';

/** What a board read hands the reader: the bring-up's job, where its folder is, and the pipeline its run's manifest is written from. */
export interface BringUpGateSubject {
  job:       Readonly<Job>;
  jobFolder: string;
  pipeline:  Readonly<AppliedPipeline> | null;
}

/** A gate's kept verdict as its standing; `null` while none is kept. */
function keptStandingOf(jobFolder: string, verdictFile: string): Exclude<BringUpGateStanding, 'waiting' | 'running'> | null {
  const kept = new StepVerdictIngestion(join(jobFolder, verdictFile)).read();
  if (kept.verdict !== 'readable') return null;
  const { outcome } = kept.stepVerdict;
  return outcome === 'setup-failed' ? 'failed' : outcome;
}

/**
 * Each gate of the bring-up's phase in run order; `null` where its run's manifest cannot be read, or no manifest is written and no pipeline
 * is applied. The first gate without a verdict runs while the job gates; every gate after it, or after a red one, waits.
 */
function bringUpGatesOf(subject: Readonly<BringUpGateSubject>): BringUpGateFacts | null {
  const { job, jobFolder } = subject;
  const place = JobGateRuns.ownGateRunOf(job);
  const stored = new GateRunManifestIngestion(join(jobFolder, JobGateRuns.gateRunManifestFileOf(place)), place.phase).read();
  if (stored.verdict === 'unreadable') return null;
  const manifest = stored.verdict === 'readable' ? stored.manifest : subject.pipeline === null ? null : JobGateRuns.manifestOf(subject.pipeline, place.phase);
  if (manifest === null) return null;
  const gateSteps = JobGateRuns.gateStepsOf(manifest, place).filter((step) => step.kind === 'gate');
  const runIsReadable = stored.verdict === 'readable';
  let laterGatesWait = false;
  let runningGateIsNamed = false;
  const gates = gateSteps.map((step): BringUpGateFacts['gates'][number] => {
    if (laterGatesWait) return { name: step.name, standing: 'waiting' };
    const kept = runIsReadable ? keptStandingOf(jobFolder, JobGateRuns.stepVerdictFileOf(step)) : null;
    if (kept !== null) {
      laterGatesWait = kept !== 'passed';
      return { name: step.name, standing: kept };
    }
    const runsNow = runIsReadable && job.state === 'gating' && !runningGateIsNamed;
    runningGateIsNamed = true;
    return { name: step.name, standing: runsNow ? 'running' : 'waiting' };
  });
  return { phase: place.phase, gates };
}

export const BringUpGateReadings = Object.freeze({ bringUpGatesOf });
