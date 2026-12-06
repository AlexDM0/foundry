/**
 * A ticket's wait at a hook point as a view shows it: each hook of the list it entered with, where the hook stands, its runs and User's
 * moves on it at this wait, the reds User accepted, and the moves User may make now. Values only; a client words them.
 */
import type { HookMoveByHand } from '../BoardRefusal.ts';
import type { HookPointName }  from './HookPoint.ts';
import type { Hook }           from './Pipeline.ts';

export type TicketHookStanding = 'due' | 'running' | 'passed' | 'said-no' | 'could-not-run';

/** How a hook's run ended; an end that reached no verdict is a run that could not run. */
export type TicketHookRunOutcome = 'said-yes' | 'said-no' | 'could-not-run';

export interface TicketHookRun {
  jobId:      string;
  launchedAt: string;
  /** `null` while the run goes on. */
  outcome:    TicketHookRunOutcome | null;
  cause:      string | null;
  findings:   readonly string[];
  endedAt:    string | null;
}

export interface TicketHookMoveByHand {
  move:   HookMoveByHand;
  by:     string;
  reason: string;
  at:     string;
}

/** User's accept of a hook's red: which run's no was accepted, by whom and why. */
export interface TicketHookRedAccept {
  jobId:  string;
  by:     string;
  reason: string;
  at:     string;
}

export interface TicketHookView {
  hook:          Readonly<Hook>;
  standing:      TicketHookStanding;
  /** Set with `could-not-run`. */
  cause:         string | null;
  /** Set with `said-no`. */
  findings:      readonly string[];
  runs:          readonly TicketHookRun[];
  movesByHand:   readonly TicketHookMoveByHand[];
  offers:        readonly HookMoveByHand[];
  redsAccepted:  readonly TicketHookRedAccept[];
  /** User may accept the hook's red now: it said no, and its no halts for User. */
  acceptOffered: boolean;
}

export interface TicketHookPointView {
  hookPoint:       HookPointName;
  enteredAt:       string;
  pipelineVersion: number | null;
  hooks:           readonly TicketHookView[];
}
