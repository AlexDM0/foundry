/** The storages this forge can use, shipped with it and never loaded from the repository: Files alone. */
import { DEFAULT_TICKET_ARTIFACT_STORAGE_ID }                                          from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { PRODUCT_NAMES }                                                               from '../../shared/constants/ProductNames.ts';
import { createFilesTicketArtifactStorage }                                            from './FilesTicketArtifactStorage.ts';
import type { ArtifactStorageContext, ArtifactStorageIdentity, TicketArtifactStorage } from './TicketArtifactStorage.ts';

export interface InstalledArtifactStorage extends ArtifactStorageIdentity {
  create: (context: ArtifactStorageContext) => TicketArtifactStorage;
}

export const FILES_ARTIFACT_STORAGE_ID = DEFAULT_TICKET_ARTIFACT_STORAGE_ID;

const FILES_ARTIFACT_STORAGE_IDENTITY: ArtifactStorageIdentity = {
  adapterId:   FILES_ARTIFACT_STORAGE_ID,
  adapterName: 'Files',
  description: `On this machine, in ${PRODUCT_NAMES.DATA_FOLDER}/tickets/`,
};

const FILES_ARTIFACT_STORAGE: InstalledArtifactStorage = {
  ...FILES_ARTIFACT_STORAGE_IDENTITY,
  create: (context) => createFilesTicketArtifactStorage(context, FILES_ARTIFACT_STORAGE_IDENTITY),
};

export const INSTALLED_ARTIFACT_STORAGES: readonly InstalledArtifactStorage[] = [FILES_ARTIFACT_STORAGE];

/** The installed storages built for one tracker, as a composition root hands them on without naming the port. */
export type InstalledTicketArtifactStorages = readonly TicketArtifactStorage[];

/** Each installed storage built for one tracker; the workspace's tracker folder is its data folder. */
export function installedArtifactStoragesFor(workspace: { readonly trackerDirectory: string }): readonly TicketArtifactStorage[] {
  return INSTALLED_ARTIFACT_STORAGES.map((installed) => installed.create({ trackerDataFolder: workspace.trackerDirectory }));
}
