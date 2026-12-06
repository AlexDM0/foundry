/**
 * Board documents through the draft's commands. What matters: a first save is the one change, whoever saves it; the main line's text leaves the
 * draft; forge's default is read only; a hook's instructions in the draft satisfy "Update pipeline", which waits for their commit; a rollback and
 * the `gate` verbs leave the documents, and a `gate` verb meets every check of "Update pipeline", but only an edit's during a setup.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardDocument }                                    from '../../domain/tracker-model/@types/Pipeline.ts';
import type { MainConstitutionReading }                          from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                            from '../../domain/tracker-model/Board.ts';
import { PipelineDefinitionUtil }                                from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { ControlCommand }                                   from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                   from '../../shared/@types/ControlContext.ts';
import { OperationRefusal }                                      from '../../shared/OperationRefusal.ts';
import { boardWithAppliedVersions }                              from '../../testing/AppliedPipelineBoard.ts';
import { boardFixture, pipelineVersionFixture, refusalDetailOf } from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                                from '../../testing/EchoedControlContext.ts';
import { EXAMPLE_PIPELINE_AGENT }                                from '../../testing/ExamplePipelineAgent.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS }  from '../../testing/FixtureRecordAllocation.ts';
import type { BoardTransaction }                                 from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                     from '../tracker/Workspace.ts';
import { ControlService }                                        from './ControlService.ts';

const CHANGED_AT = '2026-12-05T10:00:00+01:00';

const CONSTITUTION: BoardDocument = { kind: 'constitution' };

const MAIN_CONSTITUTION_TEXT = '# Example Agency\n\n- Keep the basket page fast.\n';

const MAIN_CONSTITUTION_BLOB = 'e'.repeat(40);

const EDITED_CONSTITUTION_TEXT = `${MAIN_CONSTITUTION_TEXT}- Name things in full.\n`;

const ARCHITECTURE_CHECK = PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check');

/** Main holds the constitution, and no hook's instructions. */
const MAIN_LINE_CONTEXT: ControlContext = Object.freeze({
  ...ECHOED_CONTROL_CONTEXT,
  mainBoardDocumentOf: (_rootDirectory: string, documentPath: string): MainConstitutionReading => (documentPath === 'forge/constitution.md'
    ? { verdict: 'read', constitution: { path: documentPath, markdown: MAIN_CONSTITUTION_TEXT, blob: MAIN_CONSTITUTION_BLOB } }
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

function applied(board: Board, command: ControlCommand, context: ControlContext = MAIN_LINE_CONTEXT): unknown {
  return ControlService.apply(command, changeOf(board), context).result;
}

function written(document: BoardDocument, markdown: string, revision: number): ControlCommand {
  return { kind: 'pipeline-edit', revision, edits: [{ kind: 'write-board-document', document, markdown }] };
}

/** A version whose agent hook `hook-1` runs after the build, its instructions on the main line. */
function versionWithAnAgentHook(): ReturnType<typeof pipelineVersionFixture> {
  const version = pipelineVersionFixture({ identifiersIssued: { hooks: 1, gates: 2, prepareSteps: 1 } });
  version.definition.hookPoints['after-the-build'] = [{ hookId: 'hook-1', ...ARCHITECTURE_CHECK }];
  return version;
}

function freshBoard(): Board {
  return boardWithAppliedVersions([pipelineVersionFixture()]).board;
}

/** A setup `S1` with its pipeline agent `J1` running, walked to the Pipeline step, on a board with no version. */
function boardInASetup(): Board {
  const { board } = boardFixture();
  applied(board, {
    kind: 'pipeline-setup-start', agent: EXAMPLE_PIPELINE_AGENT, billing: { mode: 'subscription' }, replacesUnreadablePipeline: false
  });
  board.moveJob('J1', 'running', CHANGED_AT);
  for (const step of ['research', 'constitution'] as const) {
    board.suggestSetupStepReady('S1', step, CHANGED_AT);
    applied(board, {
      kind: 'pipeline-setup-step', setupId: 'S1', step, move: 'continue'
    });
  }
  return board;
}

describe('a write of a board document', () => {
  test('changes the draft once at its first save, a write-board-document at the document\'s row, keeping the main line\'s blob, and a later save counts no change', () => {
    const board = freshBoard();
    applied(board, written(CONSTITUTION, EDITED_CONSTITUTION_TEXT, 0));
    applied(board, written(CONSTITUTION, `${EDITED_CONSTITUTION_TEXT}- Test the checkout.\n`, 1));

    const draft = board.pipelineDraft();
    expect(draft?.changes).toMatchObject([{ by: 'user', editKinds: ['write-board-document'], rows: [{ kind: 'board-document', document: { kind: 'constitution' } }] }]);
    const change = { kind: 'write' as const, markdown: `${EDITED_CONSTITUTION_TEXT}- Test the checkout.\n` };
    expect(draft?.boardDocumentChanges).toEqual([{ document: CONSTITUTION, change, mainBlobWhenStarted: MAIN_CONSTITUTION_BLOB }]);
    expect(draft === null ? false : board.pipelineDraftDiffers(draft)).toBe(true);
  });

  test('by the pipeline agent and then by User is one change, whose author made the first save', () => {
    const board = freshBoard();
    const onMainLine = { markdown: MAIN_CONSTITUTION_TEXT, blob: MAIN_CONSTITUTION_BLOB };
    const edits = [{ kind: 'write-board-document' as const, document: CONSTITUTION, markdown: EDITED_CONSTITUTION_TEXT }];
    board.editPipelineDraft({
      by: 'pipeline-agent', through: 'api', revision: null, edits, boardDocumentsOnTheMainLine: [{ document: CONSTITUTION, onMainLine }]
    }, () => null, CHANGED_AT);
    applied(board, written(CONSTITUTION, `${EDITED_CONSTITUTION_TEXT}- Test the checkout.\n`, 1));

    expect(board.pipelineDraft()?.changes).toMatchObject([{ changeNumber: 1, by: 'pipeline-agent' }]);
  });

  test('of the main line\'s text takes the document out of the draft, which then has no change', () => {
    const board = freshBoard();
    applied(board, written(CONSTITUTION, EDITED_CONSTITUTION_TEXT, 0));
    applied(board, written(CONSTITUTION, MAIN_CONSTITUTION_TEXT, 1));

    expect(board.pipelineDraft()).toMatchObject({ boardDocumentChanges: [], changes: [] });
  });

  test('of forge\'s default is refused: its copy is made first', () => {
    const board = freshBoard();

    const writeOfTheDefault = written({ kind: 'instructions-copy', agentStep: 'plan' }, '# Plan\n', 0);
    expect(refusalDetailOf(() => applied(board, writeOfTheDefault))).toEqual({ reason: 'instructions-of-forge-default', agentStep: 'plan' });
  });

  test('of a hook\'s own instructions is refused for a hook the draft does not hold as an agent hook', () => {
    const board = freshBoard();

    const writeOfNoHook = written({ kind: 'hook-instructions', hookId: 'hook-4' }, '# Check\n', 0);
    expect(refusalDetailOf(() => applied(board, writeOfNoHook))).toEqual({ reason: 'board-document-of-no-agent-hook', hookId: 'hook-4' });
  });

  test('is refused where the main line cannot be read, as its change would have no base', () => {
    const board = freshBoard();
    const unreadable: ControlContext = Object.freeze({
      ...ECHOED_CONTROL_CONTEXT,
      mainBoardDocumentOf: (): MainConstitutionReading => ({ verdict: 'unreadable', problem: { code: 'main-line-unresolved', mainLine: 'main' } }),
    });

    const write = written(CONSTITUTION, EDITED_CONSTITUTION_TEXT, 0);
    expect(refusalDetailOf(() => applied(board, write, unreadable))).toEqual({ reason: 'board-document-unread-on-the-main-line', document: CONSTITUTION });
  });
});

describe('"Update pipeline" over board documents', () => {
  test('takes an agent hook\'s instructions written in the draft, and waits for the documents\' commit', () => {
    const board = freshBoard();
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK }] });
    applied(board, written({ kind: 'hook-instructions', hookId: 'hook-1' }, '# Architecture check\n', 1));

    applied(board, { kind: 'pipeline-update' });

    expect(board.pipelineRecordWrites().appliedVersion).toBeNull();
    expect(board.pipelineDraft()?.updateRequest).toEqual({
      through: 'command-line', state: 'waiting', reason: null, blockingFiles: [], gitFailure: null
    });
    expect(board.pipelineDraft()?.changes).toHaveLength(2);
  });

  test('freezes the draft while it waits: an edit, another update and a `gate` verb are refused, a discard drops it', () => {
    const board = freshBoard();
    applied(board, written(CONSTITUTION, EDITED_CONSTITUTION_TEXT, 0));
    applied(board, { kind: 'pipeline-update' });
    const waiting = { reason: 'pipeline-update-waiting' as const, state: 'waiting' as const };

    expect(refusalDetailOf(() => applied(board, written(CONSTITUTION, MAIN_CONSTITUTION_TEXT, 1)))).toEqual(waiting);
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-update' }))).toEqual(waiting);
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-gate-remove', name: 'Example lint' }))).toEqual(waiting);
    applied(board, { kind: 'pipeline-discard' });
    expect(board.pipelineDraft()).toBeNull();
  });

  test('of documents the main line holds already applies the version at once, with no commit', () => {
    const board = freshBoard();
    applied(board, written(CONSTITUTION, EDITED_CONSTITUTION_TEXT, 0));
    applied(board, { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'remove-gate', gateId: 'gate-1' }] });
    const pulled: ControlContext = Object.freeze({
      ...ECHOED_CONTROL_CONTEXT,
      mainBoardDocumentOf: (_rootDirectory: string, documentPath: string): MainConstitutionReading => (
        { verdict: 'read', constitution: { path: documentPath, markdown: EDITED_CONSTITUTION_TEXT, blob: 'f'.repeat(40) } }
      ),
    });

    applied(board, { kind: 'pipeline-update' }, pulled);

    expect(board.pipelineRecordWrites().appliedVersion).toMatchObject({ versionNumber: 2, boardDocumentsCommit: null });
    expect(board.pipelineDraft()).toBeNull();
  });
});

