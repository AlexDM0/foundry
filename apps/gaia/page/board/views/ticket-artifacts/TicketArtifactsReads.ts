/**
 * How a ticket's pages read through the relay: the reader a DOM spec swaps, what a painted screen shows as read since a server render runs
 * no read, and one read again whenever its key changes, with the sentence of a read that failed.
 */
import {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react';

import type { GaiaArtifactStoragesDocument, GaiaTicketArtifactsDocument }            from '../../../@types/board/TicketArtifactsDocuments.ts';
import type { GaiaTicketCodeChangeDocument }                                         from '../../../@types/board/TicketCodeChangeDocuments.ts';
import { TicketArtifactsClient, type TicketArtifactsRead, type TicketFolderOpening } from '../../api/TicketArtifactsClient.ts';
import { BoardTrackerContext }                                                       from '../../shared/routing/BoardRouteLinks.ts';

/** Reads a tracker's ticket artifacts; a DOM spec hands its own relay. */
export type TicketArtifactsReader = (trackerId: string) => TicketArtifactsClient;

export const TicketArtifactsReaderContext = createContext<TicketArtifactsReader>((trackerId) => TicketArtifactsClient.create(trackerId));

/** What a painted screen shows as read and as opened, since a server render runs no read and no click. */
export interface PaintedTicketArtifacts {
  readonly artifacts?:         GaiaTicketArtifactsDocument;
  readonly fileText?:          string;
  readonly storages?:          GaiaArtifactStoragesDocument;
  /** How "Open the ticket's folder" ended, as after a press that Gaia could not carry out. */
  readonly folderOpening?:     TicketFolderOpening;
  /** A file's text by `<file name>@<version>`, for the approval's previews and changes. */
  readonly fileTexts?:         Readonly<Record<string, string>>;
  /** The files of an approval whose changes since signed off are shown. */
  readonly openedChanges?:     readonly string[];
  /** The version of each file the approval showed first, as if the screen had stood open since. */
  readonly shownVersions?:     Readonly<Record<string, string>>;
  /** The notes written in the approval of the code's field. */
  readonly codeApprovalNotes?: string;
  /** The ticket's change, with who made each commit and its diff, as the approval of the code reads it. */
  readonly codeChange?:        GaiaTicketCodeChangeDocument;
  /** The diff shown open, as after "Open the diff". */
  readonly diffIsOpen?:        boolean;
}

export const PaintedTicketArtifactsContext = createContext<PaintedTicketArtifacts>({});

export type Reading<Read> = { readonly state: 'reading' } | { readonly state: 'read'; readonly reading: Read } | { readonly state: 'failed'; readonly sentence: string };

const READ_FAILURE_SENTENCES = {
  'unreadable':  'Gaia cannot read this ticket\'s artifacts. Reload the page to read them again.',
  'unreachable': 'Gaia could not be reached. Reload the page once it answers.',
  'no-session':  'This window\'s session ended. Reload the page to open a new one.',
} as const;

function readingOf<Read>(read: TicketArtifactsRead<Read>, unreadableSentence: string): Reading<Read> {
  if (read.verdict === 'read') return { state: 'read', reading: read.reading };
  if (read.verdict === 'unreadable') return { state: 'failed', sentence: unreadableSentence };
  return { state: 'failed', sentence: read.verdict === 'refused' ? read.refusal : READ_FAILURE_SENTENCES[read.verdict] };
}

/**
 * One read through the relay, again whenever `key` changes; a painted reading is shown as read and nothing is asked. With
 * `keepsLastReading` the last reading stands while the next one is read, so a page read again keeps its place.
 */
export function useArtifactsRead<Read>(
  key: string | null,
  painted: Read | undefined,
  read: (client: TicketArtifactsClient) => Promise<TicketArtifactsRead<Read>>,
  keepsLastReading = false,
  unreadableSentence: string = READ_FAILURE_SENTENCES.unreadable,
): Reading<Read> {
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(TicketArtifactsReaderContext);
  const [keyed, setKeyed] = useState<{ readonly key: string; readonly reading: Reading<Read> } | null>(null);
  useEffect(() => {
    if (key === null || trackerId === null || painted !== undefined) return undefined;
    let isMounted = true;
    void read(reader(trackerId)).then((answer) => {
      if (isMounted) setKeyed({ key, reading: readingOf(answer, unreadableSentence) });
    });
    return () => {
      isMounted = false;
    };
  }, [key, trackerId, reader, painted, read, unreadableSentence]);
  if (painted !== undefined) return { state: 'read', reading: painted };
  if (keyed === null) return { state: 'reading' };
  return keyed.key === key || (keepsLastReading && keyed.reading.state === 'read') ? keyed.reading : { state: 'reading' };
}
