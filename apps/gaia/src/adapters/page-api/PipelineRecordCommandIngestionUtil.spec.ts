/**
 * The page's commands of the pipeline's one draft, read in, against their own contract: each kind's example body fits its shape and each edit
 * kind refuses a field of the wrong type; a checked body maps key by key into Gaia's command, a hook's by its kind of work; an edit naming
 * a gate, prepare step or hook id the forge never issues maps to nothing.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardPipelineDraftEditDocument, BoardPipelineRecordCommandDocument } from '../../../page/@types/board/BoardPipelineRecordDocuments.ts';
import { DocumentShapeUtil }                                                       from '../../lib/json-value/DocumentShapeUtil.ts';
import { PAGE_CONTRACT_VERSIONS }                                                  from '../../shared/constants/PageContractVersions.ts';
import { PipelineRecordCommandIngestionUtil }                                      from './PipelineRecordCommandIngestionUtil.ts';
import { EXAMPLE_BOARD_COMMAND_DOCUMENTS, EXAMPLE_PIPELINE_DRAFT_EDITS }           from './testing/ExampleBoardCommandDocuments.ts';

const { shapes, commandIn } = PipelineRecordCommandIngestionUtil;

const RECORD_COMMAND_KINDS = ['pipeline-edit', 'pipeline-edit-check', 'pipeline-update', 'pipeline-discard', 'pipeline-rollback'] as const;

/** A value no field of an edit accepts: not text, not a whole number, not a boolean, list or object. */
const WRONG_TYPE_VALUE = -1;

function editCommandOf(edits: readonly unknown[]): Record<string, unknown> {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-edit', revision: 1, edits
  };
}

function editCommandDocumentOf(edits: readonly BoardPipelineDraftEditDocument[]): BoardPipelineRecordCommandDocument {
  return { kind: 'pipeline-edit', revision: 1, edits };
}

/** An edit whose ids the page's types forbid, as a body from the wire can still carry it. */
function wireEditOf(edit: Readonly<Record<string, unknown>>): BoardPipelineDraftEditDocument {
  return edit as unknown as BoardPipelineDraftEditDocument;
}

describe('shapes', () => {
  test('hold the example body of every kind', () => {
    for (const kind of RECORD_COMMAND_KINDS) {
      expect(DocumentShapeUtil.invalidKeysOf(EXAMPLE_BOARD_COMMAND_DOCUMENTS[kind], shapes[kind])).toEqual([]);
    }
  });

  test('refuse each field of each edit kind when it holds a value of the wrong type', () => {
    for (const edit of EXAMPLE_PIPELINE_DRAFT_EDITS) {
      for (const field of Object.keys(edit).filter((key) => key !== 'kind')) {
        const wrongEdit = { ...edit, [field]: WRONG_TYPE_VALUE };
        expect({ kind: edit.kind, field, invalidKeys: DocumentShapeUtil.invalidKeysOf(editCommandOf([wrongEdit]), shapes['pipeline-edit']) })
          .toEqual({ kind: edit.kind, field, invalidKeys: [expect.stringMatching(/^edits/)] });
      }
    }
  });

  test('refuse a file the forge keeps in an agent step\'s Context, a switch of an agent step and a red that never blocks at a gate step', () => {
    const reviewer = EXAMPLE_PIPELINE_DRAFT_EDITS.find((edit) => edit.kind === 'save-agent-step' && edit.stepKey === 're-review');
    const buildGates = EXAMPLE_PIPELINE_DRAFT_EDITS.find((edit) => edit.kind === 'save-gate-step' && edit.stepKey === 'build-gates');
    expect(DocumentShapeUtil.invalidKeysOf(editCommandOf([reviewer, buildGates]), shapes['pipeline-edit'])).toEqual([]);
    const refusedEdits = [
      { ...reviewer, context: [{ kind: 'kept-by-forge', file: 'meta.json' }] },
      { kind: 'set-step-switch', stepKey: 'builder', enabled: false },
      { ...buildGates, whenAGateFails: { kind: 'never-blocks' } },
    ];
    for (const edit of refusedEdits) expect(DocumentShapeUtil.invalidKeysOf(editCommandOf([edit]), shapes['pipeline-edit'])).toEqual(['edits[0]']);
  });

  test('refuse an edit of a kind no shape holds, and a rollback with a worded number', () => {
    expect(DocumentShapeUtil.invalidKeysOf(editCommandOf([{ kind: 'rename-pipeline' }]), shapes['pipeline-edit'])).not.toEqual([]);
    const wordedRollback = { ...EXAMPLE_BOARD_COMMAND_DOCUMENTS['pipeline-rollback'], versionNumber: 'two' };
    expect(DocumentShapeUtil.invalidKeysOf(wordedRollback, shapes['pipeline-rollback'])).toEqual(['versionNumber']);
  });
});

