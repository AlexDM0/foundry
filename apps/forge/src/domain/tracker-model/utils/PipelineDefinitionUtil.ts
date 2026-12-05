/**
 * What a pipeline definition means beside its fields: the default a new board starts from, the gate step and gates of each gate phase,
 * whether a gate step runs its gates and how often its red returns the work, the hash that says whether a green still holds, whether two
 * definitions are the same pipeline, the next identifier forge issues, a new hook's fields, and where each hook of a definition stands.
 */
import type { GatePhase, GateRunStamp } from '../@types/GatePhase.ts';
import type { HookPointName }           from '../@types/HookPoint.ts';
import type {
  AgentHook,
  AgentStep,
  AirlockMergeStep,
  ApprovalEntry,
  ApprovalLists,
  ApprovalStep,
  ContextEntry,
  DeliversEntry,
  DocumentAgentStep,
  GateDefinition,
  GateFailureAction,
  GateStep,
  Hook,
  HookAtAHookPoint,
  HookId,
  HookPointLists,
  HookWorkDoneBy,
  IdentifierOfCounter,
  IssuedIdentifiers,
  NetworkReach,
  PipelineDefinition,
  PrepareStep,
  ReviewerStep,
  ScriptHook,
  SignOffHook,
  StepContextEntry,
  SwitchableApprovalStep,
  SwitchableGateStep,
  WhenItSaysNo
} from '../@types/Pipeline.ts';
import type { HookFields }        from '../@types/PipelineDraftEdit.ts';
import { HOOK_POINT_NAMES }       from '../constants/HookPointVocabulary.ts';
import {
  type AgentStepKey,
  type BoundAgentStepKey,
  DEFAULT_AGENT_PAIR_OF_STEP,
  DEFAULT_BOUND_TURNS_OF_STEP,
  DEFAULT_CODE_APPROVER,
  DEFAULT_CONTEXT_OF_STEP,
  DEFAULT_DELIVERS_OF_STEP,
  DEFAULT_HOW_THE_PLAN_IS_MADE,
  DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE,
  DEFAULT_PLAN_FILE_NAME,
  DEFAULT_RE_REVIEW_THRESHOLD_LINES,
  DEFAULT_SHOW_ME,
  DEFAULT_STEP_NAME_OF_STEP,
  DEFAULT_TICKET_ARTIFACT_STORAGE_ID,
  DEFAULT_TICKET_ROUTE,
  DEFAULT_TURNS_UNTIL_FIRST_DELIVERY,
  DEFAULT_WHEN_A_GATE_FAILS,
  type DocumentAgentStepKey,
  NEW_AGENT_HOOK_BOUND_TURNS,
  NEW_AGENT_HOOK_PAIR,
  NEW_SCRIPT_HOOK_BOUND_MINUTES
} from '../constants/PipelineDefaults.ts';
import { TicketBodyHashUtil } from './TicketBodyHashUtil.ts';

/** The prefix of each identifier forge issues, by the counter that numbers it. */
const IDENTIFIER_PREFIX_OF_COUNTER = Object.freeze({ hooks: 'hook-', gates: 'gate-', prepareSteps: 'prepare-' } as const);

type SwitchableApprovalKey = 'approve-the-spec' | 'approve-the-plan-and-test-criteria' | 'approve-the-ticket';

function agentStepOf(stepKey: AgentStepKey): AgentStep {
  return {
    name:     DEFAULT_STEP_NAME_OF_STEP[stepKey],
    ...DEFAULT_AGENT_PAIR_OF_STEP[stepKey],
    context:  structuredClone([...DEFAULT_CONTEXT_OF_STEP[stepKey]]),
    delivers: structuredClone([...DEFAULT_DELIVERS_OF_STEP[stepKey]]),
  };
}

function documentAgentStepOf(stepKey: DocumentAgentStepKey): DocumentAgentStep {
  return { ...agentStepOf(stepKey), turnsUntilFirstDelivery: DEFAULT_TURNS_UNTIL_FIRST_DELIVERY };
}

function reviewerStepOf(stepKey: Exclude<BoundAgentStepKey, 'builder'>): ReviewerStep {
  return { ...agentStepOf(stepKey), boundTurns: DEFAULT_BOUND_TURNS_OF_STEP[stepKey], readsTheCode: true };
}

