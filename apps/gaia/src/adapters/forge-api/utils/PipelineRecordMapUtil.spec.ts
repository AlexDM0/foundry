/**
 * The pipeline record's mapper against its own contract: the board's part in each verdict with the hook rules, the gates' statistics and
 * when prepare steps run, a draft's standing, a definition's steps, approvals and hooks, a refusal's place for every row kind, each
 * command's result, and every draft edit mapped out with a `null` stored value left as an absent key.
 */
import { describe, expect, test }   from 'bun:test';
import type {
  GatesStatisticsDocument,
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
  readsTheCode: true, changesTheCode: true, returnsTheWork: true, haltsForYou: true, doneByYou: true, signsOffTheCode: true, keptByForgeFiles: ['meta.json'],
};
const OFFERS_AFTER_THE_MERGE: HookPointOffersDocument = {
  readsTheCode:     true,
  changesTheCode:   false,
  returnsTheWork:   false,
  haltsForYou:      false,
  doneByYou:        false,
  signsOffTheCode:  false,
  keptByForgeFiles: ['meta.json', 'code-approval-notes'],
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
  newSignOffHook: {
    workDoneBy: 'you', mustSignOff: [], alsoSee: [], showMe: 'what-changed-since-signed-off'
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
    'after-approve-the-code': { ...OFFERS_AFTER_THE_BUILD, changesTheCode: false, keptByForgeFiles: ['meta.json', 'code-approval-notes'] },
    'after-the-merge':        OFFERS_AFTER_THE_MERGE,
  },
};

const GATE_STATISTICS: GatesStatisticsDocument = {
  runsCountedAtMost: 30,
  gates:             [
    {
      gateId: 'gate-1', source: 'runs', typicalMilliseconds: 41_000, redCount: 6, runsCounted: 30
    },
    {
      gateId: 'gate-2', source: 'benchmark', typicalMilliseconds: 9000, redCount: 0, runsCounted: 0
    },
    {
      gateId: 'gate-3', source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0
    },
  ],
};

const PREPARE_STEPS_RUN = 'once-per-worktree-and-after-each-merge-of-the-main-line';

/** The board's part beside the record's own verdicts. */
const PREPARE_STEP_STATISTICS = [{
  prepareStepId: 'prepare-1', source: 'runs', typicalMilliseconds: 4200, failedCount: 1, runsCounted: 12
}] as const;

const BESIDE_THE_VERDICTS = {
  hookRules: HOOK_RULES, gateStatistics: GATE_STATISTICS, prepareStepStatistics: PREPARE_STEP_STATISTICS, prepareStepsRun: PREPARE_STEPS_RUN
} as const;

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

const BUILDER_COPY = { kind: 'instructions-copy', agentStep: 'builder' } as const;

const PROPOSED_EDIT = { markdown: '# Builder\n\nExample rule.\n', at: '2026-12-02T10:00:00+01:00' } as const;

/** The recorded draft with one change that wrote the builder's copy, and the pipeline agent beside that copy holding a write. */
async function draftWithTheAgentBesideACopy(): Promise<PipelineDraftDocument> {
  const change = {
    changeNumber: 1,
    by:           'pipeline-agent',
    through:      'command-line',
    editKinds:    ['write-board-document'],
    rows:         [{ kind: 'board-document', document: BUILDER_COPY }],
    at:           PROPOSED_EDIT.at,
  } as const;
  return {
    ...await recordedDraft(),
    changes:       [change],
    documentAgent: {
      jobId: 'J7', document: BUILDER_COPY, writes: 'ask-first', proposedEdit: PROPOSED_EDIT
    },
  };
}

