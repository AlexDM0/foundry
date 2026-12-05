/**
 * Git's output of a change read as values: the commits of `log -z --format=%H%x00%an%x00%s`, the files of `diff --numstat -z`, and the files
 * a patch text touches with its lines counted. Output not in that shape reads as `null`, never as a guess.
 */
import type { CodeCommit, CodeFileChange } from '../../../adapters/@types/CodeApprovalParts.ts';

/** The fields `log` prints per commit with the format it is asked for: the commit, its author's name and its subject. */
const FIELDS_PER_COMMIT = 3;

/** A numstat entry of a file that is not renamed: added, removed and the path, tab separated. */
const NUMSTAT_ENTRY = /^(-|\d+)\t(-|\d+)\t(.+)$/s;

const BINARY_COUNT = '-';

const NEW_FILE_HEADER   = /^\+\+\+ (?:b\/(.+)|\/dev\/null)$/;
const OLD_FILE_HEADER   = /^--- (?:a\/(.+)|\/dev\/null)$/;
const BINARY_FILES_LINE = /^Binary files (?:a\/(.+?)|\/dev\/null) and (?:b\/(.+)|\/dev\/null) differ$/;
const DIFF_HEADER       = /^diff --git /;

function commitsOfLog(output: string): CodeCommit[] | null {
  const fields = output.split('\0');
  if (fields.at(-1) === '') fields.pop();
  if (fields.length % FIELDS_PER_COMMIT !== 0) return null;
  const commits: CodeCommit[] = [];
  for (let i = 0; i < fields.length; i += FIELDS_PER_COMMIT) {
    const [commit = '', authorName = '', subject = ''] = fields.slice(i, i + FIELDS_PER_COMMIT);
    commits.push({ commit: commit.trim(), subject, authorName });
  }
  return commits;
}

function countOf(field: string): number | null {
  return field === BINARY_COUNT ? null : Number(field);
}

function byPath(first: CodeFileChange, second: CodeFileChange): number {
  if (first.path === second.path) return 0;
  return first.path < second.path ? -1 : 1;
}

function fileChangesOfNumstat(output: string): CodeFileChange[] | null {
  const files: CodeFileChange[] = [];
  for (const entry of output.split('\0').filter((field) => field !== '')) {
    const match = NUMSTAT_ENTRY.exec(entry);
    if (match === null) return null;
    const [, added = BINARY_COUNT, removed = BINARY_COUNT, path = ''] = match;
    files.push({ path, linesAdded: countOf(added), linesRemoved: countOf(removed) });
  }
  return files.toSorted(byPath);
}

/** Each file a patch text touches, once, its added and removed lines summed over every hunk and commit that touch it. */
function fileChangesOfPatch(patchText: string): CodeFileChange[] {
  const counts = new Map<string, CodeFileChange>();
  let oldPath: string | undefined;
  let current: CodeFileChange | null = null;
  for (const line of patchText.split('\n')) {
    if (DIFF_HEADER.test(line)) {
      current = null;
      oldPath = undefined;
      continue;
    }
    const oldHeader: RegExpExecArray | null = current === null ? OLD_FILE_HEADER.exec(line) : null;
    if (oldHeader !== null) {
      oldPath = oldHeader[1];
      continue;
    }
    const newHeader: RegExpExecArray | null = current === null ? NEW_FILE_HEADER.exec(line) : null;
    if (newHeader !== null) {
      const path: string | undefined = newHeader[1] ?? oldPath;
      if (path === undefined) continue;
      current = counts.get(path) ?? { path, linesAdded: 0, linesRemoved: 0 };
      counts.set(path, current);
      continue;
    }
    const binary = BINARY_FILES_LINE.exec(line);
    if (binary !== null) {
      const path = binary[2] ?? binary[1];
      if (path !== undefined) counts.set(path, { path, linesAdded: null, linesRemoved: null });
      continue;
    }
    if (current === null || current.linesAdded === null || current.linesRemoved === null) continue;
    if (line.startsWith('+')) current.linesAdded += 1;
    else if (line.startsWith('-')) current.linesRemoved += 1;
  }
  return [...counts.values()].toSorted(byPath);
}

/** Two readings of files as one: a path in both has its lines summed, and a file binary in either stays binary. */
function fileChangesSummed(first: readonly CodeFileChange[], second: readonly CodeFileChange[]): CodeFileChange[] {
  const summed = new Map<string, CodeFileChange>();
  for (const file of [...first, ...second]) {
    const known = summed.get(file.path);
    if (known === undefined) {
      summed.set(file.path, { ...file });
    } else if (known.linesAdded === null || known.linesRemoved === null || file.linesAdded === null || file.linesRemoved === null) {
      summed.set(file.path, { path: file.path, linesAdded: null, linesRemoved: null });
    } else {
      summed.set(file.path, { path: file.path, linesAdded: known.linesAdded + file.linesAdded, linesRemoved: known.linesRemoved + file.linesRemoved });
    }
  }
  return [...summed.values()].toSorted(byPath);
}

export const CodeChangeOutputUtil = Object.freeze({
  commitsOfLog,
  fileChangesOfNumstat,
  fileChangesOfPatch,
  fileChangesSummed,
});
