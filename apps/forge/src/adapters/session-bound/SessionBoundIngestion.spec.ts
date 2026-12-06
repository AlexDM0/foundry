/**
 * A job's session bound both ways. What matters: what the writer stores reads back as the same count; no file is absent; and the file of
 * before the version, another version and a bound that is no count of one or more are unreadable, never a throw.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join }                        from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import type { SessionBoundProblem }                       from './@types/SessionBoundProblem.ts';
import { SessionBoundIngestion }                          from './SessionBoundIngestion.ts';
import { createSessionBoundWriter }                       from './SessionBoundWriter.ts';

let scratchDirectory = '';

const sessionBoundFilePath = (): string => join(scratchDirectory, 'session-bound.json');

const reading = (): ReturnType<SessionBoundIngestion['read']> => new SessionBoundIngestion(sessionBoundFilePath()).read();

beforeEach(() => {
  scratchDirectory = createScratchDirectory('session-bound-ingestion');
});

afterEach(() => {
  removeScratchDirectory(scratchDirectory);
});

test('no file is absent', () => {
  expect(reading()).toEqual({ verdict: 'absent' });
});

test.each([1, 75, 250])('a bound of %p turns the writer stores reads back the same, under version 1', (boundTurns) => {
  createSessionBoundWriter(sessionBoundFilePath()).write(boundTurns);

  expect(reading()).toEqual({ verdict: 'readable', boundTurns });
  expect(JSON.parse(readFileSync(sessionBoundFilePath(), 'utf8'))).toEqual({ version: 1, boundTurns });
});

test.each<[string, string, SessionBoundProblem]>([
  ['not JSON', '{', { code: 'not-json', parserError: expect.any(String) }],
  ['the file of before the version', '{"boundTurns":75}', { code: 'version-differs', field: 'version', expectedVersion: 1 }],
  ['another version', '{"version":2,"boundTurns":75}', { code: 'version-differs', field: 'version', expectedVersion: 1 }],
  ['no bound', '{"version":1}', { code: 'not-a-count', field: 'boundTurns' }],
  ['a bound of no turns', '{"version":1,"boundTurns":0}', { code: 'not-a-count', field: 'boundTurns' }],
  ['a bound that is no whole number', '{"version":1,"boundTurns":7.5}', { code: 'not-a-count', field: 'boundTurns' }],
  ['a bound that is text', '{"version":1,"boundTurns":"75"}', { code: 'not-a-count', field: 'boundTurns' }],
])('%s is unreadable, never a throw', (_case, storedText, problem) => {
  writeFileSync(sessionBoundFilePath(), storedText);

  expect(reading()).toEqual({ verdict: 'unreadable', problem });
});
