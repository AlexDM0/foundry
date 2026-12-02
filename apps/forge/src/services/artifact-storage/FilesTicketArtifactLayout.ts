/** Where the files storage keeps a ticket's artifacts: `<data>/tickets/<number>/`, its record `meta.json` and `artifacts/<file name>/<version><ext>`. */
import { extname, join } from 'node:path';

const TICKETS_FOLDER_NAME = 'tickets';
const ARTIFACTS_FOLDER_NAME = 'artifacts';
const RECORD_FILE_NAME = 'meta.json';

/** Past this, a version's file goes without its name's extension, so its own name stays inside a file system's 255 bytes. */
const LONGEST_KEPT_EXTENSION_BYTES = 16;

const STORED_VERSION_PATTERN = /^[0-9a-f]{64}$/;

const TICKET_NUMBER_PATTERN = /^\d+$/;

const PATH_CHARACTERS = /[/\\\0]/;

export interface FilesTicketArtifactLayout {
  ticketsFolder:          string;
  ticketFolderOf:         (ticketNumber: string) => string;
  recordPathOf:           (ticketNumber: string) => string;
  artifactsFolderOf:      (ticketNumber: string) => string;
  fileFolderOf:           (ticketNumber: string, fileName: string) => string;
  versionPathOf:          (ticketNumber: string, fileName: string, version: string) => string;
  /** The version a stored file's name holds, or null for anything else, such as a temporary file a crash left. */
  versionOfStoredName:    (fileName: string, storedName: string) => string | null;
  /** A ticket number, a file name and a version this layout can hold without leaving the ticket's folder, and list again. */
  ticketNumberIsStorable: (ticketNumber: string) => boolean;
  fileNameIsStorable:     (fileName: string) => boolean;
  versionIsStorable:      (version: string) => boolean;
}

function keptExtensionOf(fileName: string): string {
  const extension = extname(fileName);
  return Buffer.byteLength(extension) > LONGEST_KEPT_EXTENSION_BYTES ? '' : extension;
}

function versionOfStoredName(fileName: string, storedName: string): string | null {
  const extension = keptExtensionOf(fileName);
  if (!storedName.endsWith(extension)) return null;
  const version = storedName.slice(0, storedName.length - extension.length);
  return STORED_VERSION_PATTERN.test(version) ? version : null;
}

function fileNameIsStorable(fileName: string): boolean {
  return fileName !== '' && fileName !== '.' && fileName !== '..' && !PATH_CHARACTERS.test(fileName);
}

/** Touches no file system. */
export function filesTicketArtifactLayoutOf(trackerDataFolder: string): FilesTicketArtifactLayout {
  const ticketsFolder = join(trackerDataFolder, TICKETS_FOLDER_NAME);
  const ticketFolderOf = (ticketNumber: string): string => join(ticketsFolder, ticketNumber);
  const artifactsFolderOf = (ticketNumber: string): string => join(ticketFolderOf(ticketNumber), ARTIFACTS_FOLDER_NAME);
  const fileFolderOf = (ticketNumber: string, fileName: string): string => join(artifactsFolderOf(ticketNumber), fileName);
  return {
    ticketsFolder,
    ticketFolderOf,
    recordPathOf:           (ticketNumber) => join(ticketFolderOf(ticketNumber), RECORD_FILE_NAME),
    artifactsFolderOf,
    fileFolderOf,
    versionPathOf:          (ticketNumber, fileName, version) => join(fileFolderOf(ticketNumber, fileName), `${version}${keptExtensionOf(fileName)}`),
    versionOfStoredName,
    ticketNumberIsStorable: (ticketNumber) => TICKET_NUMBER_PATTERN.test(ticketNumber),
    fileNameIsStorable,
    versionIsStorable:      (version) => STORED_VERSION_PATTERN.test(version),
  };
}
