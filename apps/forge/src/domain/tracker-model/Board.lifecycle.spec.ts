/**
 * `Board.followPlaybook` over real board records: the steps the policy derives are applied in the same pass, each record stamped with
 * `limits.now`; a ready ticket is any committed, unheld one; failures, crashes and usage limits are acted on with no incident; a later review
 * round launches a `re-reviewer`; and a track ticket builds as soon as the track tickets it names landed on the track.
 */
import { describe, expect, test } from 'bun:test';

import { appliedRunShapeOf, pipelineRecordsOf, verifiedDefinitionOf } from '../../testing/PipelineRecordsOfDefinition.ts';
import type { Decision }                                              from './@types/Decision.ts';
import type { Epic }                                                  from './@types/Epic.ts';
import type { LogRecord }                                             from './@types/LogRecord.ts';
import type { PipelineDefinition }                                    from './@types/Pipeline.ts';
import type { PlaybookObservations }                                  from './@types/PlaybookStep.ts';
import type { Ticket, TicketFrontmatter }                             from './@types/Ticket.ts';
import type { TrackerProgress }                                       from './@types/TrackerProgress.ts';
import { Board }                                                      from './Board.ts';
import { createLogger }                                               from './Logger.ts';
import {
  FIXTURE_AT,
  FIXTURE_LIMITS,
  FIXTURE_OBSERVATIONS,
  LIVE_ASSISTANT,
  finishedJobRecords,
  interruptedRecord,
  jobFixture,
  launchedRecord,
  stepKindsOf,
  ticketRecord
}                                            from './testing/LifecycleFixtures.ts';

const WORDING = {
  questions: [{
    question: 'Carry on?', header: 'Carry on', multiSelect: false, options: [{ label: 'Yes', description: 'Carry on', isRecommended: false }],
  }],
  context: 'Example context',
};

function ticketWith(id: string, overrides: Partial<TicketFrontmatter> = {}): Ticket {
  return {
    frontmatter: {
      id,
      title:       `Example ticket ${id}`,
      type:        'ticket',
      status:      'committed',
      filed:       FIXTURE_AT,
      updated:     FIXTURE_AT,
      started:     null,
      finished:    null,
      delivered:   null,
      abandonedAt: null,
      task:        null,
      ...overrides,
    },
    request: '',
  };
}

interface LifecycleBoard {
  board:    Board;
  progress: TrackerProgress;
  records:  LogRecord[];
}

function lifecycleBoardOf(contents: {
  tickets: Ticket[]; epics?: Epic[]; progress?: Partial<TrackerProgress>; storedLogRecords?: LogRecord[]; pipeline?: PipelineDefinition | null
}): LifecycleBoard {
  const records: LogRecord[] = [];
  const progress: TrackerProgress = {
    trackerId:        'example-tracker-id',
    project:          'Example Agency',
    startedAt:        FIXTURE_AT,
    view:             { kind: 'auto' },
    nextTaskId:       1,
    concurrencyLimit: 4,
    hephaestusState:  'running',
    nextJobId:        901,
    jobs:             [{ ...LIVE_ASSISTANT }],
    tasks:            [],
    ...contents.progress,
  };
  const board = new Board({
    progress,
    tickets:          contents.tickets,
    epics:            contents.epics ?? [],
    logger:           createLogger((record) => records.push(record)),
    storedLogRecords: contents.storedLogRecords ?? [],
    pipelineRecords:  pipelineRecordsOf(contents.pipeline === undefined ? verifiedDefinitionOf({ reviewPhaseIsOn: true }) : contents.pipeline),
  });
  return { board, progress, records };
}

function advance(board: Board, observations: PlaybookObservations = FIXTURE_OBSERVATIONS): ReturnType<Board['followPlaybook']> {
  return board.followPlaybook(FIXTURE_LIMITS, observations, () => WORDING);
}

function questionOn(ticketId: string): Decision {
  return {
    id: 'E1', kind: 'agent-question', ticketIds: [ticketId], jobId: 'J5', askedBy: 'builder', requestId: 'R1', questions: WORDING.questions, context: '', openedAt: FIXTURE_AT,
  };
}

// Unset and empty differ: no pipeline means nobody chose the gates, an empty one was chosen on purpose.
describe('no pipeline and no gates on purpose are told apart', () => {
  test('with no pipeline the board opens checks-not-set and launches no ticket and no pipeline agent: only User\'s command starts one', () => {
    const { board } = lifecycleBoardOf({ tickets: [ticketWith('001')], pipeline: null });

    advance(board);
    advance(board);

    expect(board.decisions().map((decision) => decision.kind)).toEqual(['checks-not-set']);
    expect(board.jobs().map((job) => [job.kind, job.role, job.target, job.ticketIds])).toEqual([['assistant', 'assistant', null, []]]);
  });

  test('after gate none the board opens no checks-not-set, launches the ready ticket and logged the choice once', () => {
    const { board, records } = lifecycleBoardOf({ tickets: [ticketWith('001')], pipeline: null });
    board.setNoGates(FIXTURE_AT);

    advance(board);

    expect(board.decisions()).toEqual([]);
    expect(board.jobs().map((job) => job.kind)).toEqual(['assistant', 'build']);
    expect(records.filter((record) => record.kind === 'pipeline-gates-none')).toHaveLength(1);
    expect(appliedRunShapeOf(board)).toMatchObject({ prepare: [], gates: [], phases: { build: [], review: [], merge: [] } });
  });
});

