/**
 * The agent of a file's session: the Ticket step's on ticket.md, the editing agent on a hook's markdown file. A queued message starts its
 * turn at the file's step only; it proposes edits of its file, calls it ready and asks User, with no job-level move; Compact and Clear act
 * on it. The spec and the plan are found by the ticket's own steps, so a draft's first save of its spec opens its documents.
 */
import { describe, expect, test } from 'bun:test';

import { refusalDetailOf }         from '../../testing/BoardFixtures.ts';
import type { Job }                from './@types/Job.ts';
import type { DeliversEntry }      from './@types/Pipeline.ts';
import type { PlaybookStep }       from './@types/PlaybookStep.ts';
import type { TicketRecordEntry }  from './@types/TicketRecord.ts';
import type { DocumentMoveJudges } from './TicketDocuments.ts';
import {
  agentHookOf,
  handedOverAt,
  HOOK_RUN_AT,
  type HookRunWorld,
  hookRunWorldOf,
  versionWithHooks
} from './testing/HookRunWorld.ts';

const HOOK_FILE = 'review-notes.md';

const HOOK_DELIVERS: readonly DeliversEntry[] = [{ fileName: HOOK_FILE, expects: { kind: 'exactly-one' } }];

const JUDGES: DocumentMoveJudges = {
  bodyGapsOf:       () => [],
  conflictNoticeOf: () => 'Example notice',
  versionOfText:    (text) => ({ contentHash: `version of ${text}`, content: new TextEncoder().encode(text) }),
};

const TICKET_FILE_ENTRY: TicketRecordEntry = {
  entry: 'artifact-version', fileName: 'ticket.md', version: 'ticket one', byteCount: 5, at: HOOK_RUN_AT, deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' },
};

const HOOK_FILE_ENTRY: TicketRecordEntry = {
  entry:       'artifact-version',
  fileName:    HOOK_FILE,
  version:     'hook one',
  byteCount:   5,
  at:          HOOK_RUN_AT,
  deliveredBy: {
    kind: 'agent', rowId: 'hook-1', runIdentity: 'J7/1', jobId: 'J7'
  },
};

/** A draft in the route "Single ticket" whose ticket.md User wrote. */
function ticketFileWorld(): HookRunWorld {
  const record = { formatVersion: 1 as const, ticketNumber: '001', entries: [TICKET_FILE_ENTRY] };
  return hookRunWorldOf({ version: versionWithHooks({}), ticket: { status: 'draft' }, ticketRecordReadings: new Map([['001', { verdict: 'read', record }]]) });
}

/** A ticket in progress waiting after the build at hook-1, whose run made `review-notes.md`. */
function hookFileWorld(): HookRunWorld {
  const world = hookRunWorldOf({
    version:              versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { delivers: [...HOOK_DELIVERS] })] }),
    ticket:               { status: 'in-progress', branch: 'forge/001' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [HOOK_FILE_ENTRY] } }]]),
  });
  world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt('c'.repeat(40)) }, HOOK_RUN_AT);
  return world;
}

function documentLaunchesOf(steps: readonly PlaybookStep[]): PlaybookStep[] {
  return steps.filter((step) => step.kind === 'launch-document-agent');
}

describe('the agent of a file\'s session', () => {
  test('is the Ticket step\'s agent on ticket.md, the editing agent on a hook\'s file, and none on another file', () => {
    expect(ticketFileWorld().board.artifactSessions().agentFileOf('001', 'ticket.md')).toEqual({ fileName: 'ticket.md', role: 'ticket-writer' });
    const sessions = hookFileWorld().board.artifactSessions();
    expect(sessions.agentFileOf('001', HOOK_FILE)).toEqual({ fileName: HOOK_FILE, role: 'editing-agent' });
    expect(sessions.agentFileOf('001', 'notes.md')).toBeNull();
    expect(sessions.agentFileOf('001', 'diagram.png')).toBeNull();
  });
});

