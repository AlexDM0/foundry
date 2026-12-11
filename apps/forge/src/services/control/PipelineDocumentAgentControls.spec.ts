/**
 * The pipeline agent beside a board document of the edit draft: User starts it beside a document the board can change, never beside forge's
 * default or beside an open setup; under "Ask first" its write waits as one proposed edit for User's apply or discard, and under
 * "Auto-apply" it lands at once; a chat turn reaches its job.
 */
import { describe, expect, test } from 'bun:test';

import type { LogRecord }                                       from '../../domain/tracker-model/@types/LogRecord.ts';
import type { MainConstitutionReading }                         from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                           from '../../domain/tracker-model/Board.ts';
import type { ControlCommand }                                  from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                  from '../../shared/@types/ControlContext.ts';
import { OperationRefusal }                                     from '../../shared/OperationRefusal.ts';
import { boardWithAppliedVersions }                             from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf }              from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { EXAMPLE_PIPELINE_AGENT }                               from '../../testing/ExamplePipelineAgent.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import { ControlService }                                       from './ControlService.ts';

const CHANGED_AT = '2026-12-05T10:00:00+01:00';

const MAIN_CONSTITUTION_TEXT = '# Example Agency\n\n- Keep the basket page fast.\n';

const PROPOSED_TEXT = `${MAIN_CONSTITUTION_TEXT}- Name things in full.\n`;

/** Main holds the constitution and no step's copy. */
const MAIN_LINE_CONTEXT: ControlContext = Object.freeze({
  ...ECHOED_CONTROL_CONTEXT,
  mainBoardDocumentOf: (_rootDirectory: string, documentPath: string): MainConstitutionReading => (documentPath === 'forge/constitution.md'
    ? { verdict: 'read', constitution: { path: documentPath, markdown: MAIN_CONSTITUTION_TEXT, blob: 'e'.repeat(40) } }
    : { verdict: 'absent' }),
});

