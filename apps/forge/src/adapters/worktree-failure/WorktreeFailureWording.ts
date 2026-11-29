import { GitProblemWording }            from '../GitProblemWording.ts';
import type { WorktreeCreationFailure } from './@types/WorktreeCreationFailure.ts';

function sentenceOf(failure: WorktreeCreationFailure): string {
  switch (failure.code) {
    case 'worktree-add-refused': return failure.gitMessage;
    case 'git-did-not-run':      return 'git did not run';
    default:                     return GitProblemWording.sentenceOf(failure);
  }
}

export const WorktreeFailureWording = Object.freeze({ sentenceOf });
