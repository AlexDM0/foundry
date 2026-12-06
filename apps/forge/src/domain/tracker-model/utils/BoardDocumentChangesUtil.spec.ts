/**
 * The draft's board document changes after edits. What matters: a first save keeps the main line's blob and counts, a later one keeps its
 * place, a copy keeps its origin, the main line's text drops the change, and only the board's documents are written. A copy takes today's
 * default as text and origin and never replaces a copy; its return drops a draft's copy and removes the main line's.
 */
import { describe, expect, test } from 'bun:test';

import { refusalDetailOf }                                      from '../../../testing/BoardFixtures.ts';
import type { BoardDocument, PipelineDraftRecord }              from '../@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine, DefaultInstructions } from '../@types/PipelineDraftEdit.ts';
import { BoardDocumentChangesUtil }                             from './BoardDocumentChangesUtil.ts';
import { PipelineDefinitionUtil }                               from './PipelineDefinitionUtil.ts';

const CONSTITUTION: BoardDocument = { kind: 'constitution' };

const BUILDER_COPY: BoardDocument = { kind: 'instructions-copy', agentStep: 'builder' };

const MAIN_BLOB = 'e'.repeat(40);

const ON_MAIN: BoardDocumentOnTheMainLine = { document: CONSTITUTION, onMainLine: { markdown: '# Example Agency\n', blob: MAIN_BLOB } };

