/**
 * The session of a file that is no spec or plan, as Hephaestus runs its agent: the first message's facts name the file, an idle agent takes
 * the file's oldest queued message as its next turn and its line names the file, it waits while the file stands at its step and ends closed
 * once the file is past it, and Compact and Clear end it replaced. A hook's offer, told to User, is never delivered, nor given to a successor.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join }                      from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { ChildInput }        from '../../domain/talos/@types/TalosFrame.ts';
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
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { workspacePathsFor }                              from '../tracker/Workspace.ts';
import type { BoardChildren }                             from './BoardChildren.ts';
import { DocumentAgentSessions }                          from './DocumentAgentSessions.ts';
import { jobFolderIn }                                    from './HephaestusFiles.ts';

const HOOK_FILE = 'review-notes.md';

const CHAT_ADAPTER = { chatLineOf: (text: string) => text };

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

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

interface FileSession {
  world:            HookRunWorld;
  trackerDirectory: string;
  children:         BoardChildren;
  sentLines:        () => string[];
}

function fileSessionOf(world: HookRunWorld): FileSession {
  const rootDirectory = createScratchDirectory('file-agent-sessions');
  scratchFolders.push(rootDirectory);
  const { trackerDirectory } = workspacePathsFor(rootDirectory);
  const inputs: ChildInput[] = [];
  const children = {
    jobFolderOf:   (jobId: string) => jobFolderIn(trackerDirectory, jobId),
    livenessOf:    () => ({ verdict: 'live' }),
    sendInputOnce: (markerPath: string, _folder: string, _instance: number, sent: readonly ChildInput[]) => {
      if (existsSync(markerPath)) return Promise.resolve(true);
      inputs.push(...sent);
      writeFileSync(markerPath, '');
      return Promise.resolve(true);
    },
  } as unknown as BoardChildren;
  return {
    world, trackerDirectory, children, sentLines: () => inputs.flatMap((input) => (input.act === 'write-line' ? [input.line] : [])),
  };
}

/** A draft in the route "Single ticket" whose ticket.md User wrote, with a message queued in its session. */
function ticketFileSession(): FileSession {
  const record = { formatVersion: 1 as const, ticketNumber: '001', entries: [TICKET_FILE_ENTRY] };
  const world = hookRunWorldOf({ version: versionWithHooks({}), ticket: { status: 'draft' }, ticketRecordReadings: new Map([['001', { verdict: 'read', record }]]) });
  world.board.artifactSessions().comment('001', 'ticket.md', null, 'Add the total.', HOOK_RUN_AT);
  return fileSessionOf(world);
}

/** A ticket in progress waiting after the build at hook-1, whose run made `review-notes.md`. */
function hookFileSession(): FileSession {
  const world = hookRunWorldOf({
    version:              versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { delivers: [{ fileName: HOOK_FILE, expects: { kind: 'exactly-one' } }] })] }),
    ticket:               { status: 'in-progress', branch: 'forge/001' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [HOOK_FILE_ENTRY] } }]]),
  });
  world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt('c'.repeat(40)) }, HOOK_RUN_AT);
  return fileSessionOf(world);
}

/** The agent the queued message started, running in its first instance with its first message taken. */
function runningAgentOf(session: FileSession): Readonly<Job> {
  session.world.follow();
  const agent = session.world.jobs().find((job) => job.kind === 'document-agent');
  if (agent === undefined) throw new Error('the queued message started the file\'s agent');
  session.world.board.moveJob(agent.id, 'running', HOOK_RUN_AT);
  const running = session.world.board.jobById(agent.id) ?? agent;
  DocumentAgentSessions.noteLaunch(session.trackerDirectory, session.world.board, running);
  writeFileSync(join(jobFolderIn(session.trackerDirectory, running.id), 'first-message-1.sent'), '');
  return running;
}

function idleReadingOf(job: Readonly<Job>) {
  return [{
    jobId: job.id, instance: job.childInstance, results: 1, turns: 1
  }];
}

describe('the first message of a file\'s agent', () => {
  test('names the file, which the agent reads at its current version', () => {
    const session = ticketFileSession();
    const agent = runningAgentOf(session);
    expect(DocumentAgentSessions.documentAgentFactsOf(session.world.board, session.trackerDirectory, agent)).toMatchObject({
      document: null, fileName: 'ticket.md', request: 'read', head: { versionNumber: 1 }, approvedSpec: null, conversation: null,
    });
  });
});

