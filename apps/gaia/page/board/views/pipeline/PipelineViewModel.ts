/**
 * The Pipeline view's model, pure: which screen the facts and the route pick, the setup steps in order with their words, and each step's
 * route (`pipeline/setup/<step>`). The facts decide first.
 */
import { PAGE_CONTRACT_VERSIONS }    from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument } from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }        from '../../../@types/board/BoardDocument.ts';
import type {
  BoardAppliedPipelineDocument,
  BoardPipelineFlowDocument,
  BoardPipelineSetupDocument,
  BoardSetupRecordDocument
} from '../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardAgentProgramRefusalCause,
  BoardFlowStage,
  BoardSetupMode,
  BoardSetupStep
} from '../../../@types/board/BoardVocabulary.ts';
import type { StepperStatus } from '../../../lib/design-system/DesignSystemInterface.ts';

import type { BoardRoute }          from '../../../shared/BoardRouter.ts';
import { SETUP_STEPS }              from '../../../shared/constants/SetupSteps.ts';
import { AgentChoiceModel }         from './agent/AgentChoiceModel.ts';
import { MinimalPipelineNoteModel } from './live/MinimalPipelineNoteModel.ts';
import { ViewModeModel }            from './view/ViewModeModel.ts';

/** The setup steps in their order. */
export const PIPELINE_SETUP_STEPS = SETUP_STEPS;

export const SETUP_STEP_LABELS: Readonly<Record<BoardSetupStep, string>> = {
  billing:      'Billing',
  research:     'Research',
  constitution: 'Constitution',
  pipeline:     'Pipeline design',
  apply:        'Apply',
};

/** The steps' names as the setup's frame shows them: the step indicator, the welcome and the footer's primary. */
export const SETUP_STEP_NAMES: Readonly<Record<BoardSetupStep, string>> = {
  billing:      'Billing',
  research:     'Research',
  constitution: 'Constitution',
  pipeline:     'Pipeline',
  apply:        'Apply',
};

/** The agent's choice before a record exists, which starts the setup; no step of the record's own. */
const AGENT_CHOICE_LABEL = 'Agent';

/** What each setup step decides, in one line, as the welcome lists the steps. */
export const SETUP_STEP_SUMMARIES: Readonly<Record<BoardSetupStep, string>> = {
  billing:      'The coding agent every job runs, and how its work is paid for.',
  research:     'The agent reads the repository: stack, conventions, scripts. It runs nothing.',
  constitution: 'The rules every agent reads before it touches the code.',
  pipeline:     'Ticket, build, review, merge: who does each, and its gates.',
  apply:        'Read the whole pipeline once more and switch it on.',
};

const SETUP_ITEM_PREFIX = 'setup/';

const CONSTITUTION_EDIT_ITEM = 'edit/constitution';

/** Edit mode: the draft, or a copy of the applied version until the first change opens one. */
const EDIT_ITEM = 'edit';

const EDIT_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: EDIT_ITEM });

/** The forge's settings after setup: its agent, its program and its tools. */
const FORGE_SETTINGS_ITEM = 'settings';

const FORGE_SETTINGS_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: FORGE_SETTINGS_ITEM });

/** The bare `#pipeline` of a forge with no record and no readable pipeline: the setup landing, the welcome. */
const SETUP_LANDING_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: null });

/** The agent step before a record exists: the page holds the choice, and its Continue starts the setup with it. */
const SETUP_START_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: `${SETUP_ITEM_PREFIX}agent` });

/** The facts the Pipeline view reads; its screens read the pipeline's, the jobs, the tickets in flight, the board's limit and its stamp slices. */
export type PipelineViewFacts = Pick<BoardDocument, 'project' | 'jobs' | 'endedJobs' | 'pipeline' | 'page' | 'concurrency' | 'limits' | 'agent'>;

/** The Focus layout's title row: the page title and the sentence under it. */
export interface FlowPageWords {
  readonly title: string;
  readonly lead:  string;
}

export type UnreadablePipeline =
  | { readonly readingVerdict: 'older' }
  | { readonly readingVerdict: 'malformed'; readonly reason: string };

/** Where a job forge did not launch is fixed, and the words of the control that leads there. */
export interface NotLaunchedFix {
  readonly label: string;
  readonly route: BoardRoute;
}