/** The file each approval of the Ticket phase signs off in the pipeline forge proposes: the document its step delivers. */
const SIGNED_OFF_FILE_NAME_OF_APPROVAL: Readonly<Record<SwitchableApprovalKey, string>> = Object.freeze({
  'approve-the-spec':                   DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['spec-then-plan'],
  'approve-the-plan-and-test-criteria': DEFAULT_PLAN_FILE_NAME,
  'approve-the-ticket':                 DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['single-ticket'],
});

function switchedOnApprovalOf(stepKey: SwitchableApprovalKey): SwitchableApprovalStep {
  return {
    name:        DEFAULT_STEP_NAME_OF_STEP[stepKey],
    enabled:     true,
    mustSignOff: [{ kind: 'delivered-file', fileName: SIGNED_OFF_FILE_NAME_OF_APPROVAL[stepKey] }],
    alsoSee:     [],
    showMe:      DEFAULT_SHOW_ME,
  };
}

/** Approve the code signs off its fixed row, the code, and shows the ticket's own document of either route beside it. */
function codeApprovalOf(): PipelineDefinition['mergePhase']['codeApproval'] {
  const ownDocumentNames = [DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['spec-then-plan'], DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE['single-ticket']];
  return {
    name:                               DEFAULT_STEP_NAME_OF_STEP['approve-the-code'],
    mustSignOff:                        [],
    alsoSee:                            ownDocumentNames.map((fileName) => ({ kind: 'delivered-file', fileName })),
    showMe:                             DEFAULT_SHOW_ME,
    askedAgainAfterMergeThresholdLines: DEFAULT_RE_REVIEW_THRESHOLD_LINES,
  };
}

function emptyGateStepOf(stepKey: 'build-gates' | 'review-gates'): SwitchableGateStep {
  return {
    name: DEFAULT_STEP_NAME_OF_STEP[stepKey], enabled: true, placedGateIds: [], whenAGateFails: { ...DEFAULT_WHEN_A_GATE_FAILS },
  };
}

function emptyAirlockMergeStepOf(): AirlockMergeStep {
  return {
    name:                                DEFAULT_STEP_NAME_OF_STEP['airlock-merge'],
    runMergeGates:                       true,
    placedGateIds:                       [],
    whenAGateFails:                      { ...DEFAULT_WHEN_A_GATE_FAILS },
    reReviewAfterConflictThresholdLines: DEFAULT_RE_REVIEW_THRESHOLD_LINES,
  };
}

/** A hook of a definition with the hook point it stands at, its place in that list, and the path of its record in a stored definition. */
export interface PlacedHook<Placed extends HookAtAHookPoint = HookAtAHookPoint> {
  hook:      Placed;
  hookPoint: HookPointName;
  index:     number;
  field:     string;
}

function emptyHookPointsOf(): HookPointLists {
  return {
    'after-the-spec-or-ticket-step': [],
    'after-the-plan':                [],
    'after-the-ticket':              [],
    'after-the-build':               [],
    'after-the-review':              [],
    'after-approve-the-code':        [],
    'after-the-merge':               [],
  };
}

/** Today's pipeline: a single ticket approved by User, no review, the Airlock alone approves the merge, no gate and no prepare step. */
function defaultDefinitionOf(): PipelineDefinition {
  return {
    ticketPhase: {
      route:          DEFAULT_TICKET_ROUTE,
      spec:           documentAgentStepOf('spec'),
      specApproval:   switchedOnApprovalOf('approve-the-spec'),
      plan:           { ...documentAgentStepOf('plan'), howThePlanIsMade: DEFAULT_HOW_THE_PLAN_IS_MADE },
      planApproval:   switchedOnApprovalOf('approve-the-plan-and-test-criteria'),
      ticket:         documentAgentStepOf('ticket'),
      ticketApproval: switchedOnApprovalOf('approve-the-ticket'),
    },
    buildPhase: {
      builder:    { ...agentStepOf('builder'), boundTurns: DEFAULT_BOUND_TURNS_OF_STEP.builder },
      buildGates: emptyGateStepOf('build-gates'),
    },
    reviewPhase: {
      enabled:     false,
      reviewGates: emptyGateStepOf('review-gates'),
      reviewer:    reviewerStepOf('reviewer'),
      reReview:    { ...reviewerStepOf('re-review'), thresholdLines: DEFAULT_RE_REVIEW_THRESHOLD_LINES },
    },
    mergePhase: {
      codeApprover: DEFAULT_CODE_APPROVER,
      codeApproval: codeApprovalOf(),
      airlockMerge: emptyAirlockMergeStepOf(),
    },
    hookPoints:            emptyHookPointsOf(),
    gates:                 [],
    prepareSteps:          [],
    ticketArtifactStorage: { adapterId: DEFAULT_TICKET_ARTIFACT_STORAGE_ID },
  };
}

