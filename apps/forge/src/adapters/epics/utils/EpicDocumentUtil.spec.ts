/**
 * An epic file read and written back. The cases that matter: the description survives byte for byte, a `---` line in it included; a
 * hand-written line the CLI does not own survives a rewrite; a CRLF file stays CRLF; and every file the CLI cannot understand is a
 * verdict naming the line, never a throw.
 */
import { expect, test } from 'bun:test';

import { EpicFileProblemWording } from '../EpicFileProblemWording.ts';
import { EpicDocumentUtil }       from './EpicDocumentUtil.ts';

const { epicDocumentTextOf, parsedEpicDocumentOf } = EpicDocumentUtil;

/** The parse with a malformed verdict's problem worded as the epic listing prints it. */
function wordedParsingOf(text: string): ReturnType<typeof parsedEpicDocumentOf> | { verdict: 'malformed'; reason: string; line: number } {
  const parsed = parsedEpicDocumentOf(text);
  return parsed.verdict === 'malformed' ? { verdict: 'malformed', reason: EpicFileProblemWording.sentenceOf(parsed.problem), line: parsed.line } : parsed;
}

const WRITTEN_EPIC = '---\nkey: "checkout-redesign"\ntitle: "Checkout redesign"\nslot: 2\n---\nThe checkout, rebuilt.\n\n---\n\nAfter a rule.\n';

test('a written epic reads back and writes back byte for byte, its description holding a rule', () => {
  const parsed = parsedEpicDocumentOf(WRITTEN_EPIC);
  if (parsed.verdict !== 'parsed') throw new Error(EpicFileProblemWording.sentenceOf(parsed.problem));

  expect(parsed.frontmatter).toEqual({
    key: 'checkout-redesign', title: 'Checkout redesign', slot: 2, extra: []
  });
  expect(parsed.body).toBe('The checkout, rebuilt.\n\n---\n\nAfter a rule.\n');
  expect(epicDocumentTextOf(parsed.frontmatter, parsed.body, parsed.lineEnding)).toBe(WRITTEN_EPIC);
});

test('unquoted values read as text, and an unknown key, a comment and a blank line survive a rewrite in CRLF', () => {
  const handWritten = ['---', 'key: search', 'owner: Alex Example', '# kept by hand', '', 'title: Search', 'slot: 1', '---', 'Body.', ''].join('\r\n');
  const parsed      = parsedEpicDocumentOf(handWritten);
  if (parsed.verdict !== 'parsed') throw new Error(EpicFileProblemWording.sentenceOf(parsed.problem));

  expect(parsed.frontmatter.extra).toEqual([['owner', 'Alex Example'], ['#', 'kept by hand'], ['', '']]);
  expect(epicDocumentTextOf(parsed.frontmatter, parsed.body, parsed.lineEnding))
    .toBe(['---', 'key: "search"', 'title: "Search"', 'slot: 1', 'owner: Alex Example', '# kept by hand', '', '---', 'Body.', ''].join('\r\n'));
});

test('a leading byte order mark a Windows editor wrote is skipped, and the epic reads as the same file without it', () => {
  const parsed = parsedEpicDocumentOf(`\uFEFF${WRITTEN_EPIC}`);
  if (parsed.verdict !== 'parsed') throw new Error(EpicFileProblemWording.sentenceOf(parsed.problem));

  expect(epicDocumentTextOf(parsed.frontmatter, parsed.body, parsed.lineEnding)).toBe(WRITTEN_EPIC);
});

test('a file the CLI cannot understand is a verdict with its problem and line', () => {
  expect(wordedParsingOf('key: "search"\n')).toEqual({ verdict: 'malformed', reason: 'the first line must be the frontmatter fence `---`', line: 1 });
  expect(wordedParsingOf('---\nkey: "search"\n')).toMatchObject({ verdict: 'malformed', reason: 'the frontmatter has no closing `---` fence' });
  expect(wordedParsingOf('---\nkey: "search"\nslot: 1\n---\n')).toEqual({ verdict: 'malformed', reason: 'the frontmatter has no `title` key', line: 4 });
  expect(wordedParsingOf('---\nkey: "Search"\ntitle: x\nslot: 1\n---\n')).toEqual({ verdict: 'malformed', reason: '`key` is not an epic key: Search', line: 2 });
  expect(wordedParsingOf('---\nkey: search\ntitle: x\nslot: 7\n---\n')).toEqual({ verdict: 'malformed', reason: '`slot` is not a colour slot from 1 to 6: 7', line: 4 });
  expect(wordedParsingOf('---\nkey: search\nnot a line\n---\n')).toEqual({ verdict: 'malformed', reason: '`not a line` is not a `key: value` line', line: 3 });
  expect(wordedParsingOf('---\nkey: "search\ntitle: x\nslot: 1\n---\n')).toMatchObject({ verdict: 'malformed', line: 2 });
});

