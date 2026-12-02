import { describe, expect, test } from 'bun:test';

import type { DeliversEntry }   from '../@types/Pipeline.ts';
import { DeliversMatchingUtil } from './DeliversMatchingUtil.ts';

const SUMMARY: DeliversEntry = { fileName: 'summary.md', expects: { kind: 'exactly-one' } };
const RISKS:   DeliversEntry = { fileName: 'risks.md', expects: { kind: 'exactly-one' } };
const NOTES:   DeliversEntry = { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } };

describe('a name against an entry', () => {
  test.each([
    ['plan.md', 'plan.md', true],
    ['plan.md', 'Plan.MD', true],
    ['notes-*.md', 'notes-a.md', true],
    ['notes-*.md', 'notes-.md', true],
    ['notes-*.md', 'notes-a.txt', false],
    ['*', 'anything.html', true],
    ['a*b*c', 'a-b-b-c', true],
    ['a*b*c', 'a-c', false],
  ])('%s against %s matches: %p', (pattern, fileName, matches) => {
    expect(DeliversMatchingUtil.patternMatches(pattern, fileName)).toBe(matches);
  });

  test('a file name holds letters, digits, dots, dashes, underscores and stars only', () => {
    expect(DeliversMatchingUtil.fileNameIsWellFormed('report_2-final.v1.html')).toBe(true);
    expect(DeliversMatchingUtil.fileNameIsWellFormed('notes/a.md')).toBe(false);
    expect(DeliversMatchingUtil.fileNameIsWellFormed('..')).toBe(false);
    expect(DeliversMatchingUtil.fileNameIsWellFormed('')).toBe(false);
  });
});

describe('within one list', () => {
  test('a file belongs to the first entry it matches', () => {
    const entries: DeliversEntry[] = [{ fileName: 'notes-a.md', expects: { kind: 'exactly-one' } }, NOTES];
    expect(DeliversMatchingUtil.entryIndexOfFile(entries, 'notes-a.md')).toBe(0);
    expect(DeliversMatchingUtil.entryIndexOfFile(entries, 'notes-b.md')).toBe(1);
    expect(DeliversMatchingUtil.entryIndexOfFile(entries, 'summary.md')).toBeNull();
  });

  test('an entry an earlier one fully covers can never match, letter case ignored', () => {
    expect(DeliversMatchingUtil.coveringEntryOf([NOTES, { fileName: 'notes-a.md', expects: { kind: 'exactly-one' } }], 1)).toEqual(NOTES);
    const upperCase: DeliversEntry = { fileName: 'Plan.md', expects: { kind: 'exactly-one' } };
    expect(DeliversMatchingUtil.coveringEntryOf([upperCase, { fileName: 'plan.md', expects: { kind: 'exactly-one' } }], 1))
      .toMatchObject({ fileName: 'Plan.md' });
    const everyMarkdown: DeliversEntry = { fileName: '*.md', expects: { kind: 'any-number', atMost: null } };
    expect(DeliversMatchingUtil.coveringEntryOf([everyMarkdown, { fileName: 'a-*-b.md', expects: { kind: 'any-number', atMost: null } }], 1))
      .toMatchObject({ fileName: '*.md' });
  });

  test('an entry that only overlaps an earlier one is allowed', () => {
    const startsWithA: DeliversEntry = { fileName: 'a-*.md', expects: { kind: 'any-number', atMost: null } };
    const endsWithB:   DeliversEntry = { fileName: '*-b.md', expects: { kind: 'any-number', atMost: null } };
    expect(DeliversMatchingUtil.coveringEntryOf([startsWithA, endsWithB], 1)).toBeNull();
  });
});

describe('two patterns of two rows', () => {
  test('a name both could match is the example', () => {
    expect(DeliversMatchingUtil.exampleOfTwoPatterns('a-*.md', '*-b.md')).toBe('a-b.md');
    expect(DeliversMatchingUtil.exampleOfTwoPatterns('*', '*')).toBe('x');
    expect(DeliversMatchingUtil.exampleOfTwoPatterns('Report.html', 'report.*')).toBe('report.html');
  });

  test('two patterns no name matches both have no example', () => {
    expect(DeliversMatchingUtil.exampleOfTwoPatterns('*.md', '*.html')).toBeNull();
    expect(DeliversMatchingUtil.exampleOfTwoPatterns('summary.md', 'risks.md')).toBeNull();
  });
});

describe('a hand-over against a row', () => {
  test('each count is judged and a file that matches nothing is ignored', () => {
    const matching = DeliversMatchingUtil.handOverMatchingOf([SUMMARY, RISKS, NOTES], [
      { fileName: 'summary.md', byteCount: 12 },
      { fileName: 'notes-a.md', byteCount: 0 },
      { fileName: 'scratch.txt', byteCount: 4 },
    ]);
    expect(matching.matched.map((file) => [file.fileName, file.entryIndex])).toEqual([['notes-a.md', 2], ['summary.md', 0]]);
    expect(matching.ignored).toEqual(['scratch.txt']);
    expect(matching.empty).toEqual(['notes-a.md']);
    expect(matching.missing.map((count) => count.entry.fileName)).toEqual(['risks.md']);
    expect(matching.tooMany).toEqual([]);
  });

  test('at least one with an at most, and any number with an at most', () => {
    const atLeastOne: DeliversEntry = { fileName: 'shot-*.png', expects: { kind: 'at-least-one', atMost: 2 } };
    const anyNumber:  DeliversEntry = { fileName: 'log-*.txt', expects: { kind: 'any-number', atMost: 1 } };
    const files = ['shot-1.png', 'shot-2.png', 'shot-3.png', 'log-1.txt', 'log-2.txt'].map((fileName) => ({ fileName, byteCount: 1 }));
    const matching = DeliversMatchingUtil.handOverMatchingOf([atLeastOne, anyNumber], files);
    expect(matching.missing).toEqual([]);
    expect(matching.tooMany.map((count) => [count.entry.fileName, count.deliveredCount])).toEqual([['shot-*.png', 3], ['log-*.txt', 2]]);
    expect(DeliversMatchingUtil.handOverMatchingOf([atLeastOne, anyNumber], []).missing.map((count) => count.entry.fileName)).toEqual(['shot-*.png']);
  });
});
