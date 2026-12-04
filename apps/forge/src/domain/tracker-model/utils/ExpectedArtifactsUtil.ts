/**
 * What a run is expected to deliver, and what it still owes when it ends: an entry of its row's Delivers that holds fewer current files of
 * that row than it expects, or a file that matches an entry but is larger than forge stores. An agent's run is judged by it, and a
 * script hook's end is to be judged by the same function.
 */
import type { JobRole }                from '../@types/Job.ts';
import type { DeliversEntry, StepKey } from '../@types/Pipeline.ts';
import type { TicketRecord }           from '../@types/TicketRecord.ts';
import { ArtifactStepUtil }            from './ArtifactStepUtil.ts';
import { DeliversMatchingUtil }        from './DeliversMatchingUtil.ts';

/** The row a run's hand-over delivers for: a worker's, or a document agent's beside the document its session writes. */
const DELIVERING_ROW_OF_ROLE: Readonly<Partial<Record<JobRole, StepKey>>> = Object.freeze({
  'builder':     'builder',
  'reviewer':    'reviewer',
  're-reviewer': 're-review',
  'spec-agent':  'spec',
  'plan-agent':  'plan',
});

function deliveringRowOfRole(role: JobRole | null): StepKey | null {
  return role === null ? null : DELIVERING_ROW_OF_ROLE[role] ?? null;
}

export interface RunEndShortfall {
  /** The file names of the entries that hold fewer of the row's files than they expect. */
  missing:  readonly string[];
  /** Files of the run's folder that match an entry and are larger than forge stores. */
  tooLarge: readonly string[];
}

/** The row's files whose current entry is a version it delivered: what the record holds of its hand-overs, and what a later one withdraws. */
function currentFilesOfRow(record: Readonly<TicketRecord> | null, rowId: string): string[] {
  if (record === null) return [];
  const fileNames = [...new Set(record.entries.flatMap((entry) => (entry.entry === 'artifact-version' && entry.deliveredBy.rowId === rowId ? [entry.fileName] : [])))];
  return fileNames.filter((fileName) => ArtifactStepUtil.currentVersionOf(record, fileName) !== null);
}

/** The shortfall of a run at its end; both lists empty when it delivered what its row expects. */
function shortfallAtRunEndOf(
  delivers: readonly DeliversEntry[], record: Readonly<TicketRecord> | null, rowId: string, tooLargeFileNames: readonly string[],
): RunEndShortfall {
  const delivered = currentFilesOfRow(record, rowId).map((fileName) => ({ fileName, byteCount: 1 }));
  const { missing } = DeliversMatchingUtil.handOverMatchingOf(delivers, delivered);
  return {
    missing:  missing.map((count) => count.entry.fileName),
    tooLarge: tooLargeFileNames.filter((fileName) => DeliversMatchingUtil.entryIndexOfFile(delivers, fileName) !== null),
  };
}

function shortfallIsNone(shortfall: RunEndShortfall): boolean {
  return shortfall.missing.length === 0 && shortfall.tooLarge.length === 0;
}

export const ExpectedArtifactsUtil = Object.freeze({
  currentFilesOfRow,
  deliveringRowOfRole,
  shortfallAtRunEndOf,
  shortfallIsNone,
});
