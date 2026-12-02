/**
 * The storage dialog's model, pure: one choice per storage installed on the machine, the one in use tagged in edit mode and one that cannot
 * be reached disabled with why; Save only once another is picked; and on a board that has tickets, the one question before the change.
 */
import type { GaiaArtifactStoragesDocument } from '../../../../@types/board/TicketArtifactsDocuments.ts';

export const STORAGE_DIALOG_TITLE = 'Where tickets\' artifacts are stored';

export const STORAGE_DIALOG_SUBTITLE = 'New tickets store their artifacts here. Tickets that are running finish where they started. '
  + 'The board\'s own artifacts stay in the repository, under forge/.';

export const SAVE_DISABLED_REASON = 'Choose another place to save';

export const CHANGE_TAKES_EFFECT = 'The change takes effect with Update pipeline.';

export interface StorageChoice {
  readonly adapterId:   string;
  readonly label:       string;
  readonly description: string;
  readonly isInUse:     boolean;
  readonly isDisabled:  boolean;
}

export interface StorageQuestion {
  readonly question:   string;
  readonly storeLabel: string;
  readonly keepLabel:  string;
}

function choicesOf(storages: GaiaArtifactStoragesDocument, inUseAdapterId: string): StorageChoice[] {
  return storages.storages.map((storage) => ({
    adapterId:   storage.adapterId,
    label:       storage.adapterName,
    description: storage.reachability.verdict === 'reachable' ? storage.description : storage.reachability.reason,
    isInUse:     storage.adapterId === inUseAdapterId,
    isDisabled:  storage.reachability.verdict === 'unreachable',
  }));
}

function saveIsEnabled(pickedAdapterId: string, inUseAdapterId: string): boolean {
  return pickedAdapterId !== inUseAdapterId;
}

function nameOf(storages: GaiaArtifactStoragesDocument, adapterId: string): string {
  return storages.storages.find((storage) => storage.adapterId === adapterId)?.adapterName ?? adapterId;
}

/** "Store new tickets' artifacts in Team database?" with "Store in Team database" and "Keep Files". */
function questionOf(storages: GaiaArtifactStoragesDocument, pickedAdapterId: string, inUseAdapterId: string): StorageQuestion {
  const picked = nameOf(storages, pickedAdapterId);
  return {
    question:   `Store new tickets' artifacts in ${picked}?`,
    storeLabel: `Store in ${picked}`,
    keepLabel:  `Keep ${nameOf(storages, inUseAdapterId)}`,
  };
}

/** A board that has tickets asks once before another storage goes into the draft; a board without any saves at once. */
function asksBeforeSaving(ticketCount: number): boolean {
  return ticketCount > 0;
}

export const StorageDialogModel = Object.freeze({
  choicesOf,
  saveIsEnabled,
  questionOf,
  asksBeforeSaving,
});