function draftOf(changes: Partial<PipelineDraftRecord> = {}): PipelineDraftRecord {
  return {
    formatVersion:           3,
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

type WrittenChanges = ReturnType<typeof BoardDocumentChangesUtil.changesAfterEdits>;

function writesOf(draft: PipelineDraftRecord, document: BoardDocument, markdown: string, readings: readonly BoardDocumentOnTheMainLine[] = [ON_MAIN]): WrittenChanges {
  return BoardDocumentChangesUtil.changesAfterEdits(draft, draft.definition, [{ kind: 'write-board-document', document, markdown }], readings);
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
    const change = {
      kind: 'copy-from-default' as const, markdown: 'default', copiedFromDefaultMarkdown: 'default', copiedFromDefaultHash: 'c4d9'
    };
    const copied = draftOf({ boardDocumentChanges: [{ document: BUILDER_COPY, change, mainBlobWhenStarted: null }] });

    const written = writesOf(copied, BUILDER_COPY, 'changed', [{ document: BUILDER_COPY, onMainLine: null }]);
    expect(written.boardDocumentChanges[0]?.change).toEqual({ ...change, markdown: 'changed' });
  });

  test('of forge\'s default is refused', () => {
    const noCopyOnMain = [{ document: BUILDER_COPY, onMainLine: null }];
    expect(refusalDetailOf(() => writesOf(draftOf(), BUILDER_COPY, 'changed', noCopyOnMain))).toEqual({ reason: 'instructions-of-forge-default', agentStep: 'builder' });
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

describe('a copy of forge\'s default', () => {
  const DEFAULT: DefaultInstructions = { agentStep: 'builder', markdown: '# Builder\n', contentHash: 'c4d9'.repeat(16) };
  const NO_COPY_ON_MAIN: BoardDocumentOnTheMainLine[] = [{ document: BUILDER_COPY, onMainLine: null }];
  const COPY_ON_MAIN: BoardDocumentOnTheMainLine[] = [{ document: BUILDER_COPY, onMainLine: { markdown: '# Board builder\n', blob: MAIN_BLOB } }];

  function copiedFrom(draft: PipelineDraftRecord, readings: readonly BoardDocumentOnTheMainLine[], defaults: readonly DefaultInstructions[] = [DEFAULT]): WrittenChanges {
    return BoardDocumentChangesUtil.changesAfterEdits(draft, draft.definition, [{ kind: 'copy-instructions', agentStep: 'builder' }], readings, defaults);
  }

  function returnedFrom(draft: PipelineDraftRecord, readings: readonly BoardDocumentOnTheMainLine[]): WrittenChanges {
    return BoardDocumentChangesUtil.changesAfterEdits(draft, draft.definition, [{ kind: 'return-instructions-to-default', agentStep: 'builder' }], readings);
  }

  test('holds today\'s default as the copy and as its origin, and counts no write', () => {
    expect(copiedFrom(draftOf(), NO_COPY_ON_MAIN)).toEqual({
      boardDocumentChanges: [{
        document: BUILDER_COPY,
        change:   {
          kind: 'copy-from-default', markdown: DEFAULT.markdown, copiedFromDefaultMarkdown: DEFAULT.markdown, copiedFromDefaultHash: DEFAULT.contentHash
        },
        mainBlobWhenStarted: null,
      }],
      firstWriteCount: 0,
    });
  });

  test('keeps its origin through later writes, also a write of the default\'s own text', () => {
    const copied = draftOf({ boardDocumentChanges: copiedFrom(draftOf(), NO_COPY_ON_MAIN).boardDocumentChanges });
    const changed = draftOf({ boardDocumentChanges: writesOf(copied, BUILDER_COPY, 'changed', NO_COPY_ON_MAIN).boardDocumentChanges });

    expect(writesOf(changed, BUILDER_COPY, DEFAULT.markdown, NO_COPY_ON_MAIN).boardDocumentChanges[0]?.change).toEqual({
      kind: 'copy-from-default', markdown: DEFAULT.markdown, copiedFromDefaultMarkdown: DEFAULT.markdown, copiedFromDefaultHash: DEFAULT.contentHash
    });
  });

  test('is refused where the draft or the main line holds a copy already', () => {
    const copied = draftOf({ boardDocumentChanges: copiedFrom(draftOf(), NO_COPY_ON_MAIN).boardDocumentChanges });

    expect(refusalDetailOf(() => copiedFrom(copied, NO_COPY_ON_MAIN))).toEqual({ reason: 'instructions-already-copied', agentStep: 'builder' });
    expect(refusalDetailOf(() => copiedFrom(draftOf(), COPY_ON_MAIN))).toEqual({ reason: 'instructions-already-copied', agentStep: 'builder' });
  });

  test('is refused where the caller read no default', () => {
    expect(refusalDetailOf(() => copiedFrom(draftOf(), NO_COPY_ON_MAIN, []))).toEqual({ reason: 'default-instructions-unread', agentStep: 'builder' });
  });

  test('taken back to the default leaves the draft where only the draft made it', () => {
    const copied = draftOf({ boardDocumentChanges: copiedFrom(draftOf(), NO_COPY_ON_MAIN).boardDocumentChanges });

    expect(returnedFrom(copied, NO_COPY_ON_MAIN).boardDocumentChanges).toEqual([]);
  });

  test('taken back to the default is the removal of a copy the main line holds, with its blob, and a copy again replaces the removal', () => {
    const returned = returnedFrom(draftOf(), COPY_ON_MAIN).boardDocumentChanges;
    expect(returned).toEqual([{ document: BUILDER_COPY, change: { kind: 'remove' }, mainBlobWhenStarted: MAIN_BLOB }]);

    const copiedAgain = copiedFrom(draftOf({ boardDocumentChanges: returned }), COPY_ON_MAIN).boardDocumentChanges;
    expect(copiedAgain).toEqual([{
      document: BUILDER_COPY,
      change:   {
        kind: 'copy-from-default', markdown: DEFAULT.markdown, copiedFromDefaultMarkdown: DEFAULT.markdown, copiedFromDefaultHash: DEFAULT.contentHash
      },
      mainBlobWhenStarted: MAIN_BLOB,
    }]);
  });

  test('taken back to the default is refused for a step on the default already, and a write of a removed copy is too', () => {
    const returned = draftOf({ boardDocumentChanges: returnedFrom(draftOf(), COPY_ON_MAIN).boardDocumentChanges });

    expect(refusalDetailOf(() => returnedFrom(draftOf(), NO_COPY_ON_MAIN))).toEqual({ reason: 'instructions-of-forge-default', agentStep: 'builder' });
    expect(refusalDetailOf(() => returnedFrom(returned, COPY_ON_MAIN))).toEqual({ reason: 'instructions-of-forge-default', agentStep: 'builder' });
    expect(refusalDetailOf(() => writesOf(returned, BUILDER_COPY, 'changed', COPY_ON_MAIN))).toEqual({ reason: 'instructions-of-forge-default', agentStep: 'builder' });
  });

  test('on the main line is the board\'s: a write of it is counted and keeps the main line\'s blob', () => {
    expect(writesOf(draftOf(), BUILDER_COPY, 'changed', COPY_ON_MAIN)).toEqual({
      boardDocumentChanges: [{ document: BUILDER_COPY, change: { kind: 'write', markdown: 'changed' }, mainBlobWhenStarted: MAIN_BLOB }],
      firstWriteCount:      1,
    });
  });
});

describe('a document\'s name', () => {
  test('is `constitution`, a copy\'s step key, or a hook\'s id, as a command names the document', () => {
    expect(BoardDocumentChangesUtil.documentNameOf(CONSTITUTION)).toBe('constitution');
    expect(BoardDocumentChangesUtil.documentNameOf(BUILDER_COPY)).toBe('builder');
    expect(BoardDocumentChangesUtil.documentNameOf({ kind: 'hook-instructions', hookId: 'hook-3' })).toBe('hook-3');
  });
});