describe('advancing the lifecycle applies what the policy derives', () => {
  test('a ready ticket is launched as a build job record on its target, every record stamped now', () => {
    const { board, records } = lifecycleBoardOf({ tickets: [ticketWith('001')] });

    const advanced = advance(board);

    expect(advanced.steps).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 1, base: 'main', target: 'main'
    }]);
    expect(board.jobs().map((job) => [job.kind, job.ticketIds, job.target, job.state])).toEqual([['assistant', [], null, 'running'], ['build', ['001'], 'main', 'launching']]);
    expect(advanced.logged).toEqual(records);
    expect(records.every((record) => record.at === FIXTURE_AT)).toBe(true);
  });

  test('a second failed pass holds the ticket parked and opens a parked decision worded by the caller', () => {
    const storedLogRecords = [
      ticketRecord('ticket-started', '001'),
      ...finishedJobRecords('J1', 'build', '001', 'failed'),
      ...finishedJobRecords('J2', 'build', '001', 'failed', 2),
    ];
    const { board } = lifecycleBoardOf({ tickets: [ticketWith('001', { status: 'in-progress' })], storedLogRecords });

    advance(board);

    expect(board.tickets()[0]?.frontmatter.hold).toBe('parked:failed-passes');
    expect(board.decisions().map((decision) => [decision.kind, decision.ticketIds, decision.askedBy, decision.context]))
      .toEqual([['parked', ['001'], 'hephaestus', 'Example context']]);
    expect(board.incidents()).toEqual([]);
  });

  test('an outage stops dispatching and opens the outage decision, with no incident', () => {
    const storedLogRecords = [
      launchedRecord('J1', 'build', ['001']),
      launchedRecord('J2', 'build', ['002']),
      interruptedRecord('J1', 'talos-lost'),
      interruptedRecord('J2', 'agent-crashed'),
    ];
    const { board } = lifecycleBoardOf({ tickets: [], storedLogRecords });

    advance(board);

    expect(board.hephaestusState()).toBe('paused');
    expect(board.decisions().map((decision) => decision.kind)).toEqual(['outage']);
    expect(board.incidents()).toEqual([]);
  });

  test('an interrupted job is resumed on its next child instance, and one past its crash bound waits for User\'s resume', () => {
    const { board } = lifecycleBoardOf({
      tickets:  [ticketWith('001', { status: 'in-progress' }), ticketWith('002', { status: 'in-progress' })],
      progress: {
        jobs: [
          { ...LIVE_ASSISTANT },
          jobFixture({
            id: 'J1', ticketIds: ['001'], state: 'interrupted', interruption: 'usage-limit'
          }),
          jobFixture({
            id: 'J2', ticketIds: ['002'], state: 'interrupted', interruption: 'agent-crashed', crashResumes: FIXTURE_LIMITS.CRASH_RESUMES_BEFORE_WAITING
          }),
        ],
      },
    });

    const advanced = advance(board);

    expect(stepKindsOf(advanced.steps)).toEqual(['resume-job']);
    expect(board.jobById('J1')).toMatchObject({ state: 'running', childInstance: 2 });
    expect(board.jobById('J2')).toMatchObject({ state: 'interrupted', interruption: 'agent-crashed' });
    expect(board.incidents()).toEqual([]);
  });

  test('an incident delivered in a closed turn takes its default move', () => {
    const { board, records } = lifecycleBoardOf({
      tickets:  [],
      progress: {
        nextIncidentId: 2,
        incidents:      [{
          id: 'I1', kind: 'blocked', ticketIds: [], jobId: null, facts: {}, defaultMove: 'ticket-park', deliveredInTurn: { jobId: 'J900', chatSequence: 1 }, openedAt: FIXTURE_AT,
        }],
      },
    });

    advance(board, { ...FIXTURE_OBSERVATIONS, closedDeliveryTurns: [{ jobId: 'J900', chatSequence: 1 }] });

    expect(board.incidents()).toEqual([]);
    expect(records.map((record) => record.kind)).toEqual(['incident-defaulted']);
  });
});