/**
 * A new hook as its dialog starts it: no code, nothing read or delivered, no network, never blocks, and the bound of its kind of work; one
 * done by User with both lists empty.
 */
function newHookFieldsOf(workDoneBy: 'agent', name: string): Omit<AgentHook, 'hookId'>;
function newHookFieldsOf(workDoneBy: 'script', name: string): Omit<ScriptHook, 'hookId'>;
function newHookFieldsOf(workDoneBy: 'you', name: string): Omit<SignOffHook, 'hookId'>;
function newHookFieldsOf(workDoneBy: HookWorkDoneBy, name: string): HookFields;

function newHookFieldsOf(workDoneBy: HookWorkDoneBy, name: string): HookFields {
  if (workDoneBy === 'you') {
    return {
      name, workDoneBy, mustSignOff: [], alsoSee: [], showMe: DEFAULT_SHOW_ME,
    };
  }
  if (workDoneBy === 'agent') {
    return {
      name,
      workDoneBy,
      ...NEW_AGENT_HOOK_PAIR,
      context:      [],
      codeAccess:   'none',
      delivers:     [],
      network:      { kind: 'does-not-reach' },
      boundTurns:   NEW_AGENT_HOOK_BOUND_TURNS,
      whenItSaysNo: { kind: 'never-blocks' },
    };
  }
  return {
    name,
    workDoneBy,
    command:      '',
    reads:        [],
    codeAccess:   'none',
    delivers:     [],
    network:      { kind: 'does-not-reach' },
    boundMinutes: NEW_SCRIPT_HOOK_BOUND_MINUTES,
    secrets:      [],
    whenItSaysNo: { kind: 'never-blocks' },
  };
}

/** Every hook of the definition in run order of its hook points, each list in its own order. */
function placedHooksOf(definition: Readonly<PipelineDefinition>, pathPrefix = 'definition'): PlacedHook[] {
  return HOOK_POINT_NAMES.flatMap((hookPoint) => definition.hookPoints[hookPoint].map((hook, index): PlacedHook => ({
    hook, hookPoint, index, field: `${pathPrefix}.hookPoints.${hookPoint}[${index}]`,
  })));
}

/** The hook of that id where the definition holds it, whatever its work; `null` for an id it does not hold. */
function placedHookAtAHookPointOf(definition: Readonly<PipelineDefinition>, hookId: HookId): PlacedHook | null {
  return placedHooksOf(definition).find((placed) => placed.hook.hookId === hookId) ?? null;
}

/** The hook of that id whose work runs as a job; `null` for an id the definition does not hold, or that names a hook done by User. */
function placedHookOf(definition: Readonly<PipelineDefinition>, hookId: HookId): PlacedHook<Hook> | null {
  const placed = placedHookAtAHookPointOf(definition, hookId);
  if (placed === null || placed.hook.workDoneBy === 'you') return null;
  return { ...placed, hook: placed.hook };
}

/** Build gates, Review gates and Airlock merge run the gates of the build, review and merge phase. */
function gateStepOfPhase(definition: Readonly<Pick<PipelineDefinition, 'buildPhase' | 'reviewPhase' | 'mergePhase'>>, phase: GatePhase): Readonly<GateStep> {
  if (phase === 'build') return definition.buildPhase.buildGates;
  return phase === 'review' ? definition.reviewPhase.reviewGates : definition.mergePhase.airlockMerge;
}