describe('a rollback', () => {
  test('drops a draft\'s documents with its changes once warned, and changes no document', () => {
    const later = boardWithAppliedVersions([pipelineVersionFixture(), pipelineVersionFixture({ versionNumber: 2 })]);
    applied(later.board, written(CONSTITUTION, EDITED_CONSTITUTION_TEXT, 0));

    applied(later.board, { kind: 'pipeline-rollback', versionNumber: 1, discardsDraft: true });

    expect(later.board.pipelineRecordWrites().appliedVersion).toMatchObject({ versionNumber: 3, rolledBackTo: 1, boardDocumentsCommit: null });
    expect(later.board.pipelineDraft()).toBeNull();
  });
});

describe('a `gate` verb', () => {
  test('refuses a draft that changes a board document, which only "Update pipeline" commits', () => {
    const board = freshBoard();
    applied(board, written(CONSTITUTION, EDITED_CONSTITUTION_TEXT, 0));

    const holding = { reason: 'pipeline-draft-holds-board-documents' as const, documentCount: 1 };
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-gate-remove', name: 'Example lint' }))).toEqual(holding);
  });

  test('over an agent hook whose instructions only the draft writes is refused for the draft\'s documents, not for missing instructions', () => {
    const board = freshBoard();
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK }] });
    applied(board, written({ kind: 'hook-instructions', hookId: 'hook-1' }, '# Architecture check\n', 1));

    const holding = { reason: 'pipeline-draft-holds-board-documents' as const, documentCount: 1 };
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-gate-remove', name: 'Example lint' }))).toEqual(holding);
  });

  test('refuses a draft that holds an agent hook with no instructions on the main line, at the hook\'s row', () => {
    const board = freshBoard();
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK }] });

    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-gate-remove', name: 'Example lint' }))).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code: 'has-no-instructions', field: 'definition.hookPoints.after-the-build[0]', hookName: 'Architecture check', documentPath: 'forge/agents/hook-1.md'
      },
    });
    expect(board.pipelineRecordWrites().appliedVersion).toBeNull();
  });

  test('refuses two rows whose Delivers could both deliver one name, as "Update pipeline" does', () => {
    const version = pipelineVersionFixture();
    version.definition.buildPhase.builder.delivers = [{ fileName: 'a-*.txt', expects: { kind: 'any-number', atMost: null } }];
    version.definition.reviewPhase.reviewer.delivers = [{ fileName: '*-b.txt', expects: { kind: 'any-number', atMost: null } }];
    const { board } = boardWithAppliedVersions([version]);

    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-gate-remove', name: 'Example lint' }))).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code:            'delivered-by-two-rows',
        field:           'definition.reviewPhase.reviewer.delivers[0]',
        fileName:        '*-b.txt',
        otherFileName:   'a-*.txt',
        otherRowName:    'Builder',
        exampleFileName: 'a-b.txt',
      },
    });
  });

  test('during a setup edits the setup\'s draft over an agent hook whose instructions only that draft writes, as Apply judges the update\'s checks', () => {
    const board = boardInASetup();
    const revisionOf = (): number => board.pipelineDraft()?.revision ?? 0;
    applied(board, { kind: 'pipeline-edit', revision: revisionOf(), edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK }] });
    applied(board, written({ kind: 'hook-instructions', hookId: 'hook-1' }, '# Architecture check\n', revisionOf()));

    applied(board, { kind: 'pipeline-gate-add', gate: { name: 'tests', run: 'bun test' } });

    expect(board.pipelineDraft()?.definition.gates.map((gate) => gate.name)).toContain('tests');
    expect(board.pipelineRecordWrites().appliedVersion).toBeNull();
  });
});

