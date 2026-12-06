import type { BringUpAbandonCause, CodeAskedAgainCause, CodeReviewStart } from '../@types/CodeApproval.ts';

export const CODE_REVIEW_STARTS = ['up-to-date', 'as-it-is', 'brought-up-to-date', 'bring-up-abandoned'] as const satisfies readonly CodeReviewStart[];

export const BRING_UP_ABANDON_CAUSES = [
  'red-past-its-count',
  'cannot-resolve',
  'review-as-it-was-before',
  'stopped-by-user',
] as const satisfies readonly BringUpAbandonCause[];

export const CODE_ASKED_AGAIN_CAUSES = ['agent-change-at-the-merge', 'changed-after-the-sign-off'] as const satisfies readonly CodeAskedAgainCause[];
