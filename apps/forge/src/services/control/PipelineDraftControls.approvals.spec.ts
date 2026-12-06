/**
 * Approvals through the draft's commands: a saved approval's lists are one change at its row and are applied by "Update pipeline", which
 * refuses an approval that names a file nothing before it delivers; a dialog's check refuses an approval with nothing to sign off; and a
 * hook done by User, which has no instructions, is applied with no document asked for.
 */
import { describe, expect, test } from 'bun:test';

import type { Board }                                           from '../../domain/tracker-model/Board.ts';
import { PipelineDefinitionUtil }                               from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { ControlCommand }                                  from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                  from '../../shared/@types/ControlContext.ts';
import { boardWithAppliedVersions }                             from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf }              from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import { ControlService }                                       from './ControlService.ts';

const CHANGED_AT = '2026-12-05T10:00:00+01:00';

const TICKET = { kind: 'delivered-file', fileName: 'ticket.md' } as const;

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

function contextAskedForNoDocument(asked: string[]): ControlContext {
  return Object.freeze({
    ...ECHOED_CONTROL_CONTEXT,
    mainBoardDocumentOf: (_rootDirectory: string, documentPath: string) => {
      asked.push(documentPath);
      return { verdict: 'absent' } as const;
    },
  });
}

describe('an approval in the draft', () => {
  test('a saved approval\'s lists are one change at its row, applied by "Update pipeline"', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(board, {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'save-approval-step', stepKey: 'approve-the-ticket', name: 'Approve the ticket', alsoSee: [{ kind: 'constitution' }]
      }],
    });
    expect(board.pipelineDraft()?.changes).toMatchObject([{ editKinds: ['save-approval-step'], rows: [{ kind: 'step', stepKey: 'approve-the-ticket' }] }]);

    applied(board, { kind: 'pipeline-update' });

    expect(board.pipelineRecordWrites().appliedVersion?.definition.ticketPhase.ticketApproval).toMatchObject({ mustSignOff: [TICKET], alsoSee: [{ kind: 'constitution' }] });
  });

  test('a dialog\'s check refuses an approval with nothing to sign off', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    const nothingToSignOff: ControlCommand = {
      kind:     'pipeline-edit-check',
      revision: 0,
      edits:    [{
        kind: 'save-approval-step', stepKey: 'approve-the-ticket', name: 'Approve the ticket', mustSignOff: []
      }],
    };
    const problem = { code: 'nothing-to-sign-off' as const, field: 'definition.ticketPhase.ticketApproval.mustSignOff' };
    expect(refusalDetailOf(() => applied(board, nothingToSignOff))).toEqual({ reason: 'pipeline-draft-refused', problem });
  });

  test('"Update pipeline" refuses an approval that names a file nothing before it delivers, at the approval\'s entry', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    applied(board, {
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind: 'save-approval-step', stepKey: 'approve-the-ticket', name: 'Approve the ticket', alsoSee: [{ kind: 'delivered-file', fileName: 'notes.md' }]
      }],
    });

    const problem = { code: 'reads-what-nothing-earlier-delivers', field: 'definition.ticketPhase.ticketApproval.alsoSee[0]', readerName: 'Approve the ticket' };
    expect(refusalDetailOf(() => applied(board, { kind: 'pipeline-update' }))).toMatchObject({ reason: 'pipeline-draft-refused', problem });
    expect(board.pipelineRecordWrites().appliedVersion).toBeNull();
  });
});

describe('a hook done by User in the draft', () => {
  test('is applied with no instructions asked for, as a person does its work', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    const checkTheBuild = { ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Check the build'), mustSignOff: [{ kind: 'the-code' as const }] };
    applied(board, { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: checkTheBuild }] });
    const asked: string[] = [];

    applied(board, { kind: 'pipeline-update' }, contextAskedForNoDocument(asked));

    expect(asked).toEqual([]);
    expect(board.pipelineRecordWrites().appliedVersion?.definition.hookPoints['after-the-build']).toEqual([{ hookId: 'hook-1', ...checkTheBuild }]);
  });
});
