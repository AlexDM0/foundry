/** The setup record's plain readings and copies: its steps' order and states, and the agent and billing it keeps. */
import type { PipelineAgent, PipelineBilling } from '../@types/Pipeline.ts';
import type {
  PipelineSetup,
  PipelineSetupStep,
  PipelineSetupStepState,
  SourceAnnotation
} from '../@types/PipelineSetup.ts';
import { BoardRefusal }         from '../BoardRefusal.ts';
import { PIPELINE_SETUP_STEPS } from '../constants/PipelineSetupVocabulary.ts';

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

function linesOf(markdown: string): string[] {
  return markdown.split(/\r?\n/u);
}

function occurrencesOf(markdown: string, lineText: string): number {
  return linesOf(markdown).filter((line) => line === lineText).length;
}

/** An annotation keeps its line while that line's text still occurs at least `occurrence` times; an edited line loses its tag. */
function reanchoredAnnotationsOf(markdown: string, annotations: readonly SourceAnnotation[]): SourceAnnotation[] {
  return annotations.filter((annotation) => occurrencesOf(markdown, annotation.lineText) >= annotation.occurrence).map((annotation) => ({ ...annotation }));
}

export const PipelineSetupUtil = Object.freeze({
  stepIndexOf,
  stepStateOf,
  agentCopyOf,
  billingCopyOf,
  occurrencesOf,
  reanchoredAnnotationsOf,
});
