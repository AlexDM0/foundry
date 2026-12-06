/**
 * The labelled data a resumed session is given again. What matters: a session given nothing yet, or given other data, is given it again;
 * one given the same data is not; empty data is never given; a record that cannot be read gives it again; and a resumed instance's notice
 * waits in its own job folder, by instance.
 */
import { mkdirSync } from 'node:fs';
import { join }      from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { SessionLabelledData }                            from './SessionLabelledData.ts';

const CONSTITUTION = '\n\n## The constitution of the board\n\nExample rule one.\n';
const CHANGED_CONSTITUTION = '\n\n## The constitution of the board\n\nExample rule two.\n';

let scratchDirectory = '';

beforeEach(() => {
  scratchDirectory = createScratchDirectory('session-labelled-data');
});

afterEach(() => {
  removeScratchDirectory(scratchDirectory);
});

test('a session given nothing yet is given its data, and once given the same data it is not given it again', () => {
  expect(SessionLabelledData.changedSinceGiven(scratchDirectory, CONSTITUTION)).toBe(true);

  SessionLabelledData.recordGiven(scratchDirectory, CONSTITUTION);

  expect(SessionLabelledData.changedSinceGiven(scratchDirectory, CONSTITUTION)).toBe(false);
});

test('a constitution changed between the launch and the resume is given again', () => {
  SessionLabelledData.recordGiven(scratchDirectory, CONSTITUTION);

  expect(SessionLabelledData.changedSinceGiven(scratchDirectory, CHANGED_CONSTITUTION)).toBe(true);
});

test('a session with no labelled data is given none', () => {
  SessionLabelledData.recordGiven(scratchDirectory, CONSTITUTION);

  expect(SessionLabelledData.changedSinceGiven(scratchDirectory, '')).toBe(false);
});

test('a record that cannot be read gives the data again', () => {
  mkdirSync(join(scratchDirectory, 'labelled-data-given.md'));

  expect(SessionLabelledData.changedSinceGiven(scratchDirectory, CONSTITUTION)).toBe(true);
});

test('a resumed instance\'s notice is read back by its own instance only', () => {
  SessionLabelledData.storeResumeNotice(scratchDirectory, 2, CHANGED_CONSTITUTION);

  expect(SessionLabelledData.resumeNoticeOf(scratchDirectory, 2)).toBe(CHANGED_CONSTITUTION);
  expect(SessionLabelledData.resumeNoticeOf(scratchDirectory, 3)).toBe('');
});
