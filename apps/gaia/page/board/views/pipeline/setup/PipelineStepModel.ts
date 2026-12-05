/**
 * The setup's Pipeline step and its footer, pure: the words of what holds back Continue as forge judges it, the pipeline agent's state as
 * a panel's way back names it, the rows its open questions are about, and the commands of "Back" and "Continue to apply".
 */
import { PAGE_CONTRACT_VERSIONS }                                                                      from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                                                                   from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineSetupDocument, BoardSetupContinueHoldDocument, BoardSetupQuestionDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardGateIdDocument }                                                                    from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardSetupContinueHoldKind, BoardSetupStep }                                             from '../../../../@types/board/BoardVocabulary.ts';
import type { PanelStatus }                                                                            from '../PipelinePanel.tsx';
import type { AgentSessionState }                                                                      from '../agent-panel/AgentSessionModel.ts';

export const PIPELINE_STEP_TITLE = 'Is this how every ticket should travel?';

export const ABOUT_THE_PIPELINE = 'The agent proposed this from the research. Change any step or hook; nothing runs until you apply.';

/** The pipeline agent's state at the head of its panel and after "Pipeline agent" above a side panel. */
export type PipelineAgentState =
  | { readonly kind: 'not-started' }
  | { readonly kind: 'working' }
  | { readonly kind: 'questions'; readonly count: number }
  | { readonly kind: 'proposal-ready' }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'failed' };

const STILL_WORKING_HOLDS: Readonly<Record<Exclude<BoardSetupContinueHoldKind, 'questions-open' | 'api-key-not-set'>, string>> = {
  'agent-not-started':  'Start the agent again to continue',
  'agent-reading':      'The agent is still reading',
  'agent-writing':      'The agent is still writing',
  'agent-proposing':    'The agent is still proposing',
  'agent-stopped':      'Start the agent again to continue',
  'no-agent-program':   'Install the agent\'s program to continue',
  'billing-not-chosen': 'Choose how agents are paid for to continue',
  'cap-invalid':        'Fix the cap to continue',
};

/** "Answer 2 questions to continue" and the others, the reason Continue waits; `null` while nothing holds it back. */
function holdTextOf(hold: BoardSetupContinueHoldDocument | null): string | null {
  if (hold === null) return null;
  if (hold.kind === 'questions-open') return hold.count === 1 ? 'Answer 1 question to continue' : `Answer ${String(hold.count)} questions to continue`;
  if (hold.kind === 'api-key-not-set') return 'Set the API key to continue';
  return STILL_WORKING_HOLDS[hold.kind];
}

function openPipelineQuestionsOf(questions: readonly BoardSetupQuestionDocument[]): BoardSetupQuestionDocument[] {
  return questions.filter((question) => question.step === 'pipeline' && question.answer === null);
}

/**
 * Its open questions first, then its word that the proposal is done, then why it has not given it: a session forge could not start, or one
 * that ended, has failed, since nothing tells an ended session from one the setup stopped.
 */
function agentStateOf(setup: Pick<BoardPipelineSetupDocument, 'record'>, sessionState: AgentSessionState): PipelineAgentState {
  const openCount = openPipelineQuestionsOf(setup.record.questions).length;
  if (openCount > 0) return { kind: 'questions', count: openCount };
  if (setup.record.readyToContinue.includes('pipeline')) return { kind: 'proposal-ready' };
  if (sessionState === 'not-launched') return { kind: 'failed' };
  if (setup.record.agentJobId === null) return { kind: 'not-started' };
  if (sessionState === 'stopped') return { kind: 'failed' };
  return sessionState === 'stopping' ? { kind: 'stopped' } : { kind: 'working' };
}

function agentStateTextOf(state: PipelineAgentState): string {
  switch (state.kind) {
    case 'not-started':
      return 'Not started';
    case 'working':
      return 'Working';
    case 'questions':
      return state.count === 1 ? '1 question for you' : `${String(state.count)} questions for you`;
    case 'proposal-ready':
      return 'Proposal ready';
    case 'stopped':
      return 'Stopped';
    case 'failed':
      return 'Failed';
  }
}

/** The panel head's mark beside the state's words. */
function panelStatusOf(state: PipelineAgentState): PanelStatus {
  const text = agentStateTextOf(state);
  if (state.kind === 'working' || state.kind === 'questions') return { tone: 'working', text };
  if (state.kind === 'proposal-ready') return { tone: 'ready', text };
  return state.kind === 'not-started' ? { tone: 'idle', text } : { tone: 'failed', text };
}

/** The rows, by a step's key or a hook's id, that an open question of the Pipeline step is about. */
function questionRowKeysOf(questions: readonly BoardSetupQuestionDocument[]): ReadonlySet<string> {
  return new Set(openPipelineQuestionsOf(questions).flatMap((question) => (question.subject?.kind === 'node' ? [question.subject.reference] : [])));
}

/** The open question of the Pipeline step about the gate, which "see the question" in the Gates panel brings into view. */
function gateQuestionIdOf(questions: readonly BoardSetupQuestionDocument[], gateId: string): string | null {
  return openPipelineQuestionsOf(questions).find((question) => question.subject?.kind === 'gate' && question.subject.reference === gateId)?.questionId ?? null;
}

const GATE_ID_PATTERN = /^gate-\d+$/u;

/** A question's gate subject as the gate's id; `null` for a reference that names no gate. */
function gateIdOf(reference: string): BoardGateIdDocument | null {
  return GATE_ID_PATTERN.test(reference) ? reference as BoardGateIdDocument : null;
}

/** "Back" and a finished step's link open that step as it was decided; nothing is undone. */
function openStepCommandOf(setupId: string, step: BoardSetupStep): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-step', setupId, step, move: 'open',
  };
}

function continueCommandOf(setupId: string): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-step', setupId, step: 'pipeline', move: 'continue',
  };
}

export const PipelineStepModel = Object.freeze({
  holdTextOf,
  agentStateOf,
  agentStateTextOf,
  panelStatusOf,
  questionRowKeysOf,
  gateQuestionIdOf,
  gateIdOf,
  openStepCommandOf,
  continueCommandOf,
});
