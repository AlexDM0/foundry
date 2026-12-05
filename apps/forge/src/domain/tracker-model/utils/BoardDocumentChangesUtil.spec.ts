/**
 * The draft's board document changes after writes. What matters: the first save keeps the main line's blob and is counted, a later save
 * keeps it and its place, a copy keeps its origin, a write of the main line's text drops the change, and only a document of the board may be
 * written: a copy the draft holds, an agent hook the draft holds or a dialog reserved, and the constitution.
 */
import { describe, expect, test } from 'bun:test';

import { refusalDetailOf }                         from '../../../testing/BoardFixtures.ts';
import type { BoardDocument, PipelineDraftRecord } from '../@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine }         from '../@types/PipelineDraftEdit.ts';
import { BoardDocumentChangesUtil }                from './BoardDocumentChangesUtil.ts';
import { PipelineDefinitionUtil }                  from './PipelineDefinitionUtil.ts';

const CONSTITUTION: BoardDocument = { kind: 'constitution' };

const BUILDER_COPY: BoardDocument = { kind: 'instructions-copy', agentStep: 'builder' };

const MAIN_BLOB = 'e'.repeat(40);

const ON_MAIN: BoardDocumentOnTheMainLine = { document: CONSTITUTION, onMainLine: { markdown: '# Example Agency\n', blob: MAIN_BLOB } };

function draftOf(changes: Partial<PipelineDraftRecord> = {}): PipelineDraftRecord {
  return {
    formatVersion:           2,
    definitionFormatVersion: 10,
    purpose:                 'edit',
    baseVersionNumber:       1,
    revision:                0,
    identifiersIssued:       { hooks: 0, gates: 0, prepareSteps: 0 },
    definition:              PipelineDefinitionUtil.defaultDefinitionOf(),
    changes:                 [],
    boardDocumentChanges:    [],
    leftDialogs:             [],
    ...changes,
  };
}

type WrittenChanges = ReturnType<typeof BoardDocumentChangesUtil.changesAfterWrites>;

function writesOf(draft: PipelineDraftRecord, document: BoardDocument, markdown: string, readings: readonly BoardDocumentOnTheMainLine[] = [ON_MAIN]): WrittenChanges {
  return BoardDocumentChangesUtil.changesAfterWrites(draft, draft.definition, [{ kind: 'write-board-document', document, markdown }], readings);
}

describe('a write of the constitution', () => {
  test('at its first save is counted and keeps the main line\'s blob', () => {
    expect(writesOf(draftOf(), CONSTITUTION, '# Example Agency, edited\n')).toEqual({
      boardDocumentChanges: [{ document: CONSTITUTION, change: { kind: 'write', markdown: '# Example Agency, edited\n' }, mainBlobWhenStarted: MAIN_BLOB }],
      firstWriteCount:      1,
    });
  });

  test('later is not counted, and keeps the first save\'s blob and its place', () => {
    const held = draftOf({
      boardDocumentChanges: [
        { document: CONSTITUTION, change: { kind: 'write', markdown: 'first' }, mainBlobWhenStarted: 'a'.repeat(40) },
        { document: BUILDER_COPY, change: { kind: 'write', markdown: 'copy' }, mainBlobWhenStarted: null },
      ],
    });

    const written = writesOf(held, CONSTITUTION, 'second');

    expect(written.firstWriteCount).toBe(0);
    expect(written.boardDocumentChanges.map((change) => change.change)).toEqual([{ kind: 'write', markdown: 'second' }, { kind: 'write', markdown: 'copy' }]);
    expect(written.boardDocumentChanges[0]?.mainBlobWhenStarted).toBe('a'.repeat(40));
  });

  test('of the main line\'s text takes the change out of the draft', () => {
    const held = draftOf({ boardDocumentChanges: [{ document: CONSTITUTION, change: { kind: 'write', markdown: 'first' }, mainBlobWhenStarted: MAIN_BLOB }] });

    expect(writesOf(held, CONSTITUTION, '# Example Agency\n').boardDocumentChanges).toEqual([]);
  });

  test('of no text where the main line holds no file changes nothing', () => {
    expect(writesOf(draftOf(), CONSTITUTION, '', [{ document: CONSTITUTION, onMainLine: null }])).toEqual({ boardDocumentChanges: [], firstWriteCount: 0 });
  });

  test('with no reading of the main line is refused', () => {
    expect(refusalDetailOf(() => writesOf(draftOf(), CONSTITUTION, 'text', []))).toEqual({ reason: 'board-document-unread-on-the-main-line', document: CONSTITUTION });
  });
});

describe('a write of a copy', () => {
  test('keeps the origin of a copy the draft made', () => {
    const change = { kind: 'copy-from-default' as const, markdown: 'default', copiedFromDefaultHash: 'c4d9' };
    const copied = draftOf({ boardDocumentChanges: [{ document: BUILDER_COPY, change, mainBlobWhenStarted: null }] });

    const written = writesOf(copied, BUILDER_COPY, 'changed', [{ document: BUILDER_COPY, onMainLine: null }]);
    expect(written.boardDocumentChanges[0]?.change).toEqual({ ...change, markdown: 'changed' });
  });

  test('of forge\'s default is refused', () => {
    expect(refusalDetailOf(() => writesOf(draftOf(), BUILDER_COPY, 'changed'))).toEqual({ reason: 'instructions-of-forge-default', agentStep: 'builder' });
  });
});

describe('a write of a hook\'s own instructions', () => {
  const hookDocument: BoardDocument = { kind: 'hook-instructions', hookId: 'hook-2' };
  const readings: BoardDocumentOnTheMainLine[] = [{ document: hookDocument, onMainLine: null }];

  test('is refused for a hook the draft does not hold', () => {
    expect(refusalDetailOf(() => writesOf(draftOf(), hookDocument, '# Check\n', readings))).toEqual({ reason: 'board-document-of-no-agent-hook', hookId: 'hook-2' });
  });

  test('is taken for the id a left "Add a hook" reserved', () => {
    const reserved = draftOf({ leftDialogs: [{ dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-2' }, unsavedEdit: { kind: 'add-hook' } }] });

    expect(writesOf(reserved, hookDocument, '# Check\n', readings).firstWriteCount).toBe(1);
  });
});
