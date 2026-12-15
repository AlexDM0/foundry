/**
 * The setup agent panel's model, pure: the head's state and its words, a question's subject, an answered question's answer, what the panel
 * says when the agent ended before its work was done, and the composer's message with its chip. Forge's facts decide every state.
 */
import { PAGE_CONTRACT_VERSIONS }     from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }  from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardEndedJobDocument } from '../../../../@types/board/BoardJobDocuments.ts';
import type {
  BoardPipelineSetupDocument,
  BoardResearchFindingDocument,
  BoardSetupQuestionDocument,
  BoardSetupQuestionSubjectDocument
} from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupQuestionStep, BoardSetupStep } from '../../../../@types/board/BoardVocabulary.ts';
import { FLINT_SLOT_CUES, type FlintSlotCue }          from '../../../flint/FlintSlotCues.ts';
import { DocumentCommentUtil }                         from '../../../utils/DocumentCommentUtil.ts';
import type { PanelStatus }                            from '../PipelinePanel.tsx';
import { AgentSessionModel, type SessionJob }          from './AgentSessionModel.ts';
import type { SetupComposerChip }                      from './SetupComposerChip.ts';

/** The head's state: what the agent does at the step shown, or at the walk's step past it, from forge's record and the board's jobs. */
export type SetupAgentHeadState =
  | { readonly kind: 'not-started' }
  | { readonly kind: 'working' }
  | { readonly kind: 'questions'; readonly count: number }
  | { readonly kind: 'proposal-ready' }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'failed' };

/** The board's jobs as the head reads them: a launch forge refused, and how an ended job ended. */
export interface SetupAgentJobs {
  readonly jobs:      readonly SessionJob[];
  readonly endedJobs: readonly Pick<BoardEndedJobDocument, 'id' | 'outcome'>[];
}

/** The strip above the composer: what the agent does now, beside Flint, and the cue Flint answers it with. */
export interface SetupAgentStrip {
  readonly status: string;
  readonly cue:    FlintSlotCue;
}

/** What the failure says: what happened, and what is kept. */
export interface SetupAgentFailureWords {
  readonly happened: string;
  readonly kept:     string;
}

/** Forge ends a pipeline agent `closed` when it waits with nothing to do and when User stops it, and a message opens it again. */
const ENDINGS_THAT_ARE_NO_FAILURE: readonly string[] = ['closed', 'stopped'];

const COMPOSER_PLACEHOLDER = 'Message, or select text to comment';

const NOT_STARTED_LINE = 'It starts when you continue.';

const ENDED_STRIP_LINE = 'Start again to go on';

/** At its research step the agent reads the repository; at the constitution and the pipeline it writes its draft. */
const WORK_OF_STEP: Readonly<Record<BoardSetupQuestionStep, SetupAgentStrip>> = {
  research:     { status: 'Reading the repository', cue: FLINT_SLOT_CUES.AGENT_READS },
  constitution: { status: 'Writing the constitution', cue: FLINT_SLOT_CUES.AGENT_WRITES },
  pipeline:     { status: 'Designing the pipeline', cue: FLINT_SLOT_CUES.AGENT_WRITES },
};

const READY_WORDS_OF_STEP: Readonly<Record<BoardSetupQuestionStep, string>> = {
  research:     'The research is ready',
  constitution: 'The constitution draft is ready',
  pipeline:     'The proposal is ready',
};

const FAILURE_WORDS: Readonly<Record<BoardSetupQuestionStep, SetupAgentFailureWords>> = {
  research:     { happened: 'It ended before it finished the research.', kept: 'What it found so far is kept.' },
  constitution: { happened: 'It ended before it finished the constitution.', kept: 'What it wrote so far is kept in the draft.' },
  pipeline:     { happened: 'It ended before it finished the proposal.', kept: 'What it proposed so far is kept in the draft.' },
};

