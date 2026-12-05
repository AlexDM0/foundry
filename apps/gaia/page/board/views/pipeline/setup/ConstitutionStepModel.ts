/**
 * The constitution step's model, pure: the step's question, where the agent stands with the draft, whether it writes the first draft,
 * Continue while forge holds nothing, and its attention once the agent says the draft is ready.
 */
import { PAGE_CONTRACT_VERSIONS }                            from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                         from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineSetupDocument }                   from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { PanelStatus }                                  from '../PipelinePanel.tsx';
import { NOT_LAUNCHED_PANEL_STATUS, type AgentSessionState } from '../agent-panel/AgentSessionModel.ts';

/** The step's question, the page title of Constitution. */
export const CONSTITUTION_QUESTION = 'Are these the rules every agent works by?';

export type ConstitutionAgentState = 'drafting' | 'ready' | 'not-launched' | 'not-running';

/**
 * Drafting while the agent runs and has not said the constitution is ready; not launched while forge refused its launch; with no agent job
 * on the board, not running.
 */
function agentStateOf(setup: BoardPipelineSetupDocument, sessionState: AgentSessionState): ConstitutionAgentState {
  if (sessionState === 'not-launched') return 'not-launched';
  if (sessionState === 'stopped') return 'not-running';
  return setup.record.readyToContinue.includes('constitution') ? 'ready' : 'drafting';
}

const PANEL_STATUSES: Readonly<Record<ConstitutionAgentState, PanelStatus>> = {
  'drafting':     { tone: 'working', text: 'Drafting' },
  'ready':        { tone: 'ready', text: 'Draft ready' },
  'not-launched': NOT_LAUNCHED_PANEL_STATUS,
  'not-running':  { tone: 'idle', text: 'Not running' },
};

function panelStatusOf(agentState: ConstitutionAgentState): PanelStatus {
  return PANEL_STATUSES[agentState];
}

/** Forge holds Continue while the agent writes: before the draft holds a constitution, the editor says it writes the first draft. */
function agentWrites(setup: Pick<BoardPipelineSetupDocument, 'continueHold'>): boolean {
  return setup.continueHold?.kind === 'agent-writing';
}

/** `null` while forge holds Continue: the agent writes, a question is open, or the agent stopped. */
function continueCommandOf(setup: BoardPipelineSetupDocument): BoardCommandDocument | null {
  if (setup.continueHold !== null) return null;
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-step', setupId: setup.record.setupId, step: 'constitution', move: 'continue'
  };
}

function continueHasAttention(setup: BoardPipelineSetupDocument): boolean {
  return setup.record.readyToContinue.includes('constitution');
}

export const ConstitutionStepModel = Object.freeze({
  agentStateOf,
  panelStatusOf,
  agentWrites,
  continueCommandOf,
  continueHasAttention,
});
