/**
 * The gates each code agent is told are its own ticket's version's: a builder of a ticket filed under version 1 gets version 1's Build gates
 * after version 2 moved them, a reviewer version 1's Review gates that version 2 switched off; a ticket of version 2 gets version 2's, and a
 * board that cannot answer a ticket's version reads the applied one.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }                                 from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                               from '../../domain/tracker-model/Board.ts';
import { boardWithAppliedVersions }                 from '../../testing/AppliedPipelineBoard.ts';
import { ticketFixture }                            from '../../testing/BoardFixtures.ts';
import { gateMovingVersions }                       from '../../testing/GateMovingVersions.ts';
import { JobNextGateSteps, type NextGateStepBoard } from './JobNextGateSteps.ts';

function boardOfBothVersions(): Board {
  const tickets = [ticketFixture({ id: '001', status: 'in-progress', pipelineVersion: 1 }), ticketFixture({ id: '002', status: 'in-progress', pipelineVersion: 2 })];
  return boardWithAppliedVersions(gateMovingVersions(), { tickets }).board;
}

function jobOf(kind: 'build' | 'review', ticketId: string): Readonly<Job> {
  return {
    id: 'J4', kind, role: kind === 'build' ? 'builder' : 'reviewer', ticketIds: [ticketId], attempt: 1, parentJobId: null, target: 'main', state: 'running', childInstance: 1,
  } as unknown as Readonly<Job>;
}

function gateNamesOf(board: NextGateStepBoard, job: Readonly<Job>): string[] | null {
  return JobNextGateSteps.nextGateStepOfJob(board, job)?.gates.map((gate) => gate.name) ?? null;
}

describe('the next gate step of a code agent over two versions', () => {
  test('a builder of a ticket filed under version 1 is told version 1\'s Build gates after version 2 moved them', () => {
    const board = boardOfBothVersions();

    expect(JobNextGateSteps.nextGateStepOfJob(board, jobOf('build', '001'))).toMatchObject({ gateStep: 'build-gates', switchedOff: false });
    expect(gateNamesOf(board, jobOf('build', '001'))).toEqual(['Example lint']);
  });

  test('a builder of a ticket filed under version 2 is told version 2\'s Build gates', () => {
    expect(gateNamesOf(boardOfBothVersions(), jobOf('build', '002'))).toEqual(['Example tests']);
  });

  test('a reviewer of a ticket filed under version 1 is told its Review gates, which version 2 switched off', () => {
    const board = boardOfBothVersions();

    expect(JobNextGateSteps.nextGateStepOfJob(board, jobOf('review', '001'))).toMatchObject({ gateStep: 'review-gates', switchedOff: false });
    expect(JobNextGateSteps.nextGateStepOfJob(board, jobOf('review', '002'))).toMatchObject({ gateStep: 'review-gates', switchedOff: true, gates: [] });
  });

  test('a board that cannot answer a ticket\'s version reads the applied one', () => {
    const board = boardOfBothVersions();
    const boardOfTheAppliedVersion = {
      appliedPipeline:         () => board.appliedPipeline(),
      jobs:                    () => board.jobs(),
      reviewIsSetFor:          (ticketId: string) => board.reviewIsSetFor(ticketId),
      hookOfRun:               (job: Readonly<Job>) => board.hookOfRun(job),
      hookPointOfTicket:       (ticketId: string) => board.hookPointOfTicket(ticketId),
      ticketPipelineViewOfJob: (job: Readonly<Pick<Job, 'ticketIds'>>) => board.ticketPipelineViewOfJob(job),
    };

    expect(gateNamesOf(boardOfTheAppliedVersion, jobOf('build', '001'))).toEqual(['Example tests']);
  });
});