describe('commandIn', () => {
  test('maps every edit kind key by key, a null step field, threshold or forge-only kept as null', () => {
    expect(commandIn(EXAMPLE_BOARD_COMMAND_DOCUMENTS['pipeline-edit'])).toStrictEqual({ kind: 'pipeline-edit', revision: 3, edits: EXAMPLE_PIPELINE_DRAFT_EDITS });
    expect(commandIn(EXAMPLE_BOARD_COMMAND_DOCUMENTS['pipeline-edit-check']))
      .toStrictEqual({ kind: 'pipeline-edit-check', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] });
  });

  test('maps the update, the discard and the rollback with its number and whether it discards the draft', () => {
    expect(commandIn(EXAMPLE_BOARD_COMMAND_DOCUMENTS['pipeline-update'])).toStrictEqual({ kind: 'pipeline-update' });
    expect(commandIn(EXAMPLE_BOARD_COMMAND_DOCUMENTS['pipeline-discard'])).toStrictEqual({ kind: 'pipeline-discard' });
    expect(commandIn(EXAMPLE_BOARD_COMMAND_DOCUMENTS['pipeline-rollback'])).toStrictEqual({ kind: 'pipeline-rollback', versionNumber: 2, discardsDraft: true });
  });

  test('maps to nothing when any edit names a gate or prepare step id not of the form the forge issues', () => {
    const unissuedIdentifierEdits = [
      wireEditOf({
        kind: 'save-gate-step', stepKey: 'build-gates', name: 'Build gates', placedGateIds: ['gate-1', 'unit'], reReviewAfterConflictThresholdLines: null
      }),
      wireEditOf({ kind: 'remove-gate', gateId: 'gate-one' }),
      wireEditOf({ kind: 'remove-prepare-step', prepareStepId: 'install' }),
      wireEditOf({ kind: 'order-prepare-steps', prepareStepIds: ['prepare-1', 'prepare-'] }),
      wireEditOf({ kind: 'remove-hook', hookId: 'gate-1' }),
      wireEditOf({ kind: 'move-hook', hookId: 'hook-', toHookPoint: 'after-the-build' }),
    ];
    for (const edit of unissuedIdentifierEdits) {
      expect(commandIn(editCommandDocumentOf([{ kind: 'set-review-phase', enabled: true }, edit]))).toBeNull();
    }
    expect(commandIn(editCommandDocumentOf([{ kind: 'remove-gate', gateId: 'gate-12' }]))).not.toBeNull();
    expect(commandIn(editCommandDocumentOf([{ kind: 'remove-hook', hookId: 'hook-12' }]))).not.toBeNull();
  });

  test('carries an agent hook\'s keys and no secret, which only a script hook holds', () => {
    const agentHook = EXAMPLE_PIPELINE_DRAFT_EDITS.find((edit) => edit.kind === 'add-hook');
    if (agentHook?.kind !== 'add-hook') throw new Error('The examples hold no added hook.');
    const withASecret = wireEditOf({ ...agentHook, hook: { ...agentHook.hook, secrets: ['EXAMPLE_TOKEN'] } });

    expect(DocumentShapeUtil.invalidKeysOf(editCommandOf([withASecret]), shapes['pipeline-edit'])).toEqual([]);
    expect(commandIn(editCommandDocumentOf([withASecret]))).toStrictEqual({ kind: 'pipeline-edit', revision: 1, edits: [agentHook] });
  });
});
