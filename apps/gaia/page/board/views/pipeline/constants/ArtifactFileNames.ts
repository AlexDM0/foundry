/**
 * The names the pipeline's screens give the files no step delivers: the constitution, and the files the forge keeps with a ticket.
 */
import type { BoardKeptByForgeFileDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';

export const CONSTITUTION_FILE_NAME = 'constitution.md';

/** The notes are one file per review of the code, so a screen names them by their pattern. */
export const KEPT_BY_FORGE_FILE_NAMES: Readonly<Record<BoardKeptByForgeFileDocument, string>> = {
  'meta.json':           'meta.json',
  'code-approval-notes': 'code-approval-notes-*.md',
};
