/**
 * The moves on a ticket document's agent: a move is refused `document-agent-not-live` unless its job is the document's one live agent; a proposal's
 * untrusted payload is checked before the Board sees it; ready approves as the pipeline with the review off; an effect reading is refused from either
 * side, since nothing asks for one; and a turn stop closes a running agent's input only. The agent of another file moves on its file's session.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }            from '../../domain/tracker-model/@types/Job.ts';
import { PipelineUtil }        from '../../domain/tracker-model/utils/PipelineUtil.ts';
import type { ControlCommand } from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }    from '../../shared/OperationRefusal.ts';
import {
  boardFixture,
  refusalDetailOf,
  ticketFixture,
  type BoardFixture
} from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import {
  documentAgentJobFixture,
  DOCUMENT_FIXTURE_AT,
  SNAPSHOT_COMMIT_FIXTURE,
  ticketDocumentsFixture,
  type TicketDocumentsFixture,
  versionOfTextFixture
} from '../../testing/TicketDocumentFixtures.ts';
import type { BoardTransaction } from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }     from '../tracker/Workspace.ts';
import { ControlService }        from './ControlService.ts';

const CHANGED_AT = '2026-11-24T11:00:00.000Z';

const SPEC_TEXT = '# Basket\n\n## Acceptance\n\nA1. Alex Example sees the total.\n';

const PLAN_TEXT = '# Plan\n\nChange `src/Basket.ts`.\n';

function documentsBoard(jobs: Job[], records: TicketDocumentsFixture[] = [specAndPlanRecord('004')], reviewIsOn = true): BoardFixture {
  const fixture = boardFixture({
    tickets:         [ticketFixture({ id: '004', status: 'draft' }), ticketFixture({ id: '005', status: 'draft' })],
    ticketDocuments: records,
    pipeline:        { ...PipelineUtil.minimalPipelineOf(), ticketWriting: 'spec-then-plan', ...(reviewIsOn ? {} : { approvals: { spec: false, plan: false } }) },
  });
  fixture.progress.jobs = jobs;
  return fixture;
}

function specAndPlanRecord(ticketId: string): TicketDocumentsFixture {
  return ticketDocumentsFixture(ticketId, [
    { kind: 'spec', texts: [SPEC_TEXT, `${SPEC_TEXT}2. Alex Example pays.\n`], approvals: [2] },
    { kind: 'plan', texts: [PLAN_TEXT] },
  ]);
}

function changeOf(fixture: BoardFixture): BoardTransaction {
  return {
    board:                          fixture.board,
    workspace:                      workspacePathsFor('/example-agency/storefront'),
    at:                             CHANGED_AT,
    records:                        createFixtureRecordAllocation(fixture.board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline:             null,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

function apply(fixture: BoardFixture, command: ControlCommand, context = ECHOED_CONTROL_CONTEXT): unknown {
  return ControlService.apply(command, changeOf(fixture), context).result;
}

function proposalsOf(fixture: BoardFixture, ticketId = '004'): readonly unknown[] {
  return fixture.board.ticketDocuments().documentOf(ticketId, 'plan')?.session.proposals ?? [];
}

const PROPOSAL: ControlCommand = {
  kind:               'ticket-document-agent-propose',
  jobId:              'J9',
  constitutionCommit: SNAPSHOT_COMMIT_FIXTURE,
  baseVersion:        1,
  edits:              [{
    fromLine: 3, toLine: 3, originalLines: ['Change `src/Basket.ts`.'], replacementLines: ['Change `src/basket/Basket.ts`.']
  }],
  summary: 'Name the basket folder',
  answers: 'M2',
};

describe('the live agent check', () => {
  test.each([
    ['an unknown job', [], 'J9'],
    ['a builder of the ticket', [documentAgentJobFixture('004', 'plan', { kind: 'build', role: 'builder' })], 'J9'],
    ['a hook\'s agent of the ticket', [documentAgentJobFixture('004', 'plan', { kind: 'agent-hook', role: 'hook-agent' })], 'J9'],
  ] as const)('a proposal from %s is refused and reaches nothing', (_caseName, jobs, jobId) => {
    const fixture = documentsBoard([...jobs]);
    const detail  = refusalDetailOf(() => apply(fixture, { ...PROPOSAL, jobId }));
    expect(detail.reason).toBe('document-agent-not-live');
    expect(proposalsOf(fixture)).toEqual([]);
  });

  test('another ticket\'s agent is refused for a ticket whose live agent is another job', () => {
    const fixture = documentsBoard(
      [documentAgentJobFixture('004', 'plan', { id: 'J9' }), documentAgentJobFixture('005', 'plan', { id: 'J10' })],
      [specAndPlanRecord('004')],
    );
    expect(refusalDetailOf(() => apply(fixture, { ...PROPOSAL, jobId: 'J10' }))).toEqual({
      reason: 'document-agent-not-live', ticketId: '005', document: 'plan', jobId: 'J10'
    });
  });

  test('a move without the stamped snapshot commit is refused', () => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'plan')]);
    let thrown: unknown = null;
    try {
      apply(fixture, { kind: 'ticket-document-agent-ready', jobId: 'J9' });
    } catch (error) {
      thrown = error;
    }
    expect(thrown instanceof OperationRefusal && thrown.detail).toEqual({
      kind: 'document-agent-not-live', ticketId: '004', document: 'plan', jobId: 'J9'
    });
  });
});

describe('a proposal', () => {
  test('lands as the document\'s open proposal with its edits, the message it answers and the spec version its plan agent was given', () => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'plan', { attempt: 2 })]);

    const result = apply(fixture, PROPOSAL) as { proposal: unknown; logged: readonly { kind: string }[] };

    const proposal = {
      proposalId: 'P1',
      jobId:      'J9',
      baseNumber: 1,
      edits:      [{
        fromLine: 3, toLine: 3, originalLines: ['Change `src/Basket.ts`.'], replacementLines: ['Change `src/basket/Basket.ts`.']
      }],
      summary:          'Name the basket folder',
      answersMessageId: 'M2',
      forSpecNumber:    2,
      state:            'proposed',
      at:               CHANGED_AT,
    };
    expect(proposalsOf(fixture)).toEqual([proposal]);
    expect(result.proposal).toEqual(proposal);
    expect(result.logged.map((record) => record.kind)).toEqual(['ticket-document-proposed']);
    expect(fixture.board.ticketDocuments().documentOf('004', 'plan')?.versions).toHaveLength(1);
  });

  test.each([
    ['baseVersion', { baseVersion: 0 }],
    ['edits', {
      edits: [{
        fromLine: 0, toLine: 0, originalLines: [], replacementLines: []
      }]
    }],
    ['edits', {
      edits: [{
        fromLine: 4, toLine: 2, originalLines: [], replacementLines: []
      }]
    }],
    ['edits', { edits: 'replace line 3' }],
    ['summary', { summary: ' ' }],
    ['answers', { answers: 'C2' }],
  ] as const)('a malformed %s is refused before the Board sees it', (field, overrides) => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'plan')]);
    let thrown: unknown = null;
    try {
      apply(fixture, { ...PROPOSAL, ...overrides } as ControlCommand);
    } catch (error) {
      thrown = error;
    }
    expect(thrown instanceof OperationRefusal && thrown.detail).toEqual({ kind: 'malformed-setup-command', commandKind: 'ticket-document-agent-propose', field });
    expect(proposalsOf(fixture)).toEqual([]);
  });
});

describe('ready', () => {
  const READY: ControlCommand = { kind: 'ticket-document-agent-ready', jobId: 'J9', constitutionCommit: SNAPSHOT_COMMIT_FIXTURE };

  function specOnlyRecord(specText: string): TicketDocumentsFixture {
    return ticketDocumentsFixture('004', [{ kind: 'spec', texts: [specText] }]);
  }

  test('with the review on, marks the head ready for User and approves nothing', () => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'spec')], [specOnlyRecord(SPEC_TEXT)]);
    expect(apply(fixture, READY)).toEqual({ jobId: 'J9', logged: [] });
    const spec = fixture.board.ticketDocuments().documentOf('004', 'spec');
    expect(spec?.session.readyAtNumber).toBe(1);
    expect(spec?.approvals).toEqual([]);
  });

  test('with the review off, the agent\'s ready approves the head for the pipeline', () => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'spec')], [specOnlyRecord(SPEC_TEXT)], false);
    apply(fixture, READY);
    expect(fixture.board.ticketDocuments().documentOf('004', 'spec')?.approvals).toEqual([{
      number: 1, contentHash: versionOfTextFixture(SPEC_TEXT), by: 'pipeline', at: DOCUMENT_FIXTURE_AT
    }]);
  });

  test('a spec whose Acceptance is not numbered as A1. is refused and stays unready', () => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'spec')], [specOnlyRecord('# Basket\n\n## Acceptance\n\n1. Alex Example sees the total.\n')]);
    expect(refusalDetailOf(() => apply(fixture, READY))).toEqual({ reason: 'spec-acceptance-unnumbered', ticketId: '004' });
    expect(fixture.board.ticketDocuments().documentOf('004', 'spec')?.session.readyAtNumber).toBeUndefined();
  });
});

describe('an effect reading', () => {
  test('User\'s ask is refused', () => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'spec')]);
    const asks: ControlCommand[] = [
      {
        kind: 'ticket-document-effect-read', ticketReference: '#4', document: 'plan', version: 1
      },
    ];
    for (const ask of asks) {
      let thrown: unknown = null;
      try {
        apply(fixture, ask);
      } catch (error) {
        thrown = error;
      }
      expect(thrown instanceof OperationRefusal && thrown.detail).toEqual({ kind: 'effect-readings-gone', commandKind: ask.kind });
    }
  });
});

describe('a turn stop', () => {
  test('closes the input of the running agent and keeps its job', () => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'spec')]);
    expect(apply(fixture, { kind: 'ticket-document-turn-stop', ticketReference: '4', document: 'spec' })).toEqual({ changed: true, jobId: 'J9' });
    expect(fixture.board.jobById('J9')?.state).toBe('stopping');
  });

  test('an agent that waits, or no agent, has no turn to stop', () => {
    const fixture = documentsBoard([documentAgentJobFixture('004', 'spec', { state: 'awaiting-answer' })]);
    expect(apply(fixture, { kind: 'ticket-document-turn-stop', ticketReference: '4', document: 'spec' })).toEqual({ changed: false, jobId: 'J9' });
    expect(apply(fixture, { kind: 'ticket-document-turn-stop', ticketReference: '4', document: 'plan' })).toEqual({ changed: false, jobId: null });
    expect(fixture.board.jobById('J9')?.state).toBe('awaiting-answer');
  });
});

describe('the agent of a file that is no spec or plan', () => {
  const TICKET_TEXT = '# Example basket\n\nShow the total.';
  const TICKET_VERSION = versionOfTextFixture(TICKET_TEXT);

  /** A draft `004` in the route "Single ticket", its ticket.md written by User, and its Ticket step's agent `J9` at work. */
  function ticketFileBoard(): BoardFixture {
    const record = {
      formatVersion: 2,
      ticketNumber:  '004',
      entries:       [{
        entry:       'artifact-version' as const,
        fileName:    'ticket.md',
        version:     TICKET_VERSION,
        byteCount:   31,
        at:          DOCUMENT_FIXTURE_AT,
        deliveredBy: { kind: 'person' as const, rowId: 'ticket', userId: 'USER' as const },
      }],
    };
    const fixture = boardFixture({
      tickets:              [ticketFixture({ id: '004', status: 'draft' })],
      pipeline:             PipelineUtil.minimalPipelineOf(),
      ticketRecordReadings: new Map([['004', { verdict: 'read' as const, record }]]),
    });
    fixture.board.holdDocumentTexts([{ ticketId: '004', version: TICKET_VERSION, text: TICKET_TEXT }]);
    fixture.progress.jobs = [documentAgentJobFixture('004', 'spec', { role: 'ticket-writer', fileName: 'ticket.md' })];
    return fixture;
  }

  const FILE_PROPOSAL: ControlCommand = {
    kind:               'ticket-document-agent-propose',
    jobId:              'J9',
    constitutionCommit: SNAPSHOT_COMMIT_FIXTURE,
    baseVersion:        1,
    edits:              [{
      fromLine: 3, toLine: 3, originalLines: ['Show the total.'], replacementLines: ['Show the total in euro.']
    }],
    summary: 'Name the currency',
  };

  test('proposes on its file\'s session, where the edit waits for User in ask-first', () => {
    const fixture = ticketFileBoard();
    expect(apply(fixture, FILE_PROPOSAL)).toMatchObject({ proposal: { proposalId: 'P1', jobId: 'J9', state: 'proposed' } });
    expect(fixture.board.artifactSessions().agentSessionOf('004', 'ticket.md')?.proposals).toHaveLength(1);
  });

  test('marks its file ready at the current version', () => {
    const fixture = ticketFileBoard();
    expect(apply(fixture, { kind: 'ticket-document-agent-ready', jobId: 'J9', constitutionCommit: SNAPSHOT_COMMIT_FIXTURE })).toMatchObject({ jobId: 'J9' });
    expect(fixture.board.artifactSessions().agentSessionOf('004', 'ticket.md')?.readyAtNumber).toBe(1);
  });

  test('asks User a question on its file, a decision of its job headed by the file\'s name', () => {
    const fixture = ticketFileBoard();
    const asked = apply(fixture, {
      kind:     'ticket-document-agent-ask',
      jobId:    'J9',
      version:  1,
      lines:    { from: 3, to: 3 },
      question: 'Which currency?',
      options:  [{ label: 'Euro' }, { label: 'Dollar' }],
    }) as { decision: { jobId: string; questions: { header: string }[]; document?: string } };
    expect([asked.decision.jobId, asked.decision.questions[0]?.header, asked.decision.document]).toEqual(['J9', 'ticket.md', undefined]);
  });

  test('a move without the stamped snapshot commit is refused naming the file, and a version the file lacks is refused', () => {
    const fixture = ticketFileBoard();
    let thrown: unknown = null;
    try {
      apply(fixture, { kind: 'ticket-document-agent-ready', jobId: 'J9' });
    } catch (error) {
      thrown = error;
    }
    expect(thrown instanceof OperationRefusal && thrown.detail).toEqual({
      kind: 'file-agent-not-live', ticketId: '004', fileName: 'ticket.md', jobId: 'J9'
    });
    expect(refusalDetailOf(() => apply(fixture, {
      kind: 'ticket-document-agent-ask', jobId: 'J9', version: 4, lines: { from: 1, to: 1 }, question: 'Which currency?', options: [{ label: 'Euro' }, { label: 'Dollar' }],
    }))).toEqual({
      reason: 'artifact-version-moved', ticketId: '004', fileName: 'ticket.md', version: 4, currentNumber: 1
    });
  });
});
