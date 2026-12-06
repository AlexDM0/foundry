/**
 * The forge settings' billing. What matters: it shows only while the billing the forge stores is not one of the ways the forge's agent bills,
 * never for a first setup's record, which has its own billing step, nor with no agent or none stored; and its save sends the agent as it is
 * with the chosen way, nothing while the cap is not a number.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardDocument }   from '../../../../@types/board/BoardDocument.ts';
import { pipelineBoardStateOf } from '../../../testing/PipelineFixture.ts';
import { BillingStepModel }     from '../setup/BillingStepModel.ts';
import { ForgeBillingModel }    from './ForgeBillingModel.ts';

const BILLED_BY_KEY = { mode: 'api', maximumBudgetDollars: null } as const;

/** The login-only forge billed by subscription, beside the open first setup's record of the fixture, billed by a key. */
function withSetupBilledByKey(): BoardDocument {
  const facts = pipelineBoardStateOf('forge-settings-billing-not-offered');
  const { setup } = pipelineBoardStateOf('A1').pipeline;
  const record = setup === null ? null : { ...setup, record: { ...setup.record, billing: BILLED_BY_KEY } };
  return { ...facts, pipeline: { ...facts.pipeline, storedBilling: { mode: 'subscription' }, setup: record } };
}

describe('ForgeBillingModel.billingNotOfferedOf', () => {
  test('names the stored billing the agent does not bill by, and nothing while it is one of its ways', () => {
    expect(ForgeBillingModel.billingNotOfferedOf(pipelineBoardStateOf('forge-settings-billing-not-offered'))).toEqual(BILLED_BY_KEY);
    expect(ForgeBillingModel.billingNotOfferedOf(pipelineBoardStateOf('forge-settings'))).toBeNull();
  });

  test('never names a first setup\'s billing, which has its own step', () => {
    expect(ForgeBillingModel.billingNotOfferedOf(withSetupBilledByKey())).toBeNull();
  });

  test('names nothing while no agent is chosen, or no billing is stored', () => {
    const facts = pipelineBoardStateOf('forge-settings-billing-not-offered');
    expect(ForgeBillingModel.billingNotOfferedOf({ ...facts, agent: { ...facts.agent, choice: null } })).toBeNull();
    expect(ForgeBillingModel.billingNotOfferedOf({ ...facts, pipeline: { ...facts.pipeline, storedBilling: null } })).toBeNull();
  });
});

describe('ForgeBillingModel.saveCommandOf', () => {
  test('sends the agent as it is with the chosen way, and nothing while the cap is not a number', () => {
    const facts = pipelineBoardStateOf('forge-settings');
    const agent = facts.agent.choice;
    if (agent === null) throw new Error('the fixture names an agent');
    const cards = BillingStepModel.billingCardsOf(facts, { agent });
    const capped = ForgeBillingModel.saveCommandOf(agent, { mode: 'api', capText: '12' }, cards);
    expect(capped).toMatchObject({ kind: 'pipeline-agent-set', agent, billing: { mode: 'api', maximumBudgetDollars: 12 } });
    expect(ForgeBillingModel.saveCommandOf(agent, { mode: 'api', capText: 'twelve' }, cards)).toBeNull();
  });
});
