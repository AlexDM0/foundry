/**
 * The setup welcome's model, pure: its title, the steps the setup will walk with what each decides, the first one current, the start that
 * opens the setup at Billing, whether forge found this machine's program of the agent and where, and the line for the waiting tickets.
 */
import { PAGE_CONTRACT_VERSIONS }                                       from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardAgentDocument }                                      from '../../../../@types/board/BoardAgentDocuments.ts';
import type { BoardCommandDocument }                                    from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardSetupStep }                                          from '../../../../@types/board/BoardVocabulary.ts';
import { PIPELINE_SETUP_STEPS, SETUP_STEP_NAMES, SETUP_STEP_SUMMARIES } from '../PipelineViewModel.ts';
import { AgentChoiceModel }                                             from '../agent/AgentChoiceModel.ts';
import { BillingStepModel }                                             from './BillingStepModel.ts';

export interface WelcomeStepRow {
  readonly step:      BoardSetupStep;
  readonly position:  number;
  readonly label:     string;
  readonly summary:   string;
  readonly isCurrent: boolean;
}

export type WelcomeAgentLine =
  | { readonly programIsFound: true; readonly text: string; readonly path: string }
  | { readonly programIsFound: false; readonly text: string };

/** What a pipeline is, which the welcome says before it lists the steps. */
export const PIPELINE_WHAT_IT_IS = 'The pipeline is the path every ticket takes: who files it, who builds and reviews it, which commands check it, '
  + 'and where you approve. Forge builds nothing until you apply one.';

function titleOf(project: string): string {
  return project === '' ? 'Set up the pipeline' : `Set up ${project}'s pipeline`;
}

/** The steps a setup walks, the first current. */
function stepRowsOf(): readonly WelcomeStepRow[] {
  return PIPELINE_SETUP_STEPS.map((step, index) => ({
    step,
    position:  index + 1,
    label:     SETUP_STEP_NAMES[step],
    summary:   SETUP_STEP_SUMMARIES[step],
    isCurrent: index === 0,
  }));
}

function agentLineOf(agent: BoardAgentDocument): WelcomeAgentLine {
  const displayName = AgentChoiceModel.displayNameOf(agent, AgentChoiceModel.chosenVendorOf(agent, null));
  const machineProgram = AgentChoiceModel.machineProgramOf(agent);
  if (machineProgram === null) return { programIsFound: false, text: `Forge found no ${displayName} program yet. You choose it at Billing.` };
  return { programIsFound: true, text: `${displayName} found at`, path: machineProgram.path };
}

/** The setup opens with no agent named: forge finds the machine's program, and Billing shows it or why it found none. */
function startCommandOf(replacesUnreadablePipeline: boolean): BoardCommandDocument {
  return { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-start', replacesUnreadablePipeline };
}

/** "4 tickets wait for a pipeline; none of them builds yet.", or `null` while no ticket waits. */
function waitingTicketsTextOf(tickets: readonly { readonly status: string }[]): string | null {
  const pendingTicketCount = BillingStepModel.pendingTicketCountOf(tickets);
  return pendingTicketCount === 0 ? null : `${BillingStepModel.waitingTicketsTextOf(pendingTicketCount)}; none of them builds yet.`;
}

export const SetupWelcomeModel = Object.freeze({
  titleOf,
  stepRowsOf,
  agentLineOf,
  startCommandOf,
  waitingTicketsTextOf,
});
