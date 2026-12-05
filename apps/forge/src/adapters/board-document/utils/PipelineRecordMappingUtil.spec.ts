/**
 * The pipeline record mapped into the contract: a definition with equal fields and no shared array, the applied version the highest, an
 * unreadable record its verdict, a draft with its changes, forge's own hook rules, the gates' statistics as read (no run, a benchmark
 * only, 30 runs) beside when prepare steps run, and a command's result naming the draft or the version.
 */
import { describe, expect, test } from 'bun:test';

import type {
  AgentHook,
  PipelineDefinition,
  ScriptHook,
  SignOffHook
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { GatesStatisticsFacts }                                               from '../../../domain/tracker-model/@types/PipelineFacts.ts';
import type { PipelineProblem }                                                    from '../../../domain/tracker-model/@types/PipelineProblem.ts';
import { pipelineDefinitionFixture, pipelineDraftFixture, pipelineVersionFixture } from '../../../testing/BoardFixtures.ts';
import { PipelineProblemWording }                                                  from '../../pipeline/PipelineProblemWording.ts';
import { PipelineRecordMappingUtil }                                               from './PipelineRecordMappingUtil.ts';

const PROBLEM: PipelineProblem = { code: 'unknown-board-settings-key', key: 'example', knownKeys: ['billing'] };

const ROLLED_BACK = pipelineVersionFixture({
  versionNumber: 3, application: 'rollback', appliedThrough: 'api', rolledBackTo: 1, boardDocumentsCommit: null
});

const SECURITY_AGENT_HOOK: AgentHook = {
  hookId:       'hook-1',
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
};

const LICENCE_SCRIPT_HOOK: ScriptHook = {
  hookId:       'hook-2',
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
};

const STAGING_SIGN_OFF_HOOK: SignOffHook = {
  hookId:      'hook-3',
  name:        'Example staging sign-off',
  workDoneBy:  'you',
  mustSignOff: [{ kind: 'the-code' }, { kind: 'delivered-file', fileName: 'security-*.md' }],
  alsoSee:     [{ kind: 'constitution' }],
  showMe:      'the-whole-artifact',
};

function definitionWithHooks(): PipelineDefinition {
  const definition = pipelineDefinitionFixture();
  return {
    ...definition,
    mergePhase: { ...definition.mergePhase, codeApproval: { ...definition.mergePhase.codeApproval, askedAgainAfterMergeThresholdLines: 300 } },
    hookPoints: {
      ...definition.hookPoints, 'after-the-build': [SECURITY_AGENT_HOOK], 'after-the-review': [STAGING_SIGN_OFF_HOOK], 'after-the-merge': [LICENCE_SCRIPT_HOOK],
    },
  };
}

const DRAFT = pipelineDraftFixture({
  revision: 2,
  changes:  [{
    changeNumber: 1, by: 'user', through: 'api', editKinds: ['set-step-switch'], rows: [{ kind: 'step', stepKey: 'approve-the-ticket' }], at: '2026-12-02T10:00:00+01:00'
  }],
});

describe('a definition', () => {
  test('maps with equal fields, each step\'s Delivers, the approvals\' lists, each kind of hook and the storage among them, and shares no array with the model', () => {
    const definition = definitionWithHooks();

    const mapped = PipelineRecordMappingUtil.definitionOf(definition);

    expect<unknown>(mapped).toEqual(structuredClone(definition));
    expect(mapped.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines).toBe(300);
    expect(mapped.ticketPhase.planApproval.mustSignOff).not.toBe(definition.ticketPhase.planApproval.mustSignOff);
    expect(mapped.hookPoints['after-the-review'][0]).toMatchObject({ workDoneBy: 'you', mustSignOff: [{ kind: 'the-code' }, { kind: 'delivered-file' }] });
    expect(mapped.hookPoints['after-the-build'][0]).toMatchObject({ context: [{}, {}, { kind: 'kept-by-forge', file: 'meta.json' }] });
    expect(mapped.hookPoints['after-the-build'][0]?.workDoneBy).toBe('agent');
    expect(mapped.hookPoints['after-the-merge'][0]).toMatchObject({ workDoneBy: 'script', secrets: ['EXAMPLE_REGISTRY_TOKEN'] });
    expect(mapped.hookPoints['after-the-plan']).toEqual([]);
    expect(mapped.hookPoints['after-the-merge'][0]).not.toBe(LICENCE_SCRIPT_HOOK);
    const mappedScriptHook = mapped.hookPoints['after-the-merge'][0];
    expect(mappedScriptHook?.workDoneBy === 'script' ? mappedScriptHook.secrets : null).not.toBe(LICENCE_SCRIPT_HOOK.secrets);
    const mappedAgentHook = mapped.hookPoints['after-the-build'][0];
    expect(mappedAgentHook?.workDoneBy === 'agent' ? mappedAgentHook.delivers : null).not.toBe(SECURITY_AGENT_HOOK.delivers);
    expect(mapped.hookPoints['after-the-build']).not.toBe(definition.hookPoints['after-the-build']);
    expect(mapped.gates).not.toBe(definition.gates);
    expect(mapped.mergePhase.airlockMerge.placedGateIds).not.toBe(definition.mergePhase.airlockMerge.placedGateIds);
    expect(mapped.buildPhase.builder.delivers).not.toBe(definition.buildPhase.builder.delivers);
    expect(mapped.buildPhase.builder.context).not.toBe(definition.buildPhase.builder.context);
  });

  test('carries each agent step\'s Context and bounds, the plan\'s way, and each gate step\'s switch and what a red does', () => {
    const definition = pipelineDefinitionFixture();
    definition.ticketPhase.plan.howThePlanIsMade = 'the-planner-works-alone';
    definition.reviewPhase.reviewer.readsTheCode = false;
    definition.buildPhase.buildGates.enabled = false;
    definition.reviewPhase.reviewGates.whenAGateFails = { kind: 'halts-for-you' };
    definition.mergePhase.airlockMerge.runMergeGates = false;

    const mapped = PipelineRecordMappingUtil.definitionOf(definition);

    expect(mapped.ticketPhase.spec).toMatchObject({ context: [{ kind: 'constitution' }], turnsUntilFirstDelivery: 75 });
    expect(mapped.ticketPhase.plan).toMatchObject({ howThePlanIsMade: 'the-planner-works-alone', turnsUntilFirstDelivery: 75 });
    expect(mapped.buildPhase.builder.boundTurns).toBe(150);
    expect(mapped.reviewPhase.reviewer).toMatchObject({ boundTurns: 75, readsTheCode: false });
    expect(mapped.reviewPhase.reReview).toMatchObject({ boundTurns: 75, readsTheCode: true });
    expect(mapped.buildPhase.buildGates).toMatchObject({ enabled: false, whenAGateFails: { kind: 'returns-the-work', atMostTimes: 2 } });
    expect(mapped.reviewPhase.reviewGates).toMatchObject({ enabled: true, whenAGateFails: { kind: 'halts-for-you' } });
    expect(mapped.mergePhase.airlockMerge).toMatchObject({ runMergeGates: false, whenAGateFails: { kind: 'returns-the-work', atMostTimes: 2 } });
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
          versionNumber:        1,
          appliedAt:            ROLLED_BACK.appliedAt,
          appliedBy:            'USER',
          application:          'apply-pipeline',
          appliedThrough:       'command-line',
          rolledBackTo:         null,
          boardDocumentsCommit: null,
        },
        {
          versionNumber:        3,
          appliedAt:            ROLLED_BACK.appliedAt,
          appliedBy:            'USER',
          application:          'rollback',
          appliedThrough:       'api',
          rolledBackTo:         1,
          boardDocumentsCommit: null,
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

  test('serves a change of a hook with its edit kinds and the hook\'s row by its id', () => {
    const change = {
      changeNumber: 1, by: 'user', through: 'api', editKinds: ['add-hook', 'move-hook'], rows: [{ kind: 'hook', hookId: 'hook-1' }], at: '2026-12-02T10:00:00+01:00'
    } as const;
    const draft = pipelineDraftFixture({ revision: 2, definition: definitionWithHooks(), changes: [{ ...change, editKinds: [...change.editKinds], rows: [...change.rows] }] });

    const reading = PipelineRecordMappingUtil.draftReadingOf({ verdict: 'readable', draft }, () => true);

    expect(reading).toMatchObject({ readingVerdict: 'readable', draft: { changes: [change], definition: { hookPoints: { 'after-the-build': [{ hookId: 'hook-1' }] } } } });
  });
});

const NO_GATE_STATISTICS: GatesStatisticsFacts = { runsCountedAtMost: 30, gates: [] };

const PREPARE_STEPS_RUN = 'once-per-worktree-and-after-each-merge-of-the-main-line';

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
    }, NO_GATE_STATISTICS, []);

    expect(record).toEqual({
      appliedVersion: { readingVerdict: 'readable', version: PipelineRecordMappingUtil.versionOf(ROLLED_BACK) },
      draft:          {
        readingVerdict: 'readable',
        draft:          {
          purpose: 'edit', baseVersionNumber: 1, revision: 2, changeCount: 1, differs: false
        },
      },
      hookRules:             PipelineRecordMappingUtil.hookRulesOf(),
      gateStatistics:        NO_GATE_STATISTICS,
      prepareStepStatistics: [],
      prepareStepsRun:       PREPARE_STEPS_RUN,
    });
  });

  test('a draft that cannot be read is its verdict, beside no version', () => {
    const record = PipelineRecordMappingUtil.boardPipelineRecordOf({ appliedVersion: { verdict: 'absent' }, draft: { verdict: 'older' } }, NO_GATE_STATISTICS, []);

    expect(record).toEqual({
      appliedVersion:        { readingVerdict: 'absent' },
      draft:                 { readingVerdict: 'older' },
      hookRules:             PipelineRecordMappingUtil.hookRulesOf(),
      gateStatistics:        NO_GATE_STATISTICS,
      prepareStepStatistics: [],
      prepareStepsRun:       PREPARE_STEPS_RUN,
    });
  });
});

