/**
 * The setup's pipeline agent hears a move of User's in the same hold, so its next turn starts from it: the setup's own moves, a check that
 * ended, and every change of the setup's draft, by an edit or by a `gate` verb.
 */
import type { PipelineDraftChanged, PipelineSetupChanged } from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { DraftEdit }                                  from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { Board }                                      from '../../domain/tracker-model/Board.ts';
import type { ControlContext }                             from '../../shared/@types/ControlContext.ts';
import type { BoardTransaction }                           from '../tracker/BoardTransaction.ts';

/** A live agent takes a message unless it is stopping; an ended one only when a stop closed it, so the message opens it again. */
export function agentTakesAMessage(board: Board, agentJobId: string): boolean {
  const live = board.jobById(agentJobId);
  if (live !== undefined) return live.state !== 'stopping';
  return board.endedJobOutcomeOf(agentJobId)?.outcome === 'closed';
}

/** The record's agent gets `text` as Hephaestus; a record whose agent takes no message is returned as it was. */
export function messagedToTheSetupAgent(changed: PipelineSetupChanged, board: Board, text: string, at: string): PipelineSetupChanged {
  const { agentJobId } = changed.setup;
  if (agentJobId === null || !agentTakesAMessage(board, agentJobId)) return changed;
  const messaged = board.messageJobAsHephaestus(agentJobId, text, at);
  return { setup: changed.setup, logged: [...changed.logged, ...messaged.logged] };
}

/** User's change of the setup's draft, with the constitution it wrote, if any; a change of an edit draft messages no one. */
export function messagedToTheSetupAgentOf<Changed extends Pick<PipelineDraftChanged, 'logged'>>(
  changed: Changed,
  change: BoardTransaction,
  context: ControlContext,
  edits: readonly DraftEdit[],
): Changed {
  const setup = change.board.pipelineSetup();
  const draft = change.board.pipelineDraft();
  const lastChange = draft?.changes.at(-1);
  if (setup === null || draft?.purpose !== 'setup') return changed;
  const constitution = edits.findLast((edit) => edit.kind === 'write-board-document' && edit.document.kind === 'constitution');
  const text = context.setupMessageWordingOf({
    kind:          'setup-draft-changed',
    setupId:       setup.setupId,
    draftRevision: draft.revision,
    editKinds:     lastChange?.editKinds ?? [],
    rows:          lastChange?.rows ?? [],
    constitution:  constitution?.kind === 'write-board-document' ? constitution.markdown : null,
  });
  const messaged = messagedToTheSetupAgent({ setup, logged: changed.logged }, change.board, text, change.at);
  return { ...changed, logged: messaged.logged };
}
