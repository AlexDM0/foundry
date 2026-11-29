/**
 * The Pipeline view's model, pure: which screen the facts and the route pick, the setup steps in order with their words, and each step's
 * route (`pipeline/setup/<step>`). The facts decide first; in levels mode, monorepo mode or beside a proto-track, a route leads with its
 * level (`PipelineLevelModel`).
 */
import type { BoardDocument } from '../../../@types/board/BoardDocument.ts';
import type {
  BoardAppliedPipelineDocument,
  BoardPipelineEntityDocument,
  BoardPipelineFlowDocument,
  BoardSetupRecordDocument
} from '../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardAgentProgramRefusalCause,
  BoardFlowStage,
  BoardSetupMode,
  BoardSetupStep
} from '../../../@types/board/BoardVocabulary.ts';
import type { StepperStatus } from '../../../lib/design-system/DesignSystemInterface.ts';

import type { BoardRoute }                                     from '../../../shared/BoardRouter.ts';
import { AgentChoiceModel }                                    from './agent/AgentChoiceModel.ts';
import { FORGE_LEVEL, PipelineLevelModel, type PipelineLevel } from './entities/PipelineLevelModel.ts';
import { MinimalPipelineNoteModel }                            from './live/MinimalPipelineNoteModel.ts';

/** The setup steps in their order; single mode leaves out `entities` (`setupStepsOf`). */
export const PIPELINE_SETUP_STEPS: readonly BoardSetupStep[] = ['agent', 'billing', 'research', 'entities', 'constitution', 'design', 'apply'];

export const SETUP_STEP_LABELS: Readonly<Record<BoardSetupStep, string>> = {
  agent:        'Agent',
  billing:      'Billing',
  research:     'Research',
  entities:     'Entities',
  constitution: 'Constitution',
  design:       'Pipeline design',
  apply:        'Apply',
};

/** What each setup step decides, in one line, as the welcome lists the steps. */
export const SETUP_STEP_SUMMARIES: Readonly<Record<BoardSetupStep, string>> = {
  agent:        'The coding agent every job runs.',
  billing:      'How that agent\'s work is paid for.',
  research:     'The agent reads the repository: stack, conventions, scripts. It runs nothing.',
  entities:     'The codebases of the monorepo, each with a pipeline of its own.',
  constitution: 'The rules every agent reads before it touches the code.',
  design:       'Ticket, build, review, merge: who does each, and its gates.',
  apply:        'Read the whole pipeline once more and switch it on.',
};

const SETUP_ITEM_PREFIX = 'setup/';

const CONSTITUTION_EDIT_ITEM = 'edit/constitution';

/** The forge's settings after setup: its agent, its program and its tools. */
const FORGE_SETTINGS_ITEM = 'settings';

const FORGE_SETTINGS_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: FORGE_SETTINGS_ITEM });

/** The bare `#pipeline` of a forge with no record and no readable pipeline: the setup landing, the welcome. */
const SETUP_LANDING_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: null });

/** The agent step before a record exists: the page holds the choice, and its Continue starts the setup with it. */
const SETUP_START_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: `${SETUP_ITEM_PREFIX}${'agent' satisfies BoardSetupStep}` });

/** The facts the Pipeline view reads; its screens read the pipeline's, the jobs, the tickets in flight, the board's limit and its stamp slices. */
export type PipelineViewFacts = Pick<BoardDocument, 'project' | 'jobs' | 'pipeline' | 'page' | 'concurrency' | 'limits' | 'agent'>;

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
  | { readonly screen: 'setup-resume' }
  | { readonly screen: 'setup-step'; readonly step: BoardSetupStep }
  | { readonly screen: 'constitution-edit' }
  | { readonly screen: 'forge-settings' }
  | { readonly screen: 'flow'; readonly stage: 'live' | 'editing' };

/**
 * Monorepo mode is a fact, never a choice: the record holds entities in its own keys or its draft, or walks the `entities` step. A record
 * whose `entities` step is done while it holds no entity declined monorepo mode there, and is in single mode.
 */