describe('the prepare steps\' statistics', () => {
  test('serve each prepare step as read, one with no run counted as none', () => {
    const prepareStepStatistics = [
      {
        prepareStepId: 'prepare-1', source: 'runs', typicalMilliseconds: 4200, failedCount: 1, runsCounted: 12
      },
      {
        prepareStepId: 'prepare-2', source: 'none', typicalMilliseconds: null, failedCount: 0, runsCounted: 0
      },
    ] as const;
    const noVersion = { appliedVersion: { verdict: 'absent' }, draft: { verdict: 'absent' } } as const;
    const record = PipelineRecordMappingUtil.boardPipelineRecordOf(noVersion, NO_GATE_STATISTICS, prepareStepStatistics);
    expect(record.prepareStepStatistics).toEqual(prepareStepStatistics);
  });
});

describe('the gates\' statistics', () => {
  function gateStatisticsServedOf(gates: GatesStatisticsFacts['gates']): unknown {
    return PipelineRecordMappingUtil.boardPipelineRecordOf({ appliedVersion: { verdict: 'absent' }, draft: { verdict: 'absent' } }, { runsCountedAtMost: 30, gates }, [])
      .gateStatistics;
  }

  test('a gate with no run and no benchmark has no typical time', () => {
    expect(gateStatisticsServedOf([{
      gateId: 'gate-1', source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0
    }])).toEqual({
      runsCountedAtMost: 30,
      gates:             [{
        gateId: 'gate-1', source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0
      }],
    });
  });

  test('a gate with only a benchmark serves the benchmark\'s time and no red', () => {
    expect(gateStatisticsServedOf([{
      gateId: 'gate-2', source: 'benchmark', typicalMilliseconds: 9000, redCount: 0, runsCounted: 0
    }])).toEqual({
      runsCountedAtMost: 30,
      gates:             [{
        gateId: 'gate-2', source: 'benchmark', typicalMilliseconds: 9000, redCount: 0, runsCounted: 0
      }],
    });
  });

  test('a gate with 30 runs serves their typical time and red count, beside the other gates in their order', () => {
    expect(gateStatisticsServedOf([
      {
        gateId: 'gate-3', source: 'runs', typicalMilliseconds: 41_000, redCount: 6, runsCounted: 30
      },
      {
        gateId: 'gate-1', source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0
      },
    ])).toEqual({
      runsCountedAtMost: 30,
      gates:             [
        {
          gateId: 'gate-3', source: 'runs', typicalMilliseconds: 41_000, redCount: 6, runsCounted: 30
        },
        {
          gateId: 'gate-1', source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0
        },
      ],
    });
  });
});

