/**
 * Git's output of a change read as values: the commits of `log -z --format=%H%x00%an%x00%s`, the files of `diff --numstat -z`, and the files
 * a patch text touches with its lines counted. Output not in that shape reads as `null`, never as a guess.
 */
import type { CodeCommit, CodeFileChange } from '../../../adapters/@types/CodeApprovalParts.ts';
import { ReworkCountUtil }                 from '../../../shared/rework/utils/ReworkCountUtil.ts';

/** The fields `log` prints per commit with the format it is asked for: the commit, its author's name and its subject. */
const FIELDS_PER_COMMIT = 3;

/** A numstat entry of a file that is not renamed: added, removed and the path, tab separated. */
const NUMSTAT_ENTRY = /^(-|\d+)\t(-|\d+)\t(.+)$/s;

const BINARY_COUNT = '-';

/** A hunk line starts with a space, a plus or a minus, so a line in this shape is always the header of a binary file. */
const BINARY_FILES_LINE = /^Binary files (?:a\/(.+?)|\/dev\/null) and (?:b\/(.+)|\/dev\/null) differ$/;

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
  for (const file of ReworkCountUtil.readDiff(patchText)) {
    const linesAdded = file.lines.filter((line) => line.side === 'added').length;
    counts.set(file.path, { path: file.path, linesAdded, linesRemoved: file.lines.length - linesAdded });
  }
  for (const line of patchText.split('\n')) {
    const binary = BINARY_FILES_LINE.exec(line);
    const path = binary === null ? undefined : binary[2] ?? binary[1];
    if (path !== undefined) counts.set(path, { path, linesAdded: null, linesRemoved: null });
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
