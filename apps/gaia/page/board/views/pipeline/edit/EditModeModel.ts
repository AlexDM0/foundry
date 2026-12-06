/**
 * Edit mode's model, pure: the draft it shows, from the board's standing and the last draft an edit left; the head's tag; the phase
 * settings and the approvals' switches with the edit each sends; when "Update pipeline" and "Discard changes" are enabled; and the
 * discard's question.
 */
import { PAGE_CONTRACT_VERSIONS }    from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument } from '../../../../@types/board/BoardCommandDocument.ts';
import type {
  BoardArtifactsCommitReasonDocument,
  BoardCodeApproverDocument,
  BoardHookIdDocument,
  BoardHookPointNameDocument,
  BoardLeftDialogOriginDocument,
  BoardPipelineDraftDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPipelineDraftStandingDocument,
  BoardPipelineUpdateRequestDocument,
  BoardSwitchableApprovalStepKeyDocument,
  BoardTicketRouteDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { SegmentOption } from '../../../../lib/design-system/DesignSystemInterface.ts';
import { HookPointNameUtil }  from '../../../utils/HookPointNameUtil.ts';
import { ViewModeModel }      from '../view/ViewModeModel.ts';

/** What edit mode shows: the applied version's copy, a draft to read, the draft as read, or a stored draft that cannot be read. */
export type ShownDraft =
  | { readonly state: 'none' }
  | { readonly state: 'to-read'; readonly revision: number }
  | { readonly state: 'shown'; readonly draft: BoardPipelineDraftDocument }
  | { readonly state: 'unreadable'; readonly reason: string };

/** The draft an applied edit left, kept while the board has not caught up with it. */
export interface DraftAnEditLeft {
  readonly draft:                BoardPipelineDraftDocument;
  /** The version applied when the edit left it; `null` in setup, where none is. */
  readonly appliedVersionNumber: number | null;
  /** The highest revision the board named since the edit left the draft; `null` while it named none. */
  readonly highestBoardRevision: number | null;
}

/** Whether the footer's two buttons act, and the line before them while nothing changed. */
export interface PrimaryButtons {
  readonly updateIsEnabled:  boolean;
  readonly discardIsEnabled: boolean;
  readonly changeCount:      number;
  readonly nothingChanged:   boolean;
}

/** A dialog as it is left: a row's own or a new gate's or prepare step's, or "Add a hook" before the forge reserved its id. */
type LeavingDialog = BoardLeftDialogOriginDocument | {
  readonly kind:           'add-a-hook';
  readonly hookPoint:      BoardHookPointNameDocument;
  readonly reservedHookId: BoardHookIdDocument | null;
};

/** The draft's state an edit is sent against: its revision, `0` while none is open, as the forge opens one at the first edit. */
const NO_DRAFT_REVISION = 0;

const OLDER_DRAFT_REASON = 'it is in an older format';

export const TICKET_ROUTE_OPTIONS: readonly SegmentOption<BoardTicketRouteDocument>[] = [
  { value: 'single-ticket', label: 'Single ticket' },
  { value: 'spec-then-plan', label: 'Spec, then plan' },
];

export const CODE_APPROVER_OPTIONS: readonly SegmentOption<BoardCodeApproverDocument>[] = [
  { value: 'you-approve-the-code', label: 'You approve the code' },
  { value: 'airlock-only', label: 'Airlock only' },
];

/** Each switchable approval by its row's key, with its switch's name. */
const APPROVAL_SWITCHES: Readonly<Record<string, { readonly stepKey: BoardSwitchableApprovalStepKeyDocument; readonly switchName: string }>> = {
  'approve-the-spec':                   { stepKey: 'approve-the-spec', switchName: 'Ask for approval of the spec' },
  'approve-the-plan-and-test-criteria': { stepKey: 'approve-the-plan-and-test-criteria', switchName: 'Ask for approval of the plan and test criteria' },
  'approve-the-ticket':                 { stepKey: 'approve-the-ticket', switchName: 'Ask for approval of the ticket' },
};

/**
 * The draft to show: the one an edit just left while the board has not caught up with it (`leftDraftAfterBoard` drops one the board
 * contradicts), else the board's standing, which a read of the draft fills; a draft an edit left at the board's own revision needs no read.
 */
function shownDraftOf(standing: BoardPipelineDraftStandingDocument, draftAnEditLeft: BoardPipelineDraftDocument | null): ShownDraft {
  if (standing.readingVerdict === 'older') return { state: 'unreadable', reason: OLDER_DRAFT_REASON };
  if (standing.readingVerdict === 'malformed') return { state: 'unreadable', reason: standing.reason };
  const boardRevision = boardRevisionOf(standing);
  if (draftAnEditLeft !== null && (boardRevision === null || draftAnEditLeft.revision >= boardRevision)) return { state: 'shown', draft: draftAnEditLeft };
  return boardRevision === null ? { state: 'none' } : { state: 'to-read', revision: boardRevision };
}

function boardRevisionOf(standing: BoardPipelineDraftStandingDocument): number | null {
  return standing.readingVerdict === 'readable' ? standing.draft.revision : null;
}

/** The draft an applied edit left, against the board as it stood when the edit was sent. */
function draftLeftOf(draft: BoardPipelineDraftDocument, standing: BoardPipelineDraftStandingDocument, appliedVersionNumber: number | null): DraftAnEditLeft {
  return { draft, appliedVersionNumber, highestBoardRevision: boardRevisionOf(standing) };
}

/**
 * The draft an edit left while the board only lags behind it, else `null`: the board contradicts it once another version is applied, the
 * draft it named is gone or cannot be read, it names a draft of another version or a revision it already passed, or it moved beyond it.
 * An unchanged draft is returned as the same object.
 */
function leftDraftAfterBoard(
  left: DraftAnEditLeft | null,
  standing: BoardPipelineDraftStandingDocument,
  appliedVersionNumber: number | null,
): DraftAnEditLeft | null {
  if (left === null || left.appliedVersionNumber !== appliedVersionNumber) return null;
  if (standing.readingVerdict === 'absent') return left.highestBoardRevision === null ? left : null;
  if (standing.readingVerdict !== 'readable') return null;
  const { revision, baseVersionNumber } = standing.draft;
  const boardWentBack = revision < (left.highestBoardRevision ?? 0);
  if (baseVersionNumber !== left.draft.baseVersionNumber || revision > left.draft.revision || boardWentBack) return null;
  return revision === left.highestBoardRevision ? left : { ...left, highestBoardRevision: revision };
}

/** The revision an edit names: the shown draft's, or none open yet. */
function revisionOf(shown: ShownDraft): number {
  return shown.state === 'shown' ? shown.draft.revision : NO_DRAFT_REVISION;
}

/** "Draft · from version 3": the version the draft copies, or the applied one it will copy at the first change. */
function draftTagOf(shown: ShownDraft, appliedVersionNumber: number): string {
  const baseVersionNumber = shown.state === 'shown' ? shown.draft.baseVersionNumber ?? appliedVersionNumber : appliedVersionNumber;
  return `Draft · from version ${String(baseVersionNumber)}`;
}

/**
 * Both buttons act only while the draft differs from the version it copies; Update also waits while an edit or an update is on its way. A draft
 * that cannot be read can still be discarded, its one way out, and never updated.
 */
function primaryButtonsOf(shown: ShownDraft, commandIsOnItsWay: boolean): PrimaryButtons {
  if (shown.state === 'unreadable') {
    return {
      updateIsEnabled: false, discardIsEnabled: true, changeCount: 0, nothingChanged: false,
    };
  }
  const differs = shown.state === 'shown' && shown.draft.differs;
  const changeCount = shown.state === 'shown' && differs ? shown.draft.changeCount : 0;
  return {
    updateIsEnabled: differs && !commandIsOnItsWay && !updateWaitsOf(shown), discardIsEnabled: differs, changeCount, nothingChanged: shown.state !== 'to-read' && !differs,
  };
}

/** Whether "Update pipeline" waits for the main line's commit of its board artifacts or is held there; the forge refuses every edit meanwhile. */
function updateWaitsOf(shown: ShownDraft): boolean {
  return shown.state === 'shown' && shown.draft.updateRequest !== null && shown.draft.updateRequest.state !== 'refused';
}

/**
 * The applied version an update waits on, so edit mode turns to view mode once a later one is applied: the applied one while the shown draft's
 * update waits, none once a draft shows no waiting update, else the one it waited on, as a landed update removes its draft.
 */
function versionAnUpdateWaitsOnOf(shown: ShownDraft, appliedVersionNumber: number, waitedOn: number | null): number | null {
  if (updateWaitsOf(shown)) return appliedVersionNumber;
  return shown.state === 'shown' ? null : waitedOn;
}

const COMMIT_REASON_WORDS: Readonly<Record<BoardArtifactsCommitReasonDocument, string>> = {
  'not-on-target-branch':                 'the main checkout is on another branch',
  'dirty-checkout':                       'the main checkout has changes not committed',
  'target-file-held':                     'a board artifact is changed by hand in the main checkout',
  'git-failed':                           'git could not commit the board artifacts',
  'constitution-commit-unsigned':         'the commit of the board artifacts could not be signed',
  'constitution-commit-unexpected-paths': 'the commit would hold files besides the board artifacts',
  'constitution-moved':                   'the constitution moved on the main line',
  'board-document-on-main':               'a board artifact the draft changes moved on the main line',
};

/**
 * The footer's line while "Update pipeline" waits for the main line to commit its board artifacts, is held there, or was refused it;
 * `null` while no update waits.
 */
function updateRequestLineOf(request: BoardPipelineUpdateRequestDocument | null): string | null {
  if (request === null) return null;
  const reason = request.reason === null ? null : COMMIT_REASON_WORDS[request.reason];
  const files = request.blockingFiles.length === 0 ? '' : ` (${request.blockingFiles.join(', ')})`;
  if (request.state === 'waiting') return 'The update is on its way: the main line commits the board artifacts first.';
  if (request.state === 'held') return `The update waits: ${reason ?? 'the main checkout holds the commit'}${files}.`;
  return `Not updated: ${request.gitFailure ?? reason ?? 'the board artifacts could not be committed'}${files}.`;
}

/** "Discard 4 changes?", one change being one saved dialog or one direct action; a draft that cannot be read is discarded whole. */
function discardQuestionOf(changeCount: number): string {
  if (changeCount === 0) return 'Discard the draft?';
  return changeCount === 1 ? 'Discard 1 change?' : `Discard ${String(changeCount)} changes?`;
}

/** The switch of an approval that can be switched off, by its row's key; `null` for every other row. */
function approvalSwitchOf(rowKey: string): { readonly stepKey: BoardSwitchableApprovalStepKeyDocument; readonly switchName: string } | null {
  return Object.hasOwn(APPROVAL_SWITCHES, rowKey) ? APPROVAL_SWITCHES[rowKey] ?? null : null;
}

/** One direct action or one saved dialog is one command, so its edits count as one change. */
function editCommandOf(revision: number, edits: readonly BoardPipelineDraftEditDocument[]): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-edit', revision, edits,
  };
}