export type PipelineScreen =
  | { readonly screen: 'setup-landing'; readonly unreadable: UnreadablePipeline | null }
  | { readonly screen: 'setup-start'; readonly unreadable: UnreadablePipeline | null }
  /** The agent's choice on an open record, which stands behind Billing and is no step of its own. */
  | { readonly screen: 'setup-agent' }
  | { readonly screen: 'setup-resume' }
  | { readonly screen: 'setup-step'; readonly step: BoardSetupStep }
  | { readonly screen: 'constitution-edit' }
  | { readonly screen: 'forge-settings' }
  /** View mode: the applied version of the pipeline record, or the earlier version the route names. */
  | { readonly screen: 'view'; readonly earlierVersionNumber: number | null }
  /** Edit mode over the applied version of the pipeline record. */
  | { readonly screen: 'edit' }
  | { readonly screen: 'flow'; readonly stage: 'live' | 'editing' };

/** "Step 2 of 6": the step's place in the steps the record walks, and how many there are. */
function stepPositionTextOf(step: BoardSetupStep): string {
  return `Step ${PIPELINE_SETUP_STEPS.indexOf(step) + 1} of ${PIPELINE_SETUP_STEPS.length}`;
}

/** The step the route names, while the record has reached it: the current step, or one it walks that is not `not-started`. */
function routedStepOf(item: string | null, record: BoardSetupRecordDocument): BoardSetupStep | null {
  if (item?.startsWith(SETUP_ITEM_PREFIX) !== true) return null;
  const step = PIPELINE_SETUP_STEPS.find((candidate) => candidate === item.slice(SETUP_ITEM_PREFIX.length));
  if (step === undefined) return null;
  const state = record.stepStates[step] ?? 'not-started';
  return step === record.currentStep || state !== 'not-started' ? step : null;
}

function unreadablePipelineOf(applied: BoardAppliedPipelineDocument): UnreadablePipeline | null {
  if (applied.readingVerdict === 'older') return { readingVerdict: 'older' };
  if (applied.readingVerdict === 'malformed') return { readingVerdict: 'malformed', reason: applied.reason };
  return null;
}

function screenOf(facts: Pick<BoardDocument, 'pipeline'>, route: BoardRoute): PipelineScreen {
  const record = facts.pipeline.setup?.record ?? null;
  const { item } = route;
  if (record !== null && record.mode === 'setup') {
    if (item === SETUP_START_ROUTE.item) return { screen: 'setup-agent' };
    const step = routedStepOf(item, record);
    return step === null ? { screen: 'setup-resume' } : { screen: 'setup-step', step };
  }
  if (item === FORGE_SETTINGS_ITEM) return { screen: 'forge-settings' };
  if (record !== null) return item === CONSTITUTION_EDIT_ITEM ? { screen: 'constitution-edit' } : { screen: 'flow', stage: 'editing' };
  const { appliedVersion, draft } = facts.pipeline.record;
  // A setup's draft is applied only by its Apply, so edit mode does not open over it.
  const draftIsASetups = draft.readingVerdict === 'readable' && draft.draft.purpose === 'setup';
  // `edit/<place>` is edit mode reached back from a board document's editor, with that panel or dialog open.
  const editIsRouted = item === EDIT_ITEM || item?.startsWith(`${EDIT_ITEM}/`) === true;
  if (appliedVersion.readingVerdict === 'readable' && editIsRouted && !draftIsASetups) return { screen: 'edit' };
  if (appliedVersion.readingVerdict === 'readable') return { screen: 'view', earlierVersionNumber: ViewModeModel.earlierVersionNumberOf(item) };
  if (appliedVersion.readingVerdict === 'absent' && facts.pipeline.applied.readingVerdict === 'readable') return { screen: 'flow', stage: 'live' };
  // An applied version that cannot be read is set up again, as an unreadable pipeline file is.
  const unreadable = appliedVersion.readingVerdict === 'absent' ? unreadablePipelineOf(facts.pipeline.applied) : appliedVersion;
  return item === SETUP_START_ROUTE.item ? { screen: 'setup-start', unreadable } : { screen: 'setup-landing', unreadable };
}

