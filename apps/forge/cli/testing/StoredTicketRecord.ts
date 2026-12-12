/** A scratch board's stored record of one ticket, its `meta.json`, as a spec reads it back: its path and the commits it records. */
import { existsSync, readFileSync } from 'node:fs';

import { filesTicketArtifactLayoutOf } from '../../src/services/artifact-storage/FilesTicketArtifactLayout.ts';
import { requireWorkspace }            from '../../src/services/tracker/Workspace.ts';

export interface StoredRecordedCommit {
  moment: string | undefined;
  rowId:  string | undefined;
  commit: string | undefined;
}

interface StoredRecordEntry {
  entry:   string;
  moment?: string;
  madeBy?: { rowId?: string };
  commit?: string;
}

export function storedTicketRecordPathIn(repositoryDirectory: string, ticketNumber: string): string {
  return filesTicketArtifactLayoutOf(requireWorkspace(repositoryDirectory).trackerDirectory).recordPathOf(ticketNumber);
}

/** The record's `commit-recorded` entries in its order; none while the ticket has no record yet. */
export function storedRecordedCommitsIn(repositoryDirectory: string, ticketNumber: string): StoredRecordedCommit[] {
  const recordPath = storedTicketRecordPathIn(repositoryDirectory, ticketNumber);
  if (!existsSync(recordPath)) return [];
  const { entries } = JSON.parse(readFileSync(recordPath, 'utf8')) as { entries: StoredRecordEntry[] };
  return entries.filter((entry) => entry.entry === 'commit-recorded').map((entry) => ({ moment: entry.moment, rowId: entry.madeBy?.rowId, commit: entry.commit }));
}
