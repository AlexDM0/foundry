/**
 * What one edit of the draft makes of its definition: the edited definition, the counters after any id it issued, and the rows it changed,
 * which the draft's count of changes names. An edit of a row the definition does not hold is refused, never ignored.
 */
import type { HookPointName } from '../@types/HookPoint.ts';
import type {
  ApprovalStep,
  GateDefinition,
  GateId,
  GateStep,
  HookAtAHookPoint,
  HookId,
  IssuedIdentifiers,
  PipelineDefinition,
  PrepareStep,
  PrepareStepId,
  RowReference,
  StepKey,
  SwitchableApprovalStep
} from '../@types/Pipeline.ts';
import type {
  ApprovalStepKey,
  DraftEdit,
  GateFields,
  GateStepKey,
  HookFields,
  PrepareStepFields,
  SaveAgentStepEdit,
  SaveApprovalStepEdit,
  SaveGateStepEdit,
  SwitchableApprovalStepKey
} from '../@types/PipelineDraftEdit.ts';
import { BoardRefusal }                            from '../BoardRefusal.ts';
import type { AgentStepKey }                       from '../constants/PipelineDefaults.ts';
import { ApprovalRulesUtil }                       from './ApprovalRulesUtil.ts';
import { HookRulesUtil }                           from './HookRulesUtil.ts';
import { type PlacedHook, PipelineDefinitionUtil } from './PipelineDefinitionUtil.ts';

export interface EditedDefinition {
  definition:        PipelineDefinition;
  identifiersIssued: IssuedIdentifiers;
  rows:              RowReference[];
}

function stepRow(stepKey: StepKey): RowReference {
  return { kind: 'step', stepKey };
}

function agentStepOf(definition: PipelineDefinition, stepKey: AgentStepKey): PipelineDefinition['buildPhase']['builder'] {
  switch (stepKey) {
    case 'spec':      return definition.ticketPhase.spec;
    case 'plan':      return definition.ticketPhase.plan;
    case 'ticket':    return definition.ticketPhase.ticket;
    case 'builder':   return definition.buildPhase.builder;
    case 'reviewer':  return definition.reviewPhase.reviewer;
    case 're-review': return definition.reviewPhase.reReview;
  }
}

function gateStepOf(definition: PipelineDefinition, stepKey: GateStepKey): GateStep {
  switch (stepKey) {
    case 'build-gates':   return definition.buildPhase.buildGates;
    case 'review-gates':  return definition.reviewPhase.reviewGates;
    case 'airlock-merge': return definition.mergePhase.airlockMerge;
  }
}

function approvalStepOf(definition: PipelineDefinition, stepKey: ApprovalStepKey): ApprovalStep {
  switch (stepKey) {
    case 'approve-the-spec':                   return definition.ticketPhase.specApproval;
    case 'approve-the-plan-and-test-criteria': return definition.ticketPhase.planApproval;
    case 'approve-the-ticket':                 return definition.ticketPhase.ticketApproval;
    case 'approve-the-code':                   return definition.mergePhase.codeApproval;
  }
}

function switchableApprovalStepOf(definition: PipelineDefinition, stepKey: SwitchableApprovalStepKey): SwitchableApprovalStep {
  switch (stepKey) {
    case 'approve-the-spec':                   return definition.ticketPhase.specApproval;
    case 'approve-the-plan-and-test-criteria': return definition.ticketPhase.planApproval;
    case 'approve-the-ticket':                 return definition.ticketPhase.ticketApproval;
  }
}

function refuseFieldOfAnotherStep(stepKey: StepKey, field: string): never {
  throw new BoardRefusal({ reason: 'draft-edit-field-not-of-its-step', stepKey, field });
}

/** The Ticket step keeps its stored model and effort, and only Re-review has a threshold, so a field of another step is refused. */
function savedAgentStep(definition: PipelineDefinition, edit: SaveAgentStepEdit): void {
  const step = agentStepOf(definition, edit.stepKey);
  const carriesAPair = edit.model !== undefined || edit.effort !== undefined;
  if (edit.stepKey === 'ticket' && carriesAPair) refuseFieldOfAnotherStep(edit.stepKey, edit.model === undefined ? 'effort' : 'model');
  if (edit.stepKey !== 'ticket' && edit.model === undefined) refuseFieldOfAnotherStep(edit.stepKey, 'model');
  if (edit.stepKey !== 'ticket' && edit.effort === undefined) refuseFieldOfAnotherStep(edit.stepKey, 'effort');
  if (edit.stepKey === 're-review' && edit.thresholdLines === undefined) refuseFieldOfAnotherStep(edit.stepKey, 'thresholdLines');
  if (edit.stepKey !== 're-review' && edit.thresholdLines !== undefined) refuseFieldOfAnotherStep(edit.stepKey, 'thresholdLines');
  step.name = edit.name;
  if (edit.model !== undefined) step.model = edit.model;
  if (edit.effort !== undefined) step.effort = edit.effort;
  if (edit.stepKey === 're-review' && edit.thresholdLines !== undefined) definition.reviewPhase.reReview.thresholdLines = edit.thresholdLines;
  if (edit.delivers !== undefined) step.delivers = structuredClone(edit.delivers);
}