describe('the rules of a new hook', () => {
  const rules = PipelineRecordMappingUtil.hookRulesOf();

  test('start an agent hook on forge\'s pair and 20 turns, a script hook on one minute, and a count of returns at 2', () => {
    expect(rules.newAgentHook).toEqual({
      workDoneBy:   'agent',
      model:        'sonnet',
      effort:       'medium',
      context:      [],
      codeAccess:   'none',
      delivers:     [],
      network:      { kind: 'does-not-reach' },
      boundTurns:   20,
      whenItSaysNo: { kind: 'never-blocks' },
    });
    expect(rules.newScriptHook).toMatchObject({
      workDoneBy: 'script', command: '', boundMinutes: 1, secrets: [], codeAccess: 'none'
    });
    expect(rules.newSignOffHook).toEqual({
      workDoneBy: 'you', mustSignOff: [], alsoSee: [], showMe: 'what-changed-since-signed-off'
    });
    expect(rules.returnCount).toBe(2);
  });

  test('offer a hook done by User at every hook point but after the merge, and the code to sign off from the build on', () => {
    const hookPointsOf = (offer: 'doneByYou' | 'signsOffTheCode'): string[] => Object.entries(rules.offersAtHookPoint)
      .filter(([, offers]) => offers[offer])
      .map(([hookPoint]) => hookPoint);

    expect(hookPointsOf('doneByYou')).toEqual([
      'after-the-spec-or-ticket-step', 'after-the-plan', 'after-the-ticket', 'after-the-build', 'after-the-review', 'after-approve-the-code',
    ]);
    expect(hookPointsOf('signsOffTheCode')).toEqual(['after-the-build', 'after-the-review', 'after-approve-the-code']);
  });

  test('offer meta.json at every hook point, and the notes of the reviews of the code only once the code was approved', () => {
    expect(rules.offersAtHookPoint['after-the-plan'].keptByForgeFiles).toEqual(['meta.json']);
    expect(rules.offersAtHookPoint['after-the-review'].keptByForgeFiles).toEqual(['meta.json']);
    expect(rules.offersAtHookPoint['after-approve-the-code'].keptByForgeFiles).toEqual(['meta.json', 'code-approval-notes']);
    expect(rules.offersAtHookPoint['after-the-merge'].keptByForgeFiles).toEqual(['meta.json', 'code-approval-notes']);
  });

  test('offer "May change the code" after the build and the review only, and no code before the build', () => {
    const hookPointsOf = (offer: 'readsTheCode' | 'changesTheCode'): string[] => Object.entries(rules.offersAtHookPoint)
      .filter(([, offers]) => offers[offer])
      .map(([hookPoint]) => hookPoint);

    expect(hookPointsOf('changesTheCode')).toEqual(['after-the-build', 'after-the-review']);
    expect(hookPointsOf('readsTheCode')).toEqual(['after-the-build', 'after-the-review', 'after-approve-the-code', 'after-the-merge']);
  });

  test('offer "Returns the work" neither after the ticket nor after the merge, and no block at all after the merge', () => {
    expect(rules.offersAtHookPoint['after-the-ticket']).toMatchObject({ returnsTheWork: false, haltsForYou: true });
    expect(rules.offersAtHookPoint['after-the-merge']).toMatchObject({ returnsTheWork: false, haltsForYou: false });
    expect(rules.offersAtHookPoint['after-the-plan']).toMatchObject({ returnsTheWork: true, haltsForYou: true });
  });
});

