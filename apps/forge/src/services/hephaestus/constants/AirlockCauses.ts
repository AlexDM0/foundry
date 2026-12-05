export const MERGE_REFUSED_CAUSES = {
  outOfCalls:       'out-of-calls',
  cannotResolve:    'cannot-resolve',
  unresolved:       'merge-unresolved',
  noReport:         'no-report',
  reReviewFailed:   're-review-failed',
  gitFailed:        'git-failed',
  mergeBehindTrack: 'merge-behind-track',
} as const;

/** The causes a merge job ends with when it frees its slot and its ticket waits in the queue again. */
export const REQUEUE_CAUSES = {
  orphaned:       'orphaned',
  targetMoved:    'target-moved',
  targetHeld:     'target-held',
  gateSetChanged: 'gate-set-changed',
} as const;

export const RED_RESUMES_SPENT_CAUSE = 'red-resumes-spent';

/** The first red of a gate step set to halt for User, which returns no work. */
export const GATE_HALTS_FOR_YOU_CAUSE = 'gate-halts-for-you';
