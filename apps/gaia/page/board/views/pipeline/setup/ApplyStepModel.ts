/**
 * The setup's Apply step, pure: its facts (what the one commit to the main line holds, the version the pipeline becomes, where tickets'
 * artifacts are kept and in which storage), whether a pipeline is being applied, the refusal it met, and its commands.
 */
import { PAGE_CONTRACT_VERSIONS }          from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }       from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { ApplyPendingStateModel }          from '../apply/ApplyPendingStateModel.ts';
import { EditModeModel }                   from '../edit/EditModeModel.ts';
import type { StoragesReading }            from '../storage/StorageReading.ts';

export const CHANGE_TAKES_EFFECT_AT_APPLY = 'The change takes effect with Apply pipeline.';

/** The main line's name as the setup's screens say it. */
export const MAIN_LINE_NAME = 'main';

/** "3 files", the count before "as one commit to main"; `null` when Apply commits nothing. */
function committedCountTextOf(committedPaths: readonly string[]): string | null {
  if (committedPaths.length === 0) return null;
  return committedPaths.length === 1 ? '1 file' : `${String(committedPaths.length)} files`;
}

/** "Becomes version 2": the number forge will store, which it serves while the setup's draft is open. */
function versionTextOf(versionNumber: number | null): string {
  return versionNumber === null ? 'Becomes the next version' : `Becomes version ${String(versionNumber)}`;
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

/**
 * The refusal of the last press in forge's own sentence, which says the setup was not applied, else "Not applied: " with why the commit
 * that was asked was refused; `null` without one.
 */
function refusalTextOf(setup: Pick<BoardPipelineSetupDocument, 'applyState'>, commandRefusal: string | null): string | null {
  if (commandRefusal !== null) return commandRefusal;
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
