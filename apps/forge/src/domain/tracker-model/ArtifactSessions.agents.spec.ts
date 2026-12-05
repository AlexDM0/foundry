/**
 * The agent of a file's session: the Ticket step's on ticket.md, the editing agent on a hook's markdown file, none on another file. A queued
 * message starts its turn, also at a hook's point; a hook's offer and a file past its step start none; Compact and Clear act on it. The
 * spec and the plan are found by the ticket's own steps, so a draft's first save of its spec opens its documents.
 */
import { describe, expect, test } from 'bun:test';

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
