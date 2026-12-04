/**
 * A script hook's command as the argv its line runs, never taken from the ticket's branch. A word with a `/` names a file of the main line:
 * it is read at the main line's tip and handed as the path of a copy. A bare program is the machine's, found on its search path, and an
 * absolute one is taken as named; neither may lie in a folder that holds a ticket's code.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import {
  dirname,
  isAbsolute,
  join,
  win32
} from 'node:path';

import type { ExecutableResolution, ExecutableResolver } from '../../lib/executable-resolver/ExecutableResolver.ts';
import type { ScriptHookFailure }                        from './@types/ScriptHookRun.ts';
import { InstructionFiles }                              from './InstructionFiles.ts';
import type { MainLineReads }                            from './MainLineReads.ts';

export interface ScriptHookCommandFacts {
  mainLineReads:      Pick<MainLineReads, 'textAt'>;
  executableResolver: ExecutableResolver;
  mainLineTip:        string;
  /** Made new by each resolution, and holding nothing else, so a copy of an earlier launch is never handed on. */
  copiesFolder:       string;
  /** Folders no machine program may come from: every ticket's worktree, and the snapshot of the code. */
  forbiddenRoots:     readonly string[];
}

export type ScriptHookCommand = { verdict: 'resolved'; argv: readonly string[] } | { verdict: 'refused'; failure: ScriptHookFailure };

const PATH_SEPARATOR = '/';
const CURRENT_FOLDER_PREFIX = './';
const OPTION_PREFIX = '-';
const MAIN_LINE_PATH_SEGMENT = /^[\w.@+-]+$/;
const DOT_SEGMENTS: readonly string[] = ['.', '..'];
const COPY_FILE_MODE = 0o444;
const PROGRAM_COPY_FILE_MODE = 0o555;

/** The repository path a word names, or null for a word that names none: an option, an absolute path, a bare word, a `..` or a data-folder path. */
function mainLinePathOf(word: string): string | null {
  if (!word.includes(PATH_SEPARATOR) || word.startsWith(OPTION_PREFIX) || isAbsolute(word) || win32.isAbsolute(word)) return null;
  const path = word.startsWith(CURRENT_FOLDER_PREFIX) ? word.slice(CURRENT_FOLDER_PREFIX.length) : word;
  const segments = path.split(PATH_SEPARATOR);
  if (segments.some((segment) => !MAIN_LINE_PATH_SEGMENT.test(segment) || DOT_SEGMENTS.includes(segment))) return null;
  return InstructionFiles.isDataFolderPath(path) ? null : path;
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function machineProgramOf(facts: ScriptHookCommandFacts, program: string): ExecutableResolution {
  const { executableResolver, forbiddenRoots } = facts;
  return isAbsolute(program) || win32.isAbsolute(program) ? executableResolver.programAt(program, forbiddenRoots) : executableResolver.absolutePathOf(program, forbiddenRoots);
}

function commandOf(facts: ScriptHookCommandFacts, program: string, programArguments: readonly string[]): ScriptHookCommand {
  const copyPathByMainLinePath = new Map<string, string>();
  const textOf = (path: string): string | null => facts.mainLineReads.textAt(facts.mainLineTip, path);
  try {
    rmSync(facts.copiesFolder, { recursive: true, force: true });
    mkdirSync(facts.copiesFolder, { recursive: true });
  } catch (error) {
    return { verdict: 'refused', failure: { cause: 'main-line-copies-unwritable', reason: reasonOf(error) } };
  }

  /** A path named twice is copied once; a program's copy may run. */
  function copyOf(path: string, text: string, mode: number): string {
    const kept = copyPathByMainLinePath.get(path);
    if (kept !== undefined) return kept;
    const copyPath = join(facts.copiesFolder, ...path.split(PATH_SEPARATOR));
    mkdirSync(dirname(copyPath), { recursive: true });
    writeFileSync(copyPath, text, { mode, flag: 'wx' });
    copyPathByMainLinePath.set(path, copyPath);
    return copyPath;
  }

  try {
    const programPath = mainLinePathOf(program);
    let programWord: string;
    if (programPath !== null) {
      const text = textOf(programPath);
      if (text === null) return { verdict: 'refused', failure: { cause: 'program-not-on-the-main-line', program } };
      programWord = copyOf(programPath, text, PROGRAM_COPY_FILE_MODE);
    } else if (program.includes(PATH_SEPARATOR) && !isAbsolute(program)) {
      // A relative path that names no file of the main line would be found in the working directory, which may hold the ticket's code.
      return { verdict: 'refused', failure: { cause: 'program-not-on-the-main-line', program } };
    } else {
      const resolution = machineProgramOf(facts, program);
      if (resolution.verdict === 'refused') {
        const { verdict: _verdict, ...refusal } = resolution;
        return { verdict: 'refused', failure: { cause: 'program-refused', refusal } };
      }
      programWord = resolution.path;
    }
    const argumentWords = programArguments.map((word) => {
      const path = mainLinePathOf(word);
      const text = path === null ? null : textOf(path);
      return path === null || text === null ? word : copyOf(path, text, COPY_FILE_MODE);
    });
    return { verdict: 'resolved', argv: [programWord, ...argumentWords] };
  } catch (error) {
    return { verdict: 'refused', failure: { cause: 'main-line-copies-unwritable', reason: reasonOf(error) } };
  }
}

export const ScriptHookProgram = Object.freeze({ commandOf, mainLinePathOf });
