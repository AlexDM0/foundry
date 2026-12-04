/** The hook point tuples hold every hook point once, in the order the run order meets them, so a stored name is checked against all seven. */
import { expect, test } from 'bun:test';

import { PipelineRunOrderUtil }                       from '../utils/PipelineRunOrderUtil.ts';
import { HOOK_POINT_NAMES, TICKET_PHASE_HOOK_POINTS } from './HookPointVocabulary.ts';

test('names every hook point of the longer route, in run order', () => {
  const runOrderHookPoints = PipelineRunOrderUtil.runOrderOf('spec-then-plan').flatMap((row) => (row.kind === 'hook-point' ? [row.hookPoint] : []));
  expect([...HOOK_POINT_NAMES]).toEqual(runOrderHookPoints);
});

test('takes the Ticket phase\'s hook points as those before the first one after the ticket', () => {
  expect<readonly string[]>([...TICKET_PHASE_HOOK_POINTS]).toEqual(HOOK_POINT_NAMES.slice(0, HOOK_POINT_NAMES.indexOf('after-the-ticket')));
});
