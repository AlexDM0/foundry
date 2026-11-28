import type { TrackWorktreeProblem } from '../../../shared/@types/TrackWorktreeProblem.ts';

/** Why a job's worktree was not made, as a code and its values; `gitMessage` is git's own text. The writer words it into the stored file. */
export type WorktreeCreationFailure =
  | TrackWorktreeProblem
  | { readonly code: 'worktree-add-refused'; readonly gitMessage: string }
  | { readonly code: 'git-did-not-run' };
