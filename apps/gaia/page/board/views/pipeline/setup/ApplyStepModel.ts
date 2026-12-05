/**
 * The setup's Apply step, pure: its facts (what the one commit to the main line holds, the version the pipeline becomes, where tickets'
 * artifacts are kept and in which storage), whether a pipeline is being applied, the refusal it met, and its commands.
 */
import { PAGE_CONTRACT_VERSIONS }             from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }          from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineSetupDocument }    from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardPipelineVersionsDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { ApplyPendingStateModel }             from '../apply/ApplyPendingStateModel.ts';
import { EditModeModel }                      from '../edit/EditModeModel.ts';
import type { StoragesReading }               from '../storage/StorageReading.ts';

export const APPLY_STEP_TITLE = 'Apply this pipeline?';

export const ABOUT_APPLYING = 'Applying commits the files above to main as one commit and saves the pipeline as version 1. The pipeline agent stops.';

export const CHANGE_TAKES_EFFECT_AT_APPLY = 'The change takes effect with Apply pipeline.';

/** The main line's name as the setup's screens say it. */
export const MAIN_LINE_NAME = 'main';

/** "3 files", the count before "as one commit to main"; `null` when Apply commits nothing. */
function committedCountTextOf(committedPaths: readonly string[]): string | null {
  if (committedPaths.length === 0) return null;
  return committedPaths.length === 1 ? '1 file' : `${String(committedPaths.length)} files`;
}

/**
 * "Becomes version 1": one above the highest version stored, 1 with none; versions that cannot be read leave the number to forge, which
 * stores a setup again over an unreadable pipeline above every version it removed.
 */
function versionTextOf(versions: BoardPipelineVersionsDocument | null): string {
  if (versions === null || versions.readingVerdict === 'absent') return 'Becomes version 1';
  if (versions.readingVerdict !== 'readable') return 'Becomes the next version';
  const highest = versions.versions.reduce((highestSoFar, version) => Math.max(highestSoFar, version.versionNumber), 0);
  return `Becomes version ${String(highest + 1)}`;
}

/** "Stored in" with no storage, while no setup's draft can be read. */
const NO_STORAGE_CHOSEN = 'Not chosen yet';

/**
 * The storage's name and its own words of where it keeps tickets' artifacts: its id while the installed storages are read, why they could
 * not be read, or that it is not installed on this machine.
 */
function storageFactsOf(adapterId: string | null, storages: StoragesReading): { readonly name: string; readonly description: string } {
  if (adapterId === null) return { name: NO_STORAGE_CHOSEN, description: NO_STORAGE_CHOSEN };
  if (storages.state === 'reading') return { name: adapterId, description: 'Reading where they are kept…' };
  if (storages.state === 'failed') return { name: adapterId, description: storages.sentence };
  const storage = storages.storages.storages.find((candidate) => candidate.adapterId === adapterId);
  return storage === undefined ? { name: adapterId, description: 'Not installed on this machine' } : { name: storage.adapterName, description: storage.description };
}

/** A pipeline is being applied from the press until forge closes the setup: while the command is on its way, and while its commit waits. */
function isApplyingOf(setup: Pick<BoardPipelineSetupDocument, 'applyState'>, commandIsOnItsWay: boolean): boolean {
  return commandIsOnItsWay || setup.applyState?.state === 'committing' || setup.applyState?.state === 'held';
}

/** The line under the facts while the commit holds, as the pending state words it; `null` otherwise. */
function heldLineOf(setup: Pick<BoardPipelineSetupDocument, 'applyState'>): string | null {
  const { applyState } = setup;
  return applyState?.state === 'held' ? ApplyPendingStateModel.pendingViewOf(applyState).text : null;
}

/** "Not applied: " with forge's sentence: the refusal of the last press, else the refusal of the commit that was asked; `null` without one. */
function refusalTextOf(setup: Pick<BoardPipelineSetupDocument, 'applyState'>, commandRefusal: string | null): string | null {
  if (commandRefusal !== null) return `Not applied: ${commandRefusal}`;
  const { applyState } = setup;
  return applyState?.state === 'refused' ? `Not applied: ${ApplyPendingStateModel.pendingViewOf(applyState).text}` : null;
}

function applyCommandOf(setup: Pick<BoardPipelineSetupDocument, 'record'>): BoardCommandDocument {
  const { setupId, draftRevision } = setup.record;
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-apply', setupId, draftRevision, resumesBoard: true,
  };
}

/** "Change" of Stored in puts the storage in the setup's draft, as edit mode's storage dialog does. */
function storageEditCommandOf(setup: Pick<BoardPipelineSetupDocument, 'record'>, adapterId: string): BoardCommandDocument {
  return EditModeModel.editCommandOf(setup.record.draftRevision, [{ kind: 'set-ticket-artifact-storage', adapterId }]);
}

export const ApplyStepModel = Object.freeze({
  committedCountTextOf,
  versionTextOf,
  storageFactsOf,
  isApplyingOf,
  heldLineOf,
  refusalTextOf,
  applyCommandOf,
  storageEditCommandOf,
});
