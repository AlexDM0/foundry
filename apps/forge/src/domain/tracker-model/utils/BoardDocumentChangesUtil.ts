/**
 * The draft's changes of board documents after a command's edits: which document a write may change, what its change keeps of an earlier
 * one, a copy of forge's default made or taken out again, and when a document is back as the main line holds it, so the draft no longer
 * changes it.
 */
import type {
  BoardDocument,
  BoardDocumentChange,
  BoardDocumentChangeOfText,
  PipelineDefinition,
  PipelineDraftRecord
} from '../@types/Pipeline.ts';
import type {
  BoardDocumentDraftEdit,
  BoardDocumentOnTheMainLine,
  DefaultInstructions,
  DraftEdit
} from '../@types/PipelineDraftEdit.ts';
import { BoardRefusal }           from '../BoardRefusal.ts';
import { PipelineDefinitionUtil } from './PipelineDefinitionUtil.ts';

type InstructionsCopy = Extract<BoardDocument, { kind: 'instructions-copy' }>;

/** The draft's board document changes after the edits, and how many documents the writes changed for the first time in the draft. */
export interface BoardDocumentChangesAfterEdits {
  boardDocumentChanges: BoardDocumentChange[];
  firstWriteCount:      number;
}

function documentsAreEqual(first: Readonly<BoardDocument>, second: Readonly<BoardDocument>): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

function isBoardDocumentEdit(edit: Readonly<DraftEdit>): edit is BoardDocumentDraftEdit {
  return edit.kind === 'write-board-document' || edit.kind === 'copy-instructions' || edit.kind === 'return-instructions-to-default';
}

function documentOfEdit(edit: Readonly<BoardDocumentDraftEdit>): BoardDocument {
  return edit.kind === 'write-board-document' ? edit.document : { kind: 'instructions-copy', agentStep: edit.agentStep };
}

/** An empty text matches no file at all, as the commit of an empty document would write none of its words. */
function textIsTheMainLines(markdown: string, onMainLine: BoardDocumentOnTheMainLine['onMainLine']): boolean {
  return (onMainLine?.markdown ?? '') === markdown;
}

/** The board holds a copy of the step where the draft makes one, or where the main line holds one the draft does not take out. */
function boardHoldsACopy(held: Readonly<BoardDocumentChange> | null, onMainLine: BoardDocumentOnTheMainLine['onMainLine']): boolean {
  return held === null ? onMainLine !== null : held.change.kind !== 'remove';
}

/**
 * Forge's default is read only: a copy is written only once the draft or the main line holds it, and an agent hook's own instructions only
 * for an agent hook the draft holds or a dialog reserved an id for. The constitution is always the board's.
 */
