/**
 * A queued ticket's code approved by User as the commands do it: its review started on the branch's commit, then the code signed off there
 * with empty notes. For specs whose subject is what happens after the approval.
 */
import type { Logged } from '../domain/tracker-model/@types/BoardChanges.ts';
import type { Board }  from '../domain/tracker-model/Board.ts';

/** A synthetic commit OID for specs whose branch is never read from git. */
export const EXAMPLE_APPROVED_COMMIT = 'c0de0000000000000000000000000000000000a1';

const EMPTY_NOTES_VERSION = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

export function approveTheCodeOf(board: Board, ticketId: string, at: string, commit: string = EXAMPLE_APPROVED_COMMIT): Logged {
  const started = board.startCodeReview(ticketId, 'up-to-date', { branchCommit: commit, commitsBehind: 0 }, at);
  const approved = board.approveTheCode(ticketId, {
    commit, tree: null, target: 'main', notes: { version: EMPTY_NOTES_VERSION, byteCount: 0, content: new Uint8Array() },
  }, at);
  return { logged: [...started.logged, ...approved.logged] };
}
