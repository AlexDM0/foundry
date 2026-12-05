/**
 * The setup's pipeline agent hears a move of User's in the same hold, so its next turn starts from it: the setup's own moves, a check or a
 * benchmark of its draft that ended, and every change of the setup's draft, by an edit or by a `gate` verb.
 */
import type { PipelineDraftChanged, PipelineSetupChanged } from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { GateProfileRun }                             from '../../domain/tracker-model/@types/GateProfile.ts';
import type { DraftEdit }                                  from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { Board }                                      from '../../domain/tracker-model/Board.ts';
import type { ControlContext, SetupMessage }               from '../../shared/@types/ControlContext.ts';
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

/**
 * A benchmark of a gate of the open setup's draft that ended by itself, told to the setup's agent; a stopped run, a gate of the applied
 * pipeline or a run with no open setup tells no one.
 */
export function profileEndedToTheSetupAgent(
  board: Board, run: Readonly<GateProfileRun>, setupMessageWordingOf: (message: SetupMessage) => string, at: string,
): void {
  const setup = board.pipelineSetup();
  if (setup === null || !run.fromDraft || board.pipelineDraft()?.purpose !== 'setup') return;
  if (run.state === 'queued' || run.state === 'running' || run.state === 'stopped' || run.elapsedMilliseconds === null) return;
  const text = setupMessageWordingOf({
    kind:                'profile-ended',
    setupId:             setup.setupId,
    gateId:              run.gateId,
    gateName:            run.gate.name,
    phase:               run.phase,
    ending:              run.state,
    elapsedMilliseconds: run.elapsedMilliseconds,
  });
  messagedToTheSetupAgent({ setup, logged: [] }, board, text, at);
}
