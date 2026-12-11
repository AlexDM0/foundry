/** The gate run of a merged tree or a stale green, on the pipeline Hephaestus read for it, once from the tracker's project folder. */
import type { MergedTreeGateRunEnd }                from '../../adapters/gate-outcome/@types/MergedTreeGate.ts';
import type { GatePhase, GateRunStamp }             from '../../domain/tracker-model/@types/GatePhase.ts';
import type { AppliedPipeline }                     from '../../domain/tracker-model/@types/Pipeline.ts';
import { AppliedPipelineUtil }                      from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import type { PipelineRunRequest, PipelineVerdict } from '../lifecycle/GateRun.ts';

/** What a run takes but its steps and its folder, which the pipeline and the tracker's project folder give. */
export type MergedTreeRunRequest = Omit<PipelineRunRequest, 'prepare' | 'gates' | 'projectPrefix'>;

export interface MergedTreeGateRunRequest {
  /** The pipeline read as the run starts; `null` when none is stored, which runs no step. */
  pipeline:       Readonly<AppliedPipeline> | null;
  phase:          GatePhase;
  runRequest:     MergedTreeRunRequest;
  /** The tracker's project folder below the repository's root, from which the pipeline runs. */
  projectPrefix:  string;
  runOnePipeline: (pipelineRequest: PipelineRunRequest) => Promise<PipelineVerdict>;
}

/** A run's verdict as the Airlocks read it: the stamp of the pipeline it read, and the steps that ran. */
function mergedTreeGateOf(verdict: PipelineVerdict, phase: GatePhase, stamp: GateRunStamp | null): MergedTreeGateRunEnd {
  const cacheReports = verdict.cacheReports.length === 0 ? {} : { cacheReports: { phase, gates: verdict.cacheReports } };
  const stepRuns = verdict.stepRuns.length === 0 ? {} : { stepRuns: { phase, steps: verdict.stepRuns } };
  if (verdict.outcome === 'passed') return {
    outcome: 'passed', step: null, output: '', stamp, ...cacheReports, ...stepRuns
  };
  const stopped = { stamp, ...cacheReports, ...stepRuns };
  if (verdict.outcome === 'sandbox-unavailable') return {
    outcome: 'sandbox-unavailable', step: verdict.step, refusal: verdict.refusal, ...stopped
  };
  return {
    outcome: verdict.outcome, step: 'step' in verdict ? verdict.step : verdict.gate, output: verdict.output, ...stopped
  };
}

/** The pipeline's phase hash; `null` with no pipeline. */
export function mergedTreeGateStampOf(pipeline: Readonly<AppliedPipeline> | null, phase: GatePhase): GateRunStamp | null {
  return pipeline === null ? null : AppliedPipelineUtil.gateRunStampOf(pipeline, phase);
}

export async function runMergedTreeGates(request: MergedTreeGateRunRequest): Promise<MergedTreeGateRunEnd> {
  const {
    pipeline, phase, runRequest, projectPrefix, runOnePipeline
  } = request;
  const verdict = await runOnePipeline({
    ...runRequest,
    prepare: AppliedPipelineUtil.prepareStepsOf(pipeline),
    gates:   pipeline === null ? [] : AppliedPipelineUtil.identifiedGatesOfPhase(pipeline, phase),
    projectPrefix,
  });
  return mergedTreeGateOf(verdict, phase, mergedTreeGateStampOf(pipeline, phase));
}
