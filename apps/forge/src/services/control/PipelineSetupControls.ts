/**
 * User's kinds of the pipeline setup record. A body is untrusted JSON, so each applier refuses `malformed-setup-command` before the Board is touched.
 * A start with its agent and billing and the billing step's Continue launch the record's pipeline agent, and each move that changes the record
 * messages it in the same hold. The update and advise records and the setup record's own draft are retired, and their kinds refused.
 */
import type { PipelineApplyChanged, PipelineSetupChanged, PipelineSetupStartedOver } from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { PipelineAgent, PipelineBilling }                                       from '../../domain/tracker-model/@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine }                                           from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type {
  BillingKeyReadingOf,
  MainConstitution,
  PipelineSetupStep,
  SetupAgentNotFound,
  SetupQuestionReply
} from '../../domain/tracker-model/@types/PipelineSetup.ts';
import { BoardRefusal }                                                    from '../../domain/tracker-model/BoardRefusal.ts';
import { PIPELINE_SETUP_STEPS }                                            from '../../domain/tracker-model/constants/PipelineSetupVocabulary.ts';
import { GitProcess }                                                      from '../../lib/git/GitProcess.ts';
import { commitCountAheadOf }                                              from '../../lib/git/MergeTree.ts';
import { JsonRecordUtil }                                                  from '../../lib/json-record/JsonRecordUtil.ts';
import type { ControlCommandKind, ControlCommandOf as CommandOf }          from '../../shared/@types/ControlCommand.ts';
import type { ControlContext, SetupMessage }                               from '../../shared/@types/ControlContext.ts';
import { OperationRefusal }                                                from '../../shared/OperationRefusal.ts';
import { mainLineOf }                                                      from '../lifecycle/MergeTargets.ts';
import type { BoardTransaction }                                           from '../tracker/BoardTransaction.ts';
import { boardDocumentsOnTheMainLineOf }                                   from './BoardDocumentsOnTheMainLine.ts';
import { commandChannelOf, draftUpdateProblemOf, requireReadablePipeline } from './SettingControls.ts';
import { agentTakesAMessage, messagedToTheSetupAgent }                     from './SetupAgentMessages.ts';

interface SentCommand {
  kind: ControlCommandKind;
}

const BILLING_KEYS = ['mode', 'maxBudgetUsd'];

const OPTION_LETTERS_PATTERN = /^[a-z]+$/u;

export function refuseMalformedSetupCommand(commandKind: ControlCommandKind, field: string): never {
  throw new OperationRefusal('refused', { kind: 'malformed-setup-command', commandKind, field });
}

function fieldOf(command: SentCommand, field: string): unknown {
  return Object.hasOwn(command, field) ? (command as unknown as Record<string, unknown>)[field] : undefined;
}

export function textFieldOf(command: SentCommand, field: string): string {
  const value = fieldOf(command, field);
  if (typeof value !== 'string' || value.trim() === '') refuseMalformedSetupCommand(command.kind, field);
  return value;
}

/** Every billing's key reads as set where the caller reads none, so a hold never names a key nobody read. */
const NO_BILLING_KEY_READ: BillingKeyReadingOf = () => null;

const SETUP_STEP_MOVES = ['continue', 'open'] as const;

function revisionFieldOf(command: SentCommand, field: string): number {
  const value = fieldOf(command, field);
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) refuseMalformedSetupCommand(command.kind, field);
  return value;
}

function valueIsATextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/** Only a mode and a budget, as `pipeline.json` stores them; a cap that is no positive number is the Board's `billing-cap-not-positive`. */
export function billingFieldOf(command: SentCommand): PipelineBilling {
  const value = fieldOf(command, 'billing');
  if (!JsonRecordUtil.valueIsAPlainObject(value) || Object.keys(value).some((key) => !BILLING_KEYS.includes(key))) refuseMalformedSetupCommand(command.kind, 'billing');
  const { mode, maxBudgetUsd } = value;
  if (mode === 'subscription' && maxBudgetUsd === undefined) return { mode };
  if (mode !== 'api') refuseMalformedSetupCommand(command.kind, 'billing');
  if (maxBudgetUsd === undefined) return { mode };
  if (typeof maxBudgetUsd !== 'number' || !Number.isFinite(maxBudgetUsd)) refuseMalformedSetupCommand(command.kind, 'billing');
  return { mode, maxBudgetUsd };
}

const AGENT_KEYS = ['vendor', 'program'];

