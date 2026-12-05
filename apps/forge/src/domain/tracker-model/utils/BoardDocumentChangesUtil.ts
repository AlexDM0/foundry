/**
 * The draft's changes of board documents after a command's writes: which document a write may change, what its change keeps of an earlier
 * one, and when a document is back as the main line holds it, so the draft no longer changes it.
 */
import type {
  BoardDocument,
  BoardDocumentChange,
  BoardDocumentChangeOfText,
  PipelineDefinition,
  PipelineDraftRecord
} from '../@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine, DraftEdit } from '../@types/PipelineDraftEdit.ts';
import { BoardRefusal }                               from '../BoardRefusal.ts';
import { PipelineDefinitionUtil }                     from './PipelineDefinitionUtil.ts';

type BoardDocumentWrite = Extract<DraftEdit, { kind: 'write-board-document' }>;

/** The draft's board document changes after the writes, and how many documents the writes changed for the first time in the draft. */
export interface BoardDocumentChangesAfterWrites {
  boardDocumentChanges: BoardDocumentChange[];
  firstWriteCount:      number;
}

function documentsAreEqual(first: Readonly<BoardDocument>, second: Readonly<BoardDocument>): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

/** An empty text matches no file at all, as the commit of an empty document would write none of its words. */
function textIsTheMainLines(markdown: string, onMainLine: BoardDocumentOnTheMainLine['onMainLine']): boolean {
  return (onMainLine?.markdown ?? '') === markdown;
}

/**
 * Forge's default is read only: a copy is written only once the draft holds it, and an agent hook's own instructions only for an agent
 * hook the draft holds or a dialog reserved an id for. The constitution is always the board's.
 */
function refuseAWriteOfNoBoardDocument(draft: Readonly<PipelineDraftRecord>, definition: Readonly<PipelineDefinition>, document: Readonly<BoardDocument>): void {
  if (document.kind === 'instructions-copy') {
    const copy = draft.boardDocumentChanges.find((held) => documentsAreEqual(held.document, document));
    if (copy === undefined || copy.change.kind === 'remove') throw new BoardRefusal({ reason: 'instructions-of-forge-default', agentStep: document.agentStep });
    return;
  }
  if (document.kind !== 'hook-instructions') return;
  const placed = PipelineDefinitionUtil.placedHookAtAHookPointOf(definition, document.hookId);
  const reserved = draft.leftDialogs.some((left) => left.dialog.kind === 'add-a-hook' && left.dialog.reservedHookId === document.hookId);
  if (placed?.hook.workDoneBy === 'agent' || reserved) return;
  throw new BoardRefusal({ reason: 'board-document-of-no-agent-hook', hookId: document.hookId });
}

/** A later write of a copy keeps its origin, so the copy can still be compared with the default it was made from. */
function changeOfText(held: Readonly<BoardDocumentChangeOfText> | null, markdown: string): BoardDocumentChangeOfText {
  return held?.kind === 'copy-from-default' ? { ...held, markdown } : { kind: 'write', markdown };
}

/**
 * Each write replaces its document's text in the draft, keeping the main line's blob of the first save; a write that leaves a document as the
 * main line holds it takes the document out of the draft, but for a copy, which the main line never holds while the draft makes it.
 */
function changesAfterWrites(
  draft: Readonly<PipelineDraftRecord>,
  definition: Readonly<PipelineDefinition>,
  edits: readonly DraftEdit[],
  readings: readonly BoardDocumentOnTheMainLine[],
): BoardDocumentChangesAfterWrites {
  const writes = edits.filter((edit): edit is BoardDocumentWrite => edit.kind === 'write-board-document');
  let boardDocumentChanges = draft.boardDocumentChanges.map((held) => structuredClone(held) as BoardDocumentChange);
  let firstWriteCount = 0;
  for (const write of writes) {
    refuseAWriteOfNoBoardDocument(draft, definition, write.document);
    const reading = readings.find((candidate) => documentsAreEqual(candidate.document, write.document));
    if (reading === undefined) throw new BoardRefusal({ reason: 'board-document-unread-on-the-main-line', document: write.document });
    const held = boardDocumentChanges.find((candidate) => documentsAreEqual(candidate.document, write.document)) ?? null;
    if (held === null) firstWriteCount += 1;
    const mainBlobWhenStarted = held?.mainBlobWhenStarted ?? reading.onMainLine?.blob ?? null;
    const change: BoardDocumentChange = { document: write.document, change: changeOfText(held?.change ?? null, write.markdown), mainBlobWhenStarted };
    const backAsTheMainLineHoldsIt = change.change.kind === 'write' && textIsTheMainLines(write.markdown, reading.onMainLine);
    if (backAsTheMainLineHoldsIt) boardDocumentChanges = boardDocumentChanges.filter((candidate) => candidate !== held);
    else if (held === null) boardDocumentChanges.push(change);
    else boardDocumentChanges = boardDocumentChanges.map((candidate) => (candidate === held ? change : candidate));
  }
  return { boardDocumentChanges, firstWriteCount };
}

export const BoardDocumentChangesUtil = Object.freeze({ changesAfterWrites, documentsAreEqual, textIsTheMainLines });