function questionStepOf(step: BoardSetupStep): BoardSetupQuestionStep | null {
  return step === 'research' || step === 'constitution' || step === 'pipeline' ? step : null;
}

function openQuestionCountOf(questions: readonly BoardSetupQuestionDocument[], step: BoardSetupStep): number {
  return questions.filter((question) => question.step === step && question.answer === null).length;
}

/** A job that left the board failed only when forge says so; one the board no longer lists closed or was stopped. */
function endedJobFailed(agentJobId: string, endedJobs: SetupAgentJobs['endedJobs']): boolean {
  const ended = endedJobs.find((job) => job.id === agentJobId);
  return ended !== undefined && !ENDINGS_THAT_ARE_NO_FAILURE.includes(ended.outcome);
}

/** The agent still owes work at the step: at Billing, before its steps, all of them; at its own step until it says it is done; at Apply none. */
function agentWorkIsDue(record: BoardPipelineSetupDocument['record'], step: BoardSetupStep): boolean {
  const questionStep = questionStepOf(step);
  if (questionStep === null) return step === 'billing';
  return !record.readyToContinue.includes(questionStep);
}

/** The step whose work the head reads: the step shown, or the walk's step while the step shown is a finished one before it. */
function workStepOf(record: BoardPipelineSetupDocument['record'], step: BoardSetupStep): BoardSetupStep {
  return step !== record.currentStep && record.stepStates[step] === 'done' ? record.currentStep : step;
}

/**
 * No agent job is not started; a launch forge refused, or a job forge ended as failed, failed; then the open questions and the agent's
 * word that the work is done, also from an agent that closed; else it works, or stopped once it left the board.
 */
function headStateOf(setup: Pick<BoardPipelineSetupDocument, 'record' | 'agentJobState'>, step: BoardSetupStep, boardJobs: SetupAgentJobs): SetupAgentHeadState {
  const { record } = setup;
  if (record.agentJobId === null) return { kind: 'not-started' };
  const sessionState = AgentSessionModel.setupSessionStateOf(setup, boardJobs.jobs);
  const hasLeftTheBoard = sessionState === 'stopped';
  if (sessionState === 'not-launched' || (hasLeftTheBoard && endedJobFailed(record.agentJobId, boardJobs.endedJobs))) return { kind: 'failed' };
  const workStep = workStepOf(record, step);
  const count = openQuestionCountOf(record.questions, workStep);
  if (count > 0) return { kind: 'questions', count };
  if (!agentWorkIsDue(record, workStep)) return { kind: 'proposal-ready' };
  return hasLeftTheBoard ? { kind: 'stopped' } : { kind: 'working' };
}

function headWordsOf(state: SetupAgentHeadState): string {
  switch (state.kind) {
    case 'not-started':
      return 'Not started';
    case 'working':
      return 'Working';
    case 'questions':
      return state.count === 1 ? '1 question for you' : `${state.count} questions for you`;
    case 'proposal-ready':
      return 'Proposal ready';
    case 'stopped':
      return 'Stopped';
    case 'failed':
      return 'Failed';
  }
}

const HEAD_TONES: Readonly<Record<SetupAgentHeadState['kind'], PanelStatus['tone']>> = {
  'not-started':    'idle',
  'working':        'working',
  'questions':      'question',
  'proposal-ready': 'ready',
  'stopped':        'failed',
  'failed':         'failed',
};

function panelStatusOf(state: SetupAgentHeadState): PanelStatus {
  return { tone: HEAD_TONES[state.kind], text: headWordsOf(state) };
}

/**
 * The strip of the step whose work the head reads: the agent's work there while it works, else what waits; an agent that ended idles, as
 * the failure above says why, and the strip points to its way on. Billing and Apply have no work of their own, so the proposal's stands.
 */