describe('a message queued in the session of ticket.md', () => {
  test('starts a turn of the Ticket step\'s agent, a job named by its file, and the job takes the message as its turn', () => {
    const world = ticketFileWorld();
    world.board.artifactSessions().comment('001', 'ticket.md', null, 'Add the total.', HOOK_RUN_AT);
    expect(documentLaunchesOf(world.follow())).toEqual([{
      kind: 'launch-document-agent', ticketId: '001', document: null, agent: { fileName: 'ticket.md', role: 'ticket-writer' }
    }]);
    expect(world.jobs().map((job) => [job.kind, job.role, job.fileName])).toEqual([['document-agent', 'ticket-writer', 'ticket.md']]);
    const sessions = world.board.artifactSessions();
    expect(sessions.nextQueuedMessageOf('001', 'ticket.md')?.messageId).toBe('M1');
    sessions.markMessageSent('001', 'ticket.md', 'M1', 1, 2);
    expect(sessions.agentSessionOf('001', 'ticket.md')?.messages[0]).toMatchObject({ state: 'sent', deliveryNumber: 1, agentTurn: 2 });
    expect(documentLaunchesOf(world.follow())).toEqual([]);
  });

  test('resumes the agent that waits for its next message, and launches none beside it', () => {
    const world = ticketFileWorld();
    const sessions = world.board.artifactSessions();
    sessions.comment('001', 'ticket.md', null, 'Add the total.', HOOK_RUN_AT);
    world.follow();
    const agent = world.jobs()[0];
    if (agent === undefined) throw new Error('the message launched the agent');
    world.board.moveJob(agent.id, 'running', HOOK_RUN_AT);
    sessions.markMessageSent('001', 'ticket.md', 'M1', 1, 2);
    world.board.moveJob(agent.id, 'stopping', HOOK_RUN_AT);
    world.board.moveJob(agent.id, 'awaiting-answer', HOOK_RUN_AT);
    sessions.comment('001', 'ticket.md', null, 'Name the currency.', HOOK_RUN_AT);
    world.follow();
    expect(world.jobs().map((job) => [job.id, job.state])).toEqual([[agent.id, 'running']]);
  });
});

describe('a message queued in the session of a hook\'s markdown file', () => {
  test('starts a turn of the editing agent while the ticket waits at the hook\'s point', () => {
    const world = hookFileWorld();
    world.board.artifactSessions().comment('001', HOOK_FILE, null, 'Name the owner.', HOOK_RUN_AT);
    expect(documentLaunchesOf(world.follow())).toEqual([{
      kind: 'launch-document-agent', ticketId: '001', document: null, agent: { fileName: HOOK_FILE, role: 'editing-agent' }
    }]);
    expect(world.jobs().filter((job) => job.kind === 'document-agent').map((job) => [job.role, job.fileName])).toEqual([['editing-agent', HOOK_FILE]]);
  });

  test('is none once the file is past its step', () => {
    const world = hookFileWorld();
    world.board.artifactSessions().comment('001', HOOK_FILE, null, 'Name the owner.', HOOK_RUN_AT);
    world.board.clearHookPoint('001', { how: 'set-by-hand', status: 'in-progress', reason: 'Example reason' }, HOOK_RUN_AT);
    expect(world.board.artifactSessions().fileAgentsWithAQueuedMessage()).toEqual([]);
  });
});

describe('a hook\'s offer', () => {
  test('is written as told to User, so it starts no turn of the file\'s agent', () => {
    const world = hookFileWorld();
    const sessions = world.board.artifactSessions();
    const offer = { version: 'hook two', byteCount: 5, deliveredBy: { kind: 'script' as const, rowId: 'hook-1', runIdentity: 'J8' } };
    sessions.offerHookVersion('001', HOOK_FILE, { offer, summary: 'hook-1 made it anew', notice: 'Example notice' }, HOOK_RUN_AT);
    expect(sessions.sessionOf('001', HOOK_FILE)?.messages.map((message) => [message.from, message.state, message.deliveryNumber])).toEqual([['board', 'sent', undefined]]);
    expect(sessions.fileAgentsWithAQueuedMessage()).toEqual([]);
    expect(documentLaunchesOf(world.follow())).toEqual([]);
  });
});

describe('Compact and Clear of a file\'s agent', () => {
  test('mark the session and stop the running agent of ticket.md, and end a waiting one replaced', () => {
    const world = ticketFileWorld();
    world.board.artifactSessions().comment('001', 'ticket.md', null, 'Add the total.', HOOK_RUN_AT);
    world.follow();
    const agent = world.jobs()[0];
    if (agent === undefined) throw new Error('the message launched the agent');
    world.board.moveJob(agent.id, 'running', HOOK_RUN_AT);
    expect(world.board.startAgentOfFileAfresh('001', 'ticket.md', 'compact', HOOK_RUN_AT)).toMatchObject({ changed: true, jobId: agent.id });
    expect(world.board.jobById(agent.id)?.state).toBe('stopping');
    expect(world.board.artifactSessions().agentSessionOf('001', 'ticket.md')?.freshStart).toBe('compact');
    world.board.artifactSessions().markFreshStart('001', 'ticket.md', null);
    world.board.moveJob(agent.id, 'awaiting-answer', HOOK_RUN_AT);
    expect(world.board.startAgentOfFileAfresh('001', 'ticket.md', 'clear', HOOK_RUN_AT)).toMatchObject({ changed: true, jobId: agent.id });
    expect(world.jobs()).toEqual([]);
  });

  test('change nothing for a file with no live agent', () => {
    const world = hookFileWorld();
    expect(world.board.startAgentOfFileAfresh('001', HOOK_FILE, 'clear', HOOK_RUN_AT)).toEqual({ changed: false, jobId: null, logged: [] });
  });
});

