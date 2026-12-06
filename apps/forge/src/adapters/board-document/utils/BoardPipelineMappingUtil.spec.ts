/**
 * The board's pipeline facts against the contract's pipeline documents: the board settings and the setup record with its hold, its key and
 * Apply's files and version map field by field; an absent optional field stays absent, and stored bookkeeping stays out.
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineSetupFacts }  from '../../../domain/tracker-model/@types/PipelineFacts.ts';
import { BoardPipelineMappingUtil } from './BoardPipelineMappingUtil.ts';

describe('BoardPipelineMappingUtil.boardSettingsOf', () => {
  test('serves the stored billing and the Assistant\'s switch, and none with no settings stored', () => {
    expect(BoardPipelineMappingUtil.boardSettingsOf({ formatVersion: 1, billing: { mode: 'api', maxBudgetUsd: 4 }, assistant: true }))
      .toEqual({ billing: { mode: 'api', maxBudgetUsd: 4 }, assistantIsOn: true });
    expect(BoardPipelineMappingUtil.boardSettingsOf({ formatVersion: 1 })).toEqual({ billing: null, assistantIsOn: false });
    expect(BoardPipelineMappingUtil.boardSettingsOf(null)).toEqual({ billing: null, assistantIsOn: false });
  });
});

describe('BoardPipelineMappingUtil.pipelineSetupOf', () => {
  const setup: PipelineSetupFacts = {
    record: {
      formatVersion: 7,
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
    summary:       {
      stackItemCount: 1, scriptCount: 2, answeredResearchQuestionCount: 0, prepareStepCount: 1, gateCountByPhase: { build: 2, review: 1, merge: 0 }, userEditsKeptCount: 3
    },
    openQuestionCount:    0,
    agentJobState:        null,
    mainMovedByCommits:   4,
    constitutionMarkdown: null,
    constitutionOutline:  null,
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
    applyRefusal:       null,
    continueHold:       null,
    billingKey:         null,
    committedPaths:     [],
    storageAdapterId:   'files',
    applyVersionNumber: 3,
  };

  test('maps the record with no check as null, and none of its stored bookkeeping', () => {
    const document = BoardPipelineMappingUtil.pipelineSetupOf(setup);
    expect(document?.record.check).toBeNull();
    expect(document === null ? [] : ['formatVersion', 'nextNumbers', 'extra'].filter((field) => Object.hasOwn(document.record, field))).toEqual([]);
  });

  test('serves the five steps, the step shown and when', () => {
    const document = BoardPipelineMappingUtil.pipelineSetupOf(setup);
    expect(document?.record).toMatchObject({
      stepStates: {
        billing: 'done', research: 'done', constitution: 'done', pipeline: 'done', apply: 'in-progress'
      },
      currentStep:     'apply',
      shownStep:       'pipeline',
      leftAt:          '2026-11-12T10:00:00+01:00',
      agentNotFound:   null,
      readyToContinue: ['pipeline'],
      draftRevision:   7,
    });
    expect(document === null ? [] : ['formatVersion', 'nextNumbers', 'extra'].filter((field) => Object.hasOwn(document.record, field))).toEqual([]);
  });

  test('serves why no agent was found, while the record holds none', () => {
    const agentNotFound = { cause: 'not-there', programPath: '/opt/example/bin/agent' };
    const document = BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, record: { ...setup.record, agent: null, agentNotFound } });
    expect([document?.record.agent, document?.record.agentNotFound]).toEqual([null, agentNotFound]);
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

  test('serves the paths Apply commits in the draft\'s order, the storage the draft names and the version Apply stores, or none without a draft', () => {
    const committedPaths = ['forge/constitution.md', 'forge/agents/builder.md'];
    const served = BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, committedPaths })?.apply;
    expect(served).toEqual({ committedPaths, ticketArtifactStorage: { adapterId: 'files' }, versionNumber: 3 });
    expect(BoardPipelineMappingUtil.pipelineSetupOf({ ...setup, storageAdapterId: null, applyVersionNumber: null })?.apply)
      .toEqual({ committedPaths: [], ticketArtifactStorage: null, versionNumber: null });
  });

  test('maps the facts around the record field by field', () => {
    const document = BoardPipelineMappingUtil.pipelineSetupOf(setup);
    expect(document?.summary).toEqual(setup.summary);
    // The contract carries no Apply's channel, which only the version records.
    const servedWithTheChannel: unknown = { ...document?.applyState, through: 'command-line' };
    expect(servedWithTheChannel).toEqual(setup.applyState);
    expect(document?.mainMovedByCommits).toBe(4);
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

describe('the pipeline facts beside the setup', () => {
  test('serves a profile run by its gate\'s id beside the name the run executed it under', () => {
    expect(BoardPipelineMappingUtil.profileRunOf({
      profileRunId: 'P2', gateId: 'gate-3', gateName: 'Example tests', phase: 'merge', state: 'red', elapsedMilliseconds: 4200, cacheReport: 'miss'
    })).toEqual({
      profileRunId: 'P2', gateId: 'gate-3', gateName: 'Example tests', phase: 'merge', state: 'red', elapsedMilliseconds: 4200, cacheReport: 'miss'
    });
  });
});
