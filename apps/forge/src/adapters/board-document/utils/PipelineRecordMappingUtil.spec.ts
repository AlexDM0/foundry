/**
 * The pipeline record mapped into the contract. What matters: a definition maps with equal fields and shares no array with the model;
 * the applied version is the highest stored one; an unreadable record maps to its verdict, a malformed one with forge's sentence; a
 * draft carries its count of changes and whether it differs as the Board judged it; a command's result names the draft or the version.
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineProblem }                                                    from '../../../domain/tracker-model/@types/PipelineProblem.ts';
import { pipelineDefinitionFixture, pipelineDraftFixture, pipelineVersionFixture } from '../../../testing/BoardFixtures.ts';
import { PipelineProblemWording }                                                  from '../../pipeline/PipelineProblemWording.ts';
import { PipelineRecordMappingUtil }                                               from './PipelineRecordMappingUtil.ts';

const PROBLEM: PipelineProblem = { code: 'unknown-board-settings-key', key: 'example', knownKeys: ['billing'] };

const ROLLED_BACK = pipelineVersionFixture({
  versionNumber: 3, application: 'rollback', appliedThrough: 'api', rolledBackTo: 1
});

const DRAFT = pipelineDraftFixture({
  revision: 2,
  changes:  [{
    changeNumber: 1, by: 'user', through: 'api', editKinds: ['set-step-switch'], rows: [{ kind: 'step', stepKey: 'approve-the-ticket' }], at: '2026-12-02T10:00:00+01:00'
  }],
});

describe('a definition', () => {
  test('maps with equal fields, each step\'s Delivers and the storage among them, and shares no array with the model', () => {
    const definition = pipelineDefinitionFixture();

    const mapped = PipelineRecordMappingUtil.definitionOf(definition);

    const { hookPoints: _servedFromAContractOfHooks, ...servedDefinition } = structuredClone(definition);
    expect<unknown>(mapped).toEqual(servedDefinition);
    expect(mapped.gates).not.toBe(definition.gates);
    expect(mapped.mergePhase.airlockMerge.placedGateIds).not.toBe(definition.mergePhase.airlockMerge.placedGateIds);
    expect(mapped.buildPhase.builder.delivers).not.toBe(definition.buildPhase.builder.delivers);
  });

  test('a Delivers entry carries what it expects, a bound only where the kind has one', () => {
    expect(PipelineRecordMappingUtil.deliversEntryOf({ fileName: 'summary.md', expects: { kind: 'exactly-one' } }))
      .toEqual({ fileName: 'summary.md', expects: { kind: 'exactly-one' } });
    expect(PipelineRecordMappingUtil.deliversEntryOf({ fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: 3 } }))
      .toEqual({ fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: 3 } });
  });
});

describe('the versions', () => {
  test('list every version without its definition, the highest number applied, and a rollback names the version it copies', () => {
    expect(PipelineRecordMappingUtil.versionsOf({ verdict: 'readable', versions: [pipelineVersionFixture(), ROLLED_BACK] })).toEqual({
      readingVerdict:       'readable',
      appliedVersionNumber: 3,
      versions:             [
        {
          versionNumber: 1, appliedAt: ROLLED_BACK.appliedAt, appliedBy: 'USER', application: 'apply-pipeline', appliedThrough: 'command-line', rolledBackTo: null
        },
        {
          versionNumber: 3, appliedAt: ROLLED_BACK.appliedAt, appliedBy: 'USER', application: 'rollback', appliedThrough: 'api', rolledBackTo: 1
        },
      ],
    });
  });

  test('none stored, an older one and a malformed one map to their verdicts, the malformed with forge\'s sentence', () => {
    expect(PipelineRecordMappingUtil.versionsOf({ verdict: 'absent' })).toEqual({ readingVerdict: 'absent' });
    expect(PipelineRecordMappingUtil.versionsOf({ verdict: 'older', location: '/example/1.json' })).toEqual({ readingVerdict: 'older' });
    expect(PipelineRecordMappingUtil.versionsOf({ verdict: 'malformed', location: '/example/1.json', problem: PROBLEM }))
      .toEqual({ readingVerdict: 'malformed', reason: PipelineProblemWording.sentenceOf(PROBLEM) });
  });
});

describe('the draft', () => {
  test('carries its definition, its changes, their count and whether it differs as the Board judges it', () => {
    const reading = PipelineRecordMappingUtil.draftReadingOf({ verdict: 'readable', draft: DRAFT }, () => true);

    expect(reading).toMatchObject({
      readingVerdict: 'readable',
      draft:          {
        purpose: 'edit', baseVersionNumber: 1, revision: 2, changeCount: 1, differs: true, changes: DRAFT.changes
      },
    });
    expect(PipelineRecordMappingUtil.draftReadingOf({ verdict: 'absent' }, () => true)).toEqual({ readingVerdict: 'absent' });
  });
});

describe('the board document\'s part', () => {
  test('holds the applied version with its definition and the draft without its own', () => {
    const record = PipelineRecordMappingUtil.boardPipelineRecordOf({
      appliedVersion: { verdict: 'readable', version: ROLLED_BACK },
      draft:          {
        verdict: 'readable',
        summary: {
          purpose: 'edit', baseVersionNumber: 1, revision: 2, changeCount: 1, differs: false
        },
      },
    });

    expect(record).toEqual({
      appliedVersion: { readingVerdict: 'readable', version: PipelineRecordMappingUtil.versionOf(ROLLED_BACK) },
      draft:          {
        readingVerdict: 'readable',
        draft:          {
          purpose: 'edit', baseVersionNumber: 1, revision: 2, changeCount: 1, differs: false
        },
      },
    });
  });

  test('a draft that cannot be read is its verdict, beside no version', () => {
    const record = PipelineRecordMappingUtil.boardPipelineRecordOf({ appliedVersion: { verdict: 'absent' }, draft: { verdict: 'older' } });

    expect(record).toEqual({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'older' } });
  });
});

describe('a draft command\'s result', () => {
  test('names the draft it left, none once discarded, or the version it applied', () => {
    expect(PipelineRecordMappingUtil.commandResultOf({ kind: 'pipeline-edit', draft: DRAFT }, () => true))
      .toMatchObject({ kind: 'pipeline-edit', draft: { changeCount: 1, differs: true } });
    expect(PipelineRecordMappingUtil.commandResultOf({ kind: 'pipeline-discard', draft: null }, () => true)).toEqual({ kind: 'pipeline-discard', draft: null });
    expect(PipelineRecordMappingUtil.commandResultOf({ kind: 'pipeline-rollback', version: ROLLED_BACK }, () => true))
      .toEqual({ kind: 'pipeline-rollback', version: PipelineRecordMappingUtil.versionOf(ROLLED_BACK) });
  });
});
