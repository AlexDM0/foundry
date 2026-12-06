/** Why a hook's run could not run, as its job's end stores it and the log reads it back. */
export const HOOK_RUN_CAUSES = {
  hookUnknown:        'hook-unknown',
  noCodeHandedOver:   'no-code-handed-over',
  /** The wait handed code over whose commit it does not name, as a regated or requeued ticket's hand-over does. */
  handedOverNoCommit: 'handed-over-code-has-no-commit',
  /** Its commits waited for its hook point's gates after its ticket left that hook point, so no gate of it could judge them. */
  ticketLeftTheWait:  'ticket-left-the-hook-point',
  snapshotUnmade:     'code-snapshot-unmade',
  /** A run that may change the code found the ticket's worktree away from the commit handed over, or with a change of its own. */
  worktreeUnready:    'worktree-not-at-handed-over-code',
  turnBoundReached:   'turn-bound-reached',
  noVerdict:          'no-verdict',
  stopped:            'stopped',
  /** Its commits were still red at its hook point's gates after the last resume its red handoffs allow. */
  gatesRed:           'gates-red',
  /** A gate of its hook point could not judge its commits, or the gates' prepare step or sandbox failed. */
  gatesCouldNotRun:   'gates-could-not-run',
  /** Git could not read the head or the tree of the worktree it committed in. */
  worktreeUnreadable: 'worktree-unreadable',
} as const;
