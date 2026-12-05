/** A setup opened on a board with its draft's constitution written, the start most Apply specs need: the record's id and the draft's revision. */
import type { CopyableAgentStep } from '../domain/tracker-model/@types/Pipeline.ts';
import type { MainConstitution }  from '../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }             from '../domain/tracker-model/Board.ts';

export interface DraftedSetup {
  setupId:       string;
  draftRevision: number;
}

/** No billing and no agent: the setup stands at Billing, which no Apply spec walks. */
export function openedSetupOf(board: Board, at: string): string {
  return board.openSetup({
    agent: null, agentNotFound: null, billing: null, offeredBillingModesOf: () => [], replacesUnreadablePipeline: false
  }, at).setup.setupId;
}

/** User's text of `forge/constitution.md` written into the setup's draft, as the main line holds `mainConstitution`, or no file. */
export function constitutionWrittenInto(board: Board, markdown: string, at: string, mainConstitution: MainConstitution | null = null): number {
  const onMainLine = mainConstitution === null ? null : { markdown: mainConstitution.markdown, blob: mainConstitution.blob };
  const { draft } = board.editPipelineDraft({
    by:                          'user',
    through:                     'command-line',
    revision:                    null,
    edits:                       [{ kind: 'write-board-document', document: { kind: 'constitution' }, markdown }],
    boardDocumentsOnTheMainLine: [{ document: { kind: 'constitution' }, onMainLine }],
  }, () => null, at);
  return draft?.revision ?? 0;
}

/** A setup opened and its constitution written. */
export function setupWithAConstitutionOf(board: Board, markdown: string, at: string, mainConstitution: MainConstitution | null = null): DraftedSetup {
  const setupId = openedSetupOf(board, at);
  return { setupId, draftRevision: constitutionWrittenInto(board, markdown, at, mainConstitution) };
}

/** Copies of forge's default instructions of `agentSteps` made in the setup's draft, as the main line holds none of them: the draft's revision. */
export function copiesMadeInto(board: Board, agentSteps: readonly CopyableAgentStep[], defaultMarkdown: string, at: string): number {
  const { draft } = board.editPipelineDraft({
    by:                          'user',
    through:                     'command-line',
    revision:                    null,
    edits:                       agentSteps.map((agentStep) => ({ kind: 'copy-instructions', agentStep })),
    boardDocumentsOnTheMainLine: agentSteps.map((agentStep) => ({ document: { kind: 'instructions-copy', agentStep }, onMainLine: null })),
    defaultInstructions:         agentSteps.map((agentStep) => ({ agentStep, markdown: defaultMarkdown, contentHash: 'c4d9'.repeat(16) })),
  }, () => null, at);
  return draft?.revision ?? 0;
}
