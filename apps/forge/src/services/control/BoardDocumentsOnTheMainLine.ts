/**
 * Where the draft's board documents live in the repository, and their text on the main line as the draft's commands read it before the
 * Board, which asks git nothing: a document's first save keeps the main line's blob, and a save of the main line's text drops its change.
 */
import type { BoardDocument, HookId }                      from '../../domain/tracker-model/@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine }                 from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { BoardRefusal }                                    from '../../domain/tracker-model/BoardRefusal.ts';
import type { ControlContext }                             from '../../shared/@types/ControlContext.ts';
import { BOARD_CONSTITUTION_PATH, BOARD_DOCUMENTS_FOLDER } from '../../shared/constants/BoardDocuments.ts';
import type { BoardTransaction }                           from '../tracker/BoardTransaction.ts';

/** An agent hook's own instructions: the board's document named by the hook's id, so a rename keeps them. */
export function hookInstructionsDocumentPathOf(hookId: HookId): string {
  return `${BOARD_DOCUMENTS_FOLDER}/agents/${hookId}.md`;
}

/** The project's path of a board document; `null` for a copy of a step agent's instructions, whose file the copies name. */
export function boardDocumentPathOf(document: Readonly<BoardDocument>): string | null {
  if (document.kind === 'constitution') return BOARD_CONSTITUTION_PATH;
  return document.kind === 'hook-instructions' ? hookInstructionsDocumentPathOf(document.hookId) : null;
}

/**
 * Each document's text and blob on the main line; one git cannot read, or a context that reads none, refuses, as a change with no known
 * base could not be committed safely. A copy is read as no file: the draft makes it, so the main line holds none.
 */
export function boardDocumentsOnTheMainLineOf(documents: readonly BoardDocument[], change: BoardTransaction, context: ControlContext): BoardDocumentOnTheMainLine[] {
  return documents.map((document) => {
    const documentPath = boardDocumentPathOf(document);
    if (documentPath === null) return { document, onMainLine: null };
    const reading = context.mainBoardDocumentOf?.(change.workspace.rootDirectory, documentPath) ?? null;
    if (reading === null || reading.verdict === 'unreadable') throw new BoardRefusal({ reason: 'board-document-unread-on-the-main-line', document });
    return { document, onMainLine: reading.verdict === 'read' ? { markdown: reading.constitution.markdown, blob: reading.constitution.blob } : null };
  });
}
