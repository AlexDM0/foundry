/** Why a hook's run could not run, as its job's end stores it and the log reads it back. */
export const HOOK_RUN_CAUSES = {
  hookUnknown:      'hook-unknown',
  noCodeHandedOver: 'no-code-handed-over',
  snapshotUnmade:   'code-snapshot-unmade',
  turnBoundReached: 'turn-bound-reached',
  noVerdict:        'no-verdict',
  stopped:          'stopped',
} as const;
