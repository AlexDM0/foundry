/**
 * Which document is an agent's instructions: one of six steps whose default a board may copy, a hook's own document, or one of the three
 * agents on forge's fixed instructions, which no board changes or sees.
 */
import type { HookId } from './Pipeline.ts';

export type CopyableAgentStep = 'spec' | 'ticket' | 'plan' | 'builder' | 'reviewer' | 're-review';

export const COPYABLE_AGENT_STEPS: readonly CopyableAgentStep[] = Object.freeze(['spec', 'ticket', 'plan', 'builder', 'reviewer', 're-review']);

export type FixedAgent = 'product-owner' | 'pipeline-agent' | 'assistant';

export const FIXED_AGENTS: readonly FixedAgent[] = Object.freeze(['product-owner', 'pipeline-agent', 'assistant']);

/** The one document that is an agent's instructions, before it is read. */
export type InstructionsSource =
  | { kind: 'default'; agentStep: CopyableAgentStep }
  | { kind: 'board-copy'; agentStep: CopyableAgentStep }
  | { kind: 'hook'; hookId: HookId }
  | { kind: 'fixed'; agent: FixedAgent };

/** Whose instructions a job's agent reads: a step whose copy or default it reads, a hook's own document, or a fixed agent's. */
export type InstructionsAgent = { kind: 'step'; agentStep: CopyableAgentStep } | { kind: 'hook' } | { kind: 'fixed'; agent: FixedAgent };