function setupHasEntities(record: BoardSetupRecordDocument | null): boolean {
  if (record === null) return false;
  if (record.entities !== null || (record.draft !== null && record.draft.entities !== null)) return true;
  const entitiesState = record.stepStates.entities;
  if (entitiesState === null) return false;
  return entitiesState !== 'done' || record.currentStep === 'entities';
}

/** The entities a monorepo screen shows: the draft's while a record holds a draft, else the stored pipeline's; none in single mode. */
function entitiesShownOf(facts: Pick<BoardDocument, 'pipeline'>): Readonly<Record<string, BoardPipelineEntityDocument>> {
  const draft = facts.pipeline.setup?.record.draft ?? null;
  if (draft !== null) return draft.entities ?? {};
  const { applied } = facts.pipeline;
  return applied.readingVerdict === 'readable' ? applied.pipeline.entities ?? {} : {};
}

/** Monorepo mode is a fact, never a choice: the setup record has entities, or the stored pipeline holds them. */
function monorepoModeOf(facts: Pick<BoardDocument, 'pipeline'>): boolean {
  if (setupHasEntities(facts.pipeline.setup?.record ?? null)) return true;
  const { applied } = facts.pipeline;
  return applied.readingVerdict === 'readable' && applied.pipeline.entities !== null;
}

/** The proto-tracks the screens show, by epic key: the applied pipeline's, and every one the open draft holds. */
function protoTrackKeysOf(facts: Pick<BoardDocument, 'pipeline'>): string[] {
  const { applied } = facts.pipeline;
  const appliedKeys = applied.readingVerdict === 'readable' ? applied.trackLevels.map((level) => level.epicKey) : [];
  const draftKeys = Object.keys(facts.pipeline.setup?.record.draft?.tracks ?? {});
  return [...new Set([...appliedKeys, ...draftKeys])].sort();
}

/** Levels mode is a fact, as monorepo mode is: the pipeline has entities, or some track runs gates of its own. */
function levelsModeOf(facts: Pick<BoardDocument, 'pipeline'>): boolean {
  return monorepoModeOf(facts) || protoTrackKeysOf(facts).length > 0;
}

/** The level a monorepo screen shows: the route's, else the forge; `null` in single mode, whatever the route names, and at a track. */
function levelShownOf(facts: Pick<BoardDocument, 'pipeline'>, route: BoardRoute): PipelineLevel | null {
  if (!monorepoModeOf(facts)) return null;
  const { level } = PipelineLevelModel.leveledItemOf(route.item);
  return level === null || level.kind === 'track' ? FORGE_LEVEL : level;
}

/** The proto-track whose level the route opens; `null` at the board, in monorepo mode, or for a key that names no proto-track. */
function trackLevelShownOf(facts: Pick<BoardDocument, 'pipeline'>, route: BoardRoute): string | null {
  if (monorepoModeOf(facts)) return null;
  const { level } = PipelineLevelModel.leveledItemOf(route.item);
  return level?.kind === 'track' && protoTrackKeysOf(facts).includes(level.key) ? level.key : null;
}

/** The steps the stepper shows, in order: single mode has no `entities` step. */
function setupStepsOf(record: BoardSetupRecordDocument | null): readonly BoardSetupStep[] {
  return setupHasEntities(record) ? PIPELINE_SETUP_STEPS : PIPELINE_SETUP_STEPS.filter((step) => step !== 'entities');
}

/** "Step 2 of 6": the step's place in the steps the record walks, and how many there are. */
function stepPositionTextOf(record: BoardSetupRecordDocument | null, step: BoardSetupStep): string {
  const steps = setupStepsOf(record);
  return `Step ${steps.indexOf(step) + 1} of ${steps.length}`;
}