describe('the draft\'s board documents, left dialogs and waiting update', () => {
  const draft = pipelineDraftFixture({
    boardDocumentChanges: [
      { document: { kind: 'instructions-copy', agentStep: 'builder' }, change: { kind: 'write', markdown: '# Builder\n' }, mainBlobWhenStarted: null },
      { document: { kind: 'hook-instructions', hookId: 'hook-2' }, change: { kind: 'remove' }, mainBlobWhenStarted: 'b'.repeat(40) },
    ],
    leftDialogs:   [{ dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-3' }, unsavedEdit: { name: 'Example check' } }],
    updateRequest: {
      through: 'api', state: 'held', reason: 'dirty-checkout', blockingFiles: ['forge/constitution.md'], gitFailure: null
    },
  });

  test('carries each changed document by its kind with the change, never its text', () => {
    expect(PipelineRecordMappingUtil.draftReadingOf({ verdict: 'readable', draft }, () => true)).toMatchObject({
      draft: {
        boardDocumentChanges: [
          { document: { kind: 'instructions-copy', agentStep: 'builder' }, change: 'write' },
          { document: { kind: 'hook-instructions', hookId: 'hook-2' }, change: 'remove' },
        ],
        leftDialogs:   [{ dialog: { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-3' }, unsavedEdit: { name: 'Example check' } }],
        updateRequest: {
          through: 'api', state: 'held', reason: 'dirty-checkout', blockingFiles: ['forge/constitution.md'], gitFailure: null
        },
      },
    });
  });

  test('serves a board document\'s change with its edit kind and a row that names the document', () => {
    const change = {
      changeNumber: 1,
      by:           'pipeline-agent',
      through:      'command-line',
      editKinds:    ['write-board-document'],
      rows:         [{ kind: 'board-document', document: { kind: 'constitution' } }],
      at:           '2026-12-02T10:00:00+01:00',
    } as const;
    const written = pipelineDraftFixture({ changes: [{ ...change, editKinds: [...change.editKinds], rows: [...change.rows] }] });
    expect(PipelineRecordMappingUtil.draftReadingOf({ verdict: 'readable', draft: written }, () => true)).toMatchObject({ draft: { changes: [change] } });
  });

  test('carries the pipeline agent beside a board document with how it writes and its held write, and none while none was started', () => {
    const proposedEdit = { markdown: '# Builder\n\nExample rule.\n', at: '2026-12-02T10:00:00+01:00' };
    const documentAgent = {
      jobId: 'J7', document: { kind: 'instructions-copy', agentStep: 'builder' }, writes: 'ask-first', proposedEdit
    } as const;
    const beside = pipelineDraftFixture({ documentAgent: { ...documentAgent, document: { ...documentAgent.document } } });
    expect(PipelineRecordMappingUtil.draftReadingOf({ verdict: 'readable', draft: beside }, () => true)).toMatchObject({ draft: { documentAgent } });
    expect(PipelineRecordMappingUtil.draftReadingOf({ verdict: 'readable', draft: DRAFT }, () => true)).toMatchObject({ draft: { documentAgent: null } });
  });

  test('carries no update request while none waits', () => {
    expect(PipelineRecordMappingUtil.draftReadingOf({ verdict: 'readable', draft: DRAFT }, () => true)).toMatchObject({ draft: { updateRequest: null } });
  });

  test('an update that waits for its board documents\' commit answers the draft, and a dialog left answers the draft too', () => {
    expect(PipelineRecordMappingUtil.commandResultOf({ kind: 'pipeline-update', draft }, () => true))
      .toMatchObject({ kind: 'pipeline-update', draft: { updateRequest: { state: 'held' } } });
    expect(PipelineRecordMappingUtil.commandResultOf({ kind: 'pipeline-dialog-leave', draft }, () => true))
      .toMatchObject({ kind: 'pipeline-dialog-leave', draft: { leftDialogs: [{}] } });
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