describe('a message in the session of a file', () => {
  test.each([['ticket.md', ticketFileSession], [HOOK_FILE, hookFileSession]] as const)(
    'of %s is taken by its idle agent as its next turn, and its line names the file', async (fileName, sessionOf) => {
      const session = sessionOf();
      if (fileName === HOOK_FILE) session.world.board.artifactSessions().comment('001', HOOK_FILE, null, 'Name the owner.', HOOK_RUN_AT);
      const agent = runningAgentOf(session);
      DocumentAgentSessions.deliverWhenIdle(session.world.board, idleReadingOf(agent), session.trackerDirectory, [], HOOK_RUN_AT);
      await DocumentAgentSessions.sendDeliveries(session.children, session.trackerDirectory, session.world.board, CHAT_ADAPTER, () => undefined);

      const messages = session.world.board.artifactSessions().agentSessionOf('001', fileName)?.messages ?? [];
      expect(messages.map((message) => [message.messageId, message.state, message.deliveryNumber, message.agentTurn])).toEqual([['M1', 'sent', 1, 2]]);
      expect(session.sentLines().map((line) => JSON.parse(line) as unknown)).toEqual([expect.objectContaining({ messageId: 'M1', document: fileName, version: 1 })]);
    }
  );

  test('a hook\'s offer, told to User, is never delivered: the idle agent with nothing queued has its input closed', async () => {
    const session = hookFileSession();
    const sessions = session.world.board.artifactSessions();
    sessions.comment('001', HOOK_FILE, null, 'Name the owner.', HOOK_RUN_AT);
    const agent = runningAgentOf(session);
    DocumentAgentSessions.deliverWhenIdle(session.world.board, idleReadingOf(agent), session.trackerDirectory, [], HOOK_RUN_AT);
    await DocumentAgentSessions.sendDeliveries(session.children, session.trackerDirectory, session.world.board, CHAT_ADAPTER, () => undefined);
    const offer = { version: 'hook two', byteCount: 5, deliveredBy: { kind: 'script' as const, rowId: 'hook-1', runIdentity: 'J8' } };
    sessions.offerHookVersion('001', HOOK_FILE, { offer, summary: 'hook-1 made it anew', notice: 'Example notice' }, HOOK_RUN_AT);
    DocumentAgentSessions.deliverWhenIdle(session.world.board, [{
      jobId: agent.id, instance: 1, results: 2, turns: 2
    }], session.trackerDirectory, [], HOOK_RUN_AT);
    expect(session.world.board.jobById(agent.id)?.state).toBe('stopping');
  });
});

describe('the end of a file\'s agent', () => {
  test('waits for its next message while the file stands at its step, and ends closed once the file is past it', () => {
    const session = hookFileSession();
    session.world.board.artifactSessions().comment('001', HOOK_FILE, null, 'Name the owner.', HOOK_RUN_AT);
    const agent = runningAgentOf(session);
    session.world.board.moveJob(agent.id, 'stopping', HOOK_RUN_AT);
    DocumentAgentSessions.settleEndedSession(session.world.board, session.trackerDirectory, session.world.board.jobById(agent.id) ?? agent, HOOK_RUN_AT);
    expect(session.world.board.jobById(agent.id)?.state).toBe('awaiting-answer');

    session.world.board.clearHookPoint('001', { how: 'set-by-hand', status: 'in-progress', reason: 'Example reason' }, HOOK_RUN_AT);
    DocumentAgentSessions.deliverWhenIdle(session.world.board, [], session.trackerDirectory, [], HOOK_RUN_AT);
    expect(session.world.board.jobById(agent.id)).toBeUndefined();
  });

  test.each([['compact', 'compacted by User'], ['clear', 'cleared by User']] as const)(
    'a %s of the agent of ticket.md ends it replaced once its session ended, and its mark on the session goes', (freshStart, cause) => {
      const session = ticketFileSession();
      const agent = runningAgentOf(session);
      session.world.board.startAgentOfFileAfresh('001', 'ticket.md', freshStart, HOOK_RUN_AT);
      DocumentAgentSessions.settleEndedSessions(session.world.board, session.trackerDirectory, [agent.id], HOOK_RUN_AT);
      expect(session.world.board.jobById(agent.id)).toBeUndefined();
      expect(session.world.records.findLast((record) => record.kind === 'job-ended')).toMatchObject({ jobId: agent.id, fields: { outcome: 'replaced', cause } });
      expect(session.world.board.artifactSessions().agentSessionOf('001', 'ticket.md')?.freshStart).toBeUndefined();
    }
  );

  test('after a Compact of a hook\'s file\'s agent, its successor is given what the agent took, and neither the hook\'s offer nor its notice to User', async () => {
    const session = hookFileSession();
    const sessions = session.world.board.artifactSessions();
    sessions.comment('001', HOOK_FILE, null, 'Name the owner.', HOOK_RUN_AT);
    const agent = runningAgentOf(session);
    DocumentAgentSessions.deliverWhenIdle(session.world.board, idleReadingOf(agent), session.trackerDirectory, [], HOOK_RUN_AT);
    const offer = { version: 'hook two', byteCount: 5, deliveredBy: { kind: 'script' as const, rowId: 'hook-1', runIdentity: 'J8' } };
    sessions.offerHookVersion('001', HOOK_FILE, { offer, summary: 'hook-1 made it anew', notice: 'Example notice' }, HOOK_RUN_AT);
    session.world.board.startAgentOfFileAfresh('001', HOOK_FILE, 'compact', HOOK_RUN_AT);
    DocumentAgentSessions.settleEndedSessions(session.world.board, session.trackerDirectory, [agent.id], HOOK_RUN_AT);

    const { job: successor } = session.world.board.launchJob({
      kind: 'document-agent', role: 'editing-agent', ticketIds: ['001'], parentJobId: null, attempt: 1, target: null, fileName: HOOK_FILE
    }, HOOK_RUN_AT);
    const facts = DocumentAgentSessions.documentAgentFactsOf(session.world.board, session.trackerDirectory, successor);
    expect(facts?.conversation).toEqual([{ from: 'person', text: 'Name the owner.' }]);
  });
});