/**
 * Approve the code alone carries its threshold for asking again; absent lists, "Show me" or threshold keep the stored ones, and an entry
 * picked into one list that the other held moves there.
 */
function savedApprovalStep(definition: PipelineDefinition, edit: SaveApprovalStepEdit): void {
  const step = approvalStepOf(definition, edit.stepKey);
  const carriesTheThreshold = edit.askedAgainAfterMergeThresholdLines !== undefined;
  if (edit.stepKey !== 'approve-the-code' && carriesTheThreshold) refuseFieldOfAnotherStep(edit.stepKey, 'askedAgainAfterMergeThresholdLines');
  const sentMustSignOff = structuredClone(edit.mustSignOff ?? step.mustSignOff);
  const sentAlsoSee = structuredClone(edit.alsoSee ?? step.alsoSee);
  const lists = ApprovalRulesUtil.movedListsOf(step, { mustSignOff: sentMustSignOff, alsoSee: sentAlsoSee });
  step.name = edit.name;
  step.mustSignOff = lists.mustSignOff;
  step.alsoSee = lists.alsoSee;
  if (edit.showMe !== undefined) step.showMe = edit.showMe;
  if (edit.stepKey === 'approve-the-code' && edit.askedAgainAfterMergeThresholdLines !== undefined) {
    definition.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines = edit.askedAgainAfterMergeThresholdLines;
  }
}

function requireGate(definition: PipelineDefinition, gateId: GateId): GateDefinition {
  const gate = definition.gates.find((candidate) => candidate.gateId === gateId);
  if (gate === undefined) throw new BoardRefusal({ reason: 'unknown-gate-identifier', gateId, gateIds: definition.gates.map((candidate) => candidate.gateId) });
  return gate;
}

function requirePrepareStep(definition: PipelineDefinition, prepareStepId: PrepareStepId): PrepareStep {
  const step = definition.prepareSteps.find((candidate) => candidate.prepareStepId === prepareStepId);
  if (step === undefined) {
    throw new BoardRefusal({ reason: 'unknown-prepare-step-identifier', prepareStepId, prepareStepIds: definition.prepareSteps.map((candidate) => candidate.prepareStepId) });
  }
  return step;
}

function savedGateStep(definition: PipelineDefinition, edit: SaveGateStepEdit): void {
  const step = gateStepOf(definition, edit.stepKey);
  const carriesTheThreshold = edit.reReviewAfterConflictThresholdLines !== undefined;
  if (edit.stepKey === 'airlock-merge' && !carriesTheThreshold) refuseFieldOfAnotherStep(edit.stepKey, 'reReviewAfterConflictThresholdLines');
  if (edit.stepKey !== 'airlock-merge' && carriesTheThreshold) refuseFieldOfAnotherStep(edit.stepKey, 'reReviewAfterConflictThresholdLines');
  for (const gateId of edit.placedGateIds) requireGate(definition, gateId);
  step.name = edit.name;
  step.placedGateIds = [...edit.placedGateIds];
  if (edit.stepKey === 'airlock-merge' && edit.reReviewAfterConflictThresholdLines !== undefined) {
    definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines = edit.reReviewAfterConflictThresholdLines;
  }
}

function gateOf(gateId: GateId, fields: GateFields, forgeOnly: boolean): GateDefinition {
  return {
    gateId,
    name:                  fields.name,
    folder:                fields.folder,
    command:               fields.command,
    fixCommand:            fields.fixCommand,
    network:               structuredClone(fields.network),
    writesOutsideWorktree: [...fields.writesOutsideWorktree],
    definedBy:             [...fields.definedBy],
    forgeOnly,
  };
}

function prepareStepOf(prepareStepId: PrepareStepId, fields: PrepareStepFields): PrepareStep {
  return {
    prepareStepId, name: fields.name, folder: fields.folder, command: fields.command, network: structuredClone(fields.network)
  };
}

