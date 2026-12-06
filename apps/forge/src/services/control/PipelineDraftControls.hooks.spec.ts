/**
 * Hooks through the draft's commands: an added hook is one change at its row, "Update pipeline" refuses an agent hook whose instructions
 * are not on the main line and a hook that reads what nothing before it delivers, and a removed hook leaves its instructions, so a rollback
 * to a version that held it brings it back whole under the same id, which names the same document.
 */
import { describe, expect, test } from 'bun:test';

import type { HookFields }                                      from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { MainConstitutionReading }                         from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                           from '../../domain/tracker-model/Board.ts';
import { PipelineDefinitionUtil }                               from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { ControlCommand }                                  from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                  from '../../shared/@types/ControlContext.ts';
import { hookInstructionsPathOf }                               from '../../shared/constants/BoardDocuments.ts';
import { boardWithAppliedVersions }                             from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf }              from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import { ControlService }                                       from './ControlService.ts';

const CHANGED_AT = '2026-12-04T10:00:00+01:00';

const ARCHITECTURE_CHECK = PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check');

const ADD_ARCHITECTURE_CHECK: ControlCommand = { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK }], };

const INSTRUCTIONS_READ: MainConstitutionReading = { verdict: 'read', constitution: { path: 'forge/agents/hook-1.md', markdown: '# Check\n', blob: 'example-blob' } };

function contextWithDocuments(readingOf: (documentPath: string) => MainConstitutionReading): ControlContext {
  return Object.freeze({ ...ECHOED_CONTROL_CONTEXT, mainBoardDocumentOf: (_rootDirectory: string, documentPath: string) => readingOf(documentPath) });
}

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

function applied(board: Board, command: ControlCommand, context: ControlContext = ECHOED_CONTROL_CONTEXT): unknown {
  return ControlService.apply(command, changeOf(board), context).result;
}

describe('a hook in the draft', () => {
  test('is added under the next hook id, as one change at its row', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(board, ADD_ARCHITECTURE_CHECK);

    expect(board.pipelineDraft()?.definition.hookPoints['after-the-build']).toEqual([{ hookId: 'hook-1', ...ARCHITECTURE_CHECK }]);
    expect(board.pipelineDraft()?.changes).toMatchObject([{ editKinds: ['add-hook'], rows: [{ kind: 'hook', hookId: 'hook-1' }] }]);
  });
});

describe('"Update pipeline" with an agent hook', () => {
  test('refuses it while its instructions are not on the main line, at the hook\'s row', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(board, ADD_ARCHITECTURE_CHECK);

    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-update' }, contextWithDocuments(() => ({ verdict: 'absent' }))))).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code: 'has-no-instructions', field: 'definition.hookPoints.after-the-build[0]', hookName: 'Architecture check', documentPath: 'forge/agents/hook-1.md'
      },
    });
    expect(board.pipelineRecordWrites().appliedVersion).toBeNull();
  });

  test('applies it once its instructions are on the main line, named by its id', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(board, ADD_ARCHITECTURE_CHECK);
    const asked: string[] = [];

    applied(board, { kind: 'pipeline-update' }, contextWithDocuments((documentPath) => {
      asked.push(documentPath);
      return INSTRUCTIONS_READ;
    }));

    expect(asked).toEqual([hookInstructionsPathOf('hook-1')]);
    expect(board.pipelineRecordWrites().appliedVersion?.definition.hookPoints['after-the-build']).toHaveLength(1);
  });

  test('refuses a hook that reads what nothing before it delivers, at the reader\'s row', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    const readsTheChangelog = { ...ARCHITECTURE_CHECK, context: [{ kind: 'delivered-file' as const, fileName: 'changelog-note.md' }] } as HookFields;
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: readsTheChangelog }] });

    const refusal = refusalDetailOf(() => applied(board, { kind: 'pipeline-update' }, contextWithDocuments(() => INSTRUCTIONS_READ)));
    const problem = { code: 'reads-what-nothing-earlier-delivers', field: 'definition.hookPoints.after-the-build[0].context[0]' };
    expect(refusal).toMatchObject({ reason: 'pipeline-draft-refused', problem });
  });
});

describe('a removed hook', () => {
  test('leaves its instructions, so a rollback brings it back under the same id, which names the same document', () => {
    const withTheHook = pipelineVersionFixture({ identifiersIssued: { hooks: 1, gates: 2, prepareSteps: 1 } });
    withTheHook.definition.hookPoints['after-the-build'] = [{ hookId: 'hook-1', ...ARCHITECTURE_CHECK }];
    const { board } = boardWithAppliedVersions([withTheHook]);
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'remove-hook', hookId: 'hook-1' }] });
    expect(board.pipelineDraft()?.changes).toMatchObject([{ editKinds: ['remove-hook'], rows: [{ kind: 'hook', hookId: 'hook-1' }] }]);
    const withoutTheHook = pipelineVersionFixture({ versionNumber: 2, identifiersIssued: { hooks: 1, gates: 2, prepareSteps: 1 } });
    const later = boardWithAppliedVersions([withTheHook, withoutTheHook]);

    applied(later.board, { kind: 'pipeline-rollback', versionNumber: 1, discardsDraft: false });

    const restored = later.board.pipelineRecordWrites().appliedVersion;
    expect(restored).toMatchObject({ versionNumber: 3, rolledBackTo: 1, identifiersIssued: { hooks: 1 } });
    expect(restored?.definition.hookPoints['after-the-build']).toEqual([{ hookId: 'hook-1', ...ARCHITECTURE_CHECK }]);
    expect(hookInstructionsPathOf('hook-1')).toBe('forge/agents/hook-1.md');
  });
});