const UPDATE_COMMAND: BoardCommandDocument = { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-update' };

const DISCARD_COMMAND: BoardCommandDocument = { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-discard' };

/** A dialog left for a board document's editor, with the edit its primary would send; no change of the draft. */
function dialogLeaveCommandOf(dialog: LeavingDialog, unsavedEdit: BoardPipelineDraftEditDocument): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-dialog-leave', dialog, unsavedEdit,
  };
}

/** A left dialog saved, cancelled or closed once it was opened again. */
function dialogDropCommandOf(dialog: BoardLeftDialogOriginDocument): BoardCommandDocument {
  return { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-dialog-drop', dialog };
}

/** The name of the row a refusal falls at, as the pipeline shows it: a step's or a hook's; `null` for any other place. */
function rowNameOf(place: BoardPipelineDraftRefusalPlaceDocument, definition: BoardPipelineRecordDefinitionDocument): string | null {
  const { row } = place;
  if (row?.kind === 'hook') return HookPointNameUtil.hookOf(row.hookId, definition)?.name ?? null;
  if (row?.kind !== 'step') return null;
  const stepRow = ViewModeModel.phasesOf(definition).flatMap((phase) => phase.rows).find((candidate) => candidate.rowKey === row.stepKey);
  return stepRow?.name ?? null;
}

/**
 * The footer's failure line: "Not updated: 1 problem, at Changelog note" where the refusal is drawn at its row, else the forge's
 * sentence after "Not updated" or "Not changed"; `null` without a refusal to show there.
 */
function footerFailureOf(lastSent: 'edit' | 'update', refusal: string | null, refusedRowName: string | null): string | null {
  if (refusal === null) return null;
  if (lastSent === 'update' && refusedRowName !== null) return `Not updated: 1 problem, at ${refusedRowName}`;
  return `${lastSent === 'update' ? 'Not updated' : 'Not changed'}: ${refusal}`;
}

export const EditModeModel = Object.freeze({
  rowNameOf,
  footerFailureOf,
  draftLeftOf,
  leftDraftAfterBoard,
  shownDraftOf,
  revisionOf,
  draftTagOf,
  primaryButtonsOf,
  updateWaitsOf,
  versionAnUpdateWaitsOnOf,
  updateRequestLineOf,
  discardQuestionOf,
  approvalSwitchOf,
  editCommandOf,
  dialogLeaveCommandOf,
  dialogDropCommandOf,
  updateCommand:  UPDATE_COMMAND,
  discardCommand: DISCARD_COMMAND,
});
