/**
 * Copies of a step agent's instructions through the draft's commands. What matters: "Copy and change" reads forge's installed default and
 * is one change; only the six step agents can be copied; a write of the copy keeps its origin; "Back to forge's default" drops a copy only
 * the draft made, and turns a copy on the main line into its removal; a copy, written or not, always waits for the documents' commit.
 */
import { describe, expect, test } from 'bun:test';

import type { CopyableAgentStep }                               from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DefaultInstructions }                             from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { MainConstitutionReading }                         from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                           from '../../domain/tracker-model/Board.ts';
import type { ControlCommand }                                  from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                  from '../../shared/@types/ControlContext.ts';
import { OperationRefusal }                                     from '../../shared/OperationRefusal.ts';
import { boardWithAppliedVersions }                             from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf }              from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import { ControlService }                                       from './ControlService.ts';

const CHANGED_AT = '2026-12-05T10:00:00+01:00';

const BUILDER_COPY = { kind: 'instructions-copy' as const, agentStep: 'builder' as const };

const BUILDER_DEFAULT: DefaultInstructions = { agentStep: 'builder', markdown: '# Builder\n\n- Compose before you add a part.\n', contentHash: 'c4d9'.repeat(16) };

const BOARD_BUILDER_TEXT = '# Builder of Example Agency\n';

const MAIN_COPY_BLOB = 'e'.repeat(40);

function contextWith(mainHoldsTheCopy: boolean, defaultIsInstalled = true): ControlContext {
  return Object.freeze({
    ...ECHOED_CONTROL_CONTEXT,
    mainBoardDocumentOf: (_rootDirectory: string, documentPath: string): MainConstitutionReading => (
      mainHoldsTheCopy && documentPath === 'forge/agents/builder.md'
        ? { verdict: 'read', constitution: { path: documentPath, markdown: BOARD_BUILDER_TEXT, blob: MAIN_COPY_BLOB } }
        : { verdict: 'absent' }
    ),
    defaultInstructionsOf: (_rootDirectory: string, agentStep: CopyableAgentStep) => (defaultIsInstalled && agentStep === 'builder' ? BUILDER_DEFAULT : null),
  });
}

const NO_COPY_ON_MAIN = contextWith(false);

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

function applied(board: Board, command: ControlCommand, context: ControlContext = NO_COPY_ON_MAIN): unknown {
  return ControlService.apply(command, changeOf(board), context).result;
}

function copied(revision: number): ControlCommand {
  return { kind: 'pipeline-edit', revision, edits: [{ kind: 'copy-instructions', agentStep: 'builder' }] };
}

function returned(revision: number): ControlCommand {
  return { kind: 'pipeline-edit', revision, edits: [{ kind: 'return-instructions-to-default', agentStep: 'builder' }] };
}

function freshBoard(): Board {
  return boardWithAppliedVersions([pipelineVersionFixture()]).board;
}