/** The gates a phase places, in its order; an id with no definition is left out, which a readable definition never holds. */
function gatesOfPhase(definition: Readonly<PipelineDefinition>, phase: GatePhase): GateDefinition[] {
  return gateStepOfPhase(definition, phase).placedGateIds.flatMap((gateId) => definition.gates.filter((gate) => gate.gateId === gateId));
}

/** "Run build gates", "Run review gates" and "Run merge gates": Airlock merge itself is never off, only its gates. */
function gateStepRunsItsGates(definition: Readonly<PipelineDefinition>, phase: GatePhase): boolean {
  if (phase === 'build') return definition.buildPhase.buildGates.enabled;
  return phase === 'review' ? definition.reviewPhase.reviewGates.enabled : definition.mergePhase.airlockMerge.runMergeGates;
}

/** The gates a run of the phase runs: those it places, none while its gate step is switched off. */
function gatesRunInPhaseOf(definition: Readonly<PipelineDefinition>, phase: GatePhase): GateDefinition[] {
  return gateStepRunsItsGates(definition, phase) ? gatesOfPhase(definition, phase) : [];
}

/** How many times a red of the step returns the work before the ticket waits for User: none where the step halts for you. */
function redResumesAllowedOf(whenAGateFails: Readonly<GateFailureAction>): number {
  return whenAGateFails.kind === 'returns-the-work' ? whenAGateFails.atMostTimes : 0;
}

function networkDomainsOf(network: Readonly<NetworkReach>): string[] {
  return network.kind === 'reaches' ? [...network.domains] : [];
}

/** A step with no folder or no network hashes without them, as a stored step of `pipeline.json`, which had neither key, always did. */
function canonicalPrepareStepOf(step: Readonly<PrepareStep>): object {
  return {
    name: step.name,
    run:  step.command,
    ...(step.folder === null ? {} : { in: step.folder }),
    ...(step.network.kind === 'reaches' ? { network: [...step.network.domains] } : {}),
  };
}

function canonicalGateOf(gate: Readonly<GateDefinition>): object {
  return {
    name:      gate.name,
    run:       gate.command,
    fix:       gate.fixCommand,
    in:        gate.folder,
    definedBy: gate.definedBy,
    network:   networkDomainsOf(gate.network),
    writes:    gate.writesOutsideWorktree,
    forgeOnly: gate.forgeOnly,
  };
}

/**
 * The green hash of a phase: the prepare steps and the gates a run of the phase runs, in run order, by their content and never their ids, so
 * a gate defined again unchanged stales no green, and a switch that turns the step's gates on stales every green judged without them. It
 * equals the hash today's `Pipeline` gives the same gates while their names are unique and no prepare step reaches the network; otherwise a
 * green stamped through `PipelineFromDefinitionUtil` goes stale once, when its reader moves here.
 */
function phaseHashOf(definition: Readonly<PipelineDefinition>, phase: GatePhase): string {
  const canonical = {
    prepare: definition.prepareSteps.map(canonicalPrepareStepOf),
    gates:   gatesRunInPhaseOf(definition, phase).map(canonicalGateOf),
  };
  return TicketBodyHashUtil.bodyHashOf(JSON.stringify(canonical));
}

function gateRunStampOf(definition: Readonly<PipelineDefinition>, phase: GatePhase): GateRunStamp {
  return { phase, phaseHash: phaseHashOf(definition, phase) };
}

function canonicalAgentStepOf(step: Readonly<AgentStep>): object {
  return {
    name:     step.name,
    model:    step.model,
    effort:   step.effort,
    context:  canonicalEntriesOf(step.context),
    delivers: canonicalDeliversOf(step.delivers),
  };
}

function canonicalDocumentAgentStepOf(step: Readonly<DocumentAgentStep>): object {
  return { ...canonicalAgentStepOf(step), turnsUntilFirstDelivery: step.turnsUntilFirstDelivery };
}

function canonicalReviewerStepOf(step: Readonly<ReviewerStep>): object {
  return { ...canonicalAgentStepOf(step), boundTurns: step.boundTurns, readsTheCode: step.readsTheCode };
}

