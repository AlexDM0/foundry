/**
 * The board artifacts read through Gaia's relay for the pipeline's screens: the constitution, each step's instructions and each hook's own,
 * with who uses each in the applied version and the draft. Read again whenever the reread key changes, such as the draft's revision; a
 * painted screen hands them as read.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import type { BoardArtifactsReadingDocument } from '../../../../../@types/board/BoardArtifactsDocuments.ts';
import { BoardArtifactsClient }               from '../../../../api/BoardArtifactsClient.ts';
import { BoardTrackerContext }                from '../../../../shared/routing/BoardRouteLinks.ts';
import { usePaintedPipelineScreen }           from '../../PipelineRecordReading.ts';

/** Reads a tracker's board artifacts; a DOM spec hands its own relay. */
export type BoardArtifactsReader = (trackerId: string) => Pick<BoardArtifactsClient, 'readArtifacts'>;

export const BoardArtifactsReaderContext = createContext<BoardArtifactsReader>((trackerId) => BoardArtifactsClient.create(trackerId));

export type BoardArtifactsReading =
  | { readonly state: 'reading' }
  | { readonly state: 'read'; readonly reading: BoardArtifactsReadingDocument }
  | { readonly state: 'failed'; readonly sentence: string };

const UNREAD_SENTENCE = 'Gaia could not read the board artifacts. Open this again to read them again.';

interface KeyedReading {
  readonly key:     string;
  readonly reading: BoardArtifactsReading;
}

/** The board artifacts; `rereadKey` `null` reads nothing, as while no part of the page shows them. */
export function useBoardArtifacts(rereadKey: string | null): BoardArtifactsReading {
  const painted = usePaintedPipelineScreen().boardArtifacts;
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(BoardArtifactsReaderContext);
  const client = useMemo(() => (trackerId === null ? null : reader(trackerId)), [reader, trackerId]);
  const [keyed, setKeyed] = useState<KeyedReading | null>(null);
  useEffect(() => {
    if (client === null || painted !== undefined || rereadKey === null) return undefined;
    let isMounted = true;
    void client.readArtifacts().then((answer) => {
      if (!isMounted) return;
      const reading: BoardArtifactsReading = answer.verdict === 'read'
        ? { state: 'read', reading: answer.reading }
        : { state: 'failed', sentence: answer.verdict === 'refused' ? answer.refusal : UNREAD_SENTENCE };
      setKeyed({ key: rereadKey, reading });
    });
    return () => {
      isMounted = false;
    };
  }, [client, painted, rereadKey]);
  if (painted !== undefined) return { state: 'read', reading: painted };
  if (keyed === null) return { state: 'reading' };
  // An answer for an earlier key stays shown while the new one is read, so the panel does not flicker after each edit.
  return keyed.reading;
}