/** The step the route names, while the record has reached it: the current step, or one it walks that is not `not-started`. */
function routedStepOf(item: string | null, record: BoardSetupRecordDocument): BoardSetupStep | null {
  if (item?.startsWith(SETUP_ITEM_PREFIX) !== true) return null;
  const step = setupStepsOf(record).find((candidate) => candidate === item.slice(SETUP_ITEM_PREFIX.length));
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
  const item = PipelineLevelModel.itemWithinLevelOf(route.item);
  if (record !== null && record.mode === 'setup') {
    const step = routedStepOf(item, record);
    return step === null ? { screen: 'setup-resume' } : { screen: 'setup-step', step };
  }
  if (item === FORGE_SETTINGS_ITEM) return { screen: 'forge-settings' };
  if (record !== null) return item === CONSTITUTION_EDIT_ITEM ? { screen: 'constitution-edit' } : { screen: 'flow', stage: 'editing' };
  if (facts.pipeline.applied.readingVerdict === 'readable') return { screen: 'flow', stage: 'live' };
  const unreadable = unreadablePipelineOf(facts.pipeline.applied);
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

/** A step's route, at the level given in monorepo mode. */
function setupStepRouteOf(step: BoardSetupStep, level: PipelineLevel | null = null): BoardRoute {
  const item = `${SETUP_ITEM_PREFIX}${step}`;
  return level === null ? { tab: 'pipeline', item } : PipelineLevelModel.routeAtLevel(level, item);
}

/**
 * Where the forge's agent is chosen: the setup's agent step while a first setup is open, the setup landing, the agent step that starts a
 * setup, while the forge has neither a record nor a readable pipeline, since forge keeps no agent outside both, else the forge's settings.
 */
function agentChoiceRouteOf(facts: Pick<BoardDocument, 'pipeline'>): BoardRoute {
  const record = facts.pipeline.setup?.record ?? null;
  if (record?.mode === 'setup') return setupStepRouteOf('agent');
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
function constitutionRouteOf(mode: BoardSetupMode | null, level: PipelineLevel | null = null): BoardRoute {
  if (mode === 'setup') return setupStepRouteOf('constitution', level);
  if (level !== null) return PipelineLevelModel.routeAtLevel(level, CONSTITUTION_EDIT_ITEM);
  return { tab: 'pipeline', item: CONSTITUTION_EDIT_ITEM };
}

function screenTitleOf(screen: PipelineScreen): string {
  switch (screen.screen) {
    case 'setup-landing':
      return 'Set up the pipeline';
    case 'setup-start':
      return SETUP_STEP_LABELS.agent;
    case 'setup-resume':
      return 'Resume setup';
    case 'setup-step':
      return SETUP_STEP_LABELS[screen.step];
    case 'constitution-edit':
      return 'Constitution';
    case 'forge-settings':
      return 'Forge settings';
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

/** The landing's banner for a `pipeline.json` that cannot be read: its reason, and that setting up replaces the file. */
function unreadableTextOf(unreadable: UnreadablePipeline): string {
  const reason = unreadable.readingVerdict === 'older' ? 'it is in an older format' : unreadable.reason;
  return `pipeline.json cannot be read: ${reason}. A new setup replaces the file when it is applied.`;
}

/** The live flow under a `#pipeline/setup/<step>` route: the setup was applied, so the route goes back to `#pipeline`. */
function setupRouteIsLeftOf(screen: PipelineScreen, route: BoardRoute): boolean {
  return screen.screen === 'flow' && screen.stage === 'live' && PipelineLevelModel.itemWithinLevelOf(route.item)?.startsWith(SETUP_ITEM_PREFIX) === true;
}

const LIVE_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: null });

/** Where a left setup route goes: the live flow at the route's level, or `#pipeline` on a single-mode route. */
function liveRouteOf(route: BoardRoute): BoardRoute {
  const { level } = PipelineLevelModel.leveledItemOf(route.item);
  return level === null ? LIVE_ROUTE : PipelineLevelModel.routeAtLevel(level, null);
}

export const PipelineViewModel = Object.freeze({
  liveRoute:          LIVE_ROUTE,
  liveRouteOf,
  setupRouteIsLeftOf,
  screenOf,
  setupHasEntities,
  entitiesShownOf,
  monorepoModeOf,
  protoTrackKeysOf,
  levelsModeOf,
  levelShownOf,
  trackLevelShownOf,
  setupStepsOf,
  stepPositionTextOf,
  setupStepStatusOf,
  setupStepRouteOf,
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