/** A vendor and its program, `{follows: "machine"}` or `{pinned: <path>}`; whether the program runs was checked before the hold. */
export function agentFieldOf(command: SentCommand): PipelineAgent {
  const value = fieldOf(command, 'agent');
  if (!JsonRecordUtil.valueIsAPlainObject(value) || Object.keys(value).some((key) => !AGENT_KEYS.includes(key))) refuseMalformedSetupCommand(command.kind, 'agent');
  const { vendor, program } = value;
  if (typeof vendor !== 'string' || vendor.trim() === '' || !JsonRecordUtil.valueIsAPlainObject(program)) refuseMalformedSetupCommand(command.kind, 'agent');
  const { follows, pinned } = program;
  if (Object.keys(program).length === 1 && follows === 'machine') return { vendor, program: { follows } };
  if (Object.keys(program).length !== 1 || typeof pinned !== 'string' || pinned.trim() === '') refuseMalformedSetupCommand(command.kind, 'agent');
  return { vendor, program: { pinned } };
}

function stepFieldOf(command: SentCommand): PipelineSetupStep {
  const value = fieldOf(command, 'step');
  const step  = PIPELINE_SETUP_STEPS.find((candidate) => candidate === value);
  if (step === undefined) refuseMalformedSetupCommand(command.kind, 'step');
  return step;
}

/** A decision's answer form: letters, `a` or `ac` per entry, or free text. */
function replyFieldOf(command: SentCommand): SetupQuestionReply {
  const answer = fieldOf(command, 'answer');
  if (!JsonRecordUtil.valueIsAPlainObject(answer)) refuseMalformedSetupCommand(command.kind, 'answer');
  const { form, text, choices } = answer;
  if (form === 'text' && typeof text === 'string') return { text };
  if (form !== 'letters' || !valueIsATextList(choices) || !choices.every((choice) => OPTION_LETTERS_PATTERN.test(choice))) refuseMalformedSetupCommand(command.kind, 'answer');
  return { letters: choices.flatMap((choice) => [...choice]) };
}

/**
 * The record's pipeline agent hears User's move in the same hold, so the next turn starts from it: a live one gets the message, and one a
 * stop closed opens again with its conversation. A record with no agent, an agent whose input is closing, or one that ended otherwise gets
 * no message: the record is what a later agent starts from.
 */
function messagedToTheAgent(changed: PipelineSetupChanged, change: BoardTransaction, context: ControlContext, message: SetupMessage): PipelineSetupChanged {
  return messagedToTheSetupAgent(changed, change.board, context.setupMessageWordingOf(message), change.at);
}

/** A new pipeline agent for the record: launched by User's command alone, never by the lifecycle. */
function startedAgentOf(changed: PipelineSetupChanged, change: BoardTransaction): PipelineSetupChanged {
  const launched = change.board.startPipelineAgent(change.at);
  const attached = change.board.attachSetupAgent(changed.setup.setupId, launched.job.id, null);
  return { setup: attached.setup, logged: [...changed.logged, ...launched.logged] };
}

/** Main's `forge/constitution.md`, `null` when main holds none; a read git cannot answer refuses, since a guess would hide a change on main. */
function mainConstitutionOf(change: BoardTransaction, context: ControlContext): MainConstitution | null {
  const reading = context.mainConstitutionOf(change.workspace.rootDirectory);
  if (reading.verdict === 'unreadable') throw new OperationRefusal('unrepaired', { kind: 'main-constitution-unreadable', problem: reading.problem });
  return reading.verdict === 'read' ? reading.constitution : null;
}

/** Where the check before the hold found no agent: why, as it stored it; absent where it found one or the start named one. */
function agentNotFoundFieldOf(command: SentCommand): SetupAgentNotFound | null {
  const value = fieldOf(command, 'agentNotFound');
  if (value === undefined) return null;
  if (!JsonRecordUtil.valueIsAPlainObject(value)) refuseMalformedSetupCommand(command.kind, 'agentNotFound');
  const { cause, programPath } = value;
  if (typeof cause !== 'string' || (programPath !== null && typeof programPath !== 'string')) refuseMalformedSetupCommand(command.kind, 'agentNotFound');
  return { cause, programPath };
}

/**
 * A setup starts with the agent sent or the one the check before the hold found, or with none and why; with an agent and a billing that hold
 * nothing its pipeline agent launches at once, else the record opens at Billing, whose Continue launches it. A stored record that cannot be
 * read, such as one of an older format, is started over first, as User's start over would.
 */
