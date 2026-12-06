/** The setup record's plain readings and copies: its steps' order and states, and the agent and billing it keeps. */
import type { PipelineAgent, PipelineBilling }                           from '../@types/Pipeline.ts';
import type { PipelineSetup, PipelineSetupStep, PipelineSetupStepState } from '../@types/PipelineSetup.ts';
import { BoardRefusal }                                                  from '../BoardRefusal.ts';
import { PIPELINE_SETUP_STEPS }                                          from '../constants/PipelineSetupVocabulary.ts';

function stepIndexOf(step: PipelineSetupStep): number {
  return PIPELINE_SETUP_STEPS.indexOf(step);
}

function stepStateOf(setup: Readonly<PipelineSetup>, step: PipelineSetupStep): PipelineSetupStepState {
  return setup.stepStates[step];
}

function agentCopyOf(agent: Readonly<PipelineAgent>): PipelineAgent {
  return { vendor: agent.vendor, program: 'pinned' in agent.program ? { pinned: agent.program.pinned } : { follows: 'machine' } };
}

function billingCopyOf(billing: PipelineBilling): PipelineBilling {
  if (billing.mode === 'api' && billing.maxBudgetUsd !== undefined && !(billing.maxBudgetUsd > 0)) {
    throw new BoardRefusal({ reason: 'billing-cap-not-positive', maxBudgetUsd: billing.maxBudgetUsd });
  }
  return { ...billing };
}

/** A cap on each launch must be a positive number of dollars; no cap is no limit. */
function billingCapIsValid(billing: Readonly<PipelineBilling>): boolean {
  return billing.mode !== 'api' || billing.maxBudgetUsd === undefined || billing.maxBudgetUsd > 0;
}

export const PipelineSetupUtil = Object.freeze({
  stepIndexOf,
  stepStateOf,
  agentCopyOf,
  billingCopyOf,
  billingCapIsValid,
});
