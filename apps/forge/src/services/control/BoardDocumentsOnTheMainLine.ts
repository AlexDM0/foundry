/**
 * The draft's board documents' text on the main line as the draft's commands read it before the Board, which asks git nothing: a
 * document's first save keeps the main line's blob, and a save of the main line's text drops its change.
 */
import type { BoardDocument }              from '../../domain/tracker-model/@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine } from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { BoardRefusal }                    from '../../domain/tracker-model/BoardRefusal.ts';
import type { ControlContext }             from '../../shared/@types/ControlContext.ts';
import { boardDocumentPathOf }             from '../../shared/constants/BoardDocuments.ts';
import type { BoardTransaction }           from '../tracker/BoardTransaction.ts';

/**
 * Each document's text and blob on the main line; one git cannot read, or a context that reads none, refuses, as a change with no known
 * base could not be committed safely. A step's copy is read at its path, so a copy the main line holds already is the board's.
 */
export function boardDocumentsOnTheMainLineOf(documents: readonly BoardDocument[], change: BoardTransaction, context: ControlContext): BoardDocumentOnTheMainLine[] {
  return documents.map((document) => {
    const documentPath = boardDocumentPathOf(document);
    const reading = context.mainBoardDocumentOf?.(change.workspace.rootDirectory, documentPath) ?? null;
    if (reading === null || reading.verdict === 'unreadable') throw new BoardRefusal({ reason: 'board-document-unread-on-the-main-line', document });
    return { document, onMainLine: reading.verdict === 'read' ? { markdown: reading.constitution.markdown, blob: reading.constitution.blob } : null };
  });
}