describe('boardRecordOf', () => {
  test('keeps an absent version and draft absent, an older one older and a malformed one with its reason', () => {
    expect(PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, ...BESIDE_THE_VERDICTS }))
      .toEqual({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, ...BESIDE_THE_VERDICTS });
    expect(PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'older' }, draft: MALFORMED, ...BESIDE_THE_VERDICTS }))
      .toEqual({ appliedVersion: { readingVerdict: 'older' }, draft: MALFORMED, ...BESIDE_THE_VERDICTS });
  });

  test('carries the rules of a new hook key for key: its fields, the count it returns the work at and each hook point\'s offers', () => {
    const absentRecord = { appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, ...BESIDE_THE_VERDICTS } as const;
    const { hookRules } = PipelineRecordMapUtil.boardRecordOf(absentRecord);

    expect(hookRules).toEqual(HOOK_RULES);
    expect(hookRules.offersAtHookPoint['after-the-merge']).not.toBe(HOOK_RULES.offersAtHookPoint['after-the-merge']);
  });

  test('carries each gate\'s statistics with no run, a benchmark only and 30 runs, and when the prepare steps run', () => {
    const record = PipelineRecordMapUtil.boardRecordOf({ appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, ...BESIDE_THE_VERDICTS });

    expect([record.gateStatistics, record.prepareStepsRun]).toEqual([GATE_STATISTICS, PREPARE_STEPS_RUN]);
    expect(record.gateStatistics.gates).not.toBe(GATE_STATISTICS.gates);
  });

  test('carries a readable draft\'s standing and the applied version with its number and definition', async () => {
    const version = await recordedVersion();
    const appliedVersion = { readingVerdict: 'readable', version } as const;
    const record = PipelineRecordMapUtil.boardRecordOf({ appliedVersion, draft: { readingVerdict: 'readable', draft: DRAFT_SUMMARY }, ...BESIDE_THE_VERDICTS });
    expect(record.draft).toEqual({ readingVerdict: 'readable', draft: DRAFT_SUMMARY });
    if (record.appliedVersion.readingVerdict !== 'readable') throw new Error('The applied version does not read.');
    expect(record.appliedVersion.version.versionNumber).toBe(version.versionNumber);
    expect(record.appliedVersion.version.definition.gates.map(({ gateId }) => gateId)).toEqual(version.definition.gates.map(({ gateId }) => gateId));
  });
});

describe('a definition\'s hooks', () => {
  test('map key for key at each hook point, an agent hook with its Context, a script hook with its secrets and a hook done by User with its lists', async () => {
    const version = await recordedVersion();
    const securityHook = {
      hookId:       'hook-3',
      name:         'Example security review',
      workDoneBy:   'agent',
      model:        'opus',
      effort:       'high',
      context:      [{ kind: 'delivered-file', fileName: 'summary.md' }, { kind: 'constitution' }, { kind: 'kept-by-forge', file: 'meta.json' }],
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
      reads:        [{ kind: 'kept-by-forge', file: 'code-approval-notes' }],
      codeAccess:   'none',
      delivers:     [],
      network:      { kind: 'reaches', domains: ['registry.example.com'] },
      boundMinutes: 1,
      secrets:      ['EXAMPLE_REGISTRY_TOKEN'],
      whenItSaysNo: { kind: 'halts-for-you' },
    } as const;
    const stagingHook = {
      hookId:      'hook-5',
      name:        'Example staging sign-off',
      workDoneBy:  'you',
      mustSignOff: [{ kind: 'the-code' }, { kind: 'delivered-file', fileName: 'security-*.md' }],
      alsoSee:     [{ kind: 'constitution' }],
      showMe:      'the-whole-artifact',
    } as const;
    const hookPoints = {
      ...version.definition.hookPoints, 'after-the-build': [securityHook], 'after-the-review': [stagingHook], 'after-the-merge': [licenceHook],
    };

    const reading = PipelineRecordMapUtil.versionReadingOf({ readingVerdict: 'readable', version: { ...version, definition: { ...version.definition, hookPoints } } });

    if (reading.readingVerdict !== 'readable') throw new Error('The version does not read.');
    expect<unknown>(reading.version.definition.hookPoints).toEqual(hookPoints);
  });
});

describe('a definition\'s approvals', () => {
  test('map each approval\'s two lists and "Show me", and Approve the code\'s threshold, key for key', async () => {
    const version = await recordedVersion();
    const { ticketPhase, mergePhase } = version.definition;
    const planApproval = {
      name:        'Approve the plan',
      enabled:     true,
      mustSignOff: [{ kind: 'delivered-file', fileName: 'plan.md' }],
      alsoSee:     [{ kind: 'constitution' }],
      showMe:      'the-whole-artifact',
    } as const;
    const codeApproval = {
      name:                               'Approve the code',
      mustSignOff:                        [],
      alsoSee:                            [{ kind: 'delivered-file', fileName: 'spec.md' }],
      showMe:                             'what-changed-since-signed-off',
      askedAgainAfterMergeThresholdLines: 300,
    } as const;
    const definition = { ...version.definition, ticketPhase: { ...ticketPhase, planApproval }, mergePhase: { ...mergePhase, codeApproval } };

    const reading = PipelineRecordMapUtil.versionReadingOf({ readingVerdict: 'readable', version: { ...version, definition } });

    if (reading.readingVerdict !== 'readable') throw new Error('The version does not read.');
    expect<unknown>(reading.version.definition.ticketPhase.planApproval).toEqual(planApproval);
    expect<unknown>(reading.version.definition.mergePhase.codeApproval).toEqual(codeApproval);
  });
});

