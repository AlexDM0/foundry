/**
 * View mode's reads of the pipeline record through Gaia's relay: every applied version, for the menu of earlier versions, and one version
 * with its definition, for an earlier version opened. Each is read again when its key changes, and every few seconds while Gaia cannot
 * be reached. A screen of the visual pass runs no read, so it hands what it shows as read, with view mode's own state at mount.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import type { BoardPipelineVersionReadingDocument, BoardPipelineVersionsDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { PipelineRecordClient, type PipelineRecordRead }                           from '../../../api/PipelineRecordClient.ts';
import { useBoardClock }                                                           from '../../../shared/BoardClock.ts';
import { BoardTrackerContext }                                                     from '../../../shared/routing/BoardRouteLinks.ts';

/** Reads a tracker's pipeline record; a DOM spec hands its own relay. */
export type PipelineRecordReader = (trackerId: string) => PipelineRecordClient;

export const PipelineRecordReaderContext = createContext<PipelineRecordReader>((trackerId) => PipelineRecordClient.create(trackerId));

/** What a painted screen shows: the record as read, and view mode's state at mount, since a server render runs no read and no effect. */
export interface PaintedViewMode {
  readonly versions?:          BoardPipelineVersionsDocument;
  readonly versionReadings?:   ReadonlyMap<number, BoardPipelineVersionReadingDocument>;
  readonly menuIsOpen?:        boolean;
  readonly rollbackIsAsked?:   boolean;
  readonly helpIsOpen?:        boolean;
  readonly openDetailRowKeys?: readonly string[];
}

export const PaintedViewModeContext = createContext<PaintedViewMode>({});

export function usePaintedViewMode(): PaintedViewMode {
  return useContext(PaintedViewModeContext);
}

export type RecordReading<Reading> =
  | { readonly state: 'reading' }
  | { readonly state: 'read'; readonly reading: Reading }
  | { readonly state: 'failed'; readonly sentence: string };

type ReadFailureSentences = Readonly<Record<Exclude<PipelineRecordRead<unknown>['verdict'], 'read' | 'refused'>, string>>;

const SESSION_ENDED_SENTENCE = 'This window\'s session ended. Reload the page to open a new one.';

const VERSIONS_FAILURE_SENTENCES: ReadFailureSentences = {
  'unreadable':  'Gaia cannot read the pipeline\'s versions. Reload the page to read them again.',
  'unreachable': 'Gaia could not be reached. The versions are read again once it answers.',
  'no-session':  SESSION_ENDED_SENTENCE,
};

const VERSION_FAILURE_SENTENCES: ReadFailureSentences = {
  'unreadable':  'Gaia cannot read this version. Reload the page to read it again.',
  'unreachable': 'Gaia could not be reached. This version is read again once it answers.',
  'no-session':  SESSION_ENDED_SENTENCE,
};

/** How long a read that could not reach Gaia waits before it asks again. */
const UNREACHABLE_RETRY_MILLISECONDS = 5_000;

function recordReadingOf<Reading>(read: PipelineRecordRead<Reading>, failureSentences: ReadFailureSentences): RecordReading<Reading> {
  if (read.verdict === 'read') return { state: 'read', reading: read.reading };
  return { state: 'failed', sentence: read.verdict === 'refused' ? read.refusal : failureSentences[read.verdict] };
}

/** The newest answer, kept with the key it was read for, so an answer for an earlier key is never shown. */
interface KeyedReading<Reading> {
  readonly key:     string;
  readonly reading: RecordReading<Reading>;
}

type RecordReadOf<Reading> = (client: PipelineRecordClient) => Promise<PipelineRecordRead<Reading>>;

function useRecordRead<Reading>(
  key: string | null,
  painted: Reading | undefined,
  read: RecordReadOf<Reading>,
  failureSentences: ReadFailureSentences
): RecordReading<Reading> {
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(PipelineRecordReaderContext);
  const clock = useBoardClock();
  const client = useMemo(() => (trackerId === null ? null : reader(trackerId)), [reader, trackerId]);
  const [keyed, setKeyed] = useState<KeyedReading<Reading> | null>(null);
  const [unreachableRetryCount, setUnreachableRetryCount] = useState(0);
  useEffect(() => {
    if (key === null || client === null || painted !== undefined) return undefined;
    let isMounted = true;
    let cancelRetry = (): void => undefined;
    void read(client).then((answer) => {
      if (!isMounted) return;
      setKeyed({ key, reading: recordReadingOf(answer, failureSentences) });
      if (answer.verdict === 'unreachable') cancelRetry = clock.after(UNREACHABLE_RETRY_MILLISECONDS, () => setUnreachableRetryCount((count) => count + 1));
    });
    return () => {
      isMounted = false;
      cancelRetry();
    };
  }, [client, clock, key, painted, read, failureSentences, unreachableRetryCount]);
  if (painted !== undefined) return { state: 'read', reading: painted };
  return keyed !== null && keyed.key === key ? keyed.reading : { state: 'reading' };
}

const readVersions = (client: PipelineRecordClient): Promise<PipelineRecordRead<BoardPipelineVersionsDocument>> => client.readVersions();

/** Every applied version, read again whenever `rereadKey` changes, such as when another version is applied. */
export function useVersionsReading(rereadKey: string): RecordReading<BoardPipelineVersionsDocument> {
  return useRecordRead(rereadKey, usePaintedViewMode().versions, readVersions, VERSIONS_FAILURE_SENTENCES);
}

/** One version with its definition; `null` reads nothing. */
export function useVersionReading(versionNumber: number | null): RecordReading<BoardPipelineVersionReadingDocument> {
  const painted = usePaintedViewMode().versionReadings;
  const paintedReading = versionNumber === null ? undefined : painted?.get(versionNumber);
  const read = useMemo(() => (client: PipelineRecordClient) => client.readVersion(versionNumber ?? 0), [versionNumber]);
  return useRecordRead(versionNumber === null ? null : String(versionNumber), paintedReading, read, VERSION_FAILURE_SENTENCES);
}
