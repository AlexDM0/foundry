/**
 * The billing step's model, pure. A choice is saved as it is made, so forge's hold reads it; Continue saves the shown choice first while the
 * record holds another. The cap is sent as typed once it is a number, and forge holds Continue on one that is not above 0.
 */
import { PAGE_CONTRACT_VERSIONS }                                                          from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardAgentBillingOptionDocument, BoardAgentDocument }                        from '../../../../@types/board/BoardAgentDocuments.ts';
import type { BoardCommandDocument }                                                       from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                                                              from '../../../../@types/board/BoardDocument.ts';
import type { BoardBillingDocument, BoardPipelineSetupDocument, BoardSetupRecordDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { CountTextUtil }                                                                   from '../../../../shared/utils/CountTextUtil.ts';
import { AgentChoiceModel }                                                                from '../agent/AgentChoiceModel.ts';
import { SetupFrameModel, type SetupStepContinue }                                         from './SetupFrameModel.ts';

export type BillingMode = BoardBillingDocument['mode'];

/** What the cards and the cap field hold before it is sent: the cap as typed, empty for none. */
export interface BillingChoice {
  readonly mode:    BillingMode;
  readonly capText: string;
}

export interface PipelineAgentMeter {
  readonly model:          string;
  readonly effort:         string;
  readonly level:          number;
  readonly levelCount:     number;
  readonly accessibleName: string;
}

/** One card: a way the agent bills, its words, whether it is the vendor's default, and whether it shows the cap per launch. */
export interface BillingCard {
  readonly mode:            BillingMode;
  readonly label:           string;
  readonly description:     string;
  readonly isDefault:       boolean;
  /** The environment variable the key must be in, as forge serves it; `null` for the login. */
  readonly keyVariableName: string | null;
  readonly capsEachLaunch:  boolean;
}

/** The fact line "Agent": the agent found or chosen by its name, or none found on this machine. */
export type BillingAgentFact = { readonly found: true; readonly displayName: string } | { readonly found: false };

/** Why the cap field is refused, under the field. */
export const CAP_INVALID_TEXT = 'Enter an amount above 0, such as 5 or 2.50.';

const BILLING_MODE_LABELS: Readonly<Record<BillingMode, string>> = { subscription: 'Subscription', api: 'API key' };

/** The facts the cards read: the vendors the forge knows, with how each bills. */
export type BillingFacts = Pick<BoardDocument, 'agent'>;

/** The ways the record's agent bills, its default first, as its vendor serves them; none while the forge names none. */
function billingOptionsOf(facts: BillingFacts, record: Pick<BoardSetupRecordDocument, 'agent'>): readonly BoardAgentBillingOptionDocument[] {
  const vendor = AgentChoiceModel.chosenVendorOf(facts.agent, record.agent);
  return facts.agent.vendors.find((known) => known.vendor === vendor)?.billingOptions ?? [];
}

function displayNameOf(agent: BoardAgentDocument, record: Pick<BoardSetupRecordDocument, 'agent'>): string {
  return AgentChoiceModel.displayNameOf(agent, AgentChoiceModel.chosenVendorOf(agent, record.agent));
}

/** The login of the vendor forge served, or the key in Hephaestus's environment; the key's variable shows beside it as a machine value. */
function descriptionOf(option: BoardAgentBillingOptionDocument, displayName: string): string {
  if (option.mode === 'subscription') {
    return `Agents run on this machine's ${displayName} login. Usage counts against the plan's limits.`;
  }
  return 'Billed to the API key in Hephaestus\'s environment. The key is never stored.';
}

/** The cards of the agent a record names: a setup record's, or the forge's stored one as its settings pass it. */
function billingCardsOf(facts: BillingFacts, record: Pick<BoardSetupRecordDocument, 'agent'>): readonly BillingCard[] {
  const displayName = displayNameOf(facts.agent, record);
  return billingOptionsOf(facts, record).map((option, i) => ({
    mode:            option.mode,
    label:           BILLING_MODE_LABELS[option.mode],
    description:     descriptionOf(option, displayName),
    isDefault:       i === 0,
    keyVariableName: option.keyVariableName,
    capsEachLaunch:  option.capsEachLaunch,
  }));
}

/** The record's billing, else the vendor's default preselected, not yet saved. */
function billingChoiceOf(billing: BoardBillingDocument | null, cards: readonly BillingCard[]): BillingChoice {
  if (billing === null) return { mode: cards[0]?.mode ?? 'subscription', capText: '' };
  if (billing.mode === 'subscription') return { mode: 'subscription', capText: '' };
  return { mode: 'api', capText: billing.maximumBudgetDollars === null ? '' : String(billing.maximumBudgetDollars) };
}

/** `null` while the cap field holds text that is not a number: nothing can be sent. A way that caps no launch sends no cap. */
function billingOf(choice: BillingChoice, cards: readonly BillingCard[]): BoardBillingDocument | null {
  if (choice.mode === 'subscription') return { mode: 'subscription' };
  const capText = choice.capText.trim();
  const capsEachLaunch = cards.find((card) => card.mode === choice.mode)?.capsEachLaunch ?? true;
  if (capText === '' || !capsEachLaunch) return { mode: 'api', maximumBudgetDollars: null };
  const cap = Number(capText);
  return Number.isFinite(cap) ? { mode: 'api', maximumBudgetDollars: cap } : null;
}

function billingsAreEqual(first: BoardBillingDocument, second: BoardBillingDocument): boolean {
  if (first.mode !== second.mode) return false;
  const firstCap = first.mode === 'api' ? first.maximumBudgetDollars : null;
  const secondCap = second.mode === 'api' ? second.maximumBudgetDollars : null;
  return firstCap === secondCap;
}

/** `null` while the choice is the record's own billing, or cannot be sent; a record with no billing yet takes any choice. */
function billingChangeCommandOf(record: BoardSetupRecordDocument, choice: BillingChoice, cards: readonly BillingCard[]): BoardCommandDocument | null {
  const billing = billingOf(choice, cards);
  if (billing === null || (record.billing !== null && billingsAreEqual(billing, record.billing))) return null;
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-billing', setupId: record.setupId, billing
  };
}

