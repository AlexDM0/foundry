/**
 * The next gate step after a run that may change the code: the gate step its commits meet first in the run order, with its gates in that
 * step's order as a run executes them. It is the definition of done of the run's agent; a step switched off names no gate, and no gate of
 * a later step is named in its place.
 */
import type { GatePhase } from '../@types/GatePhase.ts';
import type {
  PipelineDefinition,
  PipelineGate,
  RunOrderRow,
  TicketRoute
} from '../@types/Pipeline.ts';
import type { GateStepKey }           from '../@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }     from './PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil } from './PipelineFromDefinitionUtil.ts';
import { PipelineRunOrderUtil }       from './PipelineRunOrderUtil.ts';

/**
 * A run whose agent may change the code. `builder` is also each round of work returned to it before the review; `reviewer` is a reviewer,
 * a re-reviewer, a reviewer that fixes its own findings and work returned after the review; a hook with "May change the code" is named by
 * its hook point; `bring-up` merges the main line into the branch before User's code review.
 */
export type CodeChangingRun =
  | 'builder'
  | 'builder-fixes-the-merge'
  | 'reviewer'
  | 'merge-main-into-the-tree-in-review'
  | 'conflict-at-the-merge'
  | 'hook-after-the-build'
  | 'hook-after-the-review'
  | 'bring-up';

export interface NextGateStep {
  gateStep:    GateStepKey;
  switchedOff: boolean;
  /** In the step's order, each named as a gate run names it; empty while the step is off or places no gate. */
  gates:       PipelineGate[];
}

const ROW_THE_COMMITS_ENTER: Readonly<Record<Exclude<CodeChangingRun, 'bring-up'>, RunOrderRow>> = Object.freeze({
  'builder':                            { kind: 'step', stepKey: 'builder' },
  'builder-fixes-the-merge':            { kind: 'fixed-row', fixedRowKey: 'builder-fixes-the-merge' },
  // A reviewer's fix goes back through the gates of its own phase, which run before the reviewer.
  'reviewer':                           { kind: 'step', stepKey: 'review-gates' },
  'merge-main-into-the-tree-in-review': { kind: 'fixed-row', fixedRowKey: 'merge-main-into-the-tree-in-review' },
  'conflict-at-the-merge':              { kind: 'step', stepKey: 'airlock-merge' },
  // A hook's commits pass the gates of its hook point's phase again while the ticket waits there, so its row is that gate step itself.
  'hook-after-the-build':               { kind: 'step', stepKey: 'build-gates' },
  'hook-after-the-review':              { kind: 'step', stepKey: 'review-gates' },
});

const GATE_PHASE_OF_GATE_STEP: Readonly<Record<GateStepKey, GatePhase>> = Object.freeze({
  'build-gates':   'build',
  'review-gates':  'review',
  'airlock-merge': 'merge',
});

function gateStepKeyOfRow(row: Readonly<RunOrderRow>): GateStepKey | null {
  if (row.kind !== 'step') return null;
  const { stepKey } = row;
  return stepKey === 'build-gates' || stepKey === 'review-gates' || stepKey === 'airlock-merge' ? stepKey : null;
}

/** A bring-up's commits pass the gates of the phase its ticket ends in before Approve the code: the review's, or the build's with none. */
function rowTheCommitsEnterOf(run: CodeChangingRun, ticketRunsAReview: boolean): RunOrderRow {
  if (run !== 'bring-up') return ROW_THE_COMMITS_ENTER[run];
  return { kind: 'step', stepKey: ticketRunsAReview ? 'review-gates' : 'build-gates' };
}

/** The first gate step at or after the row the run's commits enter. Every such row lies before Airlock merge, the last gate step. */
function nextGateStepKeyOf(route: TicketRoute, run: CodeChangingRun, ticketRunsAReview: boolean): GateStepKey {
  const row = rowTheCommitsEnterOf(run, ticketRunsAReview);
  const rowsFromTheRun = PipelineRunOrderUtil.runOrderOf(route).slice(PipelineRunOrderUtil.rowsBefore(route, row).length);
  for (const orderRow of rowsFromTheRun) {
    const gateStep = gateStepKeyOfRow(orderRow);
    if (gateStep !== null) return gateStep;
  }
  return 'airlock-merge';
}

/**
 * Off with its phase, or with its own switch: "Run build gates", "Run review gates" or "Run merge gates". `ticketRunsAReview` stands for the
 * review phase, since a track-merge ticket runs its merge review while the phase is off.
 */
function gateStepIsSwitchedOff(definition: Readonly<PipelineDefinition>, gateStep: GateStepKey, ticketRunsAReview: boolean): boolean {
  if (!PipelineDefinitionUtil.gateStepRunsItsGates(definition, GATE_PHASE_OF_GATE_STEP[gateStep])) return true;
  if (gateStep === 'review-gates') return !ticketRunsAReview;
  return PipelineRunOrderUtil.stepIsDormant(definition, gateStep);
}

function runGatesOfStep(definition: Readonly<PipelineDefinition>, gateStep: GateStepKey): PipelineGate[] {
  const { gateNameOfId } = PipelineFromDefinitionUtil.runNamesOf(definition);
  return PipelineDefinitionUtil.gatesOfPhase(definition, GATE_PHASE_OF_GATE_STEP[gateStep])
    .map((gate) => PipelineFromDefinitionUtil.gateOf(gate, gateNameOfId.get(gate.gateId) ?? gate.name));
}

function nextGateStepOf(definition: Readonly<PipelineDefinition>, run: CodeChangingRun, ticketRunsAReview: boolean): NextGateStep {
  const gateStep = nextGateStepKeyOf(definition.ticketPhase.route, run, ticketRunsAReview);
  const switchedOff = gateStepIsSwitchedOff(definition, gateStep, ticketRunsAReview);
  return { gateStep, switchedOff, gates: switchedOff ? [] : runGatesOfStep(definition, gateStep) };
}

export const NextGateStepUtil = Object.freeze({
  nextGateStepKeyOf,
  nextGateStepOf,
});
