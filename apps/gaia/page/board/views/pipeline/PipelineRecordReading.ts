/**
 * The pipeline screens' reads of the record through Gaia's relay: every applied version, one version with its definition, and the draft.
 * Each is read again when its key changes, and every few seconds while Gaia cannot be reached. A painted screen runs no read, so it
 * hands what it shows as read, with the screen's own state at mount.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import type { BoardArtifactsReadingDocument } from '../../../@types/board/BoardArtifactsDocuments.ts';
import type {
  BoardAgentStepKeyDocument,
  BoardApprovalStepKeyDocument,
  BoardHookIdDocument,
  BoardHookPointNameDocument,
  BoardPipelineDraftReadingDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineVersionReadingDocument,
  BoardPipelineVersionsDocument
} from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { GaiaArtifactStoragesDocument }             from '../../../@types/board/TicketArtifactsDocuments.ts';
import { PipelineRecordClient, type PipelineRecordRead } from '../../api/PipelineRecordClient.ts';
import { useBoardClock }                                 from '../../shared/BoardClock.ts';
import { BoardTrackerContext }                           from '../../shared/routing/BoardRouteLinks.ts';
import type { PaintedGateDialogs }                       from './dialogs/gates/GateEditing.tsx';

/** Reads a tracker's pipeline record; a DOM spec hands its own relay. */
export type PipelineRecordReader = (trackerId: string) => PipelineRecordClient;

export const PipelineRecordReaderContext = createContext<PipelineRecordReader>((trackerId) => PipelineRecordClient.create(trackerId));

/** What a painted screen shows: the record as read, and the screen's state at mount, since a server render runs no read and no effect. */
export interface PaintedPipelineScreen {
  readonly versions?:              BoardPipelineVersionsDocument;
  readonly versionReadings?:       ReadonlyMap<number, BoardPipelineVersionReadingDocument>;
  readonly menuIsOpen?:            boolean;
  readonly rollbackIsAsked?:       boolean;
  readonly helpIsOpen?:            boolean;
  readonly openDetailRowKeys?:     readonly string[];
  readonly draft?:                 BoardPipelineDraftReadingDocument;
  readonly discardIsAsked?:        boolean;
  /** The Artifacts panel is open, with this row open in it. */
  readonly artifactsPanel?:        { readonly openRowId: string | null };
  /** The storages installed on the machine, as the storage dialog reads them. */
  readonly storages?:              GaiaArtifactStoragesDocument;
  /** The storage dialog is open with this choice picked, `null` for the one in use; another on a board with tickets asks its question. */
  readonly storageDialog?:         { readonly pickedAdapterId: string | null };
  /** The dormant hook points whose kept hooks are shown. */
  readonly openDormantHookPoints?: readonly BoardHookPointNameDocument[];
  /** A hook's dialog is open: a placed hook's, with "May change the code" switched on where asked, or a new one's with its work picked. */
  readonly hookDialog?:
    | { readonly kind: 'edit'; readonly hookId: BoardHookIdDocument; readonly changesTheCode?: boolean }
    | { readonly kind: 'add'; readonly hookPoint: BoardHookPointNameDocument; readonly workDoneBy?: 'agent' | 'script' | 'you' };
  /** An approval's dialog is open, with the menu of one of its lists open where asked. */
  readonly approvalDialog?:      { readonly stepKey: BoardApprovalStepKeyDocument; readonly menuIsOpen?: 'mustSignOff' | 'alsoSee' };
  /** An agent step's dialog is open: with the menu of "Add context" open, a bound typed, or a Delivers entry renamed, where asked. */
  readonly stepDialog?:          PaintedStepDialog;
  /** A hook is lifted, by the pointer or the keyboard, over the hook point it would land at. */
  readonly hookMove?:            { readonly hookId: BoardHookIdDocument; readonly by: 'pointer' | 'keyboard'; readonly toHookPoint: BoardHookPointNameDocument };
  /** The forge refused a move: the hook it returned to, where it was dropped and the forge's sentence. */
  readonly refusedMove?:         { readonly hookId: BoardHookIdDocument; readonly toHookPoint: BoardHookPointNameDocument; readonly refusal: string };
  /** The forge refused "Update pipeline" at a row. */
  readonly updateRefusal?:       { readonly refusal: string; readonly place: BoardPipelineDraftRefusalPlaceDocument };
  /** A gate step's dialog, or a gate's or prepare step's, open at mount. */
  readonly gateDialogs?:         PaintedGateDialogs;
  /** The Gates panel is open, with this row open in it. */
  readonly gatesPanel?:          { readonly openRowId: string | null };
  /** The Board artifacts panel is open, with this row open in it. */
  readonly boardArtifactsPanel?: { readonly openRowId: string | null };
  /** The board artifacts as read. */
  readonly boardArtifacts?:      BoardArtifactsReadingDocument;
  /** The forge refused "Apply pipeline" at once, in its own sentence. */
  readonly applyRefusal?:        string;
}

/** An agent step's dialog as a painted screen draws it at mount. */
export interface PaintedStepDialog {
  readonly stepKey:            BoardAgentStepKeyDocument;
  readonly contextMenuIsOpen?: boolean;
  readonly boundTurns?:        number;
  readonly renamedDelivery?:   { readonly index: number; readonly fileName: string };
}

export const PaintedPipelineScreenContext = createContext<PaintedPipelineScreen>({});

export function usePaintedPipelineScreen(): PaintedPipelineScreen {
  return useContext(PaintedPipelineScreenContext);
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

const DRAFT_FAILURE_SENTENCES: ReadFailureSentences = {
  'unreadable':  'Gaia cannot read the draft. Reload the page to read it again.',
  'unreachable': 'Gaia could not be reached. The draft is read again once it answers.',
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
  return useRecordRead(rereadKey, usePaintedPipelineScreen().versions, readVersions, VERSIONS_FAILURE_SENTENCES);
}

/** One version with its definition; `null` reads nothing. */
export function useVersionReading(versionNumber: number | null): RecordReading<BoardPipelineVersionReadingDocument> {
  const painted = usePaintedPipelineScreen().versionReadings;
  const paintedReading = versionNumber === null ? undefined : painted?.get(versionNumber);
  const read = useMemo(() => (client: PipelineRecordClient) => client.readVersion(versionNumber ?? 0), [versionNumber]);
  return useRecordRead(versionNumber === null ? null : String(versionNumber), paintedReading, read, VERSION_FAILURE_SENTENCES);
}

const readDraft = (client: PipelineRecordClient): Promise<PipelineRecordRead<BoardPipelineDraftReadingDocument>> => client.readDraft();

/** The one draft with its definition, read again whenever `rereadKey` changes, such as the draft's revision; `null` reads nothing. */
export function useDraftReading(rereadKey: string | null): RecordReading<BoardPipelineDraftReadingDocument> {
  return useRecordRead(rereadKey, usePaintedPipelineScreen().draft, readDraft, DRAFT_FAILURE_SENTENCES);
}