describe('a definition\'s agent steps and gate steps', () => {
  test('map each step\'s Context and bounds, the plan\'s way, and each gate step\'s switch and what a red does, key for key', async () => {
    const version = await recordedVersion();
    const {
      ticketPhase, buildPhase, reviewPhase, mergePhase
    } = version.definition;
    const plan = {
      ...ticketPhase.plan, context: [{ kind: 'delivered-file', fileName: 'spec.md' }], turnsUntilFirstDelivery: 40, howThePlanIsMade: 'the-planner-works-alone',
    } as const;
    const reviewer = {
      ...reviewPhase.reviewer, context: [{ kind: 'constitution' }], boundTurns: 90, readsTheCode: false
    } as const;
    const buildGates = { ...buildPhase.buildGates, enabled: false, whenAGateFails: { kind: 'halts-for-you' } } as const;
    const airlockMerge = { ...mergePhase.airlockMerge, runMergeGates: false, whenAGateFails: { kind: 'returns-the-work', atMostTimes: 3 } } as const;
    const definition = {
      ...version.definition,
      ticketPhase: { ...ticketPhase, plan },
      buildPhase:  { ...buildPhase, buildGates },
      reviewPhase: { ...reviewPhase, reviewer },
      mergePhase:  { ...mergePhase, airlockMerge },
    };

    const reading = PipelineRecordMapUtil.versionReadingOf({ readingVerdict: 'readable', version: { ...version, definition } });

    if (reading.readingVerdict !== 'readable') throw new Error('The version does not read.');
    expect<unknown>(reading.version.definition.ticketPhase.plan).toEqual(plan);
    expect<unknown>(reading.version.definition.reviewPhase.reviewer).toEqual(reviewer);
    expect<unknown>(reading.version.definition.buildPhase.buildGates).toEqual(buildGates);
    expect<unknown>(reading.version.definition.mergePhase.airlockMerge).toEqual(airlockMerge);
    expect(reading.version.definition.buildPhase.builder.boundTurns).toBe(buildPhase.builder.boundTurns);
  });
});

describe('versionsOf, versionReadingOf and draftReadingOf', () => {
  test('keep a record of an earlier format older and a damaged one malformed with its reason', () => {
    expect(PipelineRecordMapUtil.versionsOf({ readingVerdict: 'older' })).toEqual({ readingVerdict: 'older' });
    expect(PipelineRecordMapUtil.versionReadingOf(MALFORMED)).toEqual(MALFORMED);
    expect(PipelineRecordMapUtil.draftReadingOf({ readingVerdict: 'absent' })).toEqual({ readingVerdict: 'absent' });
  });

  test('carry a change\'s board document row as its artifact, and the pipeline agent beside a document with how it writes and its held write', async () => {
    const draft = await draftWithTheAgentBesideACopy();
    const reading = PipelineRecordMapUtil.draftReadingOf({ readingVerdict: 'readable', draft });
    if (reading.readingVerdict !== 'readable') throw new Error('The draft does not read.');
    expect(reading.draft.changes[0]?.rows).toEqual([{ kind: 'artifact', artifact: BUILDER_COPY }]);
    expect(reading.draft.artifactAgent).toEqual({
      jobId: 'J7', artifact: BUILDER_COPY, writes: 'ask-first', proposedEdit: PROPOSED_EDIT
    });
    expect(PipelineRecordMapUtil.draftReadingOf({ readingVerdict: 'readable', draft: { ...draft, documentAgent: null } })).toMatchObject({ draft: { artifactAgent: null } });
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
  test('maps every edit kind key by key and leaves out a step\'s field, a list, "Show me" or forge-only of `null`', () => {
    const editsInGaia: readonly BoardPipelineDraftEdit[] = EXAMPLE_PIPELINE_DRAFT_EDITS;
    const keysLeftOutOfKind: Readonly<Partial<Record<BoardPipelineDraftEdit['kind'], readonly string[]>>> = {
      'save-agent-step':    ['model', 'effort', 'thresholdLines', 'context', 'delivers', 'turnsUntilFirstDelivery', 'howThePlanIsMade', 'boundTurns', 'readsTheCode'],
      'save-gate-step':     ['reReviewAfterConflictThresholdLines', 'whenAGateFails'],
      'save-approval-step': ['mustSignOff', 'alsoSee', 'showMe', 'askedAgainAfterMergeThresholdLines'],
      'define-gate':        ['forgeOnly'],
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
