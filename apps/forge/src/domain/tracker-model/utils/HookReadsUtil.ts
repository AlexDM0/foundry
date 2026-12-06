/**
 * What a hook's Context or Reads asks of the ticket's files at its launch: the stored files by name, the notes of the reviews of the code
 * among them, and the ticket's record, which is served only when named and never matched by a name.
 */
import type { ContextEntry }               from '../@types/Pipeline.ts';
import type { TicketRecordFileName }       from '../@types/TicketArtifact.ts';
import { FILE_NAME_OF_KEPT_BY_FORGE_FILE } from '../constants/PipelineDefaults.ts';

const TICKET_RECORD_FILE_NAME: TicketRecordFileName = 'meta.json';

/** The names of the delivered files and of the notes the entries name, `*` any run of characters. */
function storedFileNamesOf(entries: readonly ContextEntry[]): string[] {
  return entries.flatMap((entry) => {
    if (entry.kind === 'delivered-file') return [entry.fileName];
    if (entry.kind === 'kept-by-forge' && entry.file === 'code-approval-notes') return [FILE_NAME_OF_KEPT_BY_FORGE_FILE['code-approval-notes']];
    return [];
  });
}

/** The ticket's record, when an entry names it. */
function keptRecordNamesOf(entries: readonly ContextEntry[]): TicketRecordFileName[] {
  return entries.some((entry) => entry.kind === 'kept-by-forge' && entry.file === 'meta.json') ? [TICKET_RECORD_FILE_NAME] : [];
}

export const HookReadsUtil = {
  storedFileNamesOf,
  keptRecordNamesOf,
} as const;
