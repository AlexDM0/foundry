/**
 * The storages installed on a forge's machine, read through Gaia's relay when the Artifacts panel or the storage dialog opens; a painted
 * screen hands them as read.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import type { GaiaArtifactStoragesDocument } from '../../../../@types/board/TicketArtifactsDocuments.ts';
import { TicketArtifactsClient }             from '../../../api/TicketArtifactsClient.ts';
import { BoardTrackerContext }               from '../../../shared/routing/BoardRouteLinks.ts';
import { usePaintedPipelineScreen }          from '../PipelineRecordReading.ts';

/** Reads a tracker's installed storages; a DOM spec hands its own relay. */
export type ArtifactStoragesReader = (trackerId: string) => Pick<TicketArtifactsClient, 'readStorages'>;

export const ArtifactStoragesReaderContext = createContext<ArtifactStoragesReader>((trackerId) => TicketArtifactsClient.create(trackerId));

export type StoragesReading =
  | { readonly state: 'reading' }
  | { readonly state: 'read'; readonly storages: GaiaArtifactStoragesDocument }
  | { readonly state: 'failed'; readonly sentence: string };

const UNREAD_SENTENCE = 'Gaia could not read the storages installed on this machine. Open this again to read them again.';

export function useArtifactStorages(): StoragesReading {
  const painted = usePaintedPipelineScreen().storages;
  const trackerId = useContext(BoardTrackerContext);
  const reader = useContext(ArtifactStoragesReaderContext);
  const client = useMemo(() => (trackerId === null ? null : reader(trackerId)), [reader, trackerId]);
  const [reading, setReading] = useState<StoragesReading>({ state: 'reading' });
  useEffect(() => {
    if (client === null || painted !== undefined) return undefined;
    let isMounted = true;
    void client.readStorages().then((answer) => {
      if (!isMounted) return;
      if (answer.verdict === 'read') setReading({ state: 'read', storages: answer.reading });
      else setReading({ state: 'failed', sentence: answer.verdict === 'refused' ? answer.refusal : UNREAD_SENTENCE });
    });
    return () => {
      isMounted = false;
    };
  }, [client, painted]);
  return painted === undefined ? reading : { state: 'read', storages: painted };
}

/** A storage's name as the machine installs it, else its id. */
export function storageNameOf(adapterId: string, reading: StoragesReading): string {
  if (reading.state !== 'read') return adapterId;
  return reading.storages.storages.find((storage) => storage.adapterId === adapterId)?.adapterName ?? adapterId;
}
