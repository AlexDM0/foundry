/**
 * The board's pipeline facts against the contract's pipeline documents: the pipeline, the stored pipeline, the setup record with its hold,
 * its key and Apply's files, and its history map field by field; an absent optional field stays absent, and stored bookkeeping stays out.
 */
import { describe, expect, test } from 'bun:test';

import type { LogRecord }           from '../../../domain/tracker-model/@types/LogRecord.ts';
import type { Pipeline }            from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineSetupFacts }  from '../../../domain/tracker-model/@types/PipelineFacts.ts';
import { BoardPipelineMappingUtil } from './BoardPipelineMappingUtil.ts';

const AT = '2026-11-19T10:00:00+01:00';

const PIPELINE: Pipeline = {
  version: 5,
  prepare: [{ name: 'install', run: 'bun install', in: 'apps/web' }],
  gates:   [{ name: 'test', run: 'bun test' }, {
    name: 'lint', run: 'bun run lint', fix: 'bun run lint:fix', forgeOnly: true, network: ['registry.example.com']
  }],
  phases:    { build: ['test', 'lint'], review: ['test'], merge: [] },
  review:    { name: 'review' },
  airlock:   { reReview: { thresholdLines: 30 } },
  agents:    { reviewer: { effort: 'max' }, builder: { model: 'opus', instructions: [{ kind: 'default-brief', role: 'builder' }, { kind: 'file', path: 'docs/brief.md' }] } },
  approvals: { merge: true },
  billing:   { mode: 'api' },
  agent:     { vendor: 'example-agent', program: { follows: 'machine' } },
};

describe('BoardPipelineMappingUtil.pipelineDefinitionOf', () => {
  test('maps a pipeline field by field, its absent fields absent', () => {
    expect(BoardPipelineMappingUtil.pipelineDefinitionOf(PIPELINE)).toEqual(PIPELINE);
  });

  test('maps the ticket writing route, the spec and plan approvals, the document agents and the documents each role reads', () => {
    const specThenPlan: Pipeline = {
      ...PIPELINE,
      agents: {
        specAgent: { model: 'sonnet', effort: 'medium' },
        planAgent: { instructions: [{ kind: 'constitution' }, { kind: 'default-brief', role: 'planAgent' }] },
        builder:   { documents: { plan: 'never' } },
        reviewer:  { documents: { spec: 'always', plan: 'if-person-approved' } },
      },
      approvals: {
        tickets: true, merge: true, spec: false, plan: true
      },
      ticketWriting: 'spec-then-plan',
    };

    expect(BoardPipelineMappingUtil.pipelineDefinitionOf(specThenPlan)).toEqual(specThenPlan);
  });

  test('names no field the pipeline leaves absent', () => {
    const minimal: Pipeline = {
      version: 5, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
    };
    expect(Object.keys(BoardPipelineMappingUtil.pipelineDefinitionOf(minimal))).toEqual(['version', 'prepare', 'gates', 'phases']);
  });
});

describe('BoardPipelineMappingUtil.appliedPipelineOf', () => {
  test('maps each reading verdict with the fields it carries', () => {
    expect(BoardPipelineMappingUtil.appliedPipelineOf({ readingVerdict: 'absent' })).toEqual({ readingVerdict: 'absent' });
    const notJson = { code: 'not-json', parserError: 'Unexpected end' } as const;
    expect(BoardPipelineMappingUtil.appliedPipelineOf({ readingVerdict: 'malformed', problem: notJson, fileText: '{' }))
      .toEqual({ readingVerdict: 'malformed', reason: 'it is not valid JSON (Unexpected end)', fileText: '{' });
    const application = {
      appliedRevision: 2, appliedAt: AT, appliedBy: 'user', constitutionCommit: null
    } as const;
    expect(BoardPipelineMappingUtil.appliedPipelineOf({
      readingVerdict: 'readable', pipeline: PIPELINE, contentHash: 'example-hash', fileText: '{}', application
    })).toEqual({
      readingVerdict: 'readable',
      pipeline:       PIPELINE,
      contentHash:    'example-hash',
      fileText:       '{}',
      application,
    });
  });

});