/** The agent found or chosen, or none while forge found no program of it. */
function agentFactOf(facts: BillingFacts, record: Pick<BoardSetupRecordDocument, 'agent' | 'agentNotFound'>): BillingAgentFact {
  if (record.agentNotFound !== null) return { found: false };
  return { found: true, displayName: displayNameOf(facts.agent, record) };
}

/** The key's variable while the record bills by a key that Hephaestus's environment lacks; `null` otherwise. */
function missingKeyVariableOf(setup: Pick<BoardPipelineSetupDocument, 'billingKey'>): string | null {
  const { billingKey } = setup;
  return billingKey === null || billingKey.isSet ? null : billingKey.keyVariableName;
}

/** The cap as typed is no number, or it is the record's own cap and forge holds Continue on it. */
function capIsInvalid(choice: BillingChoice, setup: Pick<BoardPipelineSetupDocument, 'record' | 'continueHold'>, cards: readonly BillingCard[]): boolean {
  if (choice.mode !== 'api') return false;
  const billing = billingOf(choice, cards);
  if (billing === null) return true;
  const { record } = setup;
  return setup.continueHold?.kind === 'cap-invalid' && record.billing !== null && billingsAreEqual(billing, record.billing);
}

/** Continue waits on what Billing shows in place: no agent program, the key not set, or an invalid cap; a choice not yet made is saved by it. */
function continueIsHeld(setup: Pick<BoardPipelineSetupDocument, 'continueHold'>): boolean {
  return setup.continueHold !== null && setup.continueHold.kind !== 'billing-not-chosen';
}

/**
 * What Billing adds to the frame's Continue: the choice shown saved first while the record holds another, also on a Billing opened again
 * by "Back"; and the step's own words of what holds it: forge's hold while the walk stands at Billing, else a cap typed that is no number.
 */
function stepContinueOf(
  setup: Pick<BoardPipelineSetupDocument, 'record' | 'continueHold'>,
  choice: BillingChoice,
  cards: readonly BillingCard[],
  agentDisplayName: string,
): SetupStepContinue {
  const { record } = setup;
  const change = billingChangeCommandOf(record, choice, cards);
  const commandsBefore = change === null ? [] : [change];
  if (record.currentStep === 'billing' && setup.continueHold !== null && continueIsHeld(setup)) {
    return { commandsBefore, holdText: SetupFrameModel.holdTextOf(setup.continueHold, agentDisplayName) };
  }
  if (billingOf(choice, cards) === null) return { commandsBefore, holdText: SetupFrameModel.holdTextOf({ kind: 'cap-invalid' }, agentDisplayName) };
  return { commandsBefore, holdText: null };
}

function pendingTicketCountOf(tickets: readonly { readonly status: string }[]): number {
  return tickets.filter((ticket) => ticket.status === 'committed').length;
}

function waitingTicketsTextOf(pendingTicketCount: number): string {
  if (pendingTicketCount === 0) return 'No ticket waits for a pipeline';
  return CountTextUtil.countedPhrase(pendingTicketCount, 'ticket waits for a pipeline', 'tickets wait for a pipeline');
}

/** What the meter reads: every effort in order, and the pipeline agent's default pair, both served by Hephaestus. */
export type PipelineAgentMeterFacts = Pick<BoardDocument, 'pipeline'>;

/**
 * The record's draft names the pipeline agent's pair once the agent proposed one; until then Hephaestus's default pair shows. `null`, so
 * no meter shows, when neither names one.
 */
function pipelineAgentMeterOf(record: BoardSetupRecordDocument | null, facts: PipelineAgentMeterFacts): PipelineAgentMeter | null {
  const named = record?.draft?.agents.pipelineAgent;
  const model = named?.model ?? facts.pipeline.agentDefaults.model;
  const effort = named?.effort ?? facts.pipeline.agentDefaults.effort;
  const { efforts } = facts.pipeline.choices;
  return {
    model,
    effort,
    level:          efforts.indexOf(effort) + 1,
    levelCount:     efforts.length,
    accessibleName: `Pipeline agent: ${model}, ${effort} effort`,
  };
}

export const BillingStepModel = Object.freeze({
  billingOptionsOf,
  billingCardsOf,
  billingChoiceOf,
  billingOf,
  billingChangeCommandOf,
  pendingTicketCountOf,
  waitingTicketsTextOf,
  pipelineAgentMeterOf,
  agentFactOf,
  missingKeyVariableOf,
  capIsInvalid,
  continueIsHeld,
  stepContinueOf,
});
