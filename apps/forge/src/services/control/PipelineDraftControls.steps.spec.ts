/**
 * The steps' fields through the draft's commands: a saved dialog or switch is one change at its row, applied by "Update pipeline", which
 * refuses a step's Context entry nothing before it delivers at its row; a field of another step is refused; and an edit that takes away the
 * one deliverer of a file a hook reads, a move of that hook too, is refused in the draft at the hook's row.
 */
import { describe, expect, test } from 'bun:test';

import { PipelineDraftRefusalMappingUtil }                      from '../../adapters/board-document/utils/PipelineDraftRefusalMappingUtil.ts';
import type { AgentHook, PipelineDefinition }                   from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit }                                       from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { Board }                                           from '../../domain/tracker-model/Board.ts';
import type { BoardRefusalDetail }                              from '../../domain/tracker-model/BoardRefusal.ts';
import { PipelineDefinitionEditUtil }                           from '../../domain/tracker-model/utils/PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionUtil }                               from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { ControlCommand }                                  from '../../shared/@types/ControlCommand.ts';
import { boardWithAppliedVersions }                             from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf }              from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import { ControlService }                                       from './ControlService.ts';

const CHANGED_AT = '2026-12-05T10:00:00+01:00';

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
  return ControlService.apply(command, changeOf(board), ECHOED_CONTROL_CONTEXT).result;
}

function edited(board: Board, edits: DraftEdit[]): unknown {
  return applied(board, { kind: 'pipeline-edit', revision: board.pipelineDraft()?.revision ?? 0, edits });
}

const BUILD_NOTES = { fileName: 'build-notes.md', expects: { kind: 'exactly-one' as const } };

const ARCHITECTURE_CHECK: AgentHook = {
  hookId:  'hook-1',
  ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check'),
  context: [{ kind: 'delivered-file', fileName: 'build-notes.md' }],
};

/** A version whose builder delivers build notes that an agent hook after the build reads. */
function boardWithAHookReadingTheBuildNotes(): Board {
  const definition: PipelineDefinition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.buildPhase.builder.delivers = [BUILD_NOTES];
  definition.hookPoints['after-the-build'] = [ARCHITECTURE_CHECK];
  return boardWithAppliedVersions([pipelineVersionFixture({ definition, identifiersIssued: { hooks: 1, gates: 0, prepareSteps: 0 } })]).board;
}

/** Where a refusal falls, read against the definition the edits made, as the board's route serves it. */
function placeOf(board: Board, detail: BoardRefusalDetail, edits: readonly DraftEdit[]): unknown {
  const version = board.appliedPipelineVersion();
  if (version === null) throw new Error('the board has no version');
  return PipelineDraftRefusalMappingUtil.placeOf(detail, () => PipelineDefinitionEditUtil.uncheckedDefinitionAfterEdits(version.definition, version.identifiersIssued, edits));
}

describe('an agent step in the draft', () => {
  test('a saved dialog of its fields is one change at its row, applied by "Update pipeline"', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    edited(board, [{
      kind: 'save-agent-step', stepKey: 'reviewer', name: 'Reviewer', model: 'opus', effort: 'high', boundTurns: 90, readsTheCode: false, context: [{ kind: 'constitution' }],
    }]);
    expect(board.pipelineDraft()?.changes).toMatchObject([{ editKinds: ['save-agent-step'], rows: [{ kind: 'step', stepKey: 'reviewer' }] }]);
    edited(board, [{
      kind: 'save-agent-step', stepKey: 'plan', name: 'Plan', model: 'opus', effort: 'high', turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone'
    }]);

    applied(board, { kind: 'pipeline-update' });

    const definition = board.pipelineRecordWrites().appliedVersion?.definition;
    expect(definition?.reviewPhase.reviewer).toMatchObject({ boundTurns: 90, readsTheCode: false, context: [{ kind: 'constitution' }] });
    expect(definition?.ticketPhase.plan).toMatchObject({ turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone' });
  });

  test('a field another step holds is refused at the step, and a bound under one at the field', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    expect(refusalDetailOf(() => edited(board, [{
      kind: 'save-agent-step', stepKey: 'spec', name: 'Spec', model: 'opus', effort: 'low', boundTurns: 20
    }])))
      .toEqual({ reason: 'draft-edit-field-not-of-its-step', stepKey: 'spec', field: 'boundTurns' });
    expect(refusalDetailOf(() => edited(board, [{
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'opus', effort: 'low', boundTurns: 0
    }])))
      .toEqual({ reason: 'pipeline-draft-refused', problem: { code: 'under-one', field: 'definition.buildPhase.builder.boundTurns' } });
  });

  test('"Update pipeline" refuses a Context entry nothing before the step delivers, placed at the step\'s entry', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    const context = [...PipelineDefinitionUtil.defaultDefinitionOf().buildPhase.builder.context, { kind: 'delivered-file' as const, fileName: 'design.md' }];
    edited(board, [{
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'opus', effort: 'medium', context
    }]);

    const refused = refusalDetailOf(() => applied(board, { kind: 'pipeline-update' }));

    expect(refused).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code: 'reads-what-nothing-earlier-delivers', field: 'definition.buildPhase.builder.context[4]', readerName: 'Builder', fileName: 'design.md',
      },
    });
    const draft = board.pipelineDraft();
    expect(PipelineDraftRefusalMappingUtil.placeOf(refused, () => draft?.definition ?? null)).toEqual({ row: { kind: 'step', stepKey: 'builder' }, field: 'context[4]' });
  });
});