describe('the spec and the plan', () => {
  /** A draft in the spec-then-plan route filed with no documents opened, as `ticket add` files it. */
  function specDraftWorld(): HookRunWorld {
    const version = versionWithHooks({});
    version.definition.ticketPhase.route = 'spec-then-plan';
    const record = { formatVersion: 1 as const, ticketNumber: '001', entries: [] };
    return hookRunWorldOf({ version, ticket: { status: 'draft' }, ticketRecordReadings: new Map([['001', { verdict: 'read', record }]]) });
  }

  test('are found by the ticket\'s own steps before its documents are opened, so the first save of spec.md opens them', () => {
    const world = specDraftWorld();
    const sessions = world.board.artifactSessions();
    expect([sessions.documentKindOf('001', 'spec.md'), sessions.documentKindOf('001', 'plan.md'), sessions.documentKindOf('001', 'ticket.md')]).toEqual(['spec', 'plan', null]);
    expect(world.board.editedDocumentsOf('001')).toBeNull();
    expect(sessions.save('001', 'spec.md', null, '# Search\n\n## Acceptance\n\n1. Example\n', JUDGES, HOOK_RUN_AT)).toMatchObject({ changed: true, versionNumber: 1 });
    expect(world.board.editedDocumentsOf('001')?.documents.map((document) => document.kind)).toEqual(['spec', 'plan']);
    expect(world.records.some((record) => record.kind === 'ticket-documents-opened')).toBe(true);
  });

  test('have no agent to compact or clear before their documents are opened, so each changes nothing', () => {
    const world = specDraftWorld();
    expect(world.board.startAgentOfFileAfresh('001', 'spec.md', 'compact', HOOK_RUN_AT)).toEqual({ changed: false, jobId: null, logged: [] });
    expect(world.board.startAgentOfFileAfresh('001', 'plan.md', 'clear', HOOK_RUN_AT)).toEqual({ changed: false, jobId: null, logged: [] });
    expect(world.board.editedDocumentsOf('001')).toBeNull();
  });
});

const TICKET_TEXT = '# Example basket\n\nShow the total.';

const HOOK_FILE_TEXT = '# Review notes\n\nNo owner yet.';

/** The world's file with its text held and a message to its agent, which the next pass launches; answers the world and the agent's job. */
function agentAtWork(world: HookRunWorld, fileName: string, version: string, text: string): Readonly<Job> {
  world.board.holdDocumentTexts([{ ticketId: '001', version, text }]);
  world.board.artifactSessions().comment('001', fileName, null, 'Name the owner.', HOOK_RUN_AT);
  world.follow();
  const agent = world.jobs().find((job) => job.kind === 'document-agent');
  if (agent === undefined) throw new Error('the message launched no agent of the file');
  return agent;
}

