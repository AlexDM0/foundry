/**
 * File names against Delivers entries: a name is matched whole, letter case ignored, and `*` stands for any run of characters. A file belongs
 * to the first entry of a list it matches; an entry an earlier one fully covers can never match; two rows clash when some name matches both.
 */
import type { DeliversEntry, DeliversExpectation } from '../@types/Pipeline.ts';

const WILDCARD = '*';
const FILE_NAME_PATTERN = /^[A-Za-z0-9._*-]+$/;
/** No file name holds it, so a pattern's `*` written as it can be met only by a `*` of another pattern. */
const STAND_IN_OF_A_WILDCARD = '\u0000';
/** What a `*` of both patterns stands for in an example name, when nothing else of either pattern is there. */
const EXAMPLE_CHARACTER = 'x';

function foldedNameOf(fileName: string): string {
  return fileName.toLowerCase();
}

/** Letters, digits, `.`, `-`, `_` and `*`; never `.` or `..`, which a folder cannot hold as a file. */
function fileNameIsWellFormed(fileName: string): boolean {
  return FILE_NAME_PATTERN.test(fileName) && fileName !== '.' && fileName !== '..';
}

function nameHoldsAWildcard(fileName: string): boolean {
  return fileName.includes(WILDCARD);
}

/** Whether `fileName` matches the pattern, both folded first. */
function patternMatches(pattern: string, fileName: string): boolean {
  const foldedPattern = foldedNameOf(pattern);
  const foldedName    = foldedNameOf(fileName);
  let patternIndex = 0;
  let nameIndex = 0;
  let starPatternIndex = -1;
  let starNameIndex = 0;
  while (nameIndex < foldedName.length) {
    const patternCharacter = foldedPattern[patternIndex];
    if (patternCharacter === WILDCARD) {
      starPatternIndex = patternIndex;
      starNameIndex = nameIndex;
      patternIndex += 1;
    } else if (patternCharacter !== undefined && patternCharacter === foldedName[nameIndex]) {
      patternIndex += 1;
      nameIndex += 1;
    } else if (starPatternIndex !== -1) {
      patternIndex = starPatternIndex + 1;
      starNameIndex += 1;
      nameIndex = starNameIndex;
    } else {
      return false;
    }
  }
  while (foldedPattern[patternIndex] === WILDCARD) patternIndex += 1;
  return patternIndex === foldedPattern.length;
}

/** Whether every name the later pattern matches is matched by the earlier one. */
function patternCovers(earlierPattern: string, laterPattern: string): boolean {
  return patternMatches(earlierPattern, foldedNameOf(laterPattern).split(WILDCARD).join(STAND_IN_OF_A_WILDCARD));
}

interface CommonNameSearchState {
  firstIndex:  number;
  secondIndex: number;
  name:        string;
}

/** The moves from one place in both patterns, each naming what it adds to the example name. */
function movesOf(first: string, second: string, state: CommonNameSearchState): CommonNameSearchState[] {
  const { firstIndex, secondIndex, name } = state;
  const firstCharacter  = first[firstIndex];
  const secondCharacter = second[secondIndex];
  const moves: CommonNameSearchState[] = [];
  if (firstCharacter === WILDCARD) moves.push({ firstIndex: firstIndex + 1, secondIndex, name });
  if (secondCharacter === WILDCARD) moves.push({ firstIndex, secondIndex: secondIndex + 1, name });
  if (firstCharacter !== undefined && firstCharacter !== WILDCARD) {
    if (firstCharacter === secondCharacter) moves.push({ firstIndex: firstIndex + 1, secondIndex: secondIndex + 1, name: name + firstCharacter });
    if (secondCharacter === WILDCARD) moves.push({ firstIndex: firstIndex + 1, secondIndex, name: name + firstCharacter });
  }
  if (secondCharacter !== undefined && secondCharacter !== WILDCARD && firstCharacter === WILDCARD) {
    moves.push({ firstIndex, secondIndex: secondIndex + 1, name: name + secondCharacter });
  }
  return moves;
}

