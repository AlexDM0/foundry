/**
 * A ticket at a hook point: the seven hook points between the pipeline's rows, the path a ticket entered one by, what was handed over there,
 * and the stored state a waiting ticket carries. Kept apart from the pipeline's and the ticket's types, which both name a hook point.
 */

export type HookPointName =
  | 'after-the-spec-or-ticket-step'
  | 'after-the-plan'
  | 'after-the-ticket'
  | 'after-the-build'
  | 'after-the-review'
  | 'after-approve-the-code'
  | 'after-the-merge';

/** The path a ticket entered its hook point by, which decides the move made when it leaves. */
export type HookPointEntry =
  | 'submitted' | 'readied-by-user' | 'finder-abandoned' | 'document-ready'
  | 'committed' | 'reopened' | 'track-merge-filed'
  | 'built' | 'reviewed' | 'regated' | 'requeued'
  | 'accepted' | 'track-queued'
  | 'released' | 'delivered-by-hand';

/** How a ticket left its hook point: its hooks passed, a blocking hook's no returned the work, or a move by hand took it back out of the flow. */
export type HookPointLeaving = 'passed' | 'returned' | 'abandoned' | 'reopened' | 'unreadied' | 'moved-back' | 'set-by-hand';

/** The code handed over at a hook point from the build on: its commit and tree where the entering hold read them, and where it lands. */
export interface HandedOverCode {
  commit: string | null;
  tree:   string | null;
  target: string;
}

/** Written when a ticket waits at a hook point and removed when it leaves; a ticket between hook points carries none. */
export interface TicketAtHookPoint {
  hookPoint:       HookPointName;
  entry:           HookPointEntry;
  /** The version whose list it entered with: its own in the Ticket phase, else the applied one; `null` while none was. */
  pipelineVersion: number | null;
  enteredAt:       string;
  handedOver:      HandedOverCode | null;
}
