/** The commits a ticket's record names: a commit entry's commit and the version of a sign-off of the code, each a full object name. */
import type { TicketRecordEntry } from '../@types/TicketRecord.ts';

const FULL_COMMIT_NAME = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;

function commitNameIsFull(value: unknown): value is string {
  return typeof value === 'string' && FULL_COMMIT_NAME.test(value);
}

function commitNamedBy(entry: TicketRecordEntry): string | null {
  if (entry.entry === 'commit-recorded') return entry.commit;
  if (entry.entry === 'sign-off' && entry.subject.kind === 'code' && commitNameIsFull(entry.version)) return entry.version;
  return null;
}

/** Each commit once, in the order the entries first name it. */
function commitsNamedBy(entries: readonly TicketRecordEntry[]): string[] {
  return [...new Set(entries.flatMap((entry) => commitNamedBy(entry) ?? []))];
}

export const RecordedCommitUtil = {
  commitNameIsFull,
  commitsNamedBy,
} as const;