/** The record's current step is current, a done step done and a `needs-recheck` step recheck; with no record, Agent is current. */
function setupStepStatusOf(record: BoardSetupRecordDocument | null, step: BoardSetupStep): StepperStatus {
  if (record === null) return step === PIPELINE_SETUP_STEPS[0] ? 'current' : 'upcoming';
  if (step === record.currentStep) return 'current';
  switch (record.stepStates[step]) {
    case 'done':
      return 'done';
    case 'needs-recheck':
      return 'recheck';
    default:
      return 'upcoming';
  }
}

/** A reopened step's way back to where the setup stands: "Back to research". */
function backToCurrentStepLabelOf(record: BoardSetupRecordDocument): string {
  return `Back to ${SETUP_STEP_LABELS[record.currentStep].toLowerCase()}`;
}

function setupStepRouteOf(step: BoardSetupStep): BoardRoute {
  return { tab: 'pipeline', item: `${SETUP_ITEM_PREFIX}${step}` };
}

/** An Apply that commits or waits to commit: the setup's steps then neither move nor open. */
function setupApplyIsUnderWay(setup: Pick<BoardPipelineSetupDocument, 'applyState'>): boolean {
  return setup.applyState !== null && setup.applyState.state !== 'refused';
}

/** A move of the setup's walk: `continue` finishes the current step, `open` shows a step already reached, as "Back" and a step's link do. */
function setupStepMoveCommandOf(setupId: string, step: BoardSetupStep, move: 'continue' | 'open'): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-step', setupId, step, move,
  };
}

/**
 * Where the forge's agent is chosen: the setup's agent step while a first setup is open, the setup landing, the agent step that starts a
 * setup, while the forge has neither a record nor a readable pipeline, since forge keeps no agent outside both, else the forge's settings.
 */
function agentChoiceRouteOf(facts: Pick<BoardDocument, 'pipeline'>): BoardRoute {
  const record = facts.pipeline.setup?.record ?? null;
  if (record?.mode === 'setup') return SETUP_START_ROUTE;
  if (record === null && isInSetup(facts)) return SETUP_LANDING_ROUTE;
  return FORGE_SETTINGS_ROUTE;
}

/** The board is in setup while its pipeline is anything but readable; its view is then the onboarding alone. */
function isInSetup(facts: Pick<BoardDocument, 'pipeline'>): boolean {
  return facts.pipeline.applied.readingVerdict !== 'readable';
}

/** The refusal cause of a job not launched only because no agent is chosen yet, which the setup's agent step chooses. */
const NO_AGENT_CHOSEN_CAUSE: BoardAgentProgramRefusalCause = 'no-agent-chosen';

/** Whether a job, or a notice's cause, waits only for an agent to be chosen: while the board is in setup, the onboarding on screen says it. */
function isNotLaunchedForWantOfAnAgent(cause: unknown): boolean {
  return cause === NO_AGENT_CHOSEN_CAUSE;
}

/**
 * The way to fix a job forge did not launch, with its control's words: a billing its vendor does not offer is chosen again at the billing
 * step while a first setup is open, else in the forge's settings, which show the billing while it is not a way the agent bills; any other
 * cause is the agent's program, where the agent is chosen.
 */
function notLaunchedFixOf(facts: Pick<BoardDocument, 'pipeline' | 'agent'>, cause: BoardAgentProgramRefusalCause): NotLaunchedFix {
  const route = agentChoiceRouteOf(facts);
  if (cause === 'billing-not-offered') {
    return { label: 'Choose how the agent bills', route: facts.pipeline.setup?.record.mode === 'setup' ? setupStepRouteOf('billing') : route };
  }
  if (route === SETUP_LANDING_ROUTE) return { label: 'Set up the pipeline', route };
  const displayName = AgentChoiceModel.displayNameOf(facts.agent, AgentChoiceModel.chosenVendorOf(facts.agent, facts.agent.choice));
  return { label: `Choose the ${displayName} program…`, route };
}

/** Where the constitution is edited: its setup step in a first setup, else `pipeline/edit/constitution` (an update, advise or a live board). */
function constitutionRouteOf(mode: BoardSetupMode | null): BoardRoute {
  if (mode === 'setup') return setupStepRouteOf('constitution');
  return { tab: 'pipeline', item: CONSTITUTION_EDIT_ITEM };
}

