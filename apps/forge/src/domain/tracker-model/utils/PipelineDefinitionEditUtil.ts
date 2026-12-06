/**
 * What one edit of the draft makes of its definition: the edited definition, the counters after any id it issued, the rows it changed,
 * which the draft's count of changes names, and why the definition it made is refused, if it is. An edit of a row the definition does not
 * hold is refused, never ignored.
 */
import type { HookPointName } from '../@types/HookPoint.ts';
import type {
  AgentStep,
  ApprovalStep,
  DocumentAgentStep,
  GateDefinition,
  GateId,
  GateStep,
  HookAtAHookPoint,
  HookId,
  IssuedIdentifiers,
  PipelineDefinition,
  PrepareStep,
  PrepareStepId,
  ReviewerStep,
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
import type { PipelineProblem }                                       from '../@types/PipelineProblem.ts';
import { BoardRefusal }                                               from '../BoardRefusal.ts';
import type { AgentStepKey, BoundAgentStepKey, DocumentAgentStepKey } from '../constants/PipelineDefaults.ts';
import { ApprovalRulesUtil }                                          from './ApprovalRulesUtil.ts';
import { HookRulesUtil }                                              from './HookRulesUtil.ts';
import { type PlacedHook, PipelineDefinitionUtil }                    from './PipelineDefinitionUtil.ts';
import { ReaderRulesUtil }                                            from './ReaderRulesUtil.ts';

export interface EditedDefinition {
  definition:        PipelineDefinition;
  identifiersIssued: IssuedIdentifiers;
  rows:              RowReference[];
  /** Why the definition the edit made is refused, judged on that definition so its field path indexes into it; null where it holds. */
  problem:           PipelineProblem | null;
}

/** The fields of a saved agent step's dialog that only some steps hold. */
type FieldOfSomeAgentSteps = 'turnsUntilFirstDelivery' | 'howThePlanIsMade' | 'boundTurns' | 'readsTheCode';

const FIELDS_OF_SOME_AGENT_STEPS: readonly FieldOfSomeAgentSteps[] = ['turnsUntilFirstDelivery', 'howThePlanIsMade', 'boundTurns', 'readsTheCode'];

const FIELDS_HELD_BY_AGENT_STEP: Readonly<Record<AgentStepKey, readonly FieldOfSomeAgentSteps[]>> = Object.freeze({
  'spec':      ['turnsUntilFirstDelivery'],
  'ticket':    ['turnsUntilFirstDelivery'],
  'plan':      ['turnsUntilFirstDelivery', 'howThePlanIsMade'],
  'builder':   ['boundTurns'],
  'reviewer':  ['boundTurns', 'readsTheCode'],
  're-review': ['boundTurns', 'readsTheCode'],
});

function stepRow(stepKey: StepKey): RowReference {
  return { kind: 'step', stepKey };
}

function agentStepOf(definition: PipelineDefinition, stepKey: AgentStepKey): AgentStep {
  switch (stepKey) {
    case 'spec':      return definition.ticketPhase.spec;
    case 'plan':      return definition.ticketPhase.plan;
    case 'ticket':    return definition.ticketPhase.ticket;
    case 'builder':   return definition.buildPhase.builder;
    case 'reviewer':  return definition.reviewPhase.reviewer;
    case 're-review': return definition.reviewPhase.reReview;
  }
}

function documentAgentStepOf(definition: PipelineDefinition, stepKey: DocumentAgentStepKey): DocumentAgentStep {
  switch (stepKey) {
    case 'spec':   return definition.ticketPhase.spec;
    case 'plan':   return definition.ticketPhase.plan;
    case 'ticket': return definition.ticketPhase.ticket;
  }
}

function reviewerStepOf(definition: PipelineDefinition, stepKey: Exclude<BoundAgentStepKey, 'builder'>): ReviewerStep {
  return stepKey === 'reviewer' ? definition.reviewPhase.reviewer : definition.reviewPhase.reReview;
}

function boundStepOf(definition: PipelineDefinition, stepKey: BoundAgentStepKey): { boundTurns: number } {
  return stepKey === 'builder' ? definition.buildPhase.builder : reviewerStepOf(definition, stepKey);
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

/**
 * The Ticket step keeps its stored model and effort, only Re-review has a threshold, and the bounds, the plan's way and the snapshot of the
 * code belong to the steps that hold them, so a field of another step is refused.
 */
function savedAgentStep(definition: PipelineDefinition, edit: SaveAgentStepEdit): void {
  const { stepKey } = edit;
  const carriesAPair = edit.model !== undefined || edit.effort !== undefined;
  if (stepKey === 'ticket' && carriesAPair) refuseFieldOfAnotherStep(stepKey, edit.model === undefined ? 'effort' : 'model');
  if (stepKey !== 'ticket' && edit.model === undefined) refuseFieldOfAnotherStep(stepKey, 'model');
  if (stepKey !== 'ticket' && edit.effort === undefined) refuseFieldOfAnotherStep(stepKey, 'effort');
  if (stepKey === 're-review' && edit.thresholdLines === undefined) refuseFieldOfAnotherStep(stepKey, 'thresholdLines');
  if (stepKey !== 're-review' && edit.thresholdLines !== undefined) refuseFieldOfAnotherStep(stepKey, 'thresholdLines');
  const fieldOfAnotherStep = FIELDS_OF_SOME_AGENT_STEPS.find((field) => edit[field] !== undefined && !FIELDS_HELD_BY_AGENT_STEP[stepKey].includes(field));
  if (fieldOfAnotherStep !== undefined) refuseFieldOfAnotherStep(stepKey, fieldOfAnotherStep);
  const step = agentStepOf(definition, stepKey);
  step.name = edit.name;
  if (edit.model !== undefined) step.model = edit.model;
  if (edit.effort !== undefined) step.effort = edit.effort;
  if (stepKey === 're-review' && edit.thresholdLines !== undefined) definition.reviewPhase.reReview.thresholdLines = edit.thresholdLines;
  if (edit.context !== undefined) step.context = structuredClone(edit.context);
  if (edit.delivers !== undefined) step.delivers = structuredClone(edit.delivers);
  if ((stepKey === 'spec' || stepKey === 'plan' || stepKey === 'ticket') && edit.turnsUntilFirstDelivery !== undefined) {
    documentAgentStepOf(definition, stepKey).turnsUntilFirstDelivery = edit.turnsUntilFirstDelivery;
  }
  if (stepKey === 'plan' && edit.howThePlanIsMade !== undefined) definition.ticketPhase.plan.howThePlanIsMade = edit.howThePlanIsMade;
  if ((stepKey === 'builder' || stepKey === 'reviewer' || stepKey === 're-review') && edit.boundTurns !== undefined) boundStepOf(definition, stepKey).boundTurns = edit.boundTurns;
  if ((stepKey === 'reviewer' || stepKey === 're-review') && edit.readsTheCode !== undefined) reviewerStepOf(definition, stepKey).readsTheCode = edit.readsTheCode;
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
  if (edit.whenAGateFails !== undefined) step.whenAGateFails = structuredClone(edit.whenAGateFails);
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

/** At the end of the hook point's list; a drop past an approval that signs off what the hook delivers is refused at the hook's new place. */
function movedHook(definition: PipelineDefinition, hookId: HookId, toHookPoint: HookPointName): PipelineProblem | null {
  const placed = requireHook(definition, hookId);
  definition.hookPoints[placed.hookPoint].splice(placed.index, 1);
  definition.hookPoints[toHookPoint].push(placed.hook);
  return HookRulesUtil.signOffProblemOf(definition, requireHook(definition, hookId));
}

/** "Run build gates" and "Run review gates" switch their step; on Airlock merge the switch is "Run merge gates", as the step itself is never off. */
function switchedStep(definition: PipelineDefinition, stepKey: SwitchableApprovalStepKey | GateStepKey, enabled: boolean): void {
  if (stepKey === 'airlock-merge') definition.mergePhase.airlockMerge.runMergeGates = enabled;
  else if (stepKey === 'build-gates') definition.buildPhase.buildGates.enabled = enabled;
  else if (stepKey === 'review-gates') definition.reviewPhase.reviewGates.enabled = enabled;
  else switchableApprovalStepOf(definition, stepKey).enabled = enabled;
}

const GATE_STEP_KEYS: readonly GateStepKey[] = ['build-gates', 'review-gates', 'airlock-merge'];

/** The gate steps that place the gate: the rows a removed gate leaves. */
function gateStepsPlacing(definition: PipelineDefinition, gateId: GateId): GateStepKey[] {
  return GATE_STEP_KEYS.filter((stepKey) => gateStepOf(definition, stepKey).placedGateIds.includes(gateId));
}

/** An id forge issued and no hook holds yet: one a left "Add a hook" reserved. */
function reservedHookIdOf(definition: Readonly<PipelineDefinition>, identifiersIssued: Readonly<IssuedIdentifiers>, hookId: HookId): HookId {
  const issuedNumber = PipelineDefinitionUtil.numberOfIdentifier(hookId, 'hooks');
  const isFree = issuedNumber !== null && issuedNumber <= identifiersIssued.hooks && PipelineDefinitionUtil.placedHookAtAHookPointOf(definition, hookId) === null;
  if (!isFree) throw new BoardRefusal({ reason: 'hook-identifier-not-reserved', hookId });
  return hookId;
}

/**
 * The definition after the edit, on a copy; the counters rise only where the edit issued an id. A move past a sign-off, or the loss of the
 * one deliverer of a file a later row reads, is returned beside the definition it made, so the refusal names its row in that definition.
 */
function definitionAfterEdit(base: Readonly<PipelineDefinition>, identifiersIssued: Readonly<IssuedIdentifiers>, edit: DraftEdit): EditedDefinition {
  const definition = structuredClone(base) as PipelineDefinition;
  let counters: IssuedIdentifiers = { ...identifiersIssued };
  const rows: RowReference[] = [];
  let moveProblem: PipelineProblem | null = null;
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
      switchedStep(definition, edit.stepKey, edit.enabled);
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
      const hookId = edit.reservedHookId === undefined ? null : reservedHookIdOf(definition, counters, edit.reservedHookId);
      const issued = hookId === null ? PipelineDefinitionUtil.nextIdentifierOf(counters, 'hooks') : { identifier: hookId, identifiersIssued: counters };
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
      moveProblem = movedHook(definition, edit.hookId, edit.toHookPoint);
      rows.push({ kind: 'hook', hookId: edit.hookId });
      break;
    case 'remove-hook': {
      const placed = requireHook(definition, edit.hookId);
      definition.hookPoints[placed.hookPoint].splice(placed.index, 1);
      rows.push({ kind: 'hook', hookId: edit.hookId });
      break;
    }
    // A board document is no part of the definition: the draft's moves keep it beside the definition.
    case 'write-board-document':
      break;
    case 'copy-instructions':
    case 'return-instructions-to-default':
      rows.push({ kind: 'step', stepKey: edit.agentStep });
      break;
  }
  const problem = moveProblem ?? ReaderRulesUtil.deliveryStillReadProblemOf(base, definition);
  return {
    definition, identifiersIssued: counters, rows, problem
  };
}

/**
 * The definition the edits make, unchecked, up to and with the first edit refused for what it made: the definition a refusal's field path
 * indexes into. An edit of a row the definition does not hold still throws, as no definition is made.
 */
function uncheckedDefinitionAfterEdits(base: Readonly<PipelineDefinition>, identifiersIssued: Readonly<IssuedIdentifiers>, edits: readonly DraftEdit[]): PipelineDefinition {
  let edited: Pick<EditedDefinition, 'definition' | 'identifiersIssued'> = { definition: structuredClone(base) as PipelineDefinition, identifiersIssued: { ...identifiersIssued } };
  for (const edit of edits) {
    const next = definitionAfterEdit(edited.definition, edited.identifiersIssued, edit);
    edited = next;
    if (next.problem !== null) break;
  }
  return edited.definition;
}

/** The gates whose name is `name`; names may repeat, so a verb that names one finds none, one or several. */
function gatesNamed(definition: Readonly<PipelineDefinition>, name: string): GateDefinition[] {
  return definition.gates.filter((gate) => gate.name === name);
}

export const PipelineDefinitionEditUtil = Object.freeze({
  definitionAfterEdit,
  gateStepsPlacing,
  gatesNamed,
  uncheckedDefinitionAfterEdits,
});