const TRACK_EPIC = '---\nkey: "checkout-redesign"\ntitle: "Checkout redesign"\nslot: 2\ntrack: "proto"\npendingTrackKind: "normal"\n'
  + 'pendingTrackKindAfter: "226"\n---\nThe checkout, rebuilt.\n';

test('a track mark with a waiting switch reads and writes back byte for byte, after the slot', () => {
  const parsed = parsedEpicDocumentOf(TRACK_EPIC);
  if (parsed.verdict !== 'parsed') throw new Error(EpicFileProblemWording.sentenceOf(parsed.problem));

  expect(parsed.frontmatter.track).toEqual({ kind: 'proto', pendingKindSwitch: { kind: 'normal', afterTicketId: '226' } });
  expect(epicDocumentTextOf(parsed.frontmatter, parsed.body, parsed.lineEnding)).toBe(TRACK_EPIC);
});

test('a former track reads its merge stamp and writes it back, and a plain epic writes no track key', () => {
  const formerTrack = WRITTEN_EPIC.replace('slot: 2\n', 'slot: 2\nmergedToMainAt: "2026-11-28T10:00:00+01:00"\n');
  const parsed      = parsedEpicDocumentOf(formerTrack);
  if (parsed.verdict !== 'parsed') throw new Error(EpicFileProblemWording.sentenceOf(parsed.problem));

  expect(parsed.frontmatter.mergedToMainAt).toBe('2026-11-28T10:00:00+01:00');
  expect(parsed.frontmatter.track).toBeUndefined();
  expect(epicDocumentTextOf(parsed.frontmatter, parsed.body, parsed.lineEnding)).toBe(formerTrack);
});

test('a track mark the CLI cannot understand is a verdict naming its line', () => {
  expect(wordedParsingOf(TRACK_EPIC.replace('track: "proto"', 'track: "fast"')))
    .toEqual({ verdict: 'malformed', reason: '`track` is neither `normal` nor `proto`: fast', line: 5 });
  expect(wordedParsingOf(TRACK_EPIC.replace('pendingTrackKindAfter: "226"\n', '')))
    .toEqual({ verdict: 'malformed', reason: '`pendingTrackKind` stands without `pendingTrackKindAfter`, and a waiting switch needs both', line: 6 });
  expect(wordedParsingOf(TRACK_EPIC.replace('pendingTrackKind: "normal"\n', '')))
    .toEqual({ verdict: 'malformed', reason: '`pendingTrackKindAfter` stands without `pendingTrackKind`, and a waiting switch needs both', line: 6 });
  expect(wordedParsingOf(TRACK_EPIC.replace('track: "proto"\n', '')))
    .toEqual({ verdict: 'malformed', reason: 'a waiting kind switch stands on an epic without `track`', line: 5 });
  expect(wordedParsingOf(TRACK_EPIC.replace('"226"', '"next"')))
    .toEqual({ verdict: 'malformed', reason: '`pendingTrackKindAfter` is not a ticket number: next', line: 7 });
  expect(wordedParsingOf(WRITTEN_EPIC.replace('slot: 2\n', 'slot: 2\nmergedToMainAt: "yesterday"\n')))
    .toEqual({ verdict: 'malformed', reason: '`mergedToMainAt` is not a timestamp: yesterday', line: 5 });
  expect(wordedParsingOf(TRACK_EPIC.replace('slot: 2\n', 'slot: 2\nmergedToMainAt: "2026-11-28T10:00:00+01:00"\n')))
    .toEqual({ verdict: 'malformed', reason: '`track` stands beside `mergedToMainAt`, and a track that merged to main is a plain epic', line: 5 });
});
