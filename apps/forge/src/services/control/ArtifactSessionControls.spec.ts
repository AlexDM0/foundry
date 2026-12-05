/**
 * User's turn stop, Compact and Clear in the session of any file act on that file's agent: the Ticket step's agent of ticket.md and the
 * editing agent of a hook's file as the spec's agent; a file with no live agent changes nothing.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }                              from '../../domain/tracker-model/@types/Job.ts';
import type { Hook }                             from '../../domain/tracker-model/@types/Pipeline.ts';
import type { TicketRecordEntry }                from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { Board }                            from '../../domain/tracker-model/Board.ts';
import { PipelineDefinitionUtil }                from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { boardWithAppliedVersions }              from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, ticketFixture } from '../../testing/BoardFixtures.ts';
import type { BoardTransaction }                 from '../tracker/BoardTransaction.ts';
import { ARTIFACT_SESSION_CONTROLS }             from './ArtifactSessionControls.ts';

const AT = '2026-12-05T10:00:00+01:00';

const HOOK_FILE = 'review-notes.md';

const TICKET_FILE_ENTRY: TicketRecordEntry = {
  entry: 'artifact-version', fileName: 'ticket.md', version: 'ticket one', byteCount: 5, at: AT, deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' },
};

const HOOK_FILE_ENTRY: TicketRecordEntry = {
  entry:       'artifact-version',
  fileName:    HOOK_FILE,
  version:     'hook one',
  byteCount:   5,
  at:          AT,
  deliveredBy: {
    kind: 'agent', rowId: 'hook-1', runIdentity: 'J7/1', jobId: 'J7'
  },
};

function boardOf(hooksAfterTheBuild: Hook[], status: 'draft' | 'in-progress', entries: TicketRecordEntry[]): Board {
  const version = pipelineVersionFixture({ identifiersIssued: { hooks: hooksAfterTheBuild.length, gates: 2, prepareSteps: 1 } });
  version.definition.hookPoints['after-the-build'] = hooksAfterTheBuild;
  const tickets = [ticketFixture({
    id: '001', pipelineVersion: 1, status, ...(status === 'draft' ? {} : { branch: 'forge/001' })
  })];
  const record = { formatVersion: 1 as const, ticketNumber: '001', entries };
  const { board, progress } = boardWithAppliedVersions([version], { tickets, ticketRecordReadings: new Map([['001', { verdict: 'read', record }]]) });
  progress.hephaestusState = 'running';
  return board;
}

/** A draft in the route "Single ticket" whose ticket.md User wrote. */
function ticketFileBoard(): Board {
  return boardOf([], 'draft', [TICKET_FILE_ENTRY]);
}

/** A ticket in progress waiting after the build at hook-1, whose run made `review-notes.md`. */
function hookFileBoard(): Board {
  const fields = PipelineDefinitionUtil.newHookFieldsOf('agent', 'Example agent hook-1');
  if (fields.workDoneBy !== 'agent') throw new Error('a new agent hook is done by an agent');
  const board = boardOf([{ hookId: 'hook-1', ...fields, delivers: [{ fileName: HOOK_FILE, expects: { kind: 'exactly-one' } }] }], 'in-progress', [HOOK_FILE_ENTRY]);
  board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: { commit: 'c'.repeat(40), tree: 'e'.repeat(40), target: 'main' } }, AT);
  return board;
}

function changeOf(board: Board): BoardTransaction {
  return { board, at: AT } as unknown as BoardTransaction;
}

/** The file's agent, launched for a message in its session as the Playbook launches it, and running its turn. */
function runningAgentOf(board: Board, fileName: string): Readonly<Job> {
  ARTIFACT_SESSION_CONTROLS['artifact-session-comment']({
    kind: 'artifact-session-comment', ticketReference: '001', fileName, anchor: null, text: 'Example message'
  }, changeOf(board));
  const agent = board.artifactSessions().agentFileOf('001', fileName);
  if (agent === null) throw new Error('the file has an agent');
  const { job } = board.launchJob({
    kind: 'document-agent', role: agent.role, ticketIds: ['001'], parentJobId: null, attempt: 1, target: null, fileName
  }, AT);
  board.moveJob(job.id, 'running', AT);
  return job;
}

describe.each([['ticket.md', ticketFileBoard], [HOOK_FILE, hookFileBoard]] as const)('the session of %s', (fileName, boardOfFile) => {
  test('the turn stop ends its agent\'s running turn and keeps the job', () => {
    const board = boardOfFile();
    const agent = runningAgentOf(board, fileName);
    const stopped = ARTIFACT_SESSION_CONTROLS['artifact-session-turn-stop']({ kind: 'artifact-session-turn-stop', ticketReference: '001', fileName }, changeOf(board));
    expect(stopped).toEqual({ changed: true, jobId: agent.id });
    expect(board.jobById(agent.id)?.state).toBe('stopping');
  });

  test('Compact marks the session and stops its agent, and Clear of a waiting agent ends it', () => {
    const board = boardOfFile();
    const agent = runningAgentOf(board, fileName);
    const compacted = ARTIFACT_SESSION_CONTROLS['artifact-session-compact']({ kind: 'artifact-session-compact', ticketReference: '001', fileName }, changeOf(board));
    expect(compacted).toMatchObject({ changed: true, jobId: agent.id });
    expect(board.artifactSessions().agentSessionOf('001', fileName)?.freshStart).toBe('compact');
    board.artifactSessions().markFreshStart('001', fileName, null);
    board.moveJob(agent.id, 'awaiting-answer', AT);
    const cleared = ARTIFACT_SESSION_CONTROLS['artifact-session-clear']({ kind: 'artifact-session-clear', ticketReference: '001', fileName }, changeOf(board));
    expect(cleared).toMatchObject({ changed: true, jobId: agent.id });
    expect(board.jobById(agent.id)).toBeUndefined();
  });

  test('with no live agent, the turn stop and Clear change nothing', () => {
    const board = boardOfFile();
    const change = changeOf(board);
    const stopped = ARTIFACT_SESSION_CONTROLS['artifact-session-turn-stop']({ kind: 'artifact-session-turn-stop', ticketReference: '001', fileName }, change);
    const cleared = ARTIFACT_SESSION_CONTROLS['artifact-session-clear']({ kind: 'artifact-session-clear', ticketReference: '001', fileName }, change);
    expect(stopped).toEqual({ changed: false, jobId: null });
    expect(cleared).toEqual({ changed: false, jobId: null, logged: [] });
  });
});
