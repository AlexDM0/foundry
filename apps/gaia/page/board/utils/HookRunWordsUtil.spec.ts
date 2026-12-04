/**
 * A ticket's hook runs in words. What matters: every standing and outcome has its word, a run still going on reads as running, and a run
 * that could not run says why by its stored cause: a file it did not deliver in mono, its bound by its own kind of work, and an unknown
 * cause or none as a run that ended without an answer.
 */
import { describe, expect, test } from 'bun:test';

import { STAGING_SMOKE_HOOK, TEST_CRITERIA_HOOK } from '../testing/ExampleHooksFixture.ts';
import { HookRunWordsUtil }                       from './HookRunWordsUtil.ts';

describe('a hook run in words', () => {
  test('names every standing, outcome and move by hand', () => {
    expect((['due', 'running', 'passed', 'said-no', 'could-not-run'] as const).map(HookRunWordsUtil.standingTextOf))
      .toEqual(['Due', 'Running', 'Passed', 'Said no', 'Could not run']);
    expect((['said-yes', 'said-no', 'could-not-run', null] as const).map(HookRunWordsUtil.outcomeTextOf)).toEqual(['Said yes', 'Said no', 'Could not run', 'Running']);
    expect(HookRunWordsUtil.moveTextOf('ticket-hook-move-past')).toBe('Moved past');
  });

  test('says a file the hook did not deliver in mono', () => {
    expect(HookRunWordsUtil.couldNotRunPartsOf('delivery-short', TEST_CRITERIA_HOOK)).toEqual([
      { kind: 'words', text: 'It ended without delivering ' },
      { kind: 'mono', text: 'test-criteria.md' },
      { kind: 'words', text: '.' },
    ]);
  });

  test('says the bound a run reached by the hook\'s kind of work', () => {
    expect(HookRunWordsUtil.textOfParts(HookRunWordsUtil.couldNotRunPartsOf('time-bound', STAGING_SMOKE_HOOK))).toBe('It ran past its bound of 10 minutes.');
    expect(HookRunWordsUtil.textOfParts(HookRunWordsUtil.couldNotRunPartsOf('turn-bound-reached', TEST_CRITERIA_HOOK))).toBe('It reached its bound of 20 turns.');
  });

  test('words a known cause, and reads an unknown cause or none as a run that ended without an answer', () => {
    expect(HookRunWordsUtil.textOfParts(HookRunWordsUtil.couldNotRunPartsOf('spawn-failed', STAGING_SMOKE_HOOK))).toBe('Its command could not start.');
    expect(HookRunWordsUtil.textOfParts(HookRunWordsUtil.couldNotRunPartsOf('program-not-on-the-main-line', STAGING_SMOKE_HOOK))).toBe('Its command is not on the main line.');
    expect(HookRunWordsUtil.textOfParts(HookRunWordsUtil.couldNotRunPartsOf('gates-red', TEST_CRITERIA_HOOK))).toBe('Its commits stayed red at the gates of its hook point.');
    expect(HookRunWordsUtil.textOfParts(HookRunWordsUtil.couldNotRunPartsOf('toString', STAGING_SMOKE_HOOK))).toBe('Its run ended without an answer.');
    expect(HookRunWordsUtil.textOfParts(HookRunWordsUtil.couldNotRunPartsOf(null, STAGING_SMOKE_HOOK))).toBe('Its run ended without an answer.');
  });
});