function startSetup(command: CommandOf<'pipeline-setup-start'>, change: BoardTransaction, context: ControlContext): PipelineSetupChanged {
  const agent = fieldOf(command, 'agent') === undefined ? null : agentFieldOf(command);
  const billing = fieldOf(command, 'billing') === undefined ? null : billingFieldOf(command);
  const replacesUnreadablePipeline = fieldOf(command, 'replacesUnreadablePipeline');
  if (typeof replacesUnreadablePipeline !== 'boolean') refuseMalformedSetupCommand(command.kind, 'replacesUnreadablePipeline');
  const discarded = change.board.discardUnreadableSetup(change.at);
  const discardLogged = discarded === null ? [] : withItsAgentsStopped(discarded, change).logged;
  const opened = change.board.openSetup({
    agent,
    agentNotFound:         agent === null ? agentNotFoundFieldOf(command) : null,
    billing,
    offeredBillingModesOf: context.offeredBillingModesOf,
    billingKeyReadingOf:   context.billingKeyReadingOf ?? NO_BILLING_KEY_READ,
    replacesUnreadablePipeline,
  }, change.at);
  const started = opened.setup.currentStep === 'billing' ? opened : startedAgentOf(opened, change);
  return { setup: started.setup, logged: [...discardLogged, ...started.logged] };
}

/** The update and advise records and the setup record's own draft are gone: edit mode changes an applied pipeline, and the draft is the one draft. */
function refuseARetiredKind(command: SentCommand): never {
  throw new OperationRefusal('refused', { kind: 'setup-mode-retired', commandKind: command.kind });
}

function setBilling(command: CommandOf<'pipeline-setup-billing'>, change: BoardTransaction, context: ControlContext): PipelineSetupChanged {
  return change.board.setSetupBilling(textFieldOf(command, 'setupId'), billingFieldOf(command), context.offeredBillingModesOf, change.at);
}

function setAgent(command: CommandOf<'pipeline-setup-agent'>, change: BoardTransaction, context: ControlContext): PipelineSetupChanged {
  return change.board.setSetupAgent(textFieldOf(command, 'setupId'), agentFieldOf(command), context.offeredBillingModesOf, change.at);
}

/** The billing step's Continue launches the record's pipeline agent, billed as the step chose, on the agent chosen behind it. */
function startedAgentAfterTheBillingStep(changed: PipelineSetupChanged, change: BoardTransaction, step: PipelineSetupStep): PipelineSetupChanged {
  return step === 'billing' && changed.setup.agentJobId === null ? startedAgentOf(changed, change) : changed;
}

/** Continue, refused while its step's hold stands; or a step already reached opened, as "Back" and a finished step's link open it. */
function moveStep(command: CommandOf<'pipeline-setup-step'>, change: BoardTransaction, context: ControlContext): PipelineSetupChanged {
  const setupId = textFieldOf(command, 'setupId');
  const step    = stepFieldOf(command);
  const move    = SETUP_STEP_MOVES.find((candidate) => candidate === fieldOf(command, 'move'));
  if (move === undefined) refuseMalformedSetupCommand(command.kind, 'move');
  if (move === 'open') return change.board.openSetupStep(setupId, step, change.at);
  const continued = change.board.continueSetupStep(setupId, step, context.billingKeyReadingOf ?? NO_BILLING_KEY_READ, change.at);
  const changed = startedAgentAfterTheBillingStep(continued, change, step);
  return messagedToTheAgent(changed, change, context, {
    kind: 'step-continued', setupId, step, currentStep: changed.setup.currentStep
  });
}

/**
 * The record's live agent is stopped in the same hold; Hephaestus removes the snapshot once no
 * pipeline agent runs. An unreadable record names no agent, so every pipeline agent on the board is stopped, none having a record to serve.
 */
function startOver(command: CommandOf<'pipeline-setup-start-over'>, change: BoardTransaction): PipelineSetupStartedOver {
  return withItsAgentsStopped(change.board.startOverSetup(textFieldOf(command, 'setupId'), change.at), change);
}

function withItsAgentsStopped(changed: PipelineSetupStartedOver, change: BoardTransaction): PipelineSetupStartedOver {
  const { setup } = changed;
  const agentJobIds = setup === null
    ? change.board.jobs().filter((job) => job.kind === 'pipeline-agent').map((job) => job.id)
    : [setup.agentJobId];
  const stopped = agentJobIds.flatMap((agentJobId) => {
    const agent = agentJobId === null ? undefined : change.board.jobById(agentJobId);
    return agent === undefined || agent.state === 'stopping' ? [] : change.board.requestJobStop(agent.id, 'stop', change.at).logged;
  });
  return stopped.length === 0 ? changed : { setup, logged: [...changed.logged, ...stopped] };
}

