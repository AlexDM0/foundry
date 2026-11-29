import type { GitRunFailure } from '../../lib/git/@types/GitProblem.ts';

/** Why a track's worktree could not be made ready, as a code and the paths it names; `src/adapters/` words it. */
export type TrackWorktreeProblem =
  | GitRunFailure
  | { readonly code: 'leftover-not-a-checkout'; readonly path: string }
  | { readonly code: 'checkout-of-another-branch'; readonly path: string; readonly expectedBranch: string };