function refuseAWriteOfNoBoardDocument(
  draft: Readonly<PipelineDraftRecord>,
  definition: Readonly<PipelineDefinition>,
  document: Readonly<BoardDocument>,
  copyIsHeld: boolean,
): void {
  if (document.kind === 'instructions-copy') {
    if (!copyIsHeld) throw new BoardRefusal({ reason: 'instructions-of-forge-default', agentStep: document.agentStep });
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

/** "Copy and change": today's default is the copy's text and its origin; a copy the board holds already is refused, never replaced. */
function copiedChangeOf(
  document: Readonly<InstructionsCopy>,
  held: Readonly<BoardDocumentChange> | null,
  reading: Readonly<BoardDocumentOnTheMainLine>,
  defaults: readonly DefaultInstructions[],
): BoardDocumentChange {
  if (boardHoldsACopy(held, reading.onMainLine)) throw new BoardRefusal({ reason: 'instructions-already-copied', agentStep: document.agentStep });
  const copied = defaults.find((candidate) => candidate.agentStep === document.agentStep);
  if (copied === undefined) throw new BoardRefusal({ reason: 'default-instructions-unread', agentStep: document.agentStep });
  return {
    document: { ...document },
    change:   {
      kind: 'copy-from-default', markdown: copied.markdown, copiedFromDefaultMarkdown: copied.markdown, copiedFromDefaultHash: copied.contentHash
    },
    mainBlobWhenStarted: held?.mainBlobWhenStarted ?? reading.onMainLine?.blob ?? null,
  };
}

/**
 * "Back to forge's default": a copy only the draft makes leaves the draft, and a copy on the main line becomes its removal, which an update
 * commits with its origin's. A step on the default already is refused.
 */
function returnedChangeOf(
  document: Readonly<InstructionsCopy>,
  held: Readonly<BoardDocumentChange> | null,
  reading: Readonly<BoardDocumentOnTheMainLine>,
): BoardDocumentChange | null {
  if (!boardHoldsACopy(held, reading.onMainLine)) throw new BoardRefusal({ reason: 'instructions-of-forge-default', agentStep: document.agentStep });
  if (reading.onMainLine === null) return null;
  return { document: { ...document }, change: { kind: 'remove' }, mainBlobWhenStarted: held?.mainBlobWhenStarted ?? reading.onMainLine.blob };
}

/**
 * Each edit replaces its document's change in the draft, keeping the main line's blob of the first change; a write that leaves a document as
 * the main line holds it takes the document out of the draft, but for a copy made from the default, which the main line does not hold while
 * the draft makes it. Only a write counts toward `firstWriteCount`: a copy and its return are changes of their own kind.
 */
function changesAfterEdits(
  draft: Readonly<PipelineDraftRecord>,
  definition: Readonly<PipelineDefinition>,
  edits: readonly DraftEdit[],
  readings: readonly BoardDocumentOnTheMainLine[],
  defaults: readonly DefaultInstructions[] = [],
): BoardDocumentChangesAfterEdits {
  let boardDocumentChanges = draft.boardDocumentChanges.map((held) => structuredClone(held) as BoardDocumentChange);
  let firstWriteCount = 0;
  for (const edit of edits.filter(isBoardDocumentEdit)) {
    const document = documentOfEdit(edit);
    const reading = readings.find((candidate) => documentsAreEqual(candidate.document, document));
    if (reading === undefined) throw new BoardRefusal({ reason: 'board-document-unread-on-the-main-line', document });
    const held = boardDocumentChanges.find((candidate) => documentsAreEqual(candidate.document, document)) ?? null;
    const withoutHeld = boardDocumentChanges.filter((candidate) => candidate !== held);
    if (edit.kind !== 'write-board-document') {
      const copy: InstructionsCopy = { kind: 'instructions-copy', agentStep: edit.agentStep };
      const changed = edit.kind === 'copy-instructions' ? copiedChangeOf(copy, held, reading, defaults) : returnedChangeOf(copy, held, reading);
      boardDocumentChanges = changed === null ? withoutHeld : [...withoutHeld, changed];
      continue;
    }
    refuseAWriteOfNoBoardDocument(draft, definition, document, boardHoldsACopy(held, reading.onMainLine));
    const mainBlobWhenStarted = held?.mainBlobWhenStarted ?? reading.onMainLine?.blob ?? null;
    const change: BoardDocumentChange = { document, change: changeOfText(held?.change ?? null, edit.markdown), mainBlobWhenStarted };
    const backAsTheMainLineHoldsIt = change.change.kind === 'write' && textIsTheMainLines(edit.markdown, reading.onMainLine);
    if (backAsTheMainLineHoldsIt) boardDocumentChanges = withoutHeld;
    else if (held === null) {
      boardDocumentChanges.push(change);
      firstWriteCount += 1;
    }
    else boardDocumentChanges = boardDocumentChanges.map((candidate) => (candidate === held ? change : candidate));
  }
  return { boardDocumentChanges, firstWriteCount };
}

/** The draft's change of a document, or `null` where it changes none. */
function heldChangeOf(draft: Readonly<PipelineDraftRecord>, document: Readonly<BoardDocument>): Readonly<BoardDocumentChange> | null {
  return draft.boardDocumentChanges.find((held) => documentsAreEqual(held.document, document)) ?? null;
}

/** A document the pipeline agent can work beside is one a write could change: forge's default and a hook with no agent are refused. */
function refuseAnAgentBesideNoBoardDocument(draft: Readonly<PipelineDraftRecord>, onMainLine: Readonly<BoardDocumentOnTheMainLine>): void {
  const held = heldChangeOf(draft, onMainLine.document);
  refuseAWriteOfNoBoardDocument(draft, draft.definition, onMainLine.document, boardHoldsACopy(held, onMainLine.onMainLine));
}

/** The document's text as the draft holds it, else as the main line does; `null` where neither holds it. */
function documentTextOf(draft: Readonly<PipelineDraftRecord> | null, document: Readonly<BoardDocument>, mainLineText: string | null): string | null {
  const held = draft === null ? null : heldChangeOf(draft, document);
  if (held === null) return mainLineText;
  return held.change.kind === 'remove' ? null : held.change.markdown;
}

/** What a command names the document by: `constitution`, a step's key, or a hook's id. */
function documentNameOf(document: Readonly<BoardDocument>): string {
  if (document.kind === 'constitution') return 'constitution';
  return document.kind === 'instructions-copy' ? document.agentStep : document.hookId;
}

export const BoardDocumentChangesUtil = Object.freeze({
  changesAfterEdits, documentNameOf, documentOfEdit, documentsAreEqual, documentTextOf, isBoardDocumentEdit, refuseAnAgentBesideNoBoardDocument, textIsTheMainLines
});