describe('"Copy and change"', () => {
  test('puts forge\'s installed default into the draft as the copy and its origin, and is one change of kind copy-instructions at the builder\'s row and the copy\'s', () => {
    const board = freshBoard();
    applied(board, copied(0));

    const draft = board.pipelineDraft();
    expect(draft?.boardDocumentChanges).toEqual([{
      document: BUILDER_COPY,
      change:   {
        kind: 'copy-from-default', markdown: BUILDER_DEFAULT.markdown, copiedFromDefaultMarkdown: BUILDER_DEFAULT.markdown, copiedFromDefaultHash: BUILDER_DEFAULT.contentHash
      },
      mainBlobWhenStarted: null,
    }]);
    expect(draft?.changes).toMatchObject([{
      changeNumber: 1,
      editKinds:    ['copy-instructions'],
      rows:         [{ kind: 'step', stepKey: 'builder' }, { kind: 'board-document', document: { kind: 'instructions-copy', agentStep: 'builder' } }],
    }]);
  });

  test('of the product owner is refused at the command, before the draft opens', () => {
    const board = freshBoard();

    let thrown: unknown = null;
    try {
      applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'copy-instructions', agentStep: 'product-owner' as CopyableAgentStep }] });
    } catch (error) {
      thrown = error;
    }

    expect(thrown instanceof OperationRefusal && thrown.detail).toEqual({ kind: 'malformed-setup-command', commandKind: 'pipeline-edit', field: 'edits[0].agentStep' });
    expect(board.pipelineDraft()).toBeNull();
  });

  test('of a default that is not installed is refused, as the copy would have no text and no origin', () => {
    const board = freshBoard();

    expect(refusalDetailOf(() => applied(board, copied(0), contextWith(false, false)))).toEqual({ reason: 'default-instructions-unread', agentStep: 'builder' });
  });

  test('of a step the main line holds a copy of already is refused', () => {
    const board = freshBoard();

    expect(refusalDetailOf(() => applied(board, copied(0), contextWith(true)))).toEqual({ reason: 'instructions-already-copied', agentStep: 'builder' });
  });

  test('then a write of the copy keeps its origin and counts no second change', () => {
    const board = freshBoard();
    applied(board, copied(0));
    applied(board, { kind: 'pipeline-edit', revision: 1, edits: [{ kind: 'write-board-document', document: BUILDER_COPY, markdown: BOARD_BUILDER_TEXT }] });

    const draft = board.pipelineDraft();
    expect(draft?.boardDocumentChanges[0]?.change).toEqual({
      kind: 'copy-from-default', markdown: BOARD_BUILDER_TEXT, copiedFromDefaultMarkdown: BUILDER_DEFAULT.markdown, copiedFromDefaultHash: BUILDER_DEFAULT.contentHash
    });
    expect(draft?.changes).toHaveLength(1);
  });

  test('then "Update pipeline" waits for the commit, also of a copy left as the default\'s text', () => {
    const board = freshBoard();
    applied(board, copied(0));

    applied(board, { kind: 'pipeline-update' });

    expect(board.pipelineRecordWrites().appliedVersion).toBeNull();
    expect(board.pipelineDraft()?.updateRequest).toMatchObject({ state: 'waiting' });
  });
});

describe('"Back to forge\'s default"', () => {
  test('of a copy only the draft made takes it out, and the draft is unchanged again', () => {
    const board = freshBoard();
    applied(board, copied(0));
    applied(board, returned(1));

    expect(board.pipelineDraft()).toMatchObject({ boardDocumentChanges: [], changes: [] });
  });

  test('of a copy on the main line is its removal, one change that "Update pipeline" waits to commit', () => {
    const board = freshBoard();
    const onMain = contextWith(true);
    applied(board, returned(0), onMain);

    expect(board.pipelineDraft()?.boardDocumentChanges).toEqual([{ document: BUILDER_COPY, change: { kind: 'remove' }, mainBlobWhenStarted: MAIN_COPY_BLOB }]);
    expect(board.pipelineDraft()?.changes).toHaveLength(1);
    applied(board, { kind: 'pipeline-update' }, onMain);
    expect(board.pipelineDraft()?.updateRequest).toMatchObject({ state: 'waiting' });
  });

  test('of a step on forge\'s default is refused', () => {
    const board = freshBoard();

    expect(refusalDetailOf(() => applied(board, returned(0)))).toEqual({ reason: 'instructions-of-forge-default', agentStep: 'builder' });
  });
});

describe('a write of a copy the main line holds', () => {
  test('is the board\'s: it is one change, keeping the main line\'s blob', () => {
    const board = freshBoard();
    const changedText = `${BOARD_BUILDER_TEXT}- More.\n`;
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'write-board-document', document: BUILDER_COPY, markdown: changedText }] }, contextWith(true));

    const change = { kind: 'write' as const, markdown: changedText };
    expect(board.pipelineDraft()?.boardDocumentChanges).toEqual([{ document: BUILDER_COPY, change, mainBlobWhenStarted: MAIN_COPY_BLOB }]);
  });
});
