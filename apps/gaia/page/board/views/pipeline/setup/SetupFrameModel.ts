/**
 * The setup frame's model, pure: each step's question as the page title with its "?" and help text, the line that says where User left off,
 * and the footer's moves and words: "Back" to the step before, Continue to the next with the hold forge serves worded, and the primary's
 * label.
 */
import type { BoardCommandDocument }                                       from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineSetupDocument, BoardSetupContinueHoldDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupStep }                                             from '../../../../@types/board/BoardVocabulary.ts';
import type { BoardRoute }                                                 from '../../../../shared/BoardRouter.ts';
import { PIPELINE_SETUP_STEPS, PipelineViewModel, SETUP_STEP_NAMES }       from '../PipelineViewModel.ts';

/** The page title of each step: the one question the step answers. */
const STEP_QUESTIONS: Readonly<Record<BoardSetupStep, string>> = {
  billing:      'How are your agents paid for?',
  research:     'Did the agent read your repository right?',
  constitution: 'Are these the rules every agent works by?',
  pipeline:     'Is this how every ticket should travel?',
  apply:        'Apply this pipeline?',
};

export interface SetupStepHelp {
  /** The "?" button's accessible name. */
  readonly label: string;
  readonly text:  string;
}

const STEP_HELPS: Readonly<Record<BoardSetupStep, SetupStepHelp>> = {
  billing: {
    label: 'About billing',
    text:  'Every agent of this forge is billed this way, the pipeline agent too. You can change it later in the forge\'s settings. When you '
      + 'continue, the pipeline agent starts: it reads a snapshot of main and tells you what it found.',
  },
  research: {
    label: 'About the research',
    text:  'The agent read the repository and ran nothing. Mark what is wrong; it reads the files again.',
  },
  constitution: {
    label: 'About the constitution',
    text:  'Applying commits it to the repository as forge/constitution.md. Edit it here or ask the agent.',
  },
  pipeline: {
    label: 'About the pipeline',
    text:  'The agent proposed this from the research. Change any step or hook; nothing runs until you apply.',
  },
  apply: {
    label: 'About applying',
    text:  'Applying commits the files above to main as one commit and saves the pipeline as version 1. The pipeline agent stops.',
  },
};

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const CALENDAR_DATE_LENGTH = 'YYYY-MM-DD'.length;

/** A move of the footer: the route it shows and the command that records it with forge. */
export interface SetupFooterMove {
  readonly route:    BoardRoute;
  readonly commands: readonly BoardCommandDocument[];
}

/**
 * What a step adds to its Continue: the commands that save its own unsaved choice first, and, where the step judges its own form, the
 * words of what holds it back, which then stand in for forge's hold.
 */
export interface SetupStepContinue {
  readonly commandsBefore: readonly BoardCommandDocument[];
  readonly holdText:       string | null;
}

/** The footer's primary: its label, and either its move or the words of what holds it back. */
export type SetupFooterPrimary =
  | { readonly label: string; readonly move: SetupFooterMove; readonly holdText: null }
  | { readonly label: string; readonly move: null; readonly holdText: string };

function questionOf(step: BoardSetupStep): string {
  return STEP_QUESTIONS[step];
}

function helpOf(step: BoardSetupStep): SetupStepHelp {
  return STEP_HELPS[step];
}

/** "28 November", read from the stamp as written, since it keeps the wall clock of the machine that recorded it. */
function dayAndMonthOf(stamp: string): string | null {
  const [, month, day] = stamp.slice(0, CALENDAR_DATE_LENGTH).split('-').map(Number);
  const monthName = month === undefined ? undefined : MONTH_NAMES[month - 1];
  if (monthName === undefined || day === undefined || Number.isNaN(day)) return null;
  return `${day} ${monthName}`;
}

/**
 * "You left off here on 28 November." while the step shown was opened on an earlier day than today: User comes back to it. A step opened
 * today was opened in this sitting, and says nothing.
 */
function resumeLineOf(leftAt: string, todayCalendarDate: string): string | null {
  if (leftAt.slice(0, CALENDAR_DATE_LENGTH) >= todayCalendarDate) return null;
  const dayAndMonth = dayAndMonthOf(leftAt);
  return dayAndMonth === null ? null : `You left off here on ${dayAndMonth}.`;
}

