/**
 * The constitution step's model, pure: whether the agent still writes the first draft, which forge's hold says.
 */
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';

/** Forge holds Continue while the agent writes: before the draft holds a constitution, the editor says it writes the first draft. */
function agentWrites(setup: Pick<BoardPipelineSetupDocument, 'continueHold'>): boolean {
  return setup.continueHold?.kind === 'agent-writing';
}

export const ConstitutionStepModel = Object.freeze({ agentWrites, });
