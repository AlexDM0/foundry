/**
 * The pipeline record's mapper against its own contract: the board's part in each reading verdict, a readable draft's standing without its
 * definition, a refusal's place for every row kind, each command's result, and every draft edit mapped out with a `null` stored value left
 * as an absent key.
 */
import { describe, expect, test }   from 'bun:test';
import type {
  PipelineDraftDocument,
  PipelineDraftReadingDocument,
  PipelineVersionDocument,
  PipelineVersionReadingDocument,
} from 'forge-contracts/PipelineRecordDocuments';

import type { BoardPipelineDraftEdit }                                    from '../../../shared/@types/board/BoardPipelineRecord.ts';
import { EXAMPLE_PIPELINE_DRAFT_EDITS }                                   from '../../page-api/testing/ExampleBoardCommandDocuments.ts';
import { recordedPipelineDraftAnswerOf, recordedPipelineVersionAnswerOf } from '../testing/PipelineRecordRecordings.ts';
import { PipelineRecordMapUtil }                                          from './PipelineRecordMapUtil.ts';

const MALFORMED = { readingVerdict: 'malformed', reason: 'Example reason.' } as const;

const DRAFT_SUMMARY = {
  purpose: 'edit', baseVersionNumber: 2, revision: 5, changeCount: 3, differs: true
} as const;

async function recordedVersion(): Promise<PipelineVersionDocument> {
  const reading = (await recordedPipelineVersionAnswerOf('pipeline-version-readable')).body as PipelineVersionReadingDocument;
  if (reading.readingVerdict !== 'readable') throw new Error('The recorded version does not read.');
  return reading.version;
}

async function recordedDraft(): Promise<PipelineDraftDocument> {
  const reading = (await recordedPipelineDraftAnswerOf('pipeline-draft-edited')).body as PipelineDraftReadingDocument;
  if (reading.readingVerdict !== 'readable') throw new Error('The recorded draft does not read.');
  return reading.draft;
}

describe('boardRecordOf', () => {
  test('keeps an absent version and draft absent, an older one older and a malformed one with its reason', () => {
    expect(PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' } }))
      .toEqual({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' } });
    expect(PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'older' }, draft: MALFORMED }))
      .toEqual({ appliedVersion: { readingVerdict: 'older' }, draft: MALFORMED });
  });

  test('carries a readable draft\'s standing and the applied version with its number and definition', async () => {
    const version = await recordedVersion();
    const record = PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'readable', version }, draft: { readingVerdict: 'readable', draft: DRAFT_SUMMARY } });
    expect(record.draft).toEqual({ readingVerdict: 'readable', draft: DRAFT_SUMMARY });
    if (record.appliedVersion.readingVerdict !== 'readable') throw new Error('The applied version does not read.');
    expect(record.appliedVersion.version.versionNumber).toBe(version.versionNumber);
    expect(record.appliedVersion.version.definition.gates.map(({ gateId }) => gateId)).toEqual(version.definition.gates.map(({ gateId }) => gateId));
  });
});

describe('versionsOf, versionReadingOf and draftReadingOf', () => {
  test('keep a record of an earlier format older and a damaged one malformed with its reason', () => {
    expect(PipelineRecordMapUtil.versionsOf({ readingVerdict: 'older' })).toEqual({ readingVerdict: 'older' });
    expect(PipelineRecordMapUtil.versionReadingOf(MALFORMED)).toEqual(MALFORMED);
    expect(PipelineRecordMapUtil.draftReadingOf({ readingVerdict: 'absent' })).toEqual({ readingVerdict: 'absent' });
  });
});

describe('refusalPlaceOf', () => {
  test('keeps the row of every kind and its field, and a place with neither', () => {
    const rows = [
      { kind: 'step', stepKey: 'approve-the-spec' },
      { kind: 'gate', gateId: 'gate-2' },
      { kind: 'prepare-step', prepareStepId: 'prepare-1' },
      { kind: 'phase', phase: 'review' },
    ] as const;
    for (const row of rows) expect(PipelineRecordMapUtil.refusalPlaceOf({ row, field: 'name' })).toEqual({ row, field: 'name' });
    expect(PipelineRecordMapUtil.refusalPlaceOf({ row: null, field: null })).toEqual({ row: null, field: null });
  });
});

describe('commandResultOf', () => {
  test('carries the draft of an edit, a check and a discard, and the version of an update and a rollback', async () => {
    const [draft, version] = await Promise.all([recordedDraft(), recordedVersion()]);
    const mappedDraft = PipelineRecordMapUtil.draftReadingOf({ readingVerdict: 'readable', draft });
    const mappedVersion = PipelineRecordMapUtil.versionReadingOf({ readingVerdict: 'readable', version });
    if (mappedDraft.readingVerdict !== 'readable' || mappedVersion.readingVerdict !== 'readable') throw new Error('The recorded record does not read.');
    for (const kind of ['pipeline-edit', 'pipeline-edit-check'] as const) {
      expect(PipelineRecordMapUtil.commandResultOf({ kind, draft })).toEqual({ kind, draft: mappedDraft.draft });
    }
    expect(PipelineRecordMapUtil.commandResultOf({ kind: 'pipeline-discard', draft: null })).toEqual({ kind: 'pipeline-discard', draft: null });
    for (const kind of ['pipeline-update', 'pipeline-rollback'] as const) {
      expect(PipelineRecordMapUtil.commandResultOf({ kind, version })).toEqual({ kind, version: mappedVersion.version });
    }
  });
});

describe('draftEditOut', () => {
  test('maps every edit kind key by key and leaves out a model, effort, threshold, Delivers or forge-only of `null`', () => {
    const editsInGaia: readonly BoardPipelineDraftEdit[] = EXAMPLE_PIPELINE_DRAFT_EDITS;
    const keysLeftOutOfKind: Readonly<Partial<Record<BoardPipelineDraftEdit['kind'], readonly string[]>>> = {
      'save-agent-step': ['model', 'effort', 'thresholdLines', 'delivers'],
      'save-gate-step':  ['reReviewAfterConflictThresholdLines'],
      'define-gate':     ['forgeOnly'],
    };
    for (const edit of editsInGaia) {
      const nullKeysLeftOut = (keysLeftOutOfKind[edit.kind] ?? []).filter((key) => (edit as Readonly<Record<string, unknown>>)[key] === null);
      const expected = Object.fromEntries(Object.entries(edit).filter(([key]) => !nullKeysLeftOut.includes(key)));
      expect<unknown>(PipelineRecordMapUtil.draftEditOut(edit)).toStrictEqual(expected);
    }
  });

  test('keeps a gate defined outside any gate step placed nowhere', () => {
    const gate = {
      name: 'unit', folder: null, command: 'bun test', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
    } as const;
    expect(PipelineRecordMapUtil.draftEditOut({
      kind: 'define-gate', gate, placeInGateStep: null, forgeOnly: false
    })).toStrictEqual({
      kind: 'define-gate', gate, placeInGateStep: null, forgeOnly: false
    });
  });
});