function stepBeforeOf(step: BoardSetupStep): BoardSetupStep | null {
  return PIPELINE_SETUP_STEPS[PIPELINE_SETUP_STEPS.indexOf(step) - 1] ?? null;
}

function stepAfterOf(step: BoardSetupStep): BoardSetupStep | null {
  return PIPELINE_SETUP_STEPS[PIPELINE_SETUP_STEPS.indexOf(step) + 1] ?? null;
}

/** An Apply that commits or waits to commit holds "Back" with the rest of the step. */
function applyIsUnderWay(setup: Pick<BoardPipelineSetupDocument, 'applyState'>): boolean {
  return setup.applyState !== null && setup.applyState.state !== 'refused';
}

/** "Back" opens the step before the one shown; Billing has none, and none moves while an Apply is under way. */
function backMoveOf(setup: BoardPipelineSetupDocument, shownStep: BoardSetupStep): SetupFooterMove | null {
  const stepBefore = stepBeforeOf(shownStep);
  if (stepBefore === null) return null;
  return { route: PipelineViewModel.setupStepRouteOf(stepBefore), commands: [PipelineViewModel.setupStepMoveCommandOf(setup.record.setupId, stepBefore, 'open')] };
}

function backIsHeld(setup: BoardPipelineSetupDocument): boolean {
  return applyIsUnderWay(setup);
}

/** The words of what holds Continue back, as forge judges it; the agent's display name for the program to install. */
function holdTextOf(hold: BoardSetupContinueHoldDocument, agentDisplayName: string): string {
  switch (hold.kind) {
    case 'agent-not-started':
      return 'Start the agent to continue';
    case 'agent-reading':
      return 'The agent is still reading';
    case 'agent-writing':
      return 'The agent is still writing';
    case 'agent-proposing':
      return 'The agent is still proposing';
    case 'questions-open':
      return hold.count === 1 ? 'Answer 1 question to continue' : `Answer ${hold.count} questions to continue`;
    case 'agent-stopped':
      return 'Start the agent again to continue';
    case 'no-agent-program':
      return `Install ${agentDisplayName} to continue`;
    case 'billing-not-chosen':
      return 'Choose how agents are paid for to continue';
    case 'api-key-not-set':
      return 'Set the API key to continue';
    case 'cap-invalid':
      return 'Fix the cap to continue';
  }
}

function forgeHoldTextOf(setup: BoardPipelineSetupDocument, agentDisplayName: string): string | null {
  return setup.continueHold === null ? null : holdTextOf(setup.continueHold, agentDisplayName);
}

function continueLabelOf(nextStep: BoardSetupStep): string {
  return `Continue to ${SETUP_STEP_NAMES[nextStep].toLowerCase()}`;
}

/**
 * Continue on the step the walk stands at is held while forge says so, and finishes the step after the step's own commands; on a finished
 * step shown before it, Continue shows the next step and holds nothing; on a reached step that is neither, it opens the next. Apply has no
 * Continue: its primary is the step's own.
 */
function continuePrimaryOf(
  setup: BoardPipelineSetupDocument,
  shownStep: BoardSetupStep,
  agentDisplayName: string,
  stepContinue: SetupStepContinue | null = null,
): SetupFooterPrimary | null {
  const nextStep = stepAfterOf(shownStep);
  if (nextStep === null) return null;
  const { record } = setup;
  const label = continueLabelOf(nextStep);
  const route = PipelineViewModel.setupStepRouteOf(nextStep);
  if (shownStep === record.currentStep) {
    const holdText = stepContinue === null ? forgeHoldTextOf(setup, agentDisplayName) : stepContinue.holdText;
    if (holdText !== null) return { label, move: null, holdText };
    const continueCommand = PipelineViewModel.setupStepMoveCommandOf(record.setupId, shownStep, 'continue');
    return { label, move: { route, commands: [...stepContinue?.commandsBefore ?? [], continueCommand] }, holdText: null };
  }
  const move = record.stepStates[shownStep] === 'done' ? 'continue' : 'open';
  const movedStep = move === 'continue' ? shownStep : nextStep;
  return { label, move: { route, commands: [PipelineViewModel.setupStepMoveCommandOf(record.setupId, movedStep, move)] }, holdText: null };
}

export const SetupFrameModel = Object.freeze({
  questionOf,
  helpOf,
  resumeLineOf,
  backMoveOf,
  backIsHeld,
  holdTextOf,
  continuePrimaryOf,
});
