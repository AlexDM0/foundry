/** A change of the one draft names its rows as the pipeline names them, a board document by its own name, and a row gone by its id. */
import { describe, expect, test }                from 'bun:test';
import type { BoardPipelineDraftChangeDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { exampleRecordDefinition }               from '../../../testing/PipelineFixture.ts';
import { ChangeListModel }                       from './ChangeListModel.ts';

describe('a change of the one draft', () => {
  const definition = exampleRecordDefinition();

  function changeNaming(rows: BoardPipelineDraftChangeDocument['rows']): BoardPipelineDraftChangeDocument {
    return {
      changeNumber: 1, by: 'pipeline-agent', through: 'api', editKinds: ['write-board-document'], rows, at: '2026-11-12T09:31:00+00:00',
    };
  }

  test('names a board document\'s row as the Board artifacts panel does: the constitution, a step\'s copy and a hook\'s own instructions', () => {
    const change = changeNaming([
      { kind: 'artifact', artifact: { kind: 'constitution' } },
      { kind: 'artifact', artifact: { kind: 'instructions-copy', agentStep: 'builder' } },
      { kind: 'artifact', artifact: { kind: 'hook-instructions', hookId: 'hook-2' } },
    ]);
    expect(ChangeListModel.draftChangeRowNamesOf(change, definition)).toEqual(['Constitution', 'Builder instructions', 'Architecture check instructions']);
  });

  test('names a row of the definition as the pipeline does, and one it no longer holds by its id', () => {
    const change = changeNaming([
      { kind: 'step', stepKey: 'build-gates' },
      { kind: 'hook', hookId: 'hook-2' },
      { kind: 'gate', gateId: 'gate-4' },
      { kind: 'prepare-step', prepareStepId: 'prepare-1' },
      { kind: 'phase', phase: 'review' },
      { kind: 'hook', hookId: 'hook-99' },
      { kind: 'artifact', artifact: { kind: 'hook-instructions', hookId: 'hook-99' } },
    ]);
    expect(ChangeListModel.draftChangeRowNamesOf(change, definition)).toEqual([
      'Build gates', 'Architecture check', 'e2e', 'install', 'Review', 'hook-99', 'hook-99 instructions',
    ]);
  });
});