describe('`pipeline write`', () => {
  test('stamped with the pipeline agent\'s job joins the draft as the agent\'s own, and a later save by User counts no change', () => {
    const board = freshBoard();
    const agentJobId = board.startPipelineAgent(CHANGED_AT).job.id;

    applied(board, {
      kind: 'pipeline-board-document-write', jobId: agentJobId, document: CONSTITUTION, markdown: EDITED_CONSTITUTION_TEXT
    });
    applied(board, { kind: 'pipeline-board-document-write', document: CONSTITUTION, markdown: `${EDITED_CONSTITUTION_TEXT}- Test the checkout.\n` });

    expect(board.pipelineDraft()?.changes).toMatchObject([{ changeNumber: 1, by: 'pipeline-agent' }]);
  });

  test('stamped with a job that is no pipeline agent is refused at its job', () => {
    const board = freshBoard();

    let thrown: unknown = null;
    try {
      applied(board, {
        kind: 'pipeline-board-document-write', jobId: 'J99', document: CONSTITUTION, markdown: EDITED_CONSTITUTION_TEXT
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown instanceof OperationRefusal && thrown.detail).toEqual({ kind: 'malformed-setup-command', commandKind: 'pipeline-board-document-write', field: 'jobId' });
    expect(board.pipelineDraft()).toBeNull();
  });
});

describe('"Write" in "Add a hook", left for the editor', () => {
  const firstLeft = { kind: 'add-a-hook' as const, hookPoint: 'after-the-build' as const };
  const leaveAddAHook: ControlCommand = { kind: 'pipeline-dialog-leave', move: { kind: 'leave', dialog: firstLeft, unsavedEdit: { kind: 'add-hook' } } };

  test('reserves the next hook id, whose instructions are written and then taken by the hook added under it, counting no change itself', () => {
    const board = freshBoard();
    applied(board, leaveAddAHook);
    const reserved = { kind: 'add-a-hook' as const, hookPoint: 'after-the-build' as const, reservedHookId: 'hook-1' as const };
    expect(board.pipelineDraft()).toMatchObject({
      leftDialogs: [{ dialog: reserved }], changes: [], revision: 0, identifiersIssued: { hooks: 1 }
    });

    applied(board, written({ kind: 'hook-instructions', hookId: 'hook-1' }, '# Architecture check\n', 0));
    applied(board, {
      kind:     'pipeline-edit',
      revision: 1,
      edits:    [{
        kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK, reservedHookId: 'hook-1'
      }]
    });
    applied(board, { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: reserved } });

    const draft = board.pipelineDraft();
    expect(draft?.definition.hookPoints['after-the-build']).toEqual([{ hookId: 'hook-1', ...ARCHITECTURE_CHECK }]);
    expect(draft?.leftDialogs).toEqual([]);
    expect(draft?.boardDocumentChanges).toHaveLength(1);
  });

  test('cancelled, drops the instructions written for the hook it never added, and their change; the reserved id stays used', () => {
    const board = freshBoard();
    applied(board, leaveAddAHook);
    applied(board, written({ kind: 'hook-instructions', hookId: 'hook-1' }, '# Architecture check\n', 0));
    expect(board.pipelineDraft()?.changes).toHaveLength(1);

    applied(board, { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-1' } } });

    expect(board.pipelineDraft()).toMatchObject({
      leftDialogs: [], boardDocumentChanges: [], changes: [], identifiersIssued: { hooks: 1 }
    });
  });

  test('refuses a hook added under an id forge did not reserve', () => {
    const board = freshBoard();
    const addedUnderAnUnreservedId: ControlCommand = {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK, reservedHookId: 'hook-3'
      }],
    };

    expect(refusalDetailOf(() => applied(board, addedUnderAnUnreservedId))).toEqual({ reason: 'hook-identifier-not-reserved', hookId: 'hook-3' });
  });

  test('refuses a hook added under a removed hook\'s id, which forge issued once and never gives again', () => {
    const { board } = boardWithAppliedVersions([versionWithAnAgentHook()]);
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'remove-hook', hookId: 'hook-1' }] });
    const addedUnderTheRemovedId: ControlCommand = {
      kind:     'pipeline-edit',
      revision: 1,
      edits:    [{
        kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK, reservedHookId: 'hook-1'
      }],
    };

    expect(refusalDetailOf(() => applied(board, addedUnderTheRemovedId))).toEqual({ reason: 'hook-identifier-not-reserved', hookId: 'hook-1' });
  });

  test('left again naming an id forge did not reserve for it is refused', () => {
    const { board } = boardWithAppliedVersions([versionWithAnAgentHook()]);
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'remove-hook', hookId: 'hook-1' }] });
    const leftUnderTheRemovedId: ControlCommand = {
      kind: 'pipeline-dialog-leave',
      move: { kind: 'leave', dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-1' }, unsavedEdit: { kind: 'add-hook' } },
    };

    expect(refusalDetailOf(() => applied(board, leftUnderTheRemovedId))).toEqual({ reason: 'hook-identifier-not-reserved', hookId: 'hook-1' });
  });
});

describe('removing an agent hook', () => {
  test('leaves its instructions: the draft changes no board document, and the update applies with no commit', () => {
    const { board } = boardWithAppliedVersions([versionWithAnAgentHook()]);

    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'remove-hook', hookId: 'hook-1' }] });
    expect(board.pipelineDraft()?.boardDocumentChanges).toEqual([]);

    applied(board, { kind: 'pipeline-update' });
    expect(board.pipelineRecordWrites().appliedVersion).toMatchObject({ versionNumber: 2, boardDocumentsCommit: null });
  });
});
