/**
 * When the Playbook starts a ticket document's agent: the spec's, the plan's once the spec is approved, a queued message's, an interrupted
 * one with its question open; none for a plan written for an older spec, while an agent works, after pickup or failure, or on a held
 * ticket; and its turn is first in line for a slot. The agent of any other file starts for a queued message of a file at its step.
 */
import { describe, expect, test } from 'bun:test';

import { boardFixture, ticketFixture } from '../../testing/BoardFixtures.ts';
import {
  documentAgentJobFixture,
  documentMessageFixture,
  editedDocumentsFixture,
  type DocumentFixture
} from '../../testing/TicketDocumentFixtures.ts';
import type { DocumentProposal } from './@types/ArtifactSession.ts';
import type { Job }              from './@types/Job.ts';
import type { LogRecord }        from './@types/LogRecord.ts';
import type { PlaybookStep }     from './@types/PlaybookStep.ts';
import type { TicketStatus }     from './@types/Ticket.ts';
import { Playbook }              from './Playbook.ts';
import {
  factsWith,
  FIXTURE_AT,
  FIXTURE_LIMITS,
  jobFixture,
  LIVE_ASSISTANT,
  ticketOf
} from './testing/LifecycleFixtures.ts';

const SPEC_TEXT = '# Basket\n\n## Acceptance\n\n1. Alex Example sees the total.\n';

const NEWER_SPEC_TEXT = `${SPEC_TEXT}2. Alex Example pays.\n`;

const PLAN_TEXT = '# Plan\n\nChange `src/Basket.ts`.\n';

interface DocumentsCase {
  documents: readonly DocumentFixture[];
  status?:   TicketStatus;
  jobs?:     readonly Job[];
  log?:      readonly LogRecord[];
}

function stepsOf(documentsCase: DocumentsCase): PlaybookStep[] {
  return Playbook.nextStepsOf(factsWith({
    tickets:         [ticketOf('004', documentsCase.status ?? 'draft')],
    jobs:            [LIVE_ASSISTANT, ...documentsCase.jobs ?? []],
    logRecords:      documentsCase.log ?? [],
    ticketDocuments: Playbook.ticketDocumentFactsOf([editedDocumentsFixture('004', documentsCase.documents)]),
  }), FIXTURE_LIMITS);
}

function documentLaunchesOf(steps: readonly PlaybookStep[]): PlaybookStep[] {
  return steps.filter((step) => step.kind === 'launch-document-agent');
}

function agentLaunched(jobId: string, role: 'spec-agent' | 'plan-agent', attempt: number, outcome: 'closed' | 'failed' | null = 'closed'): LogRecord[] {
  return [
    {
      kind:   'job-launched',
      jobId,
      fields: {
        kind: 'document-agent', role, ticketIds: ['004'], attempt, target: null, parentJobId: null
      },
      at: FIXTURE_AT
    },
    ...outcome === null ? [] : [{
      kind: 'job-ended', jobId, fields: { outcome, deniedPermissions: [] }, at: FIXTURE_AT
    } as const],
  ];
}

const APPROVED_SPEC: DocumentFixture = { kind: 'spec', texts: [SPEC_TEXT], approvals: [1] };

/** The plan agent's first write, made for spec version 1, which applied as plan version 1. */
const PLAN_FOR_SPEC_ONE: DocumentProposal = {
  proposalId: 'P1', jobId: 'J5', baseNumber: null, edits: [], summary: 'Plan', forSpecNumber: 1, state: 'applied', appliedNumber: 1, at: FIXTURE_AT
};

describe('the spec agent', () => {
  test('starts once the record opens with no spec', () => {
    expect(documentLaunchesOf(stepsOf({ documents: [] }))).toEqual([{ kind: 'launch-document-agent', ticketId: '004', document: 'spec' }]);
  });

  test('starts once the Board\'s open move made the record, its spec and plan both unwritten', () => {
    const { board } = boardFixture({ tickets: [ticketFixture({ id: '004', status: 'draft' })] });
    board.ticketDocuments().open('004', FIXTURE_AT);
    const openedRecord = board.editedDocumentsOf('004');
    if (openedRecord === null) throw new Error('the open move made no record');
    const ticketDocuments = Playbook.ticketDocumentFactsOf([openedRecord]);
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('004', 'draft')], jobs: [LIVE_ASSISTANT], ticketDocuments }), FIXTURE_LIMITS);
    expect(documentLaunchesOf(steps)).toEqual([{ kind: 'launch-document-agent', ticketId: '004', document: 'spec' }]);
  });

  test('starts by itself only once: a spec agent launched before starts again only for a message', () => {
    expect(documentLaunchesOf(stepsOf({ documents: [], log: agentLaunched('J5', 'spec-agent', 1) }))).toEqual([]);
    const withMessage = stepsOf({ documents: [{ kind: 'spec', messages: [documentMessageFixture('M1')] }], log: agentLaunched('J5', 'spec-agent', 1) });
    expect(documentLaunchesOf(withMessage)).toEqual([{ kind: 'launch-document-agent', ticketId: '004', document: 'spec' }]);
  });

  test('a spec with a version and no message starts nothing', () => {
    expect(documentLaunchesOf(stepsOf({ documents: [{ kind: 'spec', texts: [SPEC_TEXT] }] }))).toEqual([]);
  });
});

