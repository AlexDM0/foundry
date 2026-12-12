/**
 * The form of "Add a repository" (`docs/design/screens.md`, "Add a repository"): a folder, the git repository a chosen folder lies in, and
 * a project name that follows the folder's name until User types one. "Add and start" can be sent only with both filled, a forge program
 * to run, no add already on its way, and no chosen folder that no repository holds.
 */
import type { CommandBody }   from '../../@types/CommandDocument.ts';
import type { FleetDocument } from '../../@types/FleetDocument.ts';

/** What Gaia knows of the folder's repository: nothing for a typed folder, else the one a chosen folder lies in, or none. */
export type FolderRepository = { readonly kind: 'unknown' } | { readonly kind: 'none' } | { readonly kind: 'held'; readonly repositoryRoot: string };

export interface AddRepositoryForm {
  readonly folder:          string;
  readonly repository:      FolderRepository;
  readonly project:         string;
  readonly projectWasTyped: boolean;
}

/** What the form says under the folder about its repository; `null` when there is nothing to say. */
export type RepositoryNote = { readonly kind: 'no-repository' } | { readonly kind: 'inside-repository'; readonly repositoryRoot: string };

export interface AddAndStartSurroundings {
  readonly forgeProgramIsMissing: boolean;
  readonly addIsOnItsWay:         boolean;
}

const UNKNOWN_REPOSITORY: FolderRepository = { kind: 'unknown' };

const EMPTY_FORM: AddRepositoryForm = {
  folder: '', repository: UNKNOWN_REPOSITORY, project: '', projectWasTyped: false
};

const TRAILING_SEPARATORS = /\/+$/;

function folderNameOf(folder: string): string {
  const trimmedFolder = withoutTrailingSeparators(folder);
  return trimmedFolder.slice(trimmedFolder.lastIndexOf('/') + 1);
}

function withoutTrailingSeparators(folder: string): string {
  return folder.trim().replace(TRAILING_SEPARATORS, '');
}

function formAfterFolder(form: AddRepositoryForm, folder: string, repository: FolderRepository = UNKNOWN_REPOSITORY): AddRepositoryForm {
  return {
    folder, repository, project: form.projectWasTyped ? form.project : folderNameOf(folder), projectWasTyped: form.projectWasTyped
  };
}

/** The repository a chosen folder lies in, as Gaia's server answered it. */
function folderRepositoryOf(repositoryRoot: string | null): FolderRepository {
  return repositoryRoot === null ? { kind: 'none' } : { kind: 'held', repositoryRoot };
}

/** No repository holds the folder, or a larger one does, such as a home folder kept in git, which forge then tracks the folder in. */
function repositoryNoteOf(form: AddRepositoryForm): RepositoryNote | null {
  const { repository } = form;
  if (repository.kind === 'none') return { kind: 'no-repository' };
  if (repository.kind === 'unknown' || repository.repositoryRoot === withoutTrailingSeparators(form.folder)) return null;
  return { kind: 'inside-repository', repositoryRoot: repository.repositoryRoot };
}

/** A cleared name stays empty while User types, and follows the folder's name again from the next folder on. */
function formAfterProject(form: AddRepositoryForm, project: string): AddRepositoryForm {
  return {
    folder: form.folder, repository: form.repository, project, projectWasTyped: project !== ''
  };
}

/** No forge program is known when the settings name none and Gaia found none: then no forge can be started or added. */
function forgeProgramIsMissingIn(fleetDocument: FleetDocument): boolean {
  return fleetDocument.settings.forgeProgramPath === null && fleetDocument.gaia.forgeProgramInUse === null;
}

function addAndStartCanBeSent(form: AddRepositoryForm, { forgeProgramIsMissing, addIsOnItsWay }: AddAndStartSurroundings): boolean {
  return form.folder.trim() !== '' && form.project.trim() !== '' && form.repository.kind !== 'none' && !forgeProgramIsMissing && !addIsOnItsWay;
}

function addCommandOf(form: AddRepositoryForm): CommandBody {
  return { kind: 'forge-add', root: form.folder.trim(), project: form.project.trim() };
}

export const AddRepositoryForm = {
  EMPTY_FORM,
  folderNameOf,
  formAfterFolder,
  folderRepositoryOf,
  repositoryNoteOf,
  formAfterProject,
  forgeProgramIsMissingIn,
  addAndStartCanBeSent,
  addCommandOf,
} as const;