describe('a gate step in the draft', () => {
  test('its count, its switch and Airlock merge\'s "Run merge gates" are applied by "Update pipeline"', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    edited(board, [{
      kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: ['gate-1'], whenAGateFails: { kind: 'halts-for-you' }
    }]);
    edited(board, [{ kind: 'set-step-switch', stepKey: 'review-gates', enabled: false }]);
    edited(board, [{ kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false }]);
    expect(board.pipelineDraft()?.changes.map((change) => change.rows)).toEqual([
      [{ kind: 'step', stepKey: 'build-gates' }], [{ kind: 'step', stepKey: 'review-gates' }], [{ kind: 'step', stepKey: 'airlock-merge' }],
    ]);

    applied(board, { kind: 'pipeline-update' });

    const definition = board.pipelineRecordWrites().appliedVersion?.definition;
    expect(definition?.buildPhase.buildGates.whenAGateFails).toEqual({ kind: 'halts-for-you' });
    expect(definition?.reviewPhase.reviewGates.enabled).toBe(false);
    expect(definition?.mergePhase.airlockMerge.runMergeGates).toBe(false);
  });

  test('a count under one is refused at the field', () => {
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()]);
    const edits: DraftEdit[] = [{
      kind: 'save-gate-step', stepKey: 'review-gates', name: 'Review gates', placedGateIds: [], whenAGateFails: { kind: 'returns-the-work', atMostTimes: 0 }
    }];
    expect(refusalDetailOf(() => edited(board, edits)))
      .toEqual({ reason: 'pipeline-draft-refused', problem: { code: 'under-one', field: 'definition.reviewPhase.reviewGates.whenAGateFails.atMostTimes' } });
  });
});

describe('a hook that reads a file in the draft', () => {
  test('removing the one deliverer of a file a hook\'s Context names is refused in the draft, at the hook\'s row', () => {
    const board = boardWithAHookReadingTheBuildNotes();
    const edits: DraftEdit[] = [{
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'opus', effort: 'medium', delivers: []
    }];

    const refused = refusalDetailOf(() => edited(board, edits));

    expect(refused).toEqual({
      reason:  'pipeline-draft-refused',
      problem: {
        code: 'delivery-still-read', field: 'definition.hookPoints.after-the-build[0].context[0]', fileName: 'build-notes.md', readerName: 'Architecture check',
      },
    });
    expect(placeOf(board, refused, edits)).toEqual({ row: { kind: 'hook', hookId: 'hook-1' }, field: 'context[0]' });
    expect(board.pipelineDraft()).toBeNull();
  });

  test('a move of the hook before the file\'s deliverer is refused at the hook\'s row in its new place', () => {
    const board = boardWithAHookReadingTheBuildNotes();
    const edits: DraftEdit[] = [{ kind: 'move-hook', hookId: 'hook-1', toHookPoint: 'after-the-ticket' }];

    const refused = refusalDetailOf(() => edited(board, edits));

    expect(refused).toMatchObject({ reason: 'pipeline-draft-refused', problem: { code: 'delivery-still-read', field: 'definition.hookPoints.after-the-ticket[0].context[0]' } });
    expect(placeOf(board, refused, edits)).toEqual({ row: { kind: 'hook', hookId: 'hook-1' }, field: 'context[0]' });
  });
});
