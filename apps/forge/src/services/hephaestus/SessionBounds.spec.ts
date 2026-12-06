/**
 * A step's agent's bound in turns. What matters: each job reads its own step's bound in the pipeline its ticket runs on, Spec, Ticket and
 * Plan their turns until the first delivery, a conflict re-reviewer Re-review's; a job of no step has none; the first launch's record
 * stands for every later one; and a record that cannot be read gives none, so the step's default applies.
 */
import { writeFileSync } from 'node:fs';
import { join }          from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { Job }                                       from '../../domain/tracker-model/@types/Job.ts';
import { boardWithAppliedVersions }                       from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, ticketFixture }          from '../../testing/BoardFixtures.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { SessionBounds }                                  from './SessionBounds.ts';

let scratchDirectory = '';

beforeEach(() => {
  scratchDirectory = createScratchDirectory('session-bounds');
});

afterEach(() => {
  removeScratchDirectory(scratchDirectory);
});

function jobOf(kind: Job['kind'], role: Job['role']): Readonly<Job> {
  return {
    id: 'J4', kind, role, ticketIds: ['001']
  } as unknown as Readonly<Job>;
}

/** A version whose every step has a bound of its own, so a job that reads another step's fails. */
function boardWithBounds(): ReturnType<typeof boardWithAppliedVersions>['board'] {
  const version = pipelineVersionFixture();
  version.definition.buildPhase.builder.boundTurns = 120;
  version.definition.reviewPhase.reviewer.boundTurns = 60;
  version.definition.reviewPhase.reReview.boundTurns = 30;
  version.definition.ticketPhase.spec.turnsUntilFirstDelivery = 11;
  version.definition.ticketPhase.ticket.turnsUntilFirstDelivery = 12;
  version.definition.ticketPhase.plan.turnsUntilFirstDelivery = 13;
  return boardWithAppliedVersions([version], { tickets: [ticketFixture({ id: '001', status: 'in-progress', pipelineVersion: 1 })] }).board;
}

test.each([
  ['build', 'builder', 120],
  ['review', 'reviewer', 60],
  ['review', 're-reviewer', 30],
  ['merge-agent', 'conflict-re-reviewer', 30],
  ['bring-up', 'builder', 120],
  ['document-agent', 'spec-agent', 11],
  ['document-agent', 'ticket-writer', 12],
  ['document-agent', 'plan-agent', 13],
] as const)('a %s job as %s reads its own step\'s bound, %d turns', (kind, role, boundTurns) => {
  expect(SessionBounds.stepBoundTurnsOf(boardWithBounds(), jobOf(kind, role))).toBe(boundTurns);
});

test.each([['document-agent', 'editing-agent'], ['assistant', 'assistant'], ['agent-hook', 'hook-agent']] as const)('a %s job as %s has no step\'s bound', (kind, role) => {
  expect(SessionBounds.stepBoundTurnsOf(boardWithBounds(), jobOf(kind, role))).toBeNull();
});

test('the first launch\'s record stands for every later one, and none is absent', () => {
  expect(SessionBounds.recordedBoundTurnsOf(scratchDirectory)).toBeNull();

  SessionBounds.recordSessionBound(scratchDirectory, 120);
  SessionBounds.recordSessionBound(scratchDirectory, 40);

  expect(SessionBounds.recordedBoundTurnsOf(scratchDirectory)).toBe(120);
});

test('a record that cannot be read gives none, so the step\'s default bound holds', () => {
  writeFileSync(join(scratchDirectory, 'session-bound.json'), '{');

  expect(SessionBounds.recordedBoundTurnsOf(scratchDirectory)).toBeNull();
});