describe('the moves of the agent of a file that is no spec or plan', () => {
  test('its edit waits for User\'s Apply in ask-first, which stores a version stamped by its edit session at the file\'s row', () => {
    const world = ticketFileWorld();
    const agent = agentAtWork(world, 'ticket.md', 'ticket one', TICKET_TEXT);
    const sessions = world.board.artifactSessions();
    expect(world.board.liveFileAgentOf(agent.id)).toMatchObject({ ticketId: '001', fileName: 'ticket.md' });

    const { proposal } = sessions.proposeOfAgent('001', 'ticket.md', agent.id, {
      baseNumber: 1,
      edits:      [{
        fromLine: 3, toLine: 3, originalLines: ['Show the total.'], replacementLines: ['Show the total in euro.']
      }],
      summary: 'Name the currency'
    }, JUDGES, HOOK_RUN_AT);
    expect([proposal.state, sessions.versionsOf('001', 'ticket.md').length]).toEqual(['proposed', 1]);

    sessions.applyProposal('001', 'ticket.md', proposal.proposalId, null, JUDGES, HOOK_RUN_AT);
    expect(world.board.queuedArtifactWrites().tickets[0]?.entries.at(-1)).toMatchObject({
      entry:       'artifact-version',
      fileName:    'ticket.md',
      version:     'version of # Example basket\n\nShow the total in euro.',
      deliveredBy: { kind: 'edit-session', rowId: 'ticket', jobId: agent.id },
    });
    expect(sessions.agentSessionOf('001', 'ticket.md')?.proposals[0]).toMatchObject({ state: 'applied', appliedNumber: 2 });
  });

  test('its edit of a hook\'s file applies at once in auto-apply, at the hook\'s own row, and its ready names the version', () => {
    const world = hookFileWorld();
    const agent = agentAtWork(world, HOOK_FILE, 'hook one', HOOK_FILE_TEXT);
    const sessions = world.board.artifactSessions();
    sessions.setProposalMode('001', HOOK_FILE, 'auto-apply', HOOK_RUN_AT);

    sessions.proposeOfAgent('001', HOOK_FILE, agent.id, {
      baseNumber: 1,
      edits:      [{
        fromLine: 3, toLine: 3, originalLines: ['No owner yet.'], replacementLines: ['Alex Example owns it.']
      }],
      summary: 'Name the owner'
    }, JUDGES, HOOK_RUN_AT);
    sessions.markReadyOfAgent('001', HOOK_FILE);

    expect(world.board.queuedArtifactWrites().tickets[0]?.entries.at(-1)).toMatchObject({ deliveredBy: { kind: 'edit-session', rowId: 'hook-1', jobId: agent.id } });
    expect(sessions.agentSessionOf('001', HOOK_FILE)?.readyAtNumber).toBe(2);
  });

  test('an edit whose lines no longer stand is conflicted, and the board tells the agent', () => {
    const world = ticketFileWorld();
    const agent = agentAtWork(world, 'ticket.md', 'ticket one', TICKET_TEXT);
    const sessions = world.board.artifactSessions();
    sessions.setProposalMode('001', 'ticket.md', 'auto-apply', HOOK_RUN_AT);

    const { proposal } = sessions.proposeOfAgent('001', 'ticket.md', agent.id, {
      baseNumber: 1,
      edits:      [{
        fromLine: 3, toLine: 3, originalLines: ['Show the price.'], replacementLines: ['Show the price in euro.']
      }],
      summary: 'Name the currency'
    }, JUDGES, HOOK_RUN_AT);

    expect(proposal.state).toBe('conflicted');
    expect(sessions.versionsOf('001', 'ticket.md')).toHaveLength(1);
    expect(sessions.agentSessionOf('001', 'ticket.md')?.messages.at(-1)).toMatchObject({ from: 'board', text: 'Example notice', state: 'queued' });
  });

  test('its question\'s answer comes back as its file\'s next message, with the option User chose', () => {
    const world = ticketFileWorld();
    const agent = agentAtWork(world, 'ticket.md', 'ticket one', TICKET_TEXT);
    const { decision } = world.board.openDecision({
      kind:      'agent-question',
      ticketIds: ['001'],
      jobId:     agent.id,
      askedBy:   'ticket-writer',
      requestId: null,
      questions: [{
        question:    'Which currency?',
        header:      'ticket.md',
        multiSelect: false,
        options:     [{ label: 'Euro', description: '', isRecommended: true }, { label: 'Dollar', description: '', isRecommended: false }],
      }],
      context: '',
    }, HOOK_RUN_AT);
    if (decision === null) throw new Error('the question opened no decision');

    world.board.answerDecision(decision.id, ['Euro'], HOOK_RUN_AT);

    expect(world.board.artifactSessions().agentSessionOf('001', 'ticket.md')?.messages.at(-1)).toMatchObject({
      from: 'person', state: 'queued', decisionId: decision.id, answer: { question: 'Which currency?', choice: 'Euro', note: null }
    });
  });

  test('it is offered no job-level stop or message, each refused naming its file, and another job is not its live agent', () => {
    const world = hookFileWorld();
    const agent = agentAtWork(world, HOOK_FILE, 'hook one', HOOK_FILE_TEXT);
    const refusal = {
      reason: 'job-is-file-agent' as const, jobId: agent.id, ticketId: '001', fileName: HOOK_FILE
    };

    expect(world.board.jobOffersOf(agent.id)).toEqual({ stopModes: [], takesFresh: false, takesMessage: false });
    expect(refusalDetailOf(() => world.board.requestJobStop(agent.id, 'stop', HOOK_RUN_AT))).toEqual(refusal);
    expect(refusalDetailOf(() => world.board.messageJob(agent.id, 'Hurry', [], HOOK_RUN_AT))).toEqual(refusal);
    expect(refusalDetailOf(() => world.board.liveFileAgentOf('J99'))).toEqual({
      reason: 'file-agent-not-live', ticketId: '', fileName: '', jobId: 'J99'
    });
  });
});