function canonicalEntriesOf(entries: readonly (ContextEntry | ApprovalEntry | StepContextEntry)[]): object[] {
  return entries.map((entry) => {
    if (entry.kind === 'delivered-file') return { kind: entry.kind, fileName: entry.fileName };
    return entry.kind === 'kept-by-forge' ? { kind: entry.kind, file: entry.file } : { kind: entry.kind };
  });
}

function canonicalApprovalListsOf(lists: Readonly<ApprovalLists<ApprovalEntry>>): object {
  return { mustSignOff: canonicalEntriesOf(lists.mustSignOff), alsoSee: canonicalEntriesOf(lists.alsoSee), showMe: lists.showMe };
}

function canonicalApprovalStepOf(step: Readonly<ApprovalStep>): object {
  return { name: step.name, ...canonicalApprovalListsOf(step) };
}

function canonicalDeliversOf(delivers: readonly DeliversEntry[]): object[] {
  return delivers.map((entry) => ({ fileName: entry.fileName, expects: { kind: entry.expects.kind, atMost: 'atMost' in entry.expects ? entry.expects.atMost : null } }));
}

function canonicalWhenItSaysNoOf(whenItSaysNo: Readonly<WhenItSaysNo>): object {
  return { kind: whenItSaysNo.kind, atMostTimes: whenItSaysNo.kind === 'returns-the-work' ? whenItSaysNo.atMostTimes : null };
}

function canonicalHookOf(hook: Readonly<HookAtAHookPoint>): object {
  if (hook.workDoneBy === 'you') return {
    hookId: hook.hookId, name: hook.name, workDoneBy: hook.workDoneBy, ...canonicalApprovalListsOf(hook)
  };
  const shared = {
    hookId:       hook.hookId,
    name:         hook.name,
    workDoneBy:   hook.workDoneBy,
    codeAccess:   hook.codeAccess,
    delivers:     canonicalDeliversOf(hook.delivers),
    network:      networkDomainsOf(hook.network),
    reaches:      hook.network.kind === 'reaches',
    whenItSaysNo: canonicalWhenItSaysNoOf(hook.whenItSaysNo),
  };
  if (hook.workDoneBy === 'agent') {
    return {
      ...shared, model: hook.model, effort: hook.effort, context: canonicalEntriesOf(hook.context), boundTurns: hook.boundTurns
    };
  }
  return {
    ...shared, command: hook.command, reads: canonicalEntriesOf(hook.reads), boundMinutes: hook.boundMinutes, secrets: hook.secrets
  };
}

function canonicalGateFailureActionOf(action: Readonly<GateFailureAction>): object {
  return { kind: action.kind, atMostTimes: action.kind === 'returns-the-work' ? action.atMostTimes : null };
}

function canonicalGateStepOf(step: Readonly<GateStep>): object {
  return { name: step.name, placedGateIds: step.placedGateIds, whenAGateFails: canonicalGateFailureActionOf(step.whenAGateFails) };
}

function canonicalSwitchableGateStepOf(step: Readonly<SwitchableGateStep>): object {
  return { ...canonicalGateStepOf(step), enabled: step.enabled };
}