function stripOf(record: BoardPipelineSetupDocument['record'], step: BoardSetupStep, state: SetupAgentHeadState): SetupAgentStrip {
  const workStep = questionStepOf(workStepOf(record, step)) ?? 'pipeline';
  switch (state.kind) {
    case 'not-started':
      return { status: NOT_STARTED_LINE, cue: FLINT_SLOT_CUES.AGENT_IS_IDLE };
    case 'working':
      return WORK_OF_STEP[workStep];
    case 'questions':
      return { status: 'Waiting on your answer', cue: FLINT_SLOT_CUES.AGENT_WAITS_ON_USER };
    case 'proposal-ready':
      return { status: READY_WORDS_OF_STEP[workStep], cue: FLINT_SLOT_CUES.AGENT_IS_DONE };
    case 'stopped':
    case 'failed':
      return { status: ENDED_STRIP_LINE, cue: FLINT_SLOT_CUES.AGENT_IS_IDLE };
  }
}

/** An agent that ended or never launched shows the failure with "Start again"; the composer is closed then and before it starts. */
function agentHasEnded(state: SetupAgentHeadState): boolean {
  return state.kind === 'stopped' || state.kind === 'failed';
}

function composerIsOpen(state: SetupAgentHeadState): boolean {
  return state.kind !== 'not-started' && !agentHasEnded(state);
}

/** Billing's agent and any step's whose work has no failure words of its own say what the proposal's do. */
function failureWordsOf(step: BoardSetupStep): SetupAgentFailureWords {
  return FAILURE_WORDS[questionStepOf(step) ?? 'pipeline'];
}

/** The name a question's subject goes by: a finding by its label, any other subject by forge's reference. */
function subjectNameOf(subject: BoardSetupQuestionSubjectDocument, findings: readonly BoardResearchFindingDocument[]): string {
  if (subject.kind !== 'finding') return subject.reference;
  return findings.find((finding) => finding.findingId === subject.reference)?.label ?? subject.reference;
}

/** The answer as User gave it: "a Yes, at merge only", each chosen letter with its option, or the words given. */
function answerTextOf(question: BoardSetupQuestionDocument): string | null {
  const { answer } = question;
  if (answer === null) return null;
  if (answer.form === 'text') return answer.text;
  return answer.letters
    .map((letter) => {
      const option = question.options.find((candidate) => candidate.letter === letter);
      return option === undefined ? letter : `${letter} ${option.text}`;
    })
    .join(', ');
}

/** "About e2e" of a subject, "Comment on line 9" of a selection. */
function chipTextOf(chip: SetupComposerChip): string {
  return chip.kind === 'subject' ? `About ${chip.subjectName}` : `Comment on line ${String(chip.line)}`;
}

/** The message as the agent reads it: a subject's words before the text, a comment as the editor's comments travel. */
function messageTextOf(chip: SetupComposerChip | null, text: string): string {
  if (chip === null) return text;
  if (chip.kind === 'subject') return `${chipTextOf(chip)}: ${text}`;
  return DocumentCommentUtil.messageOf({ line: chip.line, quote: chip.quote, text });
}

/** A message carries what its chip names, so the agent reads what it is about; blanks alone send nothing. */
function messageCommandOf(agentJobId: string | null, chip: SetupComposerChip | null, text: string): BoardCommandDocument | null {
  const message = text.trim();
  if (agentJobId === null || message === '') return null;
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'job-message', jobId: agentJobId, text: messageTextOf(chip, message), pictures: [], incidentId: null
  };
}

/** "Start again": forge opens the record's pipeline agent again, from the draft as it stands. */
function startAgainCommandOf(setupId: string): BoardCommandDocument {
  return { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-resume', setupId };
}

export const SetupAgentPanelModel = Object.freeze({
  composerPlaceholder: COMPOSER_PLACEHOLDER,
  questionStepOf,
  workStepOf,
  headStateOf,
  headWordsOf,
  panelStatusOf,
  stripOf,
  agentHasEnded,
  composerIsOpen,
  failureWordsOf,
  subjectNameOf,
  answerTextOf,
  chipTextOf,
  messageCommandOf,
  startAgainCommandOf,
});