/** Every path whose content differs between the two commits, as git spells it; `null` when git cannot answer. */
function pathsChangedBetween(repositoryRoot: string, fromCommit: string, toCommit: string): string[] | null {
  const run = GitProcess.run(repositoryRoot, ['diff', '--name-only', '--no-renames', '-z', fromCommit, toCommit, '--']);
  if (!GitProcess.succeeded(run)) return null;
  return run.standardOutput.split('\0').filter((path) => path !== '');
}

interface MainLineMove {
  mainTip:            string;
  mainMovedByCommits: number;
  changedPaths:       string[];
}

/** Read-only: how far main moved past the snapshot. `null` when it did not move, or when git cannot tell, which moves nothing. */
function mainLineMoveOf(repositoryRoot: string, snapshotCommit: string | null): MainLineMove | null {
  if (snapshotCommit === null) return null;
  const mainTip = GitProcess.resolvedCommitOf(repositoryRoot, mainLineOf(repositoryRoot));
  if (mainTip === null || mainTip === snapshotCommit) return null;
  const mainMovedByCommits = commitCountAheadOf(repositoryRoot, snapshotCommit, mainTip);
  const changedPaths = pathsChangedBetween(repositoryRoot, snapshotCommit, mainTip);
  return mainMovedByCommits === null || changedPaths === null ? null : { mainTip, mainMovedByCommits, changedPaths };
}

/**
 * Opens the record's agent again. When main moved past the snapshot, the record takes main's tip as its snapshot commit, which Hephaestus checks
 * out before the agent's next launch. An agent that ended other than by a stop is replaced by a new one; a first setup with no billing is refused
 * `setup-resume-before-billing`, since no pipeline agent starts before the billing step chose one.
 */
function resumeSetup(command: CommandOf<'pipeline-setup-resume'>, change: BoardTransaction, context: ControlContext): PipelineSetupChanged {
  const setupId = textFieldOf(command, 'setupId');
  const setup   = change.board.requireResumableSetup(setupId);
  const move    = mainLineMoveOf(change.workspace.rootDirectory, setup.snapshotCommit);
  const resumed = move === null ? { setup, logged: [] } : change.board.resumeSetup(setupId, move.mainTip, move.changedPaths, change.at);
  const message: SetupMessage = {
    kind: 'setup-resumed', setupId, mainMovedByCommits: move?.mainMovedByCommits ?? 0, changedPaths: move?.changedPaths ?? []
  };
  return resumedAgentOf(resumed, change, context, message);
}

/** A record with no agent gets one; one that takes a message hears the resume; one that ended other than by a stop is replaced. */
function resumedAgentOf(resumed: PipelineSetupChanged, change: BoardTransaction, context: ControlContext, message: SetupMessage): PipelineSetupChanged {
  const { agentJobId } = resumed.setup;
  if (agentJobId === null) return startedAgentOf(resumed, change);
  if (agentTakesAMessage(change.board, agentJobId)) return messagedToTheAgent(resumed, change, context, message);
  // A live agent whose input is closing ends `closed`, and User's next move opens it again.
  if (change.board.jobById(agentJobId) !== undefined) return resumed;
  return startedAgentOf(resumed, change);
}

function answerQuestion(command: CommandOf<'pipeline-setup-answer'>, change: BoardTransaction, context: ControlContext): PipelineSetupChanged {
  const setupId    = textFieldOf(command, 'setupId');
  const questionId = textFieldOf(command, 'questionId');
  const reply      = replyFieldOf(command);
  const changed    = change.board.answerSetupQuestion(setupId, questionId, reply, change.at);
  return messagedToTheAgent(changed, change, context, {
    kind: 'question-answered', setupId, questionId, reply
  });
}

/** Hephaestus runs the queued check at its next pass; the agent hears which gates it runs. */
function requestCheck(command: CommandOf<'pipeline-check'>, change: BoardTransaction, context: ControlContext): PipelineSetupChanged {
  const setupId = textFieldOf(command, 'setupId');
  const changed = change.board.requestPipelineCheck(setupId, change.at);
  return messagedToTheAgent(changed, change, context, {
    kind: 'check-requested', setupId, draftRevision: changed.setup.check?.draftRevision ?? 0, gateNames: changed.setup.check?.gateNames ?? []
  });
}

