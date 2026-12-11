/**
 * Opens a folder in the Finder through process-run: `open -a Finder .` run in the folder, so the folder never travels as an argument and
 * process-run answers a folder that is gone before any program starts. Only a plain folder path is opened (`FolderPathUtil`), checked
 * again once its links are followed.
 */
import { realpath } from 'node:fs/promises';

import type { ProcessRun } from '../../lib/process-run/ProcessRun.ts';

import { FolderPathUtil } from './utils/FolderPathUtil.ts';

/**
 * `not-a-plain-folder`: a path the opener refuses before it runs anything. `folder-gone`: no folder is there. `failed`: `open` ran and did
 * not open it, or did not answer within its bound.
 */
export type FolderOpeningVerdict = 'opened' | 'not-a-plain-folder' | 'folder-gone' | 'failed';

export type FolderOpening = (folder: string) => Promise<FolderOpeningVerdict>;

export interface FolderOpenerOptions {
  readonly processRun: Pick<ProcessRun, 'run'>;
}

/** An absolute path, since an application started from the Finder hands its children a bare `PATH`. */
export const OPEN_PROGRAM_PATH = '/usr/bin/open';

export const FOLDER_OPENING_ARGUMENTS: readonly string[] = ['-a', 'Finder', '.'];

/** `open` hands the folder to the Finder and returns at once; past this bound the Finder is not answering. */
const FOLDER_OPENING_TIMEOUT_MILLISECONDS = 10_000;

/** A folder that cannot be resolved, such as one that is gone, is left as named, for process-run to answer. */
async function linkFreeFolderOf(folder: string): Promise<string> {
  try {
    return await realpath(folder);
  } catch {
    return folder;
  }
}

export function createFolderOpener({ processRun }: FolderOpenerOptions): FolderOpening {
  return async (folder) => {
    if (!FolderPathUtil.isPlainFolderPath(folder)) return 'not-a-plain-folder';
    // A link to a package would pass the check by its own name, and `open` runs the package it leads to.
    const linkFreeFolder = await linkFreeFolderOf(folder);
    if (!FolderPathUtil.isPlainFolderPath(linkFreeFolder)) return 'not-a-plain-folder';
    const run = await processRun.run({
      program:             OPEN_PROGRAM_PATH,
      programArguments:    FOLDER_OPENING_ARGUMENTS,
      workingDirectory:    linkFreeFolder,
      timeoutMilliseconds: FOLDER_OPENING_TIMEOUT_MILLISECONDS,
    });
    if (run.verdict === 'not-found' && run.missing === 'working-directory') return 'folder-gone';
    return run.verdict === 'finished' && run.exitCode === 0 ? 'opened' : 'failed';
  };
}