/** The shortest name both patterns match, folded, searched breadth first over the places in both; `null` when none exists. */
function exampleOfTwoPatterns(firstPattern: string, secondPattern: string): string | null {
  const first  = foldedNameOf(firstPattern);
  const second = foldedNameOf(secondPattern);
  const seen = new Set<string>(['0,0']);
  const queue: CommonNameSearchState[] = [{ firstIndex: 0, secondIndex: 0, name: '' }];
  for (const state of queue) {
    if (state.firstIndex === first.length && state.secondIndex === second.length) {
      if (state.name !== '') return state.name;
      return patternMatches(first, EXAMPLE_CHARACTER) && patternMatches(second, EXAMPLE_CHARACTER) ? EXAMPLE_CHARACTER : null;
    }
    for (const move of movesOf(first, second, state)) {
      const key = `${move.firstIndex},${move.secondIndex}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(move);
    }
  }
  return null;
}

/** The index of the first entry the name matches, or `null` for a name that matches none and so is no artifact. */
function entryIndexOfFile(entries: readonly DeliversEntry[], fileName: string): number | null {
  const index = entries.findIndex((entry) => patternMatches(entry.fileName, fileName));
  return index === -1 ? null : index;
}

/** The earlier entry of the same list that fully covers the entry at `index`, so that it can never match a file; `null` when none does. */
function coveringEntryOf(entries: readonly DeliversEntry[], index: number): DeliversEntry | null {
  const entry = entries[index];
  if (entry === undefined) return null;
  return entries.slice(0, index).find((earlier) => patternCovers(earlier.fileName, entry.fileName)) ?? null;
}

/** The fewest files an entry expects. */
function fewestOf(expects: DeliversExpectation): number {
  return expects.kind === 'any-number' ? 0 : 1;
}

/** The most files an entry takes; `null` for no limit. */
function mostOf(expects: DeliversExpectation): number | null {
  return expects.kind === 'exactly-one' ? 1 : expects.atMost;
}

export interface HandedOverFile {
  fileName:  string;
  byteCount: number;
}

export interface MatchedFile extends HandedOverFile {
  entryIndex: number;
}

/** An entry with the number of the hand-over's files that went to it. */
export interface DeliversEntryCount {
  entryIndex:     number;
  entry:          DeliversEntry;
  deliveredCount: number;
}

export interface HandOverMatching {
  /** Each file that matches an entry, with the first entry it matches, by name. */
  matched: readonly MatchedFile[];
  /** Files that match no entry: no artifact, left as working files. */
  ignored: readonly string[];
  /** Matched files that hold no byte. */
  empty:   readonly string[];
  /** Entries that hold fewer files than they expect. */
  missing: readonly DeliversEntryCount[];
  /** Entries that hold more files than they take. */
  tooMany: readonly DeliversEntryCount[];
}

/** A hand-over's files against one row's Delivers: every file goes to the first entry it matches, and each entry's count is judged. */
function handOverMatchingOf(entries: readonly DeliversEntry[], files: readonly HandedOverFile[]): HandOverMatching {
  const matched: MatchedFile[] = [];
  const ignored: string[] = [];
  for (const file of [...files].sort((first, second) => first.fileName.localeCompare(second.fileName))) {
    const entryIndex = entryIndexOfFile(entries, file.fileName);
    if (entryIndex === null) ignored.push(file.fileName);
    else matched.push({ ...file, entryIndex });
  }
  const counts = entries.map((entry, entryIndex): DeliversEntryCount => ({ entryIndex, entry, deliveredCount: matched.filter((file) => file.entryIndex === entryIndex).length, }));
  return {
    matched,
    ignored,
    empty:   matched.filter((file) => file.byteCount === 0).map((file) => file.fileName),
    missing: counts.filter((count) => count.deliveredCount < fewestOf(count.entry.expects)),
    tooMany: counts.filter((count) => {
      const most = mostOf(count.entry.expects);
      return most !== null && count.deliveredCount > most;
    }),
  };
}

/** Whether two names are one name: letter case does not tell files apart. */
function namesAreOne(firstName: string, secondName: string): boolean {
  return foldedNameOf(firstName) === foldedNameOf(secondName);
}

export const DeliversMatchingUtil = Object.freeze({
  coveringEntryOf,
  entryIndexOfFile,
  exampleOfTwoPatterns,
  fewestOf,
  fileNameIsWellFormed,
  handOverMatchingOf,
  mostOf,
  nameHoldsAWildcard,
  namesAreOne,
  patternCovers,
  patternMatches,
});
