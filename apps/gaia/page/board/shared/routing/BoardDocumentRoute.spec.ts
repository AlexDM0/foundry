/**
 * The routes between the pipeline and a board document's editor: every document, mode and origin goes to a route and back unchanged; an
 * item of a ticket's file, or one cut short, names no board document; the pipeline is reached back with its panel or the dialog it left.
 */
import { describe, expect, test } from 'bun:test';

import { BoardDocumentRoute, type BoardDocumentRouteTarget } from './BoardDocumentRoute.ts';

const TARGETS: readonly BoardDocumentRouteTarget[] = [
  {
    document: { kind: 'constitution' }, mode: 'edit', origin: { kind: 'board-artifacts' }, comparesTheDefaults: false, earlierCommit: null,
  },
  {
    document: { kind: 'instructions-copy', agentStep: 're-review' }, mode: 'edit', origin: { kind: 'step', stepKey: 're-review' }, comparesTheDefaults: false, earlierCommit: null,
  },
  {
    document: { kind: 'forge-default', agentStep: 'builder' }, mode: 'edit', origin: { kind: 'step', stepKey: 'builder' }, comparesTheDefaults: true, earlierCommit: null,
  },
  {
    document: { kind: 'hook-instructions', hookId: 'hook-12' }, mode: 'view', origin: { kind: 'hook', hookId: 'hook-12' }, comparesTheDefaults: false, earlierCommit: '1a2b3c4d',
  },
];

describe('the editor\'s route', () => {
  test('names every document, mode and origin, and reads back as it was written', () => {
    expect(BoardDocumentRoute.editorRouteOf(TARGETS[1] as BoardDocumentRouteTarget)).toEqual({ tab: 'documents', item: 'board/edit/step/re-review/copy/re-review' });
    for (const target of TARGETS) expect(BoardDocumentRoute.editorTargetOf(BoardDocumentRoute.editorRouteOf(target))).toEqual(target);
  });

  test('names no board document for a ticket\'s file, an unknown step or hook, or segments left over', () => {
    for (const item of ['ticket/011/spec', 'board/edit/board-artifacts/copy/deployer', 'board/edit/hook/hook-x/constitution', 'board/edit/board-artifacts/constitution/more']) {
      expect([item, BoardDocumentRoute.editorTargetOf({ tab: 'documents', item })]).toEqual([item, null]);
    }
    expect(BoardDocumentRoute.editorTargetOf({ tab: 'pipeline', item: 'board/edit/board-artifacts/constitution' })).toBeNull();
  });
});

describe('the pipeline reached back', () => {
  test('edit mode with the panel or the dialog it left, and view mode with the panel open', () => {
    expect(BoardDocumentRoute.pipelineReturnRouteOf('edit', { kind: 'step', stepKey: 'plan' })).toEqual({ tab: 'pipeline', item: 'edit/step/plan' });
    expect(BoardDocumentRoute.pipelineReturnRouteOf('edit', null)).toEqual({ tab: 'pipeline', item: 'edit' });
    expect(BoardDocumentRoute.pipelineReturnRouteOf('view', { kind: 'step', stepKey: 'plan' })).toEqual({ tab: 'pipeline', item: 'board-artifacts' });
    expect(BoardDocumentRoute.pipelineReturnOf('edit/step/plan')).toEqual({ boardArtifactsPanelIsOpen: false, dialog: { kind: 'step', stepKey: 'plan' } });
    expect(BoardDocumentRoute.pipelineReturnOf('edit/board-artifacts')).toEqual({ boardArtifactsPanelIsOpen: true, dialog: null });
    expect(BoardDocumentRoute.pipelineReturnOf('board-artifacts')).toEqual({ boardArtifactsPanelIsOpen: true, dialog: null });
    expect(BoardDocumentRoute.pipelineReturnOf('edit')).toEqual({ boardArtifactsPanelIsOpen: false, dialog: null });
    expect([null, 'version/2', 'edit/step/deploy'].map(BoardDocumentRoute.pipelineReturnOf)).toEqual([null, null, null]);
  });
});
