/**
 * The forge settings' billing, pure: shown only while the billing the forge stores is not one of the ways the forge's agent bills, so no job
 * launches; the words that say so, and the command that stores the chosen way with the agent, which forge judges against the agent's vendor.
 */
import { PAGE_CONTRACT_VERSIONS }                                 from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardPipelineAgentDocument }                        from '../../../../@types/board/BoardAgentDocuments.ts';
import type { BoardCommandDocument }                              from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                                     from '../../../../@types/board/BoardDocument.ts';
import type { BoardBillingDocument }                              from '../../../../@types/board/BoardPipelineDocuments.ts';
import { BillingStepModel, type BillingCard, type BillingChoice } from '../setup/BillingStepModel.ts';

export type ForgeBillingFacts = Pick<BoardDocument, 'agent' | 'pipeline'>;

const BILLING_MODE_WORDS: Readonly<Record<BoardBillingDocument['mode'], string>> = { subscription: 'the subscription', api: 'an API key' };

/** The stored billing when the forge's agent does not bill by it; `null` while it is one of its ways, none is stored, or no agent is chosen. */
function billingNotOfferedOf(facts: ForgeBillingFacts): BoardBillingDocument | null {
  const { choice } = facts.agent;
  const { storedBilling } = facts.pipeline;
  if (choice === null || storedBilling === null) return null;
  const offeredModes = BillingStepModel.billingOptionsOf(facts, { agent: choice }).map((option) => option.mode);
  return offeredModes.includes(storedBilling.mode) ? null : storedBilling;
}

function noticeTextOf(billing: BoardBillingDocument, displayName: string): string {
  return `The pipeline bills by ${BILLING_MODE_WORDS[billing.mode]}, which ${displayName} does not offer, so no job launches. Choose how ${displayName} bills.`;
}

/** The agent as it is, with the chosen way to bill; `null` while the cap field holds text that is not a number. */
function saveCommandOf(agent: BoardPipelineAgentDocument, choice: BillingChoice, cards: readonly BillingCard[]): BoardCommandDocument | null {
  const billing = BillingStepModel.billingOf(choice, cards);
  if (billing === null) return null;
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-agent-set', agent, billing
  };
}

export const ForgeBillingModel = Object.freeze({ billingNotOfferedOf, noticeTextOf, saveCommandOf });