function hookOf(hookId: HookId, fields: HookFields): HookAtAHookPoint {
  return { hookId, ...structuredClone(fields) };
}

/** A saved hook done by User keeps the move of an entry picked from its other stored list, as an approval's dialog does. */
function savedHookOf(stored: Readonly<HookAtAHookPoint>, hookId: HookId, fields: HookFields): HookAtAHookPoint {
  const saved = hookOf(hookId, fields);
  if (saved.workDoneBy !== 'you' || stored.workDoneBy !== 'you') return saved;
  return { ...saved, ...ApprovalRulesUtil.movedListsOf(stored, saved) };
}

/** An edit of a hook the definition does not hold is refused at the edit's hook id, as a gate's unknown id is. */
function requireHook(definition: PipelineDefinition, hookId: HookId): PlacedHook {
  const placed = PipelineDefinitionUtil.placedHookAtAHookPointOf(definition, hookId);
  if (placed !== null) return placed;
  const hookIds = PipelineDefinitionUtil.placedHooksOf(definition).map((other) => other.hook.hookId);
  throw new BoardRefusal({
    reason:  'pipeline-draft-refused',
    problem: {
      code: 'names-no-hook', field: 'hookId', hookId, hookIds
    }
  });
}

/** At the end of the hook point's list; a drop past an approval that signs off what the hook delivers leaves it where it was. */
function movedHook(definition: PipelineDefinition, hookId: HookId, toHookPoint: HookPointName): void {
  const placed = requireHook(definition, hookId);
  definition.hookPoints[placed.hookPoint].splice(placed.index, 1);
  definition.hookPoints[toHookPoint].push(placed.hook);
  const moved = requireHook(definition, hookId);
  const problem = HookRulesUtil.signOffProblemOf(definition, moved);
  if (problem !== null) throw new BoardRefusal({ reason: 'pipeline-draft-refused', problem });
}

const GATE_STEP_KEYS: readonly GateStepKey[] = ['build-gates', 'review-gates', 'airlock-merge'];

/** The gate steps that place the gate: the rows a removed gate leaves. */
function gateStepsPlacing(definition: PipelineDefinition, gateId: GateId): GateStepKey[] {
  return GATE_STEP_KEYS.filter((stepKey) => gateStepOf(definition, stepKey).placedGateIds.includes(gateId));
}

