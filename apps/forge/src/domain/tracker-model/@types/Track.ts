/** `normal` runs the board's gates; `proto` runs the track's own gate set, stored in `pipeline.json` under its epic key. */
export type TrackKind = 'normal' | 'proto';

/** The two tickets a track's own commands file: the merge of the track to main, and main brought into the track. */
export type TrackMergeKind = 'merge-to-main' | 'bring-main-in';

/** Why a waiting kind switch went without firing. */
export type TrackKindPendingCause =
  | 'user' | 'ticket-left-the-track' | 'ticket-abandoned' | 'ticket-settled-by-hand' | 'proto-track-beside-entities' | 'track-merged';

/** A kind switch applied inside the hold that lands `afterTicketId` on the track. */
export interface PendingTrackKindSwitch {
  kind:          TrackKind;
  afterTicketId: string;
}

/** What an epic carries while it is a track; absent on a plain epic. */
export interface TrackMark {
  kind:               TrackKind;
  pendingKindSwitch?: PendingTrackKindSwitch;
}

/** A filer's proposed new track, kept on a draft until the ticket moves to committed. */
export interface TrackProposal {
  epicKey: string;
  title:   string;
  kind:    TrackKind;
  reason?: string;
}

/** Where a ticket lands: derived from its epics and their marks, never stored. */
export type TicketLine =
  | { kind: 'main-line' }
  | { kind: 'track'; epicKey: string; merge?: TrackMergeKind };

/** What User or the product owner chooses for a ticket no agent has picked up. */
export type TicketLineChoice =
  | { kind: 'main-line' }
  | { kind: 'track'; epicKey: string }
  | { kind: 'new-track'; proposal: TrackProposal };

/** `merging-to-main`: an open merge-to-main ticket freezes the track. */
export type TrackState = 'open' | 'merging-to-main';

/**
 * Whether a ticket's newest green was judged by the gate set its track runs now (by phase hash): a client words `current` by the
 * track's kind. A switch between two identical sets (normal to a fresh proto copy) keeps the green `current`: it ran the same gates.
 */
export type TicketGateSet = 'current' | 'an-earlier-set' | 'none-yet';

/** A track ticket whose dependency on another line was delivered after main last came into the track: the track lacks that code. */
export interface DependencyNotBroughtIn {
  ticketId:           string;
  dependencyTicketId: string;
}

/** A track as the Board reads it from its epic and the tickets naming it. */
export interface TrackFacts {
  epicKey:                  string;
  kind:                     TrackKind;
  pendingKindSwitch:        PendingTrackKindSwitch | null;
  state:                    TrackState;
  /** Every ticket on the track, the track-merge tickets included, in id order. */
  ticketIds:                string[];
  /** Those neither reviewed, delivered nor abandoned. */
  unsettledTicketIds:       string[];
  mergeTicketId:            string | null;
  bringMainInTicketId:      string | null;
  /** When the epic got its mark, or the newest bring-main-in landing on the track, whichever is later. */
  mainLastInAt:             string;
  ticketGateSets:           Array<{ ticketId: string; gateSet: TicketGateSet }>;
  dependenciesNotBroughtIn: DependencyNotBroughtIn[];
}

/** The four commands a track takes; `track-kind-set` is judged as a switch to the other kind, applied now. */
export type TrackCommandKind = 'track-merge-to-main' | 'track-bring-main-in' | 'track-kind-set' | 'track-kind-switch-cancel';

/** The title and body of a track-merge ticket, worded outside the domain. */
export interface TrackMergeTicketText {
  title: string;
  body:  string;
}
