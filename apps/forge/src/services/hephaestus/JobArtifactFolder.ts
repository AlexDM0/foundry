/**
 * A worker's job folder, `<W>/hatch/<J>/hand-over/`: outside the ticket's worktree, so a draft is never part of a commit, and inside the
 * one folder the session may write besides its worktree. Hephaestus lists it outside the lock and reads only the files a hand-over
 * stores; only the folder's own regular files count, never a subfolder's, and a link is never followed.
 */
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  writeSync
} from 'node:fs';
import { join } from 'node:path';

import type { HandedOverArtifact }                                from '../../domain/tracker-model/TicketArtifactMoves.ts';
import type { FolderFileSize, HandedOverFolder, ReadFolderFiles } from '../../shared/@types/ArtifactHandOver.ts';
import { ArtifactVersionUtil }                                    from '../../shared/utils/ArtifactVersionUtil.ts';
import { LARGEST_STORED_FILE_BYTES }                              from '../artifact-storage/TicketArtifacts.ts';

export const JOB_ARTIFACT_FOLDER_NAME = 'hand-over';

/** The session writes the folder, so a file it swaps for a link after the listing is refused at the open, not followed. */
const READ_WITHOUT_FOLLOWING_A_LINK = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0);

/** A carried-over file is only ever made new: an existing name or a link in its place refuses the open. */
const CREATE_WITHOUT_FOLLOWING_A_LINK = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0);

const CARRIED_FILE_MODE = 0o644;

interface FolderIdentity {
  device: number;
  inode:  number;
}

function artifactFolderOf(hatchDirectory: string): string {
  return join(hatchDirectory, JOB_ARTIFACT_FOLDER_NAME);
}

/** Made at launch, so the first message names a folder that is there. */
function makeArtifactFolder(hatchDirectory: string): string {
  const folder = artifactFolderOf(hatchDirectory);
  mkdirSync(folder, { recursive: true });
  return folder;
}

/** `null` for a folder that is not there or is a link: a linked folder holds no file forge reads. */
function folderIdentityOf(folder: string): FolderIdentity | null {
  try {
    const facts = lstatSync(folder);
    return facts.isDirectory() && !facts.isSymbolicLink() ? { device: facts.dev, inode: facts.ino } : null;
  } catch {
    return null;
  }
}

/** The folder's own regular files with their sizes; a link is named as unreadable and never followed. */
function listingOf(folder: string): { sized: FolderFileSize[]; unreadable: string[] } {
  if (folderIdentityOf(folder) === null) return { sized: [], unreadable: [] };
  let fileNames: string[];
  try {
    fileNames = readdirSync(folder).sort();
  } catch {
    return { sized: [], unreadable: [] };
  }
  const sized: FolderFileSize[] = [];
  const unreadable: string[] = [];
  for (const fileName of fileNames) {
    try {
      const facts = lstatSync(join(folder, fileName));
      if (facts.isSymbolicLink()) unreadable.push(fileName);
      else if (facts.isFile()) sized.push({ fileName, byteCount: facts.size });
    } catch {
      unreadable.push(fileName);
    }
  }
  return { sized, unreadable };
}

/** One regular file read and hashed through a descriptor that refuses a link; `null` when it cannot be, or grew past what forge stores. */
function ownFileOf(folder: string, fileName: string): HandedOverArtifact | null {
  let descriptor: number;
  try {
    descriptor = openSync(join(folder, fileName), READ_WITHOUT_FOLLOWING_A_LINK);
  } catch {
    return null;
  }
  try {
    const facts = fstatSync(descriptor);
    if (!facts.isFile() || facts.size > LARGEST_STORED_FILE_BYTES) return null;
    const content = new Uint8Array(readFileSync(descriptor));
    return {
      fileName, version: ArtifactVersionUtil.versionOf(content), byteCount: content.byteLength, content
    };
  } catch {
    return null;
  } finally {
    closeSync(descriptor);
  }
}

/** A folder swapped for another while it was read gives nothing read: every named file is then unreadable. */
function filesReaderOf(folder: string): ReadFolderFiles {
  return (fileNames) => {
    const before = folderIdentityOf(folder);
    const read = fileNames.map((fileName) => ({ fileName, file: before === null ? null : ownFileOf(folder, fileName) }));
    const after = folderIdentityOf(folder);
    if (before === null || after === null || before.device !== after.device || before.inode !== after.inode) {
      return { files: [], unreadable: [...fileNames] };
    }
    return {
      files:      read.flatMap((each) => (each.file === null ? [] : [each.file])),
      unreadable: read.flatMap((each) => (each.file === null ? [each.fileName] : [])),
    };
  };
}

/** The folder listed with its sizes and no file read yet; a file larger than forge stores is only ever measured. */
function handedOverFolderOf(folder: string, runStartCommit: string | null = null): HandedOverFolder {
  const { sized, unreadable } = listingOf(folder);
  return {
    listed:   sized.filter((file) => file.byteCount <= LARGEST_STORED_FILE_BYTES),
    tooLarge: sized.filter((file) => file.byteCount > LARGEST_STORED_FILE_BYTES),
    unreadable,
    read:     filesReaderOf(folder),
    ...(runStartCommit === null ? {} : { runStartCommit }),
  };
}

/** The folder's files larger than forge stores, as a run's end reads them. */
function tooLargeFileNamesIn(folder: string): string[] {
  return handedOverFolderOf(folder).tooLarge.map((file) => file.fileName);
}

/** Written through a descriptor made new: a name already there or a link in its place leaves the file out. */
function writeNewFile(folder: string, fileName: string, content: Uint8Array): void {
  let descriptor: number;
  try {
    descriptor = openSync(join(folder, fileName), CREATE_WITHOUT_FOLLOWING_A_LINK, CARRIED_FILE_MODE);
  } catch {
    return;
  }
  try {
    writeSync(descriptor, content);
  } catch {
    // A file the write could not finish is left as it is; the session's next hand-over reads what is there.
  } finally {
    closeSync(descriptor);
  }
}

/**
 * A resumed session runs under a new job, so in a new folder: the files of the folder it worked in are copied in, and its next hand-over
 * still holds them. A file the new folder already holds is kept, and a new folder that is a link gets nothing, so no write leaves it.
 */
function carryOverFiles(fromFolder: string, toFolder: string): void {
  const target = folderIdentityOf(toFolder);
  if (target === null) return;
  const present = new Set(listingOf(toFolder).sized.map((file) => file.fileName));
  const wanted  = handedOverFolderOf(fromFolder).listed.map((file) => file.fileName).filter((fileName) => !present.has(fileName));
  for (const file of filesReaderOf(fromFolder)(wanted).files) {
    const now = folderIdentityOf(toFolder);
    if (now === null || now.device !== target.device || now.inode !== target.inode) return;
    writeNewFile(toFolder, file.fileName, file.content);
  }
}

export const JobArtifactFolder = Object.freeze({
  artifactFolderOf,
  carryOverFiles,
  handedOverFolderOf,
  makeArtifactFolder,
  tooLargeFileNamesIn,
});
