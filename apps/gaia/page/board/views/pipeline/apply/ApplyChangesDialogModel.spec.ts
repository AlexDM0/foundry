/**
 * The model of Apply changes against the editing fixture: the counts, the version line, each row's place and kind, the in-flight words,
 * a command that never resumes the board, and an edited proto-track's changes in a level of their own with its own tickets in flight.
 */
import { describe, expect, test }                        from 'bun:test';
import type { BoardPipelineFlowDocument }                from '../../../../@types/board/BoardPipelineDocuments.ts';
import { PROTO_TRACK_FIXTURE_KEY, pipelineBoardStateOf } from '../../../testing/PipelineFixture.ts';
import { ApplyChangesDialogModel }                       from './ApplyChangesDialogModel.ts';

function editing() {
  const board = pipelineBoardStateOf('A6b');
  const flow = board.pipeline.flow ?? null;
  const setup = board.pipeline.setup ?? null;
  if (flow === null || setup === null) throw new Error('the fixture A6b has no flow or no setup');
  return { board, flow, setup };
}

describe('the title and the version line', () => {
  test('count the changes and name the applied revision and the next', () => {
    expect(ApplyChangesDialogModel.titleOf(4)).toBe('Apply 4 changes?');
    expect(ApplyChangesDialogModel.applyLabelOf(1)).toBe('Apply 1 change');
    expect(ApplyChangesDialogModel.appliedRevisionOf(editing().board.pipeline.applied)).toBe(2);
    expect(ApplyChangesDialogModel.versionLineOf(1)).toBe('Version 1 becomes version 2. Everything else stays as it is.');
  });

  test('a pipeline no Apply numbered becomes version 1', () => {
    expect(ApplyChangesDialogModel.appliedRevisionOf(pipelineBoardStateOf('A7-human-code-review-without-review').pipeline.applied)).toBeNull();
    expect(ApplyChangesDialogModel.versionLineOf(null)).toBe('The pipeline becomes version 1. Everything else stays as it is.');
  });
});

describe('the rows', () => {
  test('name where each change is and its kind', () => {
    const { flow } = editing();
    expect(ApplyChangesDialogModel.changeRowsOf(flow.changeList, flow)).toEqual([
      {
        field: 'role:reviewer', change: 'changed', title: 'Review', location: 'agent step · changed',
      },
      {
        field: 'gate:browser-tests', change: 'new', title: 'browser-tests', location: 'merge gate · new',
      },
      {
        field: 'gate:lint', change: 'removed', title: 'lint', location: 'build and review gate · removed',
      },
      {
        field: 'constitution', change: 'changed', title: 'Constitution', location: 'CONSTITUTION.md · committed to main on Apply',
      },
    ]);
  });

  test('a gate that no row holds is a plain gate, and three phases read as a list', () => {
    const { flow } = editing();
    const noRows: BoardPipelineFlowDocument = { ...flow, gateRows: { build: [], review: [], merge: [] } };
    expect(ApplyChangesDialogModel.changeRowsOf([{ field: 'gate:lint', changeKind: 'removed', editId: null }], noRows)[0]?.location)
      .toBe('gate · removed');
    const row = flow.gateRows.merge.find((candidate) => candidate.rowKind === 'gate');
    if (row === undefined) throw new Error('the fixture A6b has no merge gate row');
    const everyPhase: BoardPipelineFlowDocument = { ...flow, gateRows: { build: [row], review: [row], merge: [row] } };
    expect(ApplyChangesDialogModel.changeRowsOf([{ field: `gate:${row.name}`, changeKind: 'changed', editId: null }], everyPhase)[0]?.location)
      .toBe('build, review and merge gate · changed');
  });
});

describe('the in-flight words and the command', () => {
  test('the in-flight words follow the revision', () => {
    expect(ApplyChangesDialogModel.inFlightLeadOf(1)).toBe('1 ticket is in flight.');
    expect(ApplyChangesDialogModel.inFlightTextOf(1)).toBe('Each takes version 2 at its next gate run; a run already started finishes on version 1.');
  });

  test('the command never resumes the board', () => {
    expect(ApplyChangesDialogModel.applyCommandOf(editing().setup.record)).toEqual({
      boardCommandVersion: 3, kind: 'pipeline-apply', setupId: 'S2', draftRevision: 7, resumesBoard: false,
    });
  });
});

describe('an edited proto-track', () => {
  const board = pipelineBoardStateOf('proto-track-editing');
  const changeList = board.pipeline.flow?.changeList ?? [];
  const record = board.pipeline.setup?.record;
  if (record === undefined) throw new Error('the fixture proto-track-editing has no record');

  test('groups the changes by level in single mode, the track\'s in a level of its own', () => {
    expect(ApplyChangesDialogModel.levelGroupsOf(changeList, { record, pipeline: board.pipeline.applied })?.map((group) => group.level)).toEqual([
      { kind: 'track', key: PROTO_TRACK_FIXTURE_KEY },
    ]);
    expect(ApplyChangesDialogModel.levelGroupsOf([], { record, pipeline: board.pipeline.applied })).toBeNull();
  });

  test('names the track\'s own tickets in flight, which its new set regates', () => {
    const [track] = ApplyChangesDialogModel.trackInFlightOf(changeList, board.pipeline.applied);
    expect(track?.ticketIds).toEqual(['14']);
    expect(track === undefined ? null : ApplyChangesDialogModel.trackInFlightLeadOf(track)).toBe('On Example search track, 1 ticket is in flight.');
  });
});