/** Every key in its type's order, so two definitions built in another key order still compare equal. */
function canonicalDefinitionOf(definition: Readonly<PipelineDefinition>): string {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  return JSON.stringify({
    ticketPhase: {
      route:          ticketPhase.route,
      spec:           canonicalDocumentAgentStepOf(ticketPhase.spec),
      specApproval:   { ...canonicalApprovalStepOf(ticketPhase.specApproval), enabled: ticketPhase.specApproval.enabled },
      plan:           { ...canonicalDocumentAgentStepOf(ticketPhase.plan), howThePlanIsMade: ticketPhase.plan.howThePlanIsMade },
      planApproval:   { ...canonicalApprovalStepOf(ticketPhase.planApproval), enabled: ticketPhase.planApproval.enabled },
      ticket:         canonicalDocumentAgentStepOf(ticketPhase.ticket),
      ticketApproval: { ...canonicalApprovalStepOf(ticketPhase.ticketApproval), enabled: ticketPhase.ticketApproval.enabled },
    },
    buildPhase: {
      builder:    { ...canonicalAgentStepOf(buildPhase.builder), boundTurns: buildPhase.builder.boundTurns },
      buildGates: canonicalSwitchableGateStepOf(buildPhase.buildGates),
    },
    reviewPhase: {
      enabled:     reviewPhase.enabled,
      reviewGates: canonicalSwitchableGateStepOf(reviewPhase.reviewGates),
      reviewer:    canonicalReviewerStepOf(reviewPhase.reviewer),
      reReview:    { ...canonicalReviewerStepOf(reviewPhase.reReview), thresholdLines: reviewPhase.reReview.thresholdLines },
    },
    mergePhase: {
      codeApprover: mergePhase.codeApprover,
      codeApproval: {
        ...canonicalApprovalStepOf(mergePhase.codeApproval),
        askedAgainAfterMergeThresholdLines: mergePhase.codeApproval.askedAgainAfterMergeThresholdLines,
      },
      airlockMerge: {
        ...canonicalGateStepOf(mergePhase.airlockMerge),
        runMergeGates:                       mergePhase.airlockMerge.runMergeGates,
        reReviewAfterConflictThresholdLines: mergePhase.airlockMerge.reReviewAfterConflictThresholdLines,
      },
    },
    hookPoints:   HOOK_POINT_NAMES.map((hookPoint) => definition.hookPoints[hookPoint].map(canonicalHookOf)),
    gates:        definition.gates.map((gate) => ({ gateId: gate.gateId, ...canonicalGateOf(gate) })),
    prepareSteps: definition.prepareSteps.map((step) => ({
      prepareStepId: step.prepareStepId,
      name:          step.name,
      folder:        step.folder,
      command:       step.command,
      network:       networkDomainsOf(step.network),
      reaches:       step.network.kind === 'reaches',
    })),
    ticketArtifactStorage: { adapterId: definition.ticketArtifactStorage.adapterId },
  });
}

/** Whether two definitions hold the same pipeline: what tells a draft that still differs from its base from one that does not. */
function definitionsAreEqual(first: Readonly<PipelineDefinition>, second: Readonly<PipelineDefinition>): boolean {
  return canonicalDefinitionOf(first) === canonicalDefinitionOf(second);
}

/** The next identifier of a counter and the counters after issuing it; the number issued is never given again. */
function nextIdentifierOf<Counter extends keyof IssuedIdentifiers>(
  identifiersIssued: Readonly<IssuedIdentifiers>,
  counter: Counter,
): { identifier: IdentifierOfCounter[Counter]; identifiersIssued: IssuedIdentifiers } {
  const issuedNumber = identifiersIssued[counter] + 1;
  return {
    identifier:        `${IDENTIFIER_PREFIX_OF_COUNTER[counter]}${issuedNumber}` as IdentifierOfCounter[Counter],
    identifiersIssued: { ...identifiersIssued, [counter]: issuedNumber },
  };
}

/** How an identifier of a counter is written, such as `gate-<number>`, for a sentence that names the form. */
function identifierFormOf(counter: keyof IssuedIdentifiers): string {
  return `${IDENTIFIER_PREFIX_OF_COUNTER[counter]}<number>`;
}

/** The number of an identifier forge issued, null for a text that is not of its counter's form. */
function numberOfIdentifier(identifier: string, counter: keyof IssuedIdentifiers): number | null {
  const prefix = IDENTIFIER_PREFIX_OF_COUNTER[counter];
  if (!identifier.startsWith(prefix)) return null;
  const digits = identifier.slice(prefix.length);
  return /^[1-9][0-9]*$/.test(digits) ? Number(digits) : null;
}

export const PipelineDefinitionUtil = Object.freeze({
  defaultDefinitionOf,
  definitionsAreEqual,
  gateRunStampOf,
  gateStepOfPhase,
  gateStepRunsItsGates,
  gatesOfPhase,
  gatesRunInPhaseOf,
  identifierFormOf,
  newHookFieldsOf,
  nextIdentifierOf,
  numberOfIdentifier,
  phaseHashOf,
  placedHookAtAHookPointOf,
  placedHookOf,
  placedHooksOf,
  redResumesAllowedOf,
});
