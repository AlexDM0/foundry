/** A storage of tickets' artifacts held in memory: the second subject of the port's contract, and a storage for specs that need no folder. */
import type { StorageReachability }   from '../domain/tracker-model/@types/TicketArtifact.ts';
import type { TicketArtifactStorage } from '../services/artifact-storage/TicketArtifactStorage.ts';
import { ArtifactVersionUtil }        from '../shared/utils/ArtifactVersionUtil.ts';

interface HeldTicket {
  versionsByFileName: Map<string, Map<string, Uint8Array>>;
  record:             Uint8Array | null;
}

export interface InMemoryTicketArtifactStorageOptions {
  adapterId?:    string;
  reachability?: StorageReachability;
}

function notAVersion(version: string): { verdict: 'unreachable'; reason: string } {
  return { verdict: 'unreachable', reason: `"${version}" is not a version this storage can hold` };
}

export function createInMemoryTicketArtifactStorage(options: InMemoryTicketArtifactStorageOptions = {}): TicketArtifactStorage {
  const ticketsByNumber = new Map<string, HeldTicket>();
  const reachability = options.reachability ?? { verdict: 'reachable' };
  const heldTicketOf = (ticketNumber: string): HeldTicket => {
    const held = ticketsByNumber.get(ticketNumber) ?? { versionsByFileName: new Map(), record: null };
    ticketsByNumber.set(ticketNumber, held);
    return held;
  };

  return {
    adapterId:   options.adapterId ?? 'in-memory',
    adapterName: 'In memory',
    description: 'In this process, for specs',

    reachability: async () => reachability,

    writeArtifactVersion: async ({
      ticketNumber, fileName, version, content
    }) => {
      if (reachability.verdict === 'unreachable') return reachability;
      if (!ArtifactVersionUtil.versionIsWellFormed(version)) return notAVersion(version);
      const versions = heldTicketOf(ticketNumber).versionsByFileName.get(fileName) ?? new Map<string, Uint8Array>();
      if (!versions.has(version)) versions.set(version, content.slice());
      heldTicketOf(ticketNumber).versionsByFileName.set(fileName, versions);
      return { verdict: 'written' };
    },

    listArtifacts: async (ticketNumber) => {
      if (reachability.verdict === 'unreachable') return reachability;
      const versionsByFileName = ticketsByNumber.get(ticketNumber)?.versionsByFileName ?? new Map<string, Map<string, Uint8Array>>();
      return { verdict: 'listed', files: [...versionsByFileName].map(([fileName, versions]) => ({ fileName, versions: [...versions.keys()] })) };
    },

    readArtifactVersion: async ({ ticketNumber, fileName, version }) => {
      if (reachability.verdict === 'unreachable') return reachability;
      if (!ArtifactVersionUtil.versionIsWellFormed(version)) return notAVersion(version);
      const content = ticketsByNumber.get(ticketNumber)?.versionsByFileName.get(fileName)?.get(version);
      return content === undefined ? { verdict: 'absent' } : { verdict: 'read', content: content.slice() };
    },

    readStoredTicketRecord: async (ticketNumber) => {
      if (reachability.verdict === 'unreachable') return reachability;
      const record = ticketsByNumber.get(ticketNumber)?.record ?? null;
      return record === null ? { verdict: 'absent' } : { verdict: 'read', content: record.slice() };
    },

    writeTicketRecord: async ({ ticketNumber, content }) => {
      if (reachability.verdict === 'unreachable') return reachability;
      heldTicketOf(ticketNumber).record = content.slice();
      return { verdict: 'written' };
    },

    removeTicket: async (ticketNumber) => {
      if (reachability.verdict === 'unreachable') return reachability;
      ticketsByNumber.delete(ticketNumber);
      return { verdict: 'written' };
    },

    storedLocationOf: () => null,
  };
}
