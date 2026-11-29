/** The port that words a track-merge ticket from its prompt: `cli/` reads the prompts, the control service files the ticket. */
import type { TrackMergeKind, TrackMergeTicketText } from '../../domain/tracker-model/@types/Track.ts';

/** What a track-merge ticket's title and body name: the track, its branch, the main line and the tickets it carries. */
export interface TrackMergeTicketFacts {
  epicKey:     string;
  epicTitle:   string;
  trackBranch: string;
  mainLine:    string;
  ticketIds:   readonly string[];
}

export interface TrackMergeTicketWording {
  textOf(merge: TrackMergeKind, facts: TrackMergeTicketFacts): TrackMergeTicketText;
}
