/**
 * The board's jobs against the contract's job documents: a job, an ended job, the launch slots, each forecast step and a ticket's wait at a
 * hook point map field by field, causes in the monitor's names, User's moves as their commands' kinds, an absent field reads `null`, and the
 * job's own bookkeeping stays out.
 */
import { describe, expect, test } from 'bun:test';

import type { ScriptHook }           from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { TicketHookPointView }  from '../../../domain/tracker-model/@types/TicketHookPointView.ts';
import { PipelineDefinitionUtil }    from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { JobWithLiveFacts }     from '../../@types/BoardStateParts.ts';
import { BoardJobMappingUtil }       from './BoardJobMappingUtil.ts';
import { PipelineRecordMappingUtil } from './PipelineRecordMappingUtil.ts';

const AT = '2026-11-19T10:00:00+01:00';

function jobWith(changes: Partial<JobWithLiveFacts>): JobWithLiveFacts {
  return {
    id:                 'J1',
    kind:               'build',
    role:               'builder',
    ticketIds:          ['001'],
    parentJobId:        null,
    attempt:            2,
    target:             'main',
    state:              'running',
    childInstance:      3,
    eventCursor:        { instance: 3, sequence: 9 },
    answeredRequestIds: ['request-example'],
    crashResumes:       1,
    launchedAt:         AT,
    lostLine:           null,
    live:               {
      jobId:        'J1',
      calls:        4,
      boundTurns:   null,
      tokens:       900,
      toolCalls:    2,
      lastToolCall: { toolName: 'Read', startedAt: null, running: false },
      subagents:    [{
        parentToolUseId: 'tool-example', toolCalls: 1, lastToolCall: null, tokens: 10, state: 'ended', description: null
      }],
      toolCallsWithSubagents: 3,
      turn:                   null,
      messagesWaiting:        1,
      lastLine:               { role: 'assistant', text: 'Done.', at: AT },
      usageWindow:            {
        window: 'five_hour', lengthHours: 5, resetsAt: null, reportedAt: null
      },
      silentSweeps: 0,
    },
    ...changes,
  };
}

const AGENT_NAME = 'Example Agent';

const OFFERS = { stopModes: ['stop', 'wind-down'], takesFresh: true, takesMessage: true } as const;

describe('BoardJobMappingUtil.jobOf', () => {
  test('maps a job field by field, an absent interruption, stop request and intake as null, and leaves its bookkeeping out', () => {
    expect(BoardJobMappingUtil.jobOf(jobWith({}), OFFERS, AGENT_NAME)).toEqual({
      id:            'J1',
      kind:          'build',
      role:          'builder',
      ticketIds:     ['001'],
      state:         'running',
      attempt:       2,
      childInstance: 3,
      crashResumes:  1,
      launchedAt:    AT,
      airlock:       null,
      interruption:  null,
      lostLine:      null,
      stopRequest:   null,
      intake:        null,
      notLaunched:   null,
      live:          {
        calls:        4,
        boundTurns:   null,
        tokens:       900,
        toolCalls:    2,
        lastToolCall: { toolName: 'Read', startedAt: null, running: false },
        subagents:    [{
          parentToolUseId: 'tool-example', toolCalls: 1, lastToolCall: null, tokens: 10, state: 'ended', description: null
        }],
        toolCallsWithSubagents: 3,
        silentSweeps:           0,
        turn:                   null,
        messagesWaiting:        1,
        lastLine:               { role: 'assistant', text: 'Done.', at: AT },
      },
      stopHolds: { stop: 'stopped by User (J1)', windDown: 'wound down by User (J1)' },
      offers:    OFFERS,
    });
  });

  test('names the interruption and the lost line by the monitor\'s causes', () => {
    const document = BoardJobMappingUtil.jobOf(jobWith({ interruption: 'talos-lost', lostLine: { line: 'gate', cause: 'forge-crashed' } }), OFFERS, AGENT_NAME);
    expect([document.interruption, document.lostLine]).toEqual(['child-lost', { line: 'gate', cause: 'forge-crashed' }]);
  });

  test('keeps the Airlock\'s phase alone, an intake with no title yet and the stop request', () => {
    const document = BoardJobMappingUtil.jobOf(jobWith({
      airlock: {
        target: 'main', targetTip: 'a', branchTip: 'b', phase: 'landing'
      },
      intake:      { text: 'Export the orders.', proposedDraftSets: [['D1']] },
      stopRequest: 'wind-down',
    }), OFFERS, AGENT_NAME);
    expect([document.airlock, document.intake, document.stopRequest])
      .toEqual([{ phase: 'landing' }, { text: 'Export the orders.', title: null }, 'wind-down']);
  });
});

