/**
 * A worker's job folder, `<W>/hatch/<J>/artifacts/`: outside the ticket's worktree, so a draft is never part of a commit, and inside the
 * one folder the session may write besides its worktree. Hephaestus reads it, outside the lock, when the worker hands it over and when
 * its run ends; only the folder's own files count, never a subfolder's.
 */
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync
} from 'node:fs';
import { join } from 'node:path';

import type { HandedOverArtifact }               from '../../domain/tracker-model/TicketArtifactMoves.ts';
import type { FolderFileSize, HandedOverFolder } from '../../shared/@types/ArtifactHandOver.ts';
import { ArtifactVersionUtil }                   from '../../shared/utils/ArtifactVersionUtil.ts';
import { LARGEST_STORED_FILE_BYTES }             from '../artifact-storage/TicketArtifacts.ts';

export const JOB_ARTIFACT_FOLDER_NAME = 'artifacts';

function artifactFolderOf(hatchDirectory: string): string {
  return join(hatchDirectory, JOB_ARTIFACT_FOLDER_NAME);
}

/** Made at launch, so the first message names a folder that is there. */
function makeArtifactFolder(hatchDirectory: string): string {
  const folder = artifactFolderOf(hatchDirectory);
  mkdirSync(folder, { recursive: true });
  return folder;
}

/** The folder's own files with their sizes; a folder that is not there holds none. */
function filesWithSizesIn(folder: string): { sized: FolderFileSize[]; unreadable: string[] } {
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
      const facts = statSync(join(folder, fileName));
      if (facts.isFile()) sized.push({ fileName, byteCount: facts.size });
    } catch {
      unreadable.push(fileName);
    }
  }
  return { sized, unreadable };
}

/** Every file read and hashed; one larger than forge stores is only measured, and never read. */
function handedOverFolderOf(folder: string): HandedOverFolder {
  const { sized, unreadable } = filesWithSizesIn(folder);
  const files: HandedOverArtifact[] = [];
  const tooLarge: FolderFileSize[] = [];
  for (const file of sized) {
    if (file.byteCount > LARGEST_STORED_FILE_BYTES) {
      tooLarge.push(file);
      continue;
    }
    try {
      const content = new Uint8Array(readFileSync(join(folder, file.fileName)));
      files.push({
        fileName: file.fileName, version: ArtifactVersionUtil.versionOf(content), byteCount: content.byteLength, content
      });
    } catch {
      unreadable.push(file.fileName);
    }
  }
  return { files, tooLarge, unreadable };
}

/** The folder's files larger than forge stores, as a run's end reads them. */
function tooLargeFileNamesIn(folder: string): string[] {
  return filesWithSizesIn(folder).sized.filter((file) => file.byteCount > LARGEST_STORED_FILE_BYTES).map((file) => file.fileName);
}

export const JobArtifactFolder = Object.freeze({
  artifactFolderOf,
  handedOverFolderOf,
  makeArtifactFolder,
  tooLargeFileNamesIn,
});