function revisionAndResumeOf(command: CommandOf<'pipeline-apply'>): { draftRevision: number; resumesBoard: boolean } {
  const draftRevision = revisionFieldOf(command, 'draftRevision');
  const resumesBoard  = fieldOf(command, 'resumesBoard');
  if (typeof resumesBoard !== 'boolean') refuseMalformedSetupCommand(command.kind, 'resumesBoard');
  return { draftRevision, resumesBoard };
}

/** Main's text of each board document the setup's draft changes but the constitution, which is read on its own. */
function otherBoardDocumentsOf(change: BoardTransaction, context: ControlContext): BoardDocumentOnTheMainLine[] {
  const documents = (change.board.pipelineDraft()?.boardDocumentChanges ?? []).map(({ document }) => document).filter((document) => document.kind !== 'constitution');
  return boardDocumentsOnTheMainLineOf(documents, change, context);
}

/** The same, `null` where git cannot read one or the draft cannot be read. */
function readOtherBoardDocumentsOf(change: BoardTransaction, context: ControlContext): BoardDocumentOnTheMainLine[] | null {
  try {
    return otherBoardDocumentsOf(change, context);
  } catch (refusal) {
    if (refusal instanceof BoardRefusal) return null;
    throw refusal;
  }
}

/**
 * Stage 1 of an Apply. An unreadable `pipeline.json` is replaced only by a record opened to replace it; main's text of every board document
 * the draft changes is read for the Board, and the Board runs the checks of "Update pipeline", refuses, waits for the commit of the
 * documents, or applies at once when main already holds every text.
 */
function applySetup(command: CommandOf<'pipeline-apply'>, change: BoardTransaction, context: ControlContext): PipelineApplyChanged {
  const setupId = textFieldOf(command, 'setupId');
  const { draftRevision, resumesBoard } = revisionAndResumeOf(command);
  if (change.board.pipelineSetup()?.replacesUnreadablePipeline !== true) requireReadablePipeline(change);
  const mainConstitution = mainConstitutionOf(change, context);
  const otherBoardDocuments = otherBoardDocumentsOf(change, context);
  const problemOf = draftUpdateProblemOf(change.board.pipelineDraft()?.boardDocumentChanges ?? [], change, context);
  return change.board.requestApply(setupId, {
    draftRevision, resumesBoard, through: commandChannelOf(context), mainConstitution, otherBoardDocuments
  }, problemOf, change.at);
}

/**
 * At Hephaestus's start, in its first hold: an Apply cut short after it stored the pipeline finishes. Main is read only while a record
 * and a pipeline are both stored, and a read git cannot answer, or a draft that cannot be read, leaves the record for the next start.
 */
export function finishHalfAppliedSetup(change: BoardTransaction, context: ControlContext): PipelineApplyChanged | null {
  if (change.board.pipelineSetup() === null || change.board.appliedPipeline() === null) return null;
  const reading = context.mainConstitutionOf(change.workspace.rootDirectory);
  if (reading.verdict === 'unreadable') return null;
  const otherBoardDocuments = readOtherBoardDocumentsOf(change, context);
  if (otherBoardDocuments === null) return null;
  return change.board.finishHalfAppliedSetup({ mainConstitution: reading.verdict === 'read' ? reading.constitution : null, otherBoardDocuments }, change.at);
}

function cancelApply(command: CommandOf<'pipeline-apply-cancel'>, change: BoardTransaction): PipelineSetupChanged {
  return change.board.cancelApply(textFieldOf(command, 'setupId'), change.at);
}

export const PIPELINE_SETUP_CONTROLS = {
  'pipeline-setup-start':       startSetup,
  'pipeline-setup-billing':     setBilling,
  'pipeline-setup-agent':       setAgent,
  'pipeline-setup-step':        moveStep,
  'pipeline-setup-start-over':  startOver,
  'pipeline-setup-resume':      resumeSetup,
  'pipeline-setup-answer':      answerQuestion,
  'pipeline-constitution-edit': refuseARetiredKind,
  'pipeline-update-start':      refuseARetiredKind,
  'pipeline-agent-advise':      refuseARetiredKind,
  'pipeline-draft-edit':        refuseARetiredKind,
  'pipeline-draft-undo':        refuseARetiredKind,
  'pipeline-draft-discard':     refuseARetiredKind,
  'pipeline-check':             requestCheck,
  'pipeline-apply':             applySetup,
  'pipeline-apply-cancel':      cancelApply,
} as const;

/** The kinds User sends about the setup record, each applied here. */
export type PipelineSetupCommandKind = keyof typeof PIPELINE_SETUP_CONTROLS;