describe('a review round is stamped with its role', () => {
  test('the first review launches as a reviewer, and the round after a granted one as a re-reviewer', () => {
    const inReview = ticketWith('001', { status: 'in-review', started: FIXTURE_AT, finished: FIXTURE_AT });
    const first = lifecycleBoardOf({ tickets: [inReview], storedLogRecords: finishedJobRecords('J5', 'build', '001', 'built') });
    const second = lifecycleBoardOf({
      tickets:          [inReview],
      storedLogRecords: [...finishedJobRecords('J5', 'build', '001', 'built'), ...finishedJobRecords('J6', 'review', '001', 'round-granted')],
    });

    advance(first.board);
    advance(second.board);

    expect(first.board.jobs().filter((job) => job.kind === 'review').map((job) => [job.role, job.attempt])).toEqual([['reviewer', 1]]);
    expect(second.board.jobs().filter((job) => job.kind === 'review').map((job) => [job.role, job.attempt])).toEqual([['re-reviewer', 2]]);
  });
});

describe('ready is committed and unheld', () => {
  test('a low-priority ticket launches with no triage', () => {
    const { board } = lifecycleBoardOf({ tickets: [ticketWith('001', { priority: 'low' })] });

    expect(stepKindsOf(advance(board).steps)).toEqual(['launch-build']);
  });

  test('an open builder question on a ticket is no hold', () => {
    const { board } = lifecycleBoardOf({ tickets: [ticketWith('001')], progress: { decisions: [questionOn('001')], nextDecisionId: 2 } });

    expect(stepKindsOf(advance(board).steps)).toEqual(['launch-build']);
  });

  test('a draft is never ready', () => {
    const { board } = lifecycleBoardOf({ tickets: [ticketWith('001', { status: 'draft' })] });

    expect(advance(board).steps).toEqual([]);
  });
});

describe('what code counts and acts on alone', () => {
  test('a Hephaestus restart between two crashes is not counted: the outage still pauses Hephaestus', () => {
    const storedLogRecords = [
      launchedRecord('J1', 'build', ['001']),
      launchedRecord('J2', 'build', ['002']),
      interruptedRecord('J1', 'talos-lost'),
      { kind: 'hephaestus-started', fields: { codeVersion: 'example', installVersion: 17 }, at: FIXTURE_AT } satisfies LogRecord,
      interruptedRecord('J2', 'talos-lost'),
    ];
    const { board } = lifecycleBoardOf({ tickets: [], storedLogRecords });

    expect(stepKindsOf(advance(board).steps)).toContain('pause-hephaestus');
  });

  test('one failed pass rebuilds on the next attempt and opens nothing', () => {
    const storedLogRecords = [ticketRecord('ticket-started', '001'), ...finishedJobRecords('J1', 'build', '001', 'failed')];
    const { board } = lifecycleBoardOf({ tickets: [ticketWith('001', { status: 'in-progress' })], storedLogRecords });

    expect(advance(board).steps).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 2, base: 'main', target: 'main'
    }]);
    expect(board.decisions()).toEqual([]);
    expect(board.incidents()).toEqual([]);
  });
});

describe('a track builds in parallel', () => {
  const TRACK_EPICS = { epics: ['example'] };
  const EPICS = (): Epic[] => [{
    frontmatter: {
      key: 'example', title: 'Example track', slot: 1, track: { kind: 'normal' }, extra: []
    },
    body: ''
  }];

  function trackOfFour(firstStatus: TicketFrontmatter['status']): Ticket[] {
    return [
      ticketWith('001', { ...TRACK_EPICS, status: firstStatus }),
      ticketWith('002', TRACK_EPICS),
      ticketWith('003', { ...TRACK_EPICS, dependsOn: ['001'] }),
      ticketWith('004', { ...TRACK_EPICS, dependsOn: ['001'] }),
    ];
  }

  test('the two independent tickets launch together on the track branch, the dependants wait', () => {
    const { board } = lifecycleBoardOf({ tickets: trackOfFour('committed'), epics: EPICS() });

    expect(advance(board).steps).toEqual([
      {
        kind: 'launch-build', ticketId: '001', attempt: 1, base: 'track-example', target: 'track-example'
      },
      {
        kind: 'launch-build', ticketId: '002', attempt: 1, base: 'track-example', target: 'track-example'
      },
    ]);
  });

  test('the dependants wait while their dependency is only built', () => {
    const { board } = lifecycleBoardOf({ tickets: trackOfFour('in-review'), epics: EPICS(), progress: { concurrencyLimit: 2 } });

    expect(advance(board).steps.map((step) => ('ticketId' in step ? step.ticketId : step.kind))).toEqual(['001', '002']);
  });

  test('once the first landed on the track both dependants launch, bounded only by the board limit', () => {
    const { board } = lifecycleBoardOf({ tickets: trackOfFour('reviewed'), epics: EPICS() });

    expect(advance(board).steps.flatMap((step) => (step.kind === 'launch-build' ? [step.ticketId] : []))).toEqual(['002', '003', '004']);
  });
});