describe('BoardPipelineMappingUtil.pipelineSetupOf', () => {
  const setup: PipelineSetupFacts = {
    record: {
      formatVersion: 6,
      setupId:       'S2',
      stepStates:    {
        billing: 'done', research: 'done', constitution: 'done', pipeline: 'done', apply: 'in-progress'
      },
      currentStep:                'apply',
      shownStep:                  'pipeline',
      leftAt:                     '2026-11-12T10:00:00+01:00',
      billing:                    { mode: 'subscription' },
      agent:                      { vendor: 'example-agent', program: { follows: 'machine' } },
      agentNotFound:              null,
      agentJobId:                 null,
      snapshotCommit:             null,
      readyToContinue:            ['pipeline'],
      findings:                   [],
      questions:                  [],
      replacesUnreadablePipeline: true,
      applyRequest:               {
        draftRevision: 0, resumesBoard: true, through: 'command-line', commitJobId: 'J5', state: 'held', reason: 'dirty-checkout'
      },
      nextNumbers: { finding: 1, question: 1 },
      extra:       [['unknown-key', 1]],
    },
    draftRevision: 7,
    draftPipeline: null,
    summary:       {
      stackItemCount: 1, scriptCount: 2, answeredResearchQuestionCount: 0, prepareStepCount: 1, gateCountByPhase: { build: 2, review: 1, merge: 0 }, userEditsKeptCount: 3
    },
    openQuestionCount:    0,
    agentJobState:        null,
    mainMovedByCommits:   4,
    constitutionMarkdown: null,
    constitutionOutline:  null,
    annotations:          [],
    readByRoles:          ['builder'],
    applyState:           {
      draftRevision:       0,
      resumesBoard:        true,
      through:             'command-line',
      commitJobId:         'J5',
      state:               'held',
      reason:              'dirty-checkout',
      blockingFiles:       ['README.md'],
      ticketIdHoldingMain: null,
    },
    applyRefusal:     null,
    continueHold:     null,
    billingKey:       null,
    committedPaths:   [],
    storageAdapterId: 'files',
  };

  test('maps the record with no check as null, and none of its stored bookkeeping', () => {
    const document = BoardPipelineMappingUtil.pipelineSetupOf(setup);
    expect(document?.record.check).toBeNull();
    expect(document === null ? [] : ['formatVersion', 'nextNumbers', 'extra'].filter((field) => Object.hasOwn(document.record, field))).toEqual([]);
  });

  test('serves the five steps with pipeline, the step shown and when, one mode, and agent and design for older clients', () => {
    const document = BoardPipelineMappingUtil.pipelineSetupOf(setup);
    expect(document?.record).toMatchObject({
      mode:            'setup',
      baseContentHash: null,
      stepStates:      {
        agent: 'done', billing: 'done', research: 'done', constitution: 'done', design: 'done', pipeline: 'done', apply: 'in-progress'
      },
      currentStep:     'apply',
      shownStep:       'pipeline',
      leftAt:          '2026-11-12T10:00:00+01:00',
      agentNotFound:   null,
      readyToContinue: ['pipeline'],
      constitution:    null,
      draft:           null,
      draftRevision:   7,
      edits:           [],
    });
    expect(document === null ? [] : ['formatVersion', 'nextNumbers', 'extra'].filter((field) => Object.hasOwn(document.record, field))).toEqual([]);
  });

  test('serves the agent step in progress and why no agent was found, while the record holds none', () => {
    const agentNotFound = { cause: 'not-there', programPath: '/opt/example/bin/agent' };
    const document = BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, record: { ...setup.record, agent: null, agentNotFound } });
    expect([document?.record.stepStates.agent, document?.record.agentNotFound]).toEqual(['in-progress', agentNotFound]);
  });

  test('serves the hold of the current step with its count or its key variable, and none as null', () => {
    const held = (continueHold: PipelineSetupFacts['continueHold']): unknown => BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, continueHold })?.continueHold;
    expect(held({ kind: 'questions-open', count: 2 })).toEqual({ kind: 'questions-open', count: 2 });
    expect(held({ kind: 'api-key-not-set', keyVariableName: 'EXAMPLE_API_KEY' })).toEqual({ kind: 'api-key-not-set', keyVariableName: 'EXAMPLE_API_KEY' });
    expect(held({ kind: 'agent-reading' })).toEqual({ kind: 'agent-reading' });
    expect(held(null)).toBeNull();
  });

  test('serves the API key\'s presence by its variable, never a value', () => {
    const document = BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, billingKey: { keyVariableName: 'EXAMPLE_API_KEY', isSet: false } });
    expect(document?.billingKey).toEqual({ keyVariableName: 'EXAMPLE_API_KEY', isSet: false });
  });

  test('serves the paths Apply commits in the draft\'s order and the storage the draft names, or none without a draft', () => {
    const committedPaths = ['forge/constitution.md', 'forge/agents/builder.md'];
    expect(BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, committedPaths })?.apply).toEqual({ committedPaths, ticketArtifactStorage: { adapterId: 'files' } });
    expect(BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, storageAdapterId: null })?.apply).toEqual({ committedPaths: [], ticketArtifactStorage: null });
  });

  test('serves the setup\'s draft as the record\'s pipeline, which the contract still carries there', () => {
    const draftPipeline = {
      version: 5, prepare: [], gates: [{ name: 'tests', run: 'bun test' }], phases: { build: ['tests'], review: [], merge: [] }
    } as const;
    const document = BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, draftPipeline: structuredClone(draftPipeline) as never });
    expect(document?.record.draft).toMatchObject({ gates: [{ name: 'tests', run: 'bun test' }], phases: { build: ['tests'] } });
  });

  test('maps the facts around the record field by field', () => {
    const document = BoardPipelineMappingUtil.pipelineSetupOf(setup);
    expect(document?.summary).toEqual(setup.summary);
    // The contract carries no Apply's channel, which only the version records.
    const servedWithTheChannel: unknown = { ...document?.applyState, through: 'command-line' };
    expect(servedWithTheChannel).toEqual(setup.applyState);
    expect([document?.mainMovedByCommits, document?.readByRoles]).toEqual([4, ['builder']]);
    expect(document !== null && Object.hasOwn(document, 'entities')).toBe(false);
  });

  test('serves the Apply refusal as the command words it: the Board\'s, main\'s unreadable constitution, or null', () => {
    const boardRefusal = { reason: 'pipeline-moved', setupId: 'S2', appliedVersionNumber: 2 } as const;
    const refused = BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, applyRefusal: { kind: 'board-refusal', boardRefusal } });
    expect([refused?.applyRefusal?.code, refused?.applyRefusal?.fields]).toEqual(['pipeline-moved', { setupId: 'S2', appliedVersionNumber: 2 }]);
    expect(refused?.applyRefusal?.sentence).not.toBe('');
    const problem = { code: 'main-line-unresolved', mainLine: 'main' } as const;
    const unreadable = BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, applyRefusal: { kind: 'main-constitution-unreadable', problem } });
    expect([unreadable?.applyRefusal?.code, unreadable?.applyRefusal?.fields])
      .toEqual(['main-constitution-unreadable', { reason: 'the main line main does not resolve to a commit' }]);
    expect(BoardPipelineMappingUtil.pipelineSetupOf(setup)?.applyRefusal).toBeNull();
  });

  test('reads no open setup as null', () => {
    expect(BoardPipelineMappingUtil.pipelineSetupOf(null)).toBeNull();
  });
});

