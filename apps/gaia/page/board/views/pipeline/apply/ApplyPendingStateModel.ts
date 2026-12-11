/**
 * The model of a pending Apply, pure: what the commit of `forge/constitution.md` waits on, worded from the facts' `applyState`, for the dialog
 * and the resume summary's one line.
 */
import { PAGE_CONTRACT_VERSIONS }       from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }    from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardApplyStateDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardApplyRequestReason } from '../../../../@types/board/BoardVocabulary.ts';

export interface ApplyPendingView {
  readonly state:                  BoardApplyStateDocument['state'];
  /** The state's own line: the work under way, or the reason the commit holds or was refused. */
  readonly text:                   string;
  /** What User can do next; null while the commit is under way. */
  readonly nextStep:               string | null;
  /** A signing failure: the dialog offers the exact text of `forge/constitution.md`, which User may commit by hand. */
  readonly offersConstitutionText: boolean;
  /** Only a refused request can be applied again; a committing or held one waits. */
  readonly offersApplyAgain:       boolean;
}

const CONSTITUTION_FILE_NAME = 'forge/constitution.md';

const COMMITTING_TEXT = `Committing ${CONSTITUTION_FILE_NAME} to main`;

const HELD_NEXT_STEP = 'The commit runs on its own once main is clean. Cancel apply to change the draft.';

const INTERRUPTED_NEXT_STEP = 'Resume all interrupted work to commit again. Cancel apply to change the draft.';

const UNSIGNED_NEXT_STEP = `Commit this text as ${CONSTITUTION_FILE_NAME} on main by hand, signed, then press Apply again.`;

const REFUSED_NEXT_STEP = 'Press Apply to try again, or cancel apply to change the draft.';

function filesTextOf(blockingFiles: readonly string[]): string {
  return blockingFiles.length > 0 ? blockingFiles.join(', ') : CONSTITUTION_FILE_NAME;
}

function reasonSentenceOf(reason: BoardApplyRequestReason | null, blockingFiles: readonly string[]): string {
  switch (reason) {
    case 'interrupted':
      return 'The commit was cut short when the machine or Hephaestus went down, so it waits for a resume.';
    case 'dirty-checkout':
      return `Main has uncommitted changes to ${filesTextOf(blockingFiles)}.`;
    case 'not-on-target-branch':
      return 'The main checkout is not on the main branch.';
    case 'target-file-held':
      return `A file of the main checkout is held: ${filesTextOf(blockingFiles)}.`;
    case 'git-failed':
      return 'Git failed to commit or land the constitution.';
    case 'constitution-commit-unsigned':
      return 'Git could not sign the commit, and nothing commits unsigned.';
    case 'constitution-commit-unexpected-paths':
      return `The commit changed more than ${CONSTITUTION_FILE_NAME}, so it did not land.`;
    case 'constitution-moved':
      return `${CONSTITUTION_FILE_NAME} changed on main since the draft started from it.`;
    case 'board-document-on-main':
      return 'A board artifact the draft changes was changed on main since the draft started from it.';
    case 'pipeline-moved':
      return 'The stored pipeline changed by hand while the commit waited, so the commit did not land.';
    case null:
      return 'No reason was recorded.';
  }
}

/** "Committing forge/constitution.md to main", or "Waiting for the merge train: 14 is landing" while a ticket's landing holds main. */
function committingTextOf(applyState: BoardApplyStateDocument): string {
  if (applyState.ticketIdHoldingMain !== null) return `Waiting for the merge train: ${applyState.ticketIdHoldingMain} is landing`;
  return COMMITTING_TEXT;
}

function pendingViewOf(applyState: BoardApplyStateDocument): ApplyPendingView {
  const { state } = applyState;
  if (state === 'committing') {
    return {
      state, text: committingTextOf(applyState), nextStep: null, offersConstitutionText: false, offersApplyAgain: false,
    };
  }
  const text = reasonSentenceOf(applyState.reason, applyState.blockingFiles);
  if (state === 'held') {
    const nextStep = applyState.reason === 'interrupted' ? INTERRUPTED_NEXT_STEP : HELD_NEXT_STEP;
    return {
      state, text, nextStep, offersConstitutionText: false, offersApplyAgain: false,
    };
  }
  const unsigned = applyState.reason === 'constitution-commit-unsigned';
  return {
    state, text, nextStep: unsigned ? UNSIGNED_NEXT_STEP : REFUSED_NEXT_STEP, offersConstitutionText: unsigned, offersApplyAgain: true,
  };
}

/** The one line the resume summary gives the Apply step: the work under way, or "Held." or "Refused." with the reason. */
function summaryTextOf(applyState: BoardApplyStateDocument): string {
  if (applyState.state === 'committing') return committingTextOf(applyState);
  const reason = reasonSentenceOf(applyState.reason, applyState.blockingFiles);
  return `${applyState.state === 'held' ? 'Held' : 'Refused'}. ${reason}`;
}

function cancelCommandOf(setupId: string): BoardCommandDocument {
  return { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-apply-cancel', setupId };
}

export const ApplyPendingStateModel = Object.freeze({
  pendingViewOf,
  summaryTextOf,
  cancelCommandOf,
});
