/**
 * Where each ticket being written stands, as the Waiting on User list reads it. What matters: a draft its spec agent writes is not listed
 * until the agent asks User, a draft of the one-ticket route is listed as before, a ticket at its hook point offers no approval of what it
 * delivered, and a ticket that waits on User at a hook is listed as a hook's wait.
 */
import { describe, expect, test } from 'bun:test';

import type { Decision }                                    from '../../domain/tracker-model/@types/Decision.ts';
import { PipelineUtil }                                     from '../../domain/tracker-model/utils/PipelineUtil.ts';
import type { PageTicket }                                  from '../../shared/@types/PagePayload.ts';
import { attentionEntriesOf }                               from '../../shared/monitor/AttentionEntries.ts';
import { appliedPipelineOf }                                from '../../testing/PipelineRecordsOfPipeline.ts';
import { documentAgentJobFixture, editedDocumentsFixture }  from '../../testing/TicketDocumentFixtures.ts';
import type { BoardState }                                  from './BoardState.ts';
import { DraftProgressReading, type AttentionReadingBoard } from './DraftProgressReading.ts';

const DRAFT_TICKET = {
  id: '012', title: 'Example draft', status: 'draft', updated: '2026-11-25T08:00:00.000Z', filed: '2026-11-25T08:00:00.000Z'
} as PageTicket;

const QUESTION: Decision = {
  id:        'E1',
  kind:      'agent-question',
  ticketIds: ['012'],
  jobId:     'J9',
  askedBy:   'spec-agent',
  requestId: null,
  questions: [],
  context:   '',
  openedAt:  '2026-11-25T09:00:00.000Z',
  document:  'spec',
  anchor:    {
    view: 'code', versionNumber: 1, lines: { from: 1, to: 1 }, sectionPath: [], surroundingLines: { from: 1, to: 3 }
  },
};

function stateWith(decisions: readonly Decision[]): BoardState {
  return {
    decisions,
    jobs: [documentAgentJobFixture('012', 'spec')],
    page: { tickets: [DRAFT_TICKET], payload: { boardFacts: { drafts: [] } } },
  } as unknown as BoardState;
}

function boardOn(route: 'spec-then-plan' | 'one-ticket', hookWaits: ReturnType<AttentionReadingBoard['hookWaitsOf']> = []): AttentionReadingBoard {
  const documents = editedDocumentsFixture('012', [{ kind: 'spec', texts: ['# Basket\n'] }]);
  return {
    pipelineOfTicket:  () => appliedPipelineOf({ ...PipelineUtil.minimalPipelineOf(), ticketWriting: route }),
    editedDocumentsOf: () => documents,
    signOffWaitsOf:    () => [],
    hookWaitsOf:       () => hookWaits,
  } as unknown as AttentionReadingBoard;
}

function listedKeysOf(state: BoardState, board: AttentionReadingBoard): string[] {
  return attentionEntriesOf(DraftProgressReading.attentionBoardOf(state, board)).map((entry) => entry.key);
}

describe('DraftProgressReading.attentionBoardOf', () => {
  test('a draft its spec agent is writing is not listed, and is once the agent asks User', () => {
    expect(listedKeysOf(stateWith([]), boardOn('spec-then-plan'))).toEqual([]);
    expect(listedKeysOf(stateWith([QUESTION]), boardOn('spec-then-plan'))).toEqual(['ticket:012', 'decision:E1']);
  });

  test('a draft of the one-ticket route is listed as before', () => {
    expect(listedKeysOf(stateWith([]), boardOn('one-ticket'))).toEqual(['ticket:012']);
  });
});

describe('a ticket at its hook point', () => {
  const READY_FOR_REVIEW = { ...DRAFT_TICKET, status: 'ready-for-review' } as PageTicket;
  const AT_A_HOOK_POINT = {
    ...READY_FOR_REVIEW,
    hookPoint: {
      hookPoint: 'after-the-spec-or-ticket-step', entry: 'submitted', pipelineVersion: 1, enteredAt: '2026-11-25T08:00:00.000Z', handedOver: null
    },
  } as PageTicket;

  test('offers no approval while it waits there, and the approval once it left', () => {
    const board = boardOn('one-ticket');
    expect(DraftProgressReading.draftProgressOf(stateWith([]), board, READY_FOR_REVIEW)?.waitsOnUser).toBe('approval');
    expect(DraftProgressReading.draftProgressOf(stateWith([]), board, AT_A_HOOK_POINT)).toEqual({
      stage: 'ticket-review', waitsOnUser: null, agentJobId: null, waitingSince: null
    });
  });

  test('is listed as a hook\'s wait when its hook could not run, and not for its review', () => {
    const state = { ...stateWith([]), page: { tickets: [AT_A_HOOK_POINT], payload: { boardFacts: { drafts: [] } } } } as unknown as BoardState;
    const board = boardOn('one-ticket', [{
      ticketId: '012', hookPoint: 'after-the-spec-or-ticket-step', hookId: 'hook-1', hookName: 'Example check', waitsFor: 'could-not-run', cause: null, findings: [], since: ''
    }]);
    expect(attentionEntriesOf(DraftProgressReading.attentionBoardOf(state, board)).map((entry) => [entry.key, entry.kind])).toEqual([['hook-wait:012', 'hook-wait']]);
  });
});
