/**
 * The pipeline record's mapper against its own contract: the board's part in each reading verdict with the rules of a new hook, a readable
 * draft's standing without its definition, a definition's hooks of either kind, a refusal's place for every row kind, each command's
 * result, and every draft edit mapped out with a `null` stored value left as an absent key.
 */
import { describe, expect, test }   from 'bun:test';
import type {
  HookPointOffersDocument,
  HookRulesDocument,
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

const OFFERS_AFTER_THE_BUILD: HookPointOffersDocument = {
  readsTheCode: true, changesTheCode: true, returnsTheWork: true, haltsForYou: true
};
const OFFERS_AFTER_THE_MERGE: HookPointOffersDocument = {
  readsTheCode: true, changesTheCode: false, returnsTheWork: false, haltsForYou: false
};

const HOOK_RULES: HookRulesDocument = {
  newAgentHook: {
    workDoneBy:   'agent',
    model:        'sonnet',
    effort:       'medium',
    context:      [],
    codeAccess:   'none',
    delivers:     [],
    network:      { kind: 'does-not-reach' },
    boundTurns:   20,
    whenItSaysNo: { kind: 'never-blocks' },
  },
  newScriptHook: {
    workDoneBy:   'script',
    command:      '',
    reads:        [],
    codeAccess:   'none',
    delivers:     [],
    network:      { kind: 'does-not-reach' },
    boundMinutes: 1,
    secrets:      [],
    whenItSaysNo: { kind: 'never-blocks' },
  },
  returnCount:       2,
  offersAtHookPoint: {
    'after-the-spec-or-ticket-step': { ...OFFERS_AFTER_THE_BUILD, readsTheCode: false, changesTheCode: false },
    'after-the-plan':                { ...OFFERS_AFTER_THE_BUILD, readsTheCode: false, changesTheCode: false },
    'after-the-ticket':              {
      ...OFFERS_AFTER_THE_BUILD, readsTheCode: false, changesTheCode: false, returnsTheWork: false
    },
    'after-the-build':        OFFERS_AFTER_THE_BUILD,
    'after-the-review':       OFFERS_AFTER_THE_BUILD,
    'after-approve-the-code': { ...OFFERS_AFTER_THE_BUILD, changesTheCode: false },
    'after-the-merge':        OFFERS_AFTER_THE_MERGE,
  },
};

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
    expect(PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, hookRules: HOOK_RULES }))
      .toEqual({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, hookRules: HOOK_RULES });
    expect(PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'older' }, draft: MALFORMED, hookRules: HOOK_RULES }))
      .toEqual({ appliedVersion: { readingVerdict: 'older' }, draft: MALFORMED, hookRules: HOOK_RULES });
  });

  test('carries the rules of a new hook key for key: its fields, the count it returns the work at and each hook point\'s offers', () => {
    const { hookRules } = PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, hookRules: HOOK_RULES });

    expect(hookRules).toEqual(HOOK_RULES);
    expect(hookRules.offersAtHookPoint['after-the-merge']).not.toBe(HOOK_RULES.offersAtHookPoint['after-the-merge']);
  });

  test('carries a readable draft\'s standing and the applied version with its number and definition', async () => {
    const version = await recordedVersion();
    const appliedVersion = { readingVerdict: 'readable', version } as const;
    const record = PipelineRecordMapUtil.boardRecordOf({ appliedVersion, draft: { readingVerdict: 'readable', draft: DRAFT_SUMMARY }, hookRules: HOOK_RULES });
    expect(record.draft).toEqual({ readingVerdict: 'readable', draft: DRAFT_SUMMARY });
    if (record.appliedVersion.readingVerdict !== 'readable') throw new Error('The applied version does not read.');
    expect(record.appliedVersion.version.versionNumber).toBe(version.versionNumber);
    expect(record.appliedVersion.version.definition.gates.map(({ gateId }) => gateId)).toEqual(version.definition.gates.map(({ gateId }) => gateId));
  });
});

describe('a definition\'s hooks', () => {
  test('map key for key at each hook point, an agent hook with its Context and a script hook with its secrets', async () => {
    const version = await recordedVersion();
    const securityHook = {
      hookId:       'hook-3',
      name:         'Example security review',
      workDoneBy:   'agent',
      model:        'opus',
      effort:       'high',
      context:      [{ kind: 'delivered-file', fileName: 'summary.md' }, { kind: 'constitution' }],
      codeAccess:   'worktree',
      delivers:     [{ fileName: 'security-*.md', expects: { kind: 'at-least-one', atMost: 2 } }],
      network:      { kind: 'does-not-reach' },
      boundTurns:   20,
      whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 3 },
    } as const;
    const licenceHook = {
      hookId:       'hook-4',
      name:         'Example licence scan',
      workDoneBy:   'script',
      command:      'bun run licences',
      reads:        [],
      codeAccess:   'none',
      delivers:     [],
      network:      { kind: 'reaches', domains: ['registry.example.com'] },
      boundMinutes: 1,
      secrets:      ['EXAMPLE_REGISTRY_TOKEN'],
      whenItSaysNo: { kind: 'halts-for-you' },
    } as const;
    const hookPoints = { ...version.definition.hookPoints, 'after-the-build': [securityHook], 'after-the-merge': [licenceHook] };

    const reading = PipelineRecordMapUtil.versionReadingOf({ readingVerdict: 'readable', version: { ...version, definition: { ...version.definition, hookPoints } } });

    if (reading.readingVerdict !== 'readable') throw new Error('The version does not read.');
    expect<unknown>(reading.version.definition.hookPoints).toEqual(hookPoints);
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
      { kind: 'hook', hookId: 'hook-4' },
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
