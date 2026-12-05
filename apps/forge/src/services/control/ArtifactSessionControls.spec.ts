/**
 * User's turn stop, Compact and Clear in the session of any file act on that file's agent: the Ticket step's agent of ticket.md and the
 * editing agent of a hook's file as the spec's agent; a file with no live agent changes nothing.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }               from '../../domain/tracker-model/@types/Job.ts';
import type { TicketRecordEntry } from '../../domain/tracker-model/@types/TicketRecord.ts';
import {
  agentHookOf,
  handedOverAt,
  HOOK_RUN_AT,
  type HookRunWorld,
  hookRunWorldOf,
  versionWithHooks
} from '../../domain/tracker-model/testing/HookRunWorld.ts';
import type { BoardTransaction }     from '../tracker/BoardTransaction.ts';
import { ARTIFACT_SESSION_CONTROLS } from './ArtifactSessionControls.ts';

const HOOK_FILE = 'review-notes.md';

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

function ticketFileWorld(): HookRunWorld {
  const record = { formatVersion: 1 as const, ticketNumber: '001', entries: [TICKET_FILE_ENTRY] };
  return hookRunWorldOf({ version: versionWithHooks({}), ticket: { status: 'draft' }, ticketRecordReadings: new Map([['001', { verdict: 'read', record }]]) });
}

function hookFileWorld(): HookRunWorld {
  const world = hookRunWorldOf({
    version:              versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { delivers: [{ fileName: HOOK_FILE, expects: { kind: 'exactly-one' } }] })] }),
    ticket:               { status: 'in-progress', branch: 'forge/001' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [HOOK_FILE_ENTRY] } }]]),
  });
  world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt('c'.repeat(40)) }, HOOK_RUN_AT);
  return world;
}

function changeOf(world: HookRunWorld): BoardTransaction {
  return { board: world.board, at: HOOK_RUN_AT } as unknown as BoardTransaction;
}

/** The file's agent, started by a message in its session and running its turn. */
function runningAgentOf(world: HookRunWorld, fileName: string): Readonly<Job> {
  ARTIFACT_SESSION_CONTROLS['artifact-session-comment']({
    kind: 'artifact-session-comment', ticketReference: '001', fileName, anchor: null, text: 'Example message'
  }, changeOf(world));
  world.follow();
  const agent = world.jobs().find((job) => job.kind === 'document-agent');
  if (agent === undefined) throw new Error('the message started the file\'s agent');
  world.board.moveJob(agent.id, 'running', HOOK_RUN_AT);
  return agent;
}

describe.each([['ticket.md', ticketFileWorld], [HOOK_FILE, hookFileWorld]] as const)('the session of %s', (fileName, worldOf) => {
  test('the turn stop ends its agent\'s running turn and keeps the job', () => {
    const world = worldOf();
    const agent = runningAgentOf(world, fileName);
    const stopped = ARTIFACT_SESSION_CONTROLS['artifact-session-turn-stop']({ kind: 'artifact-session-turn-stop', ticketReference: '001', fileName }, changeOf(world));
    expect(stopped).toEqual({ changed: true, jobId: agent.id });
    expect(world.board.jobById(agent.id)?.state).toBe('stopping');
  });

  test('Compact marks the session and stops its agent, and Clear of a waiting agent ends it', () => {
    const world = worldOf();
    const agent = runningAgentOf(world, fileName);
    const compacted = ARTIFACT_SESSION_CONTROLS['artifact-session-compact']({ kind: 'artifact-session-compact', ticketReference: '001', fileName }, changeOf(world));
    expect(compacted).toMatchObject({ changed: true, jobId: agent.id });
    expect(world.board.artifactSessions().agentSessionOf('001', fileName)?.freshStart).toBe('compact');
    world.board.artifactSessions().markFreshStart('001', fileName, null);
    world.board.moveJob(agent.id, 'awaiting-answer', HOOK_RUN_AT);
    const cleared = ARTIFACT_SESSION_CONTROLS['artifact-session-clear']({ kind: 'artifact-session-clear', ticketReference: '001', fileName }, changeOf(world));
    expect(cleared).toMatchObject({ changed: true, jobId: agent.id });
    expect(world.board.jobById(agent.id)).toBeUndefined();
  });

  test('with no live agent, the turn stop and Clear change nothing', () => {
    const world = worldOf();
    const change = changeOf(world);
    const stopped = ARTIFACT_SESSION_CONTROLS['artifact-session-turn-stop']({ kind: 'artifact-session-turn-stop', ticketReference: '001', fileName }, change);
    const cleared = ARTIFACT_SESSION_CONTROLS['artifact-session-clear']({ kind: 'artifact-session-clear', ticketReference: '001', fileName }, change);
    expect(stopped).toEqual({ changed: false, jobId: null });
    expect(cleared).toEqual({ changed: false, jobId: null, logged: [] });
  });
});