describe('the plan agent', () => {
  test('starts once the spec is approved at its head, carrying no plan yet', () => {
    expect(documentLaunchesOf(stepsOf({ documents: [APPROVED_SPEC] }))).toEqual([{ kind: 'launch-document-agent', ticketId: '004', document: 'plan' }]);
  });

  test('waits while the spec is unapproved', () => {
    expect(documentLaunchesOf(stepsOf({ documents: [{ kind: 'spec', texts: [SPEC_TEXT] }] }))).toEqual([]);
  });

  test('starts no second time once a newer spec is approved over the plan it wrote, and none while its edit is open', () => {
    const writtenForSpecOne: DocumentFixture[] = [
      { kind: 'spec', texts: [SPEC_TEXT, NEWER_SPEC_TEXT], approvals: [1, 2] },
      {
        kind: 'plan', texts: [PLAN_TEXT], approvals: [1], proposals: [PLAN_FOR_SPEC_ONE]
      },
    ];
    expect(documentLaunchesOf(stepsOf({ documents: writtenForSpecOne, log: agentLaunched('J5', 'plan-agent', 1) }))).toEqual([]);
    const withOpenEdit: DocumentFixture[] = [writtenForSpecOne[0] as DocumentFixture, {
      ...writtenForSpecOne[1] as DocumentFixture,
      proposals: [PLAN_FOR_SPEC_ONE, {
        proposalId: 'P2', jobId: 'J5', baseNumber: 1, edits: [], summary: 'For spec 2', forSpecNumber: 2, state: 'proposed', at: FIXTURE_AT
      }],
    }];
    expect(documentLaunchesOf(stepsOf({ documents: withOpenEdit, log: agentLaunched('J5', 'plan-agent', 1) }))).toEqual([]);
  });
});

const PLAN_WRITTEN_FOR_SPEC_ONE: DocumentFixture = {
  kind:          'plan',
  texts:         [PLAN_TEXT],
  readyAtNumber: 1,
  proposals:     [{
    proposalId: 'P1', jobId: 'J5', baseNumber: null, edits: [], summary: 'Plan', forSpecNumber: 1, state: 'applied', appliedNumber: 1, at: FIXTURE_AT
  }],
};

const SPEC_APPROVED_AT_TWO: DocumentFixture = { kind: 'spec', texts: [SPEC_TEXT, NEWER_SPEC_TEXT], approvals: [1, 2] };

describe('a plan written for an older spec', () => {
  test('is not out of date: it starts no agent by itself and replaces no waiting one', () => {
    const documents = [SPEC_APPROVED_AT_TWO, PLAN_WRITTEN_FOR_SPEC_ONE];
    expect(documentLaunchesOf(stepsOf({ documents, log: agentLaunched('J5', 'plan-agent', 1) }))).toEqual([]);
    const olderAgent = documentAgentJobFixture('004', 'plan', { state: 'awaiting-answer', attempt: 1 });
    expect(documentLaunchesOf(stepsOf({ documents, jobs: [olderAgent], log: agentLaunched('J9', 'plan-agent', 1, null) }))).toEqual([]);
  });
});

describe('a queued message', () => {
  test('starts the agent of its document', () => {
    const documents: DocumentFixture[] = [APPROVED_SPEC, { kind: 'plan', texts: [PLAN_TEXT], messages: [documentMessageFixture('M1')] }];
    expect(documentLaunchesOf(stepsOf({ documents, log: agentLaunched('J5', 'plan-agent', 1) })))
      .toEqual([{ kind: 'launch-document-agent', ticketId: '004', document: 'plan' }]);
  });

  test('resumes the agent waiting for it, and starts nothing while the agent works', () => {
    const documents: DocumentFixture[] = [{ kind: 'spec', texts: [SPEC_TEXT], messages: [documentMessageFixture('M1')] }];
    expect(documentLaunchesOf(stepsOf({ documents, jobs: [documentAgentJobFixture('004', 'spec', { state: 'awaiting-answer' })] })))
      .toEqual([{ kind: 'launch-document-agent', ticketId: '004', document: 'spec' }]);
    for (const state of ['launching', 'running', 'stopping', 'interrupted'] as const) {
      expect(documentLaunchesOf(stepsOf({ documents, jobs: [documentAgentJobFixture('004', 'spec', { state })] })), state).toEqual([]);
    }
  });

  test('starts the agent after a failed one, which nothing else starts again', () => {
    expect(documentLaunchesOf(stepsOf({ documents: [], log: agentLaunched('J5', 'spec-agent', 1, 'failed') }))).toEqual([]);
    const documents: DocumentFixture[] = [{ kind: 'spec', messages: [documentMessageFixture('M1')] }];
    expect(documentLaunchesOf(stepsOf({ documents, log: agentLaunched('J5', 'spec-agent', 1, 'failed') }))).toHaveLength(1);
  });
});