function screenTitleOf(screen: PipelineScreen): string {
  switch (screen.screen) {
    case 'setup-landing':
      return 'Set up the pipeline';
    case 'setup-start':
    case 'setup-agent':
      return AGENT_CHOICE_LABEL;
    case 'setup-resume':
      return 'Resume setup';
    case 'setup-step':
      return SETUP_STEP_LABELS[screen.step];
    case 'constitution-edit':
      return 'Constitution';
    case 'forge-settings':
      return 'Forge settings';
    case 'view':
      return 'Pipeline';
    case 'edit':
      return 'Editing the pipeline';
    case 'flow':
      return screen.stage === 'live' ? 'Pipeline' : 'Editing the pipeline';
  }
}

/** "Version 2 is live." while an Apply stored a version; nothing before one did. */
function liveVersionTextOf(appliedRevision: number | null): string {
  return appliedRevision === null ? '' : `Version ${appliedRevision} is live. `;
}

/**
 * The title row of a stage that draws the flow, worded as its board: the proposal designs, the live flow shows the tickets on its steps,
 * and an edit updates, the smallest pipeline saying what it lacks.
 */
function flowPageWordsOf(
  stage: BoardFlowStage,
  flow: Pick<BoardPipelineFlowDocument, 'nodes' | 'gateRows'> | null,
  appliedRevision: number | null
): FlowPageWords {
  if (stage === 'proposal') {
    return { title: 'Design your pipeline', lead: 'Every ticket goes through four phases. Open a phase to see who does what, and change it.' };
  }
  if (stage === 'live') {
    return { title: 'Your pipeline', lead: `${liveVersionTextOf(appliedRevision)}Each step shows the tickets at it now. Click a ticket to open it.` };
  }
  if (flow !== null && MinimalPipelineNoteModel.noteIsShownFor(flow)) {
    const gateCount = flow.gateRows.build.length + flow.gateRows.review.length + flow.gateRows.merge.length;
    const lacks = gateCount === 0 ? 'no gates and no review' : 'no review';
    return { title: 'Update your pipeline', lead: `A minimal pipeline: ${lacks}. Each phase shows where a step can go.` };
  }
  const runsOn = appliedRevision === null ? 'the applied pipeline' : `version ${appliedRevision}`;
  return { title: 'Update your pipeline', lead: `Changes show on the steps and gates. The board runs on ${runsOn} until you apply.` };
}

/** The landing's banner for a pipeline that cannot be read: its reason, and that setting up replaces it. */
function unreadableTextOf(unreadable: UnreadablePipeline): string {
  const reason = unreadable.readingVerdict === 'older' ? 'it is in an older format' : unreadable.reason;
  return `The pipeline cannot be read: ${reason}. A new setup replaces it when it is applied.`;
}

/** View mode or the live flow under a `#pipeline/setup/<step>` route: the setup was applied, so the route goes back to `#pipeline`. */
function setupRouteIsLeftOf(screen: PipelineScreen, route: BoardRoute): boolean {
  const showsTheAppliedPipeline = screen.screen === 'view' || (screen.screen === 'flow' && screen.stage === 'live');
  return showsTheAppliedPipeline && route.item?.startsWith(SETUP_ITEM_PREFIX) === true;
}

const LIVE_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: null });

export const PipelineViewModel = Object.freeze({
  liveRoute:          LIVE_ROUTE,
  editRoute:          EDIT_ROUTE,
  setupRouteIsLeftOf,
  screenOf,
  stepPositionTextOf,
  setupStepStatusOf,
  setupStepRouteOf,
  setupStepMoveCommandOf,
  setupApplyIsUnderWay,
  backToCurrentStepLabelOf,
  constitutionRouteOf,
  agentChoiceRouteOf,
  notLaunchedFixOf,
  isInSetup,
  isNotLaunchedForWantOfAnAgent,
  forgeSettingsRoute: FORGE_SETTINGS_ROUTE,
  setupLandingRoute:  SETUP_LANDING_ROUTE,
  setupStartRoute:    SETUP_START_ROUTE,
  flowPageWordsOf,
  screenTitleOf,
  unreadableTextOf,
});