describe('BoardJobMappingUtil.endedJobOf', () => {
  test('maps an ended job field by field, leaving its target out', () => {
    expect(BoardJobMappingUtil.endedJobOf({
      id: 'J2', kind: 'merge', role: null, ticketIds: ['001'], target: 'main', attempt: 1, state: 'ended', outcome: 'landed', cause: null, endedAt: AT
    })).toEqual({
      id: 'J2', kind: 'merge', role: null, ticketIds: ['001'], attempt: 1, outcome: 'landed', cause: null, endedAt: AT
    });
  });
});

describe('BoardJobMappingUtil.launchSlotsOf', () => {
  test('maps the launch slots field by field', () => {
    const launchSlots = { limit: 2, slotJobIds: ['J1'], inProgressTicketIdsWithoutJob: ['003'] };
    expect(BoardJobMappingUtil.launchSlotsOf(launchSlots)).toEqual(launchSlots);
  });
});

describe('BoardJobMappingUtil.ticketForecastOf', () => {
  test('maps every kind of step and the dependents field by field', () => {
    const forecast = {
      ticketId: '001',
      steps:    [
        { kind: 'at-hook-point', hookPoint: 'after-the-build' },
        {
          kind: 'hook-run', hookPoint: 'after-the-build', hookId: 'hook-2', jobId: 'J7'
        },
        { kind: 'build', attempt: 1, jobId: 'J1' },
        { kind: 'customs-and-gates', gateNames: ['test'], jobId: null },
        { kind: 'review', round: 1, jobId: null },
        { kind: 'merge-approval', target: 'main' },
        { kind: 'land', target: null },
        { kind: 'integrate', target: 'track-example', track: 'example' },
        { kind: 'await-merge-with-main', track: 'example' },
      ],
      currentStepIndex: 0,
      dependents:       [{ ticketId: '002', stillWaitingOnTicketIds: ['003'] }],
    } as const;
    expect(BoardJobMappingUtil.ticketForecastOf({
      ...forecast,
      steps:      forecast.steps.map((step) => ('gateNames' in step ? { ...step, gateNames: [...step.gateNames] } : step)),
      dependents: [{ ticketId: '002', stillWaitingOnTicketIds: ['003'] }],
    })).toEqual(forecast);
  });

  test('carries a refused launch with its cause, its program and the sentence naming the agent and the path', () => {
    const document = BoardJobMappingUtil.jobOf(jobWith({ notLaunched: { cause: 'not-there', programPath: '/opt/example/bin/agent' } }), OFFERS, AGENT_NAME);
    expect(document.notLaunched).toEqual({ cause: 'not-there', programPath: '/opt/example/bin/agent', sentence: 'the Example Agent at /opt/example/bin/agent is not there' });
  });
});

describe('BoardJobMappingUtil.ticketHookPointOf', () => {
  test('maps the wait and each hook with its runs field by field, the hook as the record maps it, and User\'s moves as their commands\' kinds', () => {
    const fields = PipelineDefinitionUtil.newHookFieldsOf('script', 'Example check');
    if (fields.workDoneBy !== 'script') throw new Error('a new script hook is done by a script');
    const hook: ScriptHook = { hookId: 'hook-2', ...fields, command: 'scripts/example-check.sh' };
    const view: TicketHookPointView = {
      hookPoint:       'after-the-build',
      enteredAt:       AT,
      pipelineVersion: 3,
      hooks:           [{
        hook,
        standing: 'could-not-run',
        cause:    'time-bound',
        findings: [],
        runs:     [{
          jobId: 'J7', launchedAt: AT, outcome: 'could-not-run', cause: 'time-bound', findings: [], endedAt: AT
        }],
        movesByHand: [{
          move: 'run-again', by: 'USER', reason: 'The example service is back.', at: AT
        }],
        offers:        ['run-again', 'move-past'],
        redsAccepted:  [],
        acceptOffered: false,
      }],
    };
    expect(BoardJobMappingUtil.ticketHookPointOf(view)).toEqual({
      hookPoint:       'after-the-build',
      enteredAt:       AT,
      pipelineVersion: 3,
      hooks:           [{
        hook:     PipelineRecordMappingUtil.hookOf(hook),
        standing: 'could-not-run',
        cause:    'time-bound',
        findings: [],
        runs:     [{
          jobId: 'J7', launchedAt: AT, outcome: 'could-not-run', cause: 'time-bound', findings: [], endedAt: AT
        }],
        movesByHand: [{
          kind: 'ticket-hook-run-again', by: 'USER', reason: 'The example service is back.', at: AT
        }],
        offers:       ['ticket-hook-run-again', 'ticket-hook-move-past'],
        redsAccepted: [],
      }],
    });
  });
});