function changeOf(board: Board): BoardTransaction {
  return {
    board,
    workspace:                      workspacePathsFor('/example-agency/storefront'),
    at:                             CHANGED_AT,
    records:                        createFixtureRecordAllocation(board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline:             null,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

function applied(board: Board, command: ControlCommand): unknown {
  return ControlService.apply(command, changeOf(board), MAIN_LINE_CONTEXT).result;
}

/** A board with one applied version whose agent `J1` works beside the constitution, writing as `writes` says. */
function boardWithAnAgentBesideTheConstitution(writes: 'ask-first' | 'auto-apply'): Board {
  const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
  applied(board, { kind: 'pipeline-document-agent-start', document: { kind: 'constitution' }, writes });
  return board;
}

function operationRefusalDetailOf(attempt: () => unknown): unknown {
  try {
    attempt();
  } catch (error) {
    if (error instanceof OperationRefusal) return error.detail;
    throw error;
  }
  throw new Error('the command was not refused');
}

function agentWrite(text: string): ControlCommand {
  return {
    kind: 'pipeline-board-document-write', jobId: 'J1', document: { kind: 'constitution' }, markdown: text
  };
}

describe('a start', () => {
  test('launches a pipeline agent that serves no setup and keeps it on the edit draft, which it changes nothing of', () => {
    const board = boardWithAnAgentBesideTheConstitution('ask-first');

    expect(board.jobs().map((job) => [job.id, job.kind, job.state])).toEqual([['J1', 'pipeline-agent', 'launching']]);
    expect(board.pipelineDraft()).toMatchObject({
      purpose:       'edit',
      revision:      0,
      changes:       [],
      documentAgent: {
        jobId: 'J1', document: { kind: 'constitution' }, writes: 'ask-first', proposedEdit: null
      },
    });
    expect(board.pipelineSetup()).toBeNull();
  });

  test('is refused beside forge\'s default, beside an open setup, while an agent works beside a document, and with a misshapen writes', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    const besideTheDefault: ControlCommand = { kind: 'pipeline-document-agent-start', document: { kind: 'instructions-copy', agentStep: 'builder' }, writes: 'ask-first' };
    expect(refusalDetailOf(() => applied(board, besideTheDefault))).toEqual({ reason: 'instructions-of-forge-default', agentStep: 'builder' });
    const misshapen = { kind: 'pipeline-document-agent-start', document: { kind: 'constitution' }, writes: 'sometimes' } as unknown as ControlCommand;
    expect(operationRefusalDetailOf(() => applied(board, misshapen))).toEqual({ kind: 'malformed-setup-command', commandKind: 'pipeline-document-agent-start', field: 'writes' });

    const running = boardWithAnAgentBesideTheConstitution('auto-apply');
    expect(refusalDetailOf(() => applied(running, { kind: 'pipeline-document-agent-start', document: { kind: 'constitution' }, writes: 'ask-first' })))
      .toEqual({ reason: 'pipeline-agent-already-beside-a-document', jobId: 'J1', document: { kind: 'constitution' } });

    const inSetup = boardWithAppliedVersions([pipelineVersionFixture()]).board;
    applied(inSetup, {
      kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'subscription' }, replacesUnreadablePipeline: false
    });
    expect(refusalDetailOf(() => applied(inSetup, { kind: 'pipeline-document-agent-start', document: { kind: 'constitution' }, writes: 'ask-first' })))
      .toEqual({ reason: 'setup-in-progress', setupId: 'S1' });
  });
});

describe('the agent\'s writes', () => {
  test('under "Ask first" wait as one proposed edit of its document, which User\'s apply saves as the agent\'s change', () => {
    const board = boardWithAnAgentBesideTheConstitution('ask-first');

    applied(board, agentWrite('# A first try\n'));
    applied(board, agentWrite(PROPOSED_TEXT));
    expect(board.pipelineDraft()).toMatchObject({ revision: 0, boardDocumentChanges: [], documentAgent: { proposedEdit: { markdown: PROPOSED_TEXT, at: CHANGED_AT } } });

    applied(board, { kind: 'pipeline-document-agent-proposal', move: 'apply' });
    expect(board.pipelineDraft()).toMatchObject({
      revision:             1,
      boardDocumentChanges: [{ document: { kind: 'constitution' }, change: { kind: 'write', markdown: PROPOSED_TEXT } }],
      changes:              [{ by: 'pipeline-agent', editKinds: ['write-board-document'] }],
      documentAgent:        { proposedEdit: null },
    });
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-document-agent-proposal', move: 'apply' }))).toEqual({ reason: 'no-proposed-document-edit', jobId: 'J1' });
  });

  test('each held write is logged with the job and the document, and a write that lands at once logs none', () => {
    const board = boardWithAnAgentBesideTheConstitution('ask-first');

    applied(board, agentWrite('# A first try\n'));
    const answered = applied(board, agentWrite(PROPOSED_TEXT)) as { logged: readonly LogRecord[] };

    expect(answered.logged.map((record) => record.kind)).toEqual(['pipeline-document-edit-held']);
    const heldRecords = board.logRecordsSoFar().filter((record) => record.kind === 'pipeline-document-edit-held');
    expect(heldRecords).toEqual([0, 1].map(() => ({
      at: CHANGED_AT, kind: 'pipeline-document-edit-held', jobId: 'J1', fields: { document: 'constitution' }
    })));
    const autoApplied = boardWithAnAgentBesideTheConstitution('auto-apply');
    applied(autoApplied, agentWrite(PROPOSED_TEXT));
    expect(autoApplied.logRecordsSoFar().some((record) => record.kind === 'pipeline-document-edit-held')).toBe(false);
  });

  test('a discard drops the proposed edit, changes nothing in the draft, and is logged with the job and the document', () => {
    const board = boardWithAnAgentBesideTheConstitution('ask-first');
    applied(board, agentWrite(PROPOSED_TEXT));

    const discarded = applied(board, { kind: 'pipeline-document-agent-proposal', move: 'discard' }) as { logged: readonly LogRecord[] };

    expect(board.pipelineDraft()).toMatchObject({ revision: 0, boardDocumentChanges: [], documentAgent: { proposedEdit: null } });
    expect(discarded.logged).toEqual([{
      at: CHANGED_AT, kind: 'pipeline-document-edit-discarded', jobId: 'J1', fields: { document: 'constitution' }
    }]);
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-document-agent-proposal', move: 'discard' }))).toEqual({ reason: 'no-proposed-document-edit', jobId: 'J1' });
  });

  test('under "Auto-apply" land in the draft at once, and a switch to "Ask first" holds the next one', () => {
    const board = boardWithAnAgentBesideTheConstitution('auto-apply');

    applied(board, agentWrite(PROPOSED_TEXT));
    expect(board.pipelineDraft()).toMatchObject({ revision: 1, documentAgent: { proposedEdit: null } });

    applied(board, { kind: 'pipeline-document-agent-writes', writes: 'ask-first' });
    applied(board, agentWrite(MAIN_CONSTITUTION_TEXT));
    expect(board.pipelineDraft()).toMatchObject({ revision: 1, documentAgent: { writes: 'ask-first', proposedEdit: { markdown: MAIN_CONSTITUTION_TEXT } } });
  });
});

describe('a chat turn', () => {
  test('reaches the agent beside the document, and with none it is refused', () => {
    const board = boardWithAnAgentBesideTheConstitution('ask-first');
    applied(board, { kind: 'pipeline-document-agent-message', text: 'Keep the rules short.' });
    expect(board.logRecordsSoFar().filter((record) => record.kind === 'job-messaged').map((record) => record.jobId)).toEqual(['J1']);

    const { board: withoutAnAgent } = boardWithAppliedVersions([pipelineVersionFixture()]);
    expect(refusalDetailOf(() => applied(withoutAnAgent, { kind: 'pipeline-document-agent-message', text: 'Hello.' })))
      .toEqual({ reason: 'no-pipeline-agent-beside-a-document' });
  });
});
