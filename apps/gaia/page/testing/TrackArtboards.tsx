/**
 * Test-only: the four artboards of the Tracks design, ticket review with Where it lands, the intake's proposed track, Epics with its
 * Tracks section and a proto-track's page, each as the board it paints from, the route it shows and the chats it shows.
 */
import type { BoardDocument }                from '../@types/board/BoardDocument.ts';
import type { BoardTranscriptEntryDocument } from '../@types/board/ConversationDocument.ts';
import { exampleTranscriptEntry }            from '../board/testing/TranscriptEntryFixture.ts';
import type { BoardRoute }                   from '../shared/BoardRouter.ts';
import {
  SEARCH_REINDEX_TRACK_KEY,
  STOREFRONT_INTAKE_BOARD,
  STOREFRONT_INTAKE_JOB_ID,
  STOREFRONT_REVIEWED_TICKET_ID,
  STOREFRONT_TICKET_REVIEW_BOARD,
  STOREFRONT_TRACKS_BOARD
} from './fixtures/storefront-tracks-board.ts';

export type TrackArtboard = 'T1' | 'T2' | 'T3' | 'T4';

export interface TrackScreen {
  readonly artboard:    TrackArtboard;
  readonly title:       string;
  /** The artboard's file among the owner's drawings of the Tracks design. */
  readonly designFile:  string;
  readonly board:       BoardDocument;
  readonly boardRoute:  BoardRoute;
  /** The chats the screen shows, by their job id. */
  readonly transcripts: ReadonlyMap<string, readonly BoardTranscriptEntryDocument[]>;
}

/** User asks to keep the rewrite off main, and the product owner proposes the track, then makes it a proto-track. */
const INTAKE_TRANSCRIPT: readonly BoardTranscriptEntryDocument[] = [
  exampleTranscriptEntry({
    cursor: '1.1',
    role:   'user',
    text:   'The storage rewrite will leave checkout broken for weeks in between. Keep all of it off main until the new engine holds, then '
      + 'ship it in one go.',
  }),
  exampleTranscriptEntry({
    cursor: '1.2',
    role:   'assistant',
    text:   'I split the rewrite into eight drafts, from the write-ahead log to removing the old engine, and filed one more for the migration '
      + 'notes.\n\nThe eight do not leave the main line working until the last one lands, so I propose a new track for them, Storage engine '
      + 'rewrite. They build on its branch and reach main only when you merge the track. The migration notes are useful today, so I left '
      + 'that draft on the main line.',
  }),
  exampleTranscriptEntry({ cursor: '1.3', role: 'turn-end', text: '' }),
  exampleTranscriptEntry({ cursor: '2.1', role: 'user', text: 'Good. Make it a proto-track: while it is unfinished the end-to-end suite will fail anyway.' }),
  exampleTranscriptEntry({
    cursor: '2.2',
    role:   'assistant',
    text:   'Done: the track is a proto-track. It runs the board\'s gates, as every track does.',
  }),
  exampleTranscriptEntry({ cursor: '2.3', role: 'turn-end', text: '' }),
];

const NO_TRANSCRIPTS: ReadonlyMap<string, readonly BoardTranscriptEntryDocument[]> = new Map();

export const TRACK_SCREENS: readonly TrackScreen[] = [
  {
    artboard:    'T1',
    title:       'Ticket review, the product owner proposes a track',
    designFile:  'Main.dc.html',
    board:       STOREFRONT_TICKET_REVIEW_BOARD,
    boardRoute:  { tab: 'tickets', item: `ticket/${STOREFRONT_REVIEWED_TICKET_ID}` },
    transcripts: NO_TRANSCRIPTS,
  },
  {
    artboard:    'T2',
    title:       'Intake, drafts on a proposed track',
    designFile:  'ReviewToggle.dc.html',
    board:       STOREFRONT_INTAKE_BOARD,
    boardRoute:  { tab: 'intake', item: STOREFRONT_INTAKE_JOB_ID },
    transcripts: new Map([[STOREFRONT_INTAKE_JOB_ID, INTAKE_TRANSCRIPT]]),
  },
  {
    artboard:    'T3',
    title:       'Epics, tracks first',
    designFile:  'Epics.dc.html',
    board:       STOREFRONT_TRACKS_BOARD,
    boardRoute:  { tab: 'epics', item: null },
    transcripts: NO_TRANSCRIPTS,
  },
  {
    artboard:    'T4',
    title:       'A proto-track and its merge',
    designFile:  'Track.dc.html',
    board:       STOREFRONT_TRACKS_BOARD,
    boardRoute:  { tab: 'epics', item: `track/${SEARCH_REINDEX_TRACK_KEY}` },
    transcripts: NO_TRANSCRIPTS,
  },
];