describe('BoardPipelineMappingUtil.pipelineHistoryOf', () => {
  test('maps each record the contract declares to its entry and drops a record of any other kind', () => {
    const records: LogRecord[] = [
      { kind: 'hephaestus-set', at: AT, fields: { state: 'running' } },
      {
        kind: 'pipeline-apply-cancelled', at: AT, setupId: 'S1', fields: { revision: 2, state: 'held' }
      },
      { kind: 'pipeline-gates-none', at: AT, fields: {} },
      { kind: 'pipeline-gates-ordered', at: AT, fields: { phase: 'review', names: ['test'] } },
      {
        kind: 'pipeline-setup-discarded', at: AT, setupId: 'S1', fields: {}
      },
    ];
    expect(BoardPipelineMappingUtil.pipelineHistoryOf(records)).toEqual([
      { kind: 'hephaestus-set', at: AT, fields: { state: 'running' } },
      { kind: 'pipeline-gates-none', at: AT },
      { kind: 'pipeline-gates-ordered', at: AT, fields: { phase: 'review', names: ['test'] } },
      { kind: 'pipeline-setup-discarded', at: AT, setupId: 'S1' },
    ]);
  });
});

describe('the pipeline facts beside the setup', () => {

  test('no flow reads null', () => {
    expect(BoardPipelineMappingUtil.pipelineFlowOf(null)).toBeNull();
  });

  test('serves a profile run by its gate\'s id beside the name the run executed it under', () => {
    expect(BoardPipelineMappingUtil.profileRunOf({
      profileRunId: 'P2', gateId: 'gate-3', gateName: 'Example tests', phase: 'merge', state: 'red', elapsedMilliseconds: 4200, cacheReport: 'miss'
    })).toEqual({
      profileRunId: 'P2', gateId: 'gate-3', gateName: 'Example tests', phase: 'merge', state: 'red', elapsedMilliseconds: 4200, cacheReport: 'miss'
    });
  });
});