describe('an interrupted agent with its question open', () => {
  test('resumes at once: the question stopped no session, and the answer comes as its next message', () => {
    const facts = factsWith({
      tickets:   [ticketOf('004', 'draft')],
      jobs:      [LIVE_ASSISTANT, documentAgentJobFixture('004', 'spec', { state: 'interrupted', interruption: 'talos-lost' })],
      decisions: [{
        id:        'E1',
        kind:      'agent-question',
        ticketIds: ['004'],
        jobId:     'J9',
        askedBy:   'spec-agent',
        requestId: null,
        questions: [],
        context:   '',
        openedAt:  FIXTURE_AT,
        document:  'spec',
        anchor:    {
          view: 'code', versionNumber: 1, lines: { from: 3, to: 3 }, sectionPath: ['Basket'], surroundingLines: { from: 1, to: 5 }
        },
      }],
      ticketDocuments: Playbook.ticketDocumentFactsOf([editedDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }])]),
    });
    expect(Playbook.nextStepsOf(facts, FIXTURE_LIMITS).filter((step) => step.kind === 'resume-job')).toEqual([{ kind: 'resume-job', jobId: 'J9', instructed: false }]);
  });
});

describe('the ticket and the slots', () => {
  test.each(['in-progress', 'in-review', 'delivered'] as const)('a ticket %s starts no document agent', (status) => {
    expect(documentLaunchesOf(stepsOf({ documents: [{ kind: 'spec', messages: [documentMessageFixture('M1')] }], status }))).toEqual([]);
  });

  test('a ticket whose record is held starts no document agent, not even for a queued message', () => {
    const facts = factsWith({
      tickets:             [ticketOf('004', 'draft')],
      jobs:                [LIVE_ASSISTANT],
      ticketDocuments:     Playbook.ticketDocumentFactsOf([editedDocumentsFixture('004', [{ kind: 'spec', messages: [documentMessageFixture('M1')] }])]),
      recordHeldTicketIds: ['004'],
    });
    expect(documentLaunchesOf(Playbook.nextStepsOf(facts, FIXTURE_LIMITS))).toEqual([]);
  });

  test('a document agent is first in line: it takes the free slot before a ready build, and waits when none is free', () => {
    const documents = [editedDocumentsFixture('004', [])];
    const facts = factsWith({
      tickets:          [ticketOf('001', 'committed'), ticketOf('004', 'draft')],
      concurrencyLimit: 1,
      ticketDocuments:  Playbook.ticketDocumentFactsOf(documents),
    });
    const steps = Playbook.nextStepsOf(facts, FIXTURE_LIMITS).filter((step) => step.kind === 'launch-build' || step.kind === 'launch-document-agent');
    expect(steps).toEqual([{ kind: 'launch-document-agent', ticketId: '004', document: 'spec' }]);
    const busy = factsWith({ ...facts, jobs: [LIVE_ASSISTANT, jobFixture({ id: 'J2', ticketIds: ['002'] })] });
    expect(documentLaunchesOf(Playbook.nextStepsOf(busy, FIXTURE_LIMITS))).toEqual([]);
  });
});

describe('the agent of a file that is no spec or plan', () => {
  const TICKET_FILE_AGENT = { fileName: 'ticket.md', role: 'ticket-writer' } as const;

  function fileStepsOf(jobs: readonly Job[], recordHeldTicketIds: readonly string[] = [], status: TicketStatus = 'draft'): PlaybookStep[] {
    return documentLaunchesOf(Playbook.nextStepsOf(factsWith({
      tickets:           [ticketOf('004', status)],
      jobs:              [LIVE_ASSISTANT, ...jobs],
      fileAgentMessages: [{ ticketId: '004', agent: TICKET_FILE_AGENT }],
      recordHeldTicketIds,
    }), FIXTURE_LIMITS));
  }

  function ticketWriterJob(state: Job['state']): Job {
    return documentAgentJobFixture('004', 'spec', { state, role: 'ticket-writer', fileName: 'ticket.md' });
  }

  test('starts for a queued message, also of a ticket picked up, as a hook\'s file stands at its step while its ticket waits', () => {
    const step: PlaybookStep = {
      kind: 'launch-document-agent', ticketId: '004', document: null, agent: TICKET_FILE_AGENT
    };
    expect(fileStepsOf([])).toEqual([step]);
    expect(fileStepsOf([], [], 'in-progress')).toEqual([step]);
  });

  test('resumes the agent waiting for its next message, and starts none beside a working one', () => {
    expect(fileStepsOf([ticketWriterJob('awaiting-answer')])).toHaveLength(1);
    expect(fileStepsOf([ticketWriterJob('running')])).toEqual([]);
  });

  test('starts none for a ticket whose record is held', () => {
    expect(fileStepsOf([], ['004'])).toEqual([]);
  });
});
