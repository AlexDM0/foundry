/**
 * View mode's reads of the pipeline record through Gaia's relay: every applied version, for the menu of earlier versions, and one version
 * with its definition, for an earlier version opened. Each is read again when its key changes, such as a new applied version. A screen of
 * the visual pass runs no read, so it hands what it shows as read, with view mode's own state at mount.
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

const READ_FAILURE_SENTENCES = {
  'unreadable':  'Gaia cannot read the pipeline\'s versions. Reload the page to read them again.',
  'unreachable': 'Gaia could not be reached. The versions are read again once it answers.',
  'no-session':  'This window\'s session ended. Reload the page to open a new one.',
} as const satisfies Readonly<Record<Exclude<PipelineRecordRead<unknown>['verdict'], 'read' | 'refused'>, string>>;

function recordReadingOf<Reading>(read: PipelineRecordRead<Reading>): RecordReading<Reading> {
  if (read.verdict === 'read') return { state: 'read', reading: read.reading };
  return { state: 'failed', sentence: read.verdict === 'refused' ? read.refusal : READ_FAILURE_SENTENCES[read.verdict] };
}

/** The newest answer, kept with the key it was read for, so an answer for an earlier key is never shown. */
interface KeyedReading<Reading> {
  readonly key:     string;
  readonly reading: RecordReading<Reading>;
}

type RecordReadOf<Reading> = (client: PipelineRecordClient) => Promise<PipelineRecordRead<Reading>>;

function useRecordRead<Reading>(key: string | null, painted: Reading | undefined, read: RecordReadOf<Reading>): RecordReading<Reading> {
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(PipelineRecordReaderContext);
  const client = useMemo(() => (trackerId === null ? null : reader(trackerId)), [reader, trackerId]);
  const [keyed, setKeyed] = useState<KeyedReading<Reading> | null>(null);
  useEffect(() => {
    if (key === null || client === null || painted !== undefined) return undefined;
    let isMounted = true;
    void read(client).then((answer) => {
      if (isMounted) setKeyed({ key, reading: recordReadingOf(answer) });
    });
    return () => {
      isMounted = false;
    };
  }, [client, key, painted, read]);
  if (painted !== undefined) return { state: 'read', reading: painted };
  return keyed !== null && keyed.key === key ? keyed.reading : { state: 'reading' };
}

const readVersions = (client: PipelineRecordClient): Promise<PipelineRecordRead<BoardPipelineVersionsDocument>> => client.readVersions();

/** Every applied version, read again whenever `rereadKey` changes, such as when another version is applied. */
export function useVersionsReading(rereadKey: string): RecordReading<BoardPipelineVersionsDocument> {
  return useRecordRead(rereadKey, usePaintedViewMode().versions, readVersions);
}

/** One version with its definition; `null` reads nothing. */
export function useVersionReading(versionNumber: number | null): RecordReading<BoardPipelineVersionReadingDocument> {
  const painted = usePaintedViewMode().versionReadings;
  const paintedReading = versionNumber === null ? undefined : painted?.get(versionNumber);
  const read = useMemo(() => (client: PipelineRecordClient) => client.readVersion(versionNumber ?? 0), [versionNumber]);
  return useRecordRead(versionNumber === null ? null : String(versionNumber), paintedReading, read);
}