/** The definition after the edit, on a copy; the counters rise only where the edit issued an id. */
function definitionAfterEdit(base: Readonly<PipelineDefinition>, identifiersIssued: Readonly<IssuedIdentifiers>, edit: DraftEdit): EditedDefinition {
  const definition = structuredClone(base) as PipelineDefinition;
  let counters: IssuedIdentifiers = { ...identifiersIssued };
  const rows: RowReference[] = [];
  switch (edit.kind) {
    case 'set-ticket-route':
      definition.ticketPhase.route = edit.route;
      rows.push({ kind: 'phase', phase: 'ticket' });
      break;
    case 'set-review-phase':
      definition.reviewPhase.enabled = edit.enabled;
      rows.push({ kind: 'phase', phase: 'review' });
      break;
    case 'set-code-approver':
      definition.mergePhase.codeApprover = edit.codeApprover;
      rows.push({ kind: 'phase', phase: 'merge' });
      break;
    case 'set-step-switch':
      switchableApprovalStepOf(definition, edit.stepKey).enabled = edit.enabled;
      rows.push(stepRow(edit.stepKey));
      break;
    case 'save-agent-step':
      savedAgentStep(definition, edit);
      rows.push(stepRow(edit.stepKey));
      break;
    case 'save-gate-step':
      savedGateStep(definition, edit);
      rows.push(stepRow(edit.stepKey));
      break;
    case 'save-approval-step':
      savedApprovalStep(definition, edit);
      rows.push(stepRow(edit.stepKey));
      break;
    case 'define-gate': {
      const issued = PipelineDefinitionUtil.nextIdentifierOf(counters, 'gates');
      counters = issued.identifiersIssued;
      definition.gates.push(gateOf(issued.identifier, edit.gate, edit.forgeOnly === true));
      if (edit.placeInGateStep !== null) {
        gateStepOf(definition, edit.placeInGateStep).placedGateIds.push(issued.identifier);
        rows.push(stepRow(edit.placeInGateStep));
      }
      rows.push({ kind: 'gate', gateId: issued.identifier });
      break;
    }
    case 'save-gate': {
      const stored = requireGate(definition, edit.gateId);
      definition.gates[definition.gates.indexOf(stored)] = gateOf(edit.gateId, edit.gate, edit.forgeOnly ?? stored.forgeOnly);
      rows.push({ kind: 'gate', gateId: edit.gateId });
      break;
    }
    case 'remove-gate': {
      const stored = requireGate(definition, edit.gateId);
      const placingSteps = gateStepsPlacing(definition, edit.gateId);
      for (const stepKey of placingSteps) {
        const step = gateStepOf(definition, stepKey);
        step.placedGateIds = step.placedGateIds.filter((gateId) => gateId !== edit.gateId);
      }
      definition.gates.splice(definition.gates.indexOf(stored), 1);
      rows.push({ kind: 'gate', gateId: edit.gateId }, ...placingSteps.map(stepRow));
      break;
    }
    case 'add-prepare-step': {
      const issued = PipelineDefinitionUtil.nextIdentifierOf(counters, 'prepareSteps');
      counters = issued.identifiersIssued;
      definition.prepareSteps.push(prepareStepOf(issued.identifier, edit.prepareStep));
      rows.push({ kind: 'prepare-step', prepareStepId: issued.identifier });
      break;
    }
    case 'save-prepare-step': {
      const stored = requirePrepareStep(definition, edit.prepareStepId);
      definition.prepareSteps[definition.prepareSteps.indexOf(stored)] = prepareStepOf(edit.prepareStepId, edit.prepareStep);
      rows.push({ kind: 'prepare-step', prepareStepId: edit.prepareStepId });
      break;
    }
    case 'remove-prepare-step': {
      const stored = requirePrepareStep(definition, edit.prepareStepId);
      definition.prepareSteps.splice(definition.prepareSteps.indexOf(stored), 1);
      rows.push({ kind: 'prepare-step', prepareStepId: edit.prepareStepId });
      break;
    }
    case 'set-ticket-artifact-storage':
      definition.ticketArtifactStorage = { adapterId: edit.adapterId };
      rows.push({ kind: 'phase', phase: 'ticket' });
      break;
    case 'order-prepare-steps': {
      const storedIds = definition.prepareSteps.map((step) => step.prepareStepId);
      const isReorder = edit.prepareStepIds.length === storedIds.length && new Set(edit.prepareStepIds).size === storedIds.length
        && edit.prepareStepIds.every((prepareStepId) => storedIds.includes(prepareStepId));
      if (!isReorder) throw new BoardRefusal({ reason: 'prepare-step-order-not-a-reorder', prepareStepIds: [...edit.prepareStepIds], storedPrepareStepIds: storedIds });
      definition.prepareSteps = edit.prepareStepIds.map((prepareStepId) => requirePrepareStep(definition, prepareStepId));
      rows.push(...edit.prepareStepIds.map((prepareStepId): RowReference => ({ kind: 'prepare-step', prepareStepId })));
      break;
    }
    case 'add-hook': {
      const issued = PipelineDefinitionUtil.nextIdentifierOf(counters, 'hooks');
      counters = issued.identifiersIssued;
      definition.hookPoints[edit.hookPoint].push(hookOf(issued.identifier, edit.hook));
      rows.push({ kind: 'hook', hookId: issued.identifier });
      break;
    }
    case 'save-hook': {
      const placed = requireHook(definition, edit.hookId);
      definition.hookPoints[placed.hookPoint][placed.index] = savedHookOf(placed.hook, edit.hookId, edit.hook);
      rows.push({ kind: 'hook', hookId: edit.hookId });
      break;
    }
    case 'move-hook':
      movedHook(definition, edit.hookId, edit.toHookPoint);
      rows.push({ kind: 'hook', hookId: edit.hookId });
      break;
    case 'remove-hook': {
      const placed = requireHook(definition, edit.hookId);
      definition.hookPoints[placed.hookPoint].splice(placed.index, 1);
      rows.push({ kind: 'hook', hookId: edit.hookId });
      break;
    }
  }
  const stillRead = ApprovalRulesUtil.deliveryStillReadProblemOf(base, definition);
  if (stillRead !== null) throw new BoardRefusal({ reason: 'pipeline-draft-refused', problem: stillRead });
  return { definition, identifiersIssued: counters, rows };
}

/** The gates whose name is `name`; names may repeat, so a verb that names one finds none, one or several. */
function gatesNamed(definition: Readonly<PipelineDefinition>, name: string): GateDefinition[] {
  return definition.gates.filter((gate) => gate.name === name);
}

export const PipelineDefinitionEditUtil = Object.freeze({
  definitionAfterEdit,
  gateStepsPlacing,
  gatesNamed,
});
