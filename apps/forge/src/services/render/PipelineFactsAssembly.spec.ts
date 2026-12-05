/**
 * The pipeline facts of the board state (`docs/reference/hephaestus-api.md`, "BoardState"): the stored pipeline, the setup facts, the flow
 * with its live occupants, models and efforts, gate cache marks and step run times; no case runs git.
 */
import { describe, expect, test } from 'bun:test';

import type { Draft }               from '../../domain/tracker-model/@types/Draft.ts';
import type { GatePhase }           from '../../domain/tracker-model/@types/GatePhase.ts';
import type { GateProfilesReading } from '../../domain/tracker-model/@types/GateProfile.ts';
import type {
  Airlock,
  GateCacheReport,
  GateRunCacheReports,
  Job
} from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord, LogRecordFieldsOf } from '../../domain/tracker-model/@types/LogRecord.ts';
import type { InstructionEntry, Pipeline }   from '../../domain/tracker-model/@types/Pipeline.ts';
import type { StoredPipelineRecords }        from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type {
  MainConstitutionReading,
  PipelineSetup,
  PipelineSetupReading,
  SetupQuestion
} from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Task }                                             from '../../domain/tracker-model/@types/Task.ts';
import type { Ticket }                                           from '../../domain/tracker-model/@types/Ticket.ts';
import { Board }                                                 from '../../domain/tracker-model/Board.ts';
import { noStoredPipelineRecords }                               from '../../domain/tracker-model/BoardRecords.ts';
import { createLogger }                                          from '../../domain/tracker-model/Logger.ts';
import { NO_IDENTIFIERS_ISSUED }                                 from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionOfPipelineUtil, type DefinitionBase } from '../../domain/tracker-model/utils/PipelineDefinitionOfPipelineUtil.ts';
import { PipelineDefinitionUtil }                                from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { pipelineVersionFixture, taskFixture, ticketFixture }    from '../../testing/BoardFixtures.ts';
import {
  INSTRUCTION_PREVIEW_LIMIT_CHARACTERS,
  PIPELINE_HISTORY_RECORDS_SHOWN,
  pipelineFactsOf,
  type MainLineTexts,
  type PipelineFactsInput
} from './PipelineFactsAssembly.ts';

const AT = '2026-11-12T10:00:00+01:00';

/** A running build job unless the case says otherwise. */
function jobFixture(changes: Partial<Job> & Pick<Job, 'id'>): Job {
  return {
    kind:               'build',
    role:               'builder',
    ticketIds:          [],
    parentJobId:        null,
    attempt:            1,
    target:             'main',
    state:              'running',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
    ...changes,
  };
}

const GATE_PHASES_ALL = { build: ['test'], review: ['test'], merge: ['test'] };

/** Review with its re-review, the merge train's re-review and gates in every phase, merge approval off. */
const FULL_PIPELINE: Pipeline = {
  version: 5,
  prepare: [],
  gates:   [{ name: 'test', run: 'bun test' }],
  phases:  GATE_PHASES_ALL,
  review:  { name: 'review', reReview: { thresholdLines: 200 } },
  airlock: { reReview: { thresholdLines: 200 } },
};


const MINIMAL_PIPELINE: Pipeline = {
  version: 5, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
};

function defaultDefinitionBaseOf(): DefinitionBase {
  return { definition: PipelineDefinitionUtil.defaultDefinitionOf(), identifiersIssued: { ...NO_IDENTIFIERS_ISSUED } };
}

/** The records of a board whose one applied version is the pipeline, with the board settings it names. */
function recordsOfPipeline(pipeline: Pipeline): StoredPipelineRecords {
  const { definition, identifiersIssued } = PipelineDefinitionOfPipelineUtil.definitionOf(pipeline, defaultDefinitionBaseOf());
  return {
    ...noStoredPipelineRecords(),
    versionsReading:      { verdict: 'readable', versions: [pipelineVersionFixture({ identifiersIssued, definition })] },
    boardSettingsReading: { verdict: 'readable', boardSettings: PipelineDefinitionOfPipelineUtil.boardSettingsOf(pipeline) },
  };
}

/** A pipeline as the store reads it back, the form a setup's draft compares with the applied version in. */
function storedFormOf(pipeline: Pipeline): Pipeline {
  return PipelineDefinitionOfPipelineUtil.storedFormOf(pipeline, defaultDefinitionBaseOf());
}

const CONSTITUTION_MARKDOWN = [
  '# Example Agency constitution',
  '',
  '## Code',
  '- Write full names.',
  '  - Even in loops.',
  '- Keep files small.',
  '',
  '## Commits',
  '- Write full names.',
].join('\n');

const NO_TEXTS: MainLineTexts = { textOf: () => null, mainConstitution: () => ({ verdict: 'absent' }), mainMovedByCommitsOf: () => 0 };

function setupRecordOf(changes: Partial<PipelineSetup> = {}): PipelineSetup {
  return {
    formatVersion:   5,
    setupId:         'S1',
    mode:            'setup',
    baseContentHash: null,
    stepStates:      {
      agent: 'done', billing: 'done', research: 'done', constitution: 'in-progress', design: 'not-started', apply: 'not-started'
    },
    currentStep:                'constitution',
    billing:                    { mode: 'subscription' },
    agent:                      { vendor: 'example-agent', program: { follows: 'machine' } },
    agentJobId:                 'J4',
    snapshotCommit:             '1'.repeat(40),
    readyToContinue:            [],
    findings:                   [],
    questions:                  [],
    constitution:               null,
    draft:                      null,
    draftRevision:              0,
    edits:                      [],
    replacesUnreadablePipeline: false,
    applyRequest:               null,
    nextNumbers:                { finding: 1, question: 1, edit: 1 },
    extra:                      [],
    ...changes,
  };
}

function questionOf(questionId: string, subject: SetupQuestion['subject'], answered = false): SetupQuestion {
  return {
    questionId,
    step:        'design',
    subject,
    question:    'Example question?',
    context:     '',
    options:     [{ letter: 'a', text: 'Yes' }, { letter: 'b', text: 'No' }],
    recommended: ['a'],
    multiple:    false,
    answer:      answered ? { letters: ['a'], answeredAt: AT } : null,
  };
}

interface ExampleBoard {
  jobs?:       Job[];
  tickets?:    Ticket[];
  tasks?:      Task[];
  drafts?:     Draft[];
  logRecords?: LogRecord[];
}

function inputOf(changes: Partial<PipelineFactsInput> = {}, example: ExampleBoard = {}): PipelineFactsInput {
  const logRecords = example.logRecords ?? [];
  const board = new Board({
    progress: {
      trackerId: 'example-tracker-id', project: 'Example Agency', startedAt: AT, view: { kind: 'auto' }, nextTaskId: 9, tasks: example.tasks ?? [], jobs: example.jobs ?? [],
    },
    tickets:          example.tickets ?? [],
    epics:            [],
    drafts:           example.drafts ?? [],
    logger:           createLogger(() => undefined),
    storedLogRecords: logRecords,
  });
  return {
    board,
    pipelineRecords:      recordsOfPipeline(FULL_PIPELINE),
    pipelineFileText:     '{"version": 2}\n',
    pipelineSetupReading: { verdict: 'absent' },
    gateProfilesReading:  { verdict: 'absent' },
    logRecords,
    mainLine:             'main',
    mainLineTexts:        NO_TEXTS,
    instructionPathOf:    (pipeline, entry) => {
      if (entry.kind === 'constitution') return pipeline?.constitution?.path ?? '.forge/briefs/defaults/constitution.md';
      return entry.kind === 'default-brief' ? `.forge/briefs/defaults/${entry.role}.md` : entry.path;
    },
    defaultSettingsOf: () => ({ model: 'opus', effort: 'medium' }),
    generatedAt:       new Date(AT),
    ...changes,
  };
}

function launchedRecordOf(job: Job, at: string): LogRecord {
  return {
    kind:   'job-launched',
    at,
    jobId:  job.id,
    fields: {
      kind: job.kind, role: job.role, ticketIds: job.ticketIds, attempt: job.attempt, target: job.target, parentJobId: job.parentJobId
    },
  };
}

describe('the stored pipeline', () => {
  const applied = (constitutionCommit: string | null, at: string): LogRecord => ({
    kind:    'pipeline-applied',
    at,
    setupId: 'S1',
    fields:  {
      revision: 3, resumesBoard: false, changedFields: [], newFields: [], removedFields: [], constitutionCommit
    },
  });
  const APPLY_LOG = [applied(null, '2026-11-11T09:00:00+01:00'), applied('a'.repeat(40), '2026-11-11T10:00:00+01:00')];

  test('a readable pipeline carries its content hash, its text, the applied version\'s number and the commit of the Apply that wrote it', () => {
    const pipelineRecords = {
      ...noStoredPipelineRecords(),
      versionsReading: { verdict: 'readable', versions: [pipelineVersionFixture(), pipelineVersionFixture({ versionNumber: 4, appliedAt: AT })] },
    } as const;
    const facts = pipelineFactsOf(inputOf({ pipelineRecords }, { logRecords: APPLY_LOG }));
    expect(facts.pipeline).toMatchObject({
      readingVerdict: 'readable',
      fileText:       '{"version": 2}\n',
      application:    {
        appliedRevision: 4, appliedAt: AT, appliedBy: 'user', constitutionCommit: 'a'.repeat(40)
      },
    });
    expect(facts.pipelineRecord).toEqual({ appliedVersion: { verdict: 'readable', version: pipelineRecords.versionsReading.versions[1] }, draft: { verdict: 'absent' } });
    expect(facts.pipeline.readingVerdict === 'readable' && facts.pipeline.contentHash.length > 0).toBe(true);
  });

  test('a version an Update or a rollback wrote names no constitution commit', () => {
    for (const application of ['update-pipeline', 'rollback'] as const) {
      const pipelineRecords = {
        ...noStoredPipelineRecords(),
        versionsReading: { verdict: 'readable', versions: [pipelineVersionFixture(), pipelineVersionFixture({ versionNumber: 2, application })] },
      } as const;
      const facts = pipelineFactsOf(inputOf({ pipelineRecords }, { logRecords: APPLY_LOG }));
      expect(facts.pipeline).toMatchObject({ readingVerdict: 'readable', application: { appliedRevision: 2, constitutionCommit: null } });
    }
  });

  test('no stored version is no pipeline; older or malformed versions or board settings carry the text and draw nothing', () => {
    const recordsWith = (changes: Partial<StoredPipelineRecords>) => pipelineFactsOf(inputOf({ pipelineRecords: { ...noStoredPipelineRecords(), ...changes } }));
    expect(recordsWith({}).pipeline).toEqual({ readingVerdict: 'absent' });
    expect(recordsWith({}).pipelineFlow).toBeNull();
    const older = recordsWith({ versionsReading: { verdict: 'older', location: '/example/versions/1.json' } });
    expect(older.pipeline).toEqual({ readingVerdict: 'older', fileText: '{"version": 2}\n' });
    expect(older.pipelineRecord.appliedVersion).toEqual({ verdict: 'older' });
    const problem = { code: 'not-a-list', field: 'gates' } as const;
    const malformedSettings = recordsWith({
      versionsReading:      { verdict: 'readable', versions: [pipelineVersionFixture()] },
      boardSettingsReading: { verdict: 'malformed', location: '/example/board-settings.json', problem },
    });
    expect(malformedSettings.pipeline).toEqual({ readingVerdict: 'malformed', problem, fileText: '{"version": 2}\n' });
    expect(malformedSettings.pipelineFlow).toBeNull();
  });
});

describe('the setup facts', () => {
  test('count the findings, answered questions, prepare steps, gates and User\'s kept edits, with the agent job\'s state', () => {
    const record = setupRecordOf({
      findings: [
        {
          findingId: 'F1', topic: 'stack', label: 'Bun', value: null, sourcePaths: [], script: null, needsRecheck: false
        },
        {
          findingId:   'F2',
          topic:       'scripts',
          label:       'test',
          value:       null,
          sourcePaths: [],
          script:      {
            name: 'test', run: 'bun test', meaning: 'Example tests', gateCandidate: 'gate', needs: []
          },
          needsRecheck: false,
        },
      ],
      questions: [questionOf('Q1', null, true), questionOf('Q2', null), { ...questionOf('Q3', null, true), step: 'research' }],
      draft:     { ...FULL_PIPELINE, prepare: [{ name: 'install', run: 'bun install' }] },
      edits:     [
        {
          editId: 'E1', by: 'user', field: 'review', summary: 'Example', undone: false
        },
        {
          editId: 'E2', by: 'user', field: 'airlock', summary: 'Example', undone: true
        },
        {
          editId: 'E3', by: 'agent', field: 'gate:test', summary: 'Example', undone: false
        },
      ],
    });
    const facts = pipelineFactsOf(inputOf({
      pipelineSetupReading: { verdict: 'readable', setup: record },
      mainLineTexts:        { ...NO_TEXTS, mainMovedByCommitsOf: (snapshotCommit) => (snapshotCommit === '1'.repeat(40) ? 3 : 0) },
    }, {
      jobs: [jobFixture({
        id: 'J4', kind: 'pipeline-agent', role: 'pipeline-agent', target: null
      })]
    }));
    expect(facts.pipelineSetup).toMatchObject({
      summary: {
        stackItemCount: 1, scriptCount: 1, answeredResearchQuestionCount: 1, prepareStepCount: 1, gateCountByPhase: { build: 1, review: 1, merge: 1 }, userEditsKeptCount: 1,
      },
      openQuestionCount:    1,
      agentJobState:        'running',
      mainMovedByCommits:   3,
      constitutionMarkdown: null,
      applyState:           null,
    });
    expect(pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: record } })).pipelineSetup?.agentJobState).toBeNull();
  });

  test('the constitution is served as stored, byte for byte, outlined by its ## lines and top-level - items, and each annotation carries its line index', () => {
    const record = setupRecordOf({
      constitution: {
        markdown:    CONSTITUTION_MARKDOWN,
        annotations: [
          {
            lineText: '- Write full names.', occurrence: 2, kind: 'research', path: null
          },
          {
            lineText: '- Keep files small.', occurrence: 1, kind: 'contributing', path: 'CONTRIBUTING.md'
          },
          {
            lineText: '- Keep files small.', occurrence: 2, kind: 'research', path: null
          },
        ],
        draftedFrom: { contributing: true, research: true, installedDefault: false },
        baseBlob:    null,
        revision:    1,
      },
    });
    const setup = pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: record } })).pipelineSetup;
    expect(setup?.constitutionMarkdown).toBe(CONSTITUTION_MARKDOWN);
    expect(setup?.constitutionOutline).toEqual({ sectionCount: 2, ruleCount: 3 });
    expect(setup?.annotations.map(({ lineText, lineIndex }) => [lineText, lineIndex])).toEqual([['- Write full names.', 8], ['- Keep files small.', 5]]);
  });

  test('name the roles whose instruction lists hold the constitution, from the draft', () => {
    const draft: Pipeline = {
      ...MINIMAL_PIPELINE,
      agents: { builder: { instructions: [{ kind: 'default-brief', role: 'builder' }] }, productOwner: { instructions: [{ kind: 'constitution' }] } },
    };
    const setup = pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf({ draft }) } })).pipelineSetup;
    expect(setup?.readByRoles).toContain('productOwner');
    expect(setup?.readByRoles).not.toContain('builder');
  });

  test('a held Apply carries the blocking files of its newest held record and the ticket whose Airlock job holds main', () => {
    const held = (blockingFiles: string[]): LogRecord => ({
      kind: 'pipeline-apply-held', at: AT, setupId: 'S1', fields: { reason: 'dirty-checkout', blockingFiles }
    });
    const record = setupRecordOf({
      applyRequest: {
        draftRevision: 2, resumesBoard: false, commitJobId: null, state: 'held', reason: 'dirty-checkout'
      },
    });
    const airlockJob = jobFixture({
      id:        'J7',
      kind:      'merge',
      role:      null,
      ticketIds: ['014'],
      state:     'merging',
      airlock:   {
        target: 'main', targetTip: '2'.repeat(40), branchTip: '3'.repeat(40), phase: 'gating'
      }
    });
    const facts = pipelineFactsOf(inputOf(
      { pipelineSetupReading: { verdict: 'readable', setup: record } },
      { jobs: [airlockJob], logRecords: [held(['old.md']), held(['CONSTITUTION.md'])] },
    ));
    expect(facts.pipelineSetup?.applyState).toEqual({
      draftRevision: 2, resumesBoard: false, commitJobId: null, state: 'held', reason: 'dirty-checkout', blockingFiles: ['CONSTITUTION.md'], ticketIdHoldingMain: '014',
    });
  });
});

describe('the flow', () => {
  test('is a proposal in a first setup, an edit in an update, live with no record, and absent while a record has no draft', () => {
    const stageOf = (setup: PipelineSetup | null) => {
      const pipelineSetupReading: PipelineSetupReading = setup === null ? { verdict: 'absent' } : { verdict: 'readable', setup };
      return pipelineFactsOf(inputOf({ pipelineSetupReading })).pipelineFlow?.toolbarStage ?? null;
    };
    expect(stageOf(setupRecordOf({ draft: MINIMAL_PIPELINE }))).toBe('proposal');
    expect(stageOf(setupRecordOf({ mode: 'update', draft: FULL_PIPELINE }))).toBe('editing');
    expect(stageOf(null)).toBe('live');
    expect(stageOf(setupRecordOf())).toBeNull();
  });

  test('lists each changed field with the newest edit that is not undone, and a constitution main does not hold', () => {
    const draft = storedFormOf({ ...FULL_PIPELINE, review: { name: 'careful review', reReview: { thresholdLines: 200 } } });
    const record = setupRecordOf({
      mode:  'update',
      draft,
      edits: [
        {
          editId: 'E1', by: 'agent', field: 'review', summary: 'Example', undone: false
        },
        {
          editId: 'E2', by: 'user', field: 'review', summary: 'Example', undone: false
        },
        {
          editId: 'E3', by: 'user', field: 'review', summary: 'Example', undone: true
        },
      ],
      constitution: {
        markdown: CONSTITUTION_MARKDOWN, annotations: [], draftedFrom: { contributing: true, research: true, installedDefault: false }, baseBlob: null, revision: 1
      },
    });
    const changeListWith = (mainConstitution: MainConstitutionReading) => pipelineFactsOf(inputOf({
      pipelineSetupReading: { verdict: 'readable', setup: record },
      mainLineTexts:        { ...NO_TEXTS, mainConstitution: () => mainConstitution },
    })).pipelineFlow?.changeList;
    expect(changeListWith({ verdict: 'absent' })).toEqual([
      { field: 'review', changeKind: 'changed', editId: 'E2' },
      { field: 'constitution', changeKind: 'changed', editId: null },
    ]);
    expect(changeListWith({ verdict: 'read', constitution: { path: 'CONSTITUTION.md', markdown: CONSTITUTION_MARKDOWN, blob: 'b'.repeat(40) } })).toEqual([
      { field: 'review', changeKind: 'changed', editId: 'E2' },
    ]);
  });

  test('marks a node with the questions on it, by node id or kind, and each gates node with the questions on its gates', () => {
    const record = setupRecordOf({
      draft:     FULL_PIPELINE,
      questions: [
        questionOf('Q1', { kind: 'node', reference: 'builder' }),
        questionOf('Q2', { kind: 'gate', reference: 'test' }),
        questionOf('Q3', { kind: 'node', reference: 'review' }),
      ],
    });
    const nodes = pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: record } })).pipelineFlow?.nodes ?? [];
    const questionIdsOf = (nodeId: string) => nodes.find((node) => node.nodeId === nodeId)?.questionIds;
    expect([questionIdsOf('builder'), questionIdsOf('review'), questionIdsOf('gates-build'), questionIdsOf('gates-merge'), questionIdsOf('merge-before-review')])
      .toEqual([['Q1'], ['Q3'], ['Q2'], ['Q2'], []]);
  });

  test('resolves each instruction entry of a setup\'s draft to its file name and its text on main, cut at the preview limit', () => {
    const longText = 'x'.repeat(INSTRUCTION_PREVIEW_LIMIT_CHARACTERS + 1);
    const instructions: InstructionEntry[] = [{ kind: 'constitution' }, { kind: 'file', path: 'docs/long.md' }];
    const pipeline: Pipeline = { ...FULL_PIPELINE, constitution: { path: 'CONSTITUTION.md' }, agents: { builder: { instructions } } };
    const facts = pipelineFactsOf(inputOf({
      pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf({ draft: pipeline }) },
      mainLineTexts:        { ...NO_TEXTS, textOf: (path) => (path === 'docs/long.md' ? longText : null) },
    }));
    const entries = facts.pipelineFlow?.nodes.find((node) => node.nodeId === 'builder')?.instructionEntries ?? [];
    expect(entries.map(({ fileName, text, textIsCut }) => ({ fileName, length: text?.length ?? null, textIsCut })))
      .toEqual([
        { fileName: 'CONSTITUTION.md', length: null, textIsCut: false },
        { fileName: 'long.md', length: INSTRUCTION_PREVIEW_LIMIT_CHARACTERS, textIsCut: true },
      ]);
  });

  test('names the tickets in flight, which take the new pipeline at their next gate run', () => {
    const tickets = [
      ticketFixture({ id: '001', status: 'committed' }),
      ticketFixture({ id: '002', status: 'in-progress' }),
      ticketFixture({ id: '003', status: 'in-review' }),
      ticketFixture({ id: '004', status: 'delivered' }),
    ];
    expect(pipelineFactsOf(inputOf({}, { tickets })).pipelineFlow?.ticketIdsInFlight).toEqual(['002', '003']);
  });
});

describe('the live occupants', () => {
  const airlockOf = (phase: Airlock['phase']): Airlock => ({
    target: 'main', targetTip: '2'.repeat(40), branchTip: '3'.repeat(40), phase
  });

  function nodeOfTicket(pipeline: Pipeline, jobs: Job[], ticketId: string): string | undefined {
    const facts = pipelineFactsOf(inputOf({ pipelineRecords: recordsOfPipeline(pipeline) }, { jobs }));
    return facts.pipelineFlow?.occupants.find((occupant) => occupant.occupantId === ticketId)?.nodeId;
  }

  test('a build job stands on the builder, on the build gates while gating', () => {
    expect(nodeOfTicket(FULL_PIPELINE, [jobFixture({ id: 'J1', ticketIds: ['001'] })], '001')).toBe('builder');
    expect(nodeOfTicket(FULL_PIPELINE, [jobFixture({ id: 'J1', ticketIds: ['001'], state: 'gating' })], '001')).toBe('gates-build');
    expect(nodeOfTicket(MINIMAL_PIPELINE, [jobFixture({ id: 'J1', ticketIds: ['001'], state: 'gating' })], '001')).toBe('builder');
  });

  test('a review job catching up with main sits on the merge before review, then on review, its gates and its re-review', () => {
    const reviewJob = (changes: Partial<Job>): Job => jobFixture({
      id: 'J2', kind: 'review', role: 'reviewer', ticketIds: ['002'], ...changes
    });
    expect(nodeOfTicket(FULL_PIPELINE, [reviewJob({ state: 'preparing' })], '002')).toBe('merge-before-review');
    expect(nodeOfTicket(FULL_PIPELINE, [reviewJob({})], '002')).toBe('review');
    expect(nodeOfTicket(FULL_PIPELINE, [reviewJob({ state: 'gating' })], '002')).toBe('gates-review');
    expect(nodeOfTicket(FULL_PIPELINE, [reviewJob({ role: 're-reviewer' })], '002')).toBe('re-review');
  });

  test('a bring-up stands on User\'s code review, which it brings the branch up to date for, gating or not', () => {
    const withMergeApproval: Pipeline = { ...FULL_PIPELINE, approvals: { merge: true } };
    const bringUp = (state: Job['state']): Job[] => [jobFixture({
      id: 'J9', kind: 'bring-up', role: 'reviewer', ticketIds: ['009'], state
    })];
    expect(nodeOfTicket(withMergeApproval, bringUp('running'), '009')).toBe('human-code-review');
    expect(nodeOfTicket(withMergeApproval, bringUp('gating'), '009')).toBe('human-code-review');
  });

  test('a spec agent stands on Spec and a plan agent on Plan, where the spec-then-plan route draws them, and nowhere on one ticket', () => {
    const documentAgent = (role: Job['role']): Job[] => [jobFixture({
      id: 'J8', kind: 'document-agent', role, ticketIds: ['008']
    })];
    const specThenPlan: Pipeline = { ...FULL_PIPELINE, ticketWriting: 'spec-then-plan' };
    expect(nodeOfTicket(specThenPlan, documentAgent('spec-agent'), '008')).toBe('spec-writing');
    expect(nodeOfTicket(specThenPlan, documentAgent('plan-agent'), '008')).toBe('plan-writing');
    expect(nodeOfTicket(FULL_PIPELINE, documentAgent('spec-agent'), '008')).toBeUndefined();
  });

  test('the Ticket step\'s agent stands on the ticket\'s creation, and the editing agent of a hook\'s file on no node of its own', () => {
    const documentAgent = (role: Job['role']): Job[] => [jobFixture({
      id: 'J8', kind: 'document-agent', role, ticketIds: ['008'], fileName: role === 'editing-agent' ? 'scan.md' : 'ticket.md'
    })];
    const specThenPlan: Pipeline = { ...FULL_PIPELINE, ticketWriting: 'spec-then-plan' };
    expect(nodeOfTicket(FULL_PIPELINE, documentAgent('ticket-writer'), '008')).toBe('ticket-creation');
    expect(nodeOfTicket(specThenPlan, documentAgent('editing-agent'), '008')).not.toBe('spec-writing');
  });

  test('an Airlock job stands where its phase is, and the constitution commit job is no occupant', () => {
    const mergeJob = (phase: NonNullable<Job['airlock']>['phase']): Job[] => [jobFixture({
      id: 'J5', kind: 'merge', role: null, ticketIds: ['005'], state: 'merging', airlock: airlockOf(phase)
    })];
    expect(['merge-in', 'resolving', 're-reviewing', 'gating', 'fixing', 'landing'].map((phase) => nodeOfTicket(FULL_PIPELINE, mergeJob(phase as 'merge-in'), '005')))
      .toEqual(['merge-in-airlock', 'merge-in-airlock', 're-review-in-airlock', 'gates-merge', 'merge-in-airlock', 'fast-forward-main']);
    const commitJob = jobFixture({
      id: 'J6', kind: 'constitution-commit', role: null, ticketIds: [], state: 'merging', airlock: airlockOf('committing')
    });
    expect(pipelineFactsOf(inputOf({}, { jobs: [commitJob] })).pipelineFlow?.occupants).toEqual([]);
  });

  test('a filing draft being written and a draft ticket its product owner filed sit on ticket creation, since their start', () => {
    const productOwner = jobFixture({
      id: 'J7', kind: 'product-owner', role: 'product-owner', target: null
    });
    const draft: Draft = {
      id:                 'D3',
      title:              'Example basket',
      request:            'Example request',
      openedAt:           '2026-11-12T09:00:00+01:00',
      claim:              { owner: 'J7', claimedAt: '2026-11-12T09:10:00+01:00' },
      notes:              [],
      questions:          [],
      nextNoteNumber:     1,
      nextQuestionNumber: 1,
      extra:              [],
    };
    const unclaimed: Draft = { ...draft, id: 'D4', claim: null };
    const facts = pipelineFactsOf(inputOf({}, {
      jobs:       [productOwner],
      drafts:     [draft, unclaimed],
      tickets:    [ticketFixture({ id: '009', status: 'draft', filedByJob: 'J7' })],
      logRecords: [launchedRecordOf(productOwner, '2026-11-12T09:05:00+01:00')],
    }));
    expect(facts.pipelineFlow?.occupants).toEqual([
      {
        occupantKind: 'draft', occupantId: 'D3', nodeId: 'ticket-creation', jobId: 'J7', since: '2026-11-12T09:10:00+01:00'
      },
      {
        occupantKind: 'ticket', occupantId: '009', nodeId: 'ticket-creation', jobId: 'J7', since: '2026-11-12T09:05:00+01:00'
      },
    ]);
  });

  test('a job\'s tickets stand there since its newest launch, and a ticket queued with no job waits for the merge train', () => {
    const buildJob = jobFixture({ id: 'J1', ticketIds: ['001'] });
    const facts = pipelineFactsOf(inputOf({}, {
      jobs:  [buildJob],
      tasks: [taskFixture({
        id: 5, ticket: '005', status: 'reviewed', mergeQueued: true
      })],
      tickets:    [ticketFixture({ id: '001', status: 'in-progress' }), ticketFixture({ id: '005', status: 'in-review', task: 5 })],
      logRecords: [
        launchedRecordOf(buildJob, '2026-11-12T09:00:00+01:00'),
        launchedRecordOf(buildJob, '2026-11-12T09:30:00+01:00'),
        {
          kind: 'merge-queued', at: '2026-11-12T09:45:00+01:00', ticketId: '005', fields: { target: 'main' }
        },
      ],
    }));
    expect(facts.pipelineFlow?.occupants.map(({ occupantId, nodeId, since }) => ({ occupantId, nodeId, since }))).toEqual([
      { occupantId: '001', nodeId: 'builder', since: '2026-11-12T09:30:00+01:00' },
      { occupantId: '005', nodeId: 'ready-for-airlock', since: '2026-11-12T09:45:00+01:00' },
    ]);
  });

  test('a proposal or an edit has no occupants', () => {
    const facts = pipelineFactsOf(inputOf(
      { pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf({ mode: 'update', draft: FULL_PIPELINE }) } },
      { jobs: [jobFixture({ id: 'J1', ticketIds: ['001'] })] },
    ));
    expect(facts.pipelineFlow?.occupants).toEqual([]);
  });
});

describe('the choices, profile runs and history', () => {
  test('every model and effort in their order (Q9)', () => {
    expect(pipelineFactsOf(inputOf()).pipelineChoices).toEqual({ models: ['haiku', 'sonnet', 'opus', 'fable'], efforts: ['low', 'medium', 'high', 'xhigh', 'max'] });
  });

  test('the pipeline agent\'s default pair, as the launch resolves it, with no draft to name one', () => {
    const facts = pipelineFactsOf(inputOf({ defaultSettingsOf: (role) => (role === 'pipelineAgent' ? { model: 'fable', effort: 'max' } : { model: 'haiku', effort: 'low' }) }));
    expect(facts.pipelineAgentDefaults).toEqual({ model: 'fable', effort: 'max' });
  });

  test('each stored profile run as its state and elapsed time; none from a file the board cannot use', () => {
    const gateProfilesReading: GateProfilesReading = {
      verdict:  'readable',
      profiles: {
        formatVersion: 2,
        nextRunNumber: 2,
        runs:          [{
          profileRunId:        'P1',
          gateId:              'gate-1',
          fromDraft:           false,
          phase:               'build',
          gate:                { name: 'test', run: 'bun test' },
          gateHash:            'h',
          prepare:             [],
          state:               'passed',
          stopRequested:       false,
          elapsedMilliseconds: 1200,
        }],
        extra: [],
      },
    };
    expect(pipelineFactsOf(inputOf({ gateProfilesReading })).profileRuns).toEqual([{
      profileRunId: 'P1', gateId: 'gate-1', gateName: 'test', phase: 'build', state: 'passed', elapsedMilliseconds: 1200, cacheReport: null
    }]);
    expect(pipelineFactsOf(inputOf({ gateProfilesReading: { verdict: 'malformed', problem: { code: 'missing', field: 'runs' } } })).profileRuns).toEqual([]);
  });

  describe('the gates\' cache marks', () => {
    function gateRanRecordOf(phase: GatePhase, gates: GateRunCacheReports['gates']): LogRecord {
      return {
        kind:   'gate-ran',
        at:     AT,
        fields: {
          tree: 'example-tree', outcome: 'passed', cached: false, cacheReports: { phase, gates }
        }
      };
    }

    function profiledRecordOf(gateName: string, phase: GatePhase): LogRecord {
      return {
        kind:         'gate-profiled',
        at:           AT,
        profileRunId: 'P1',
        fields:       {
          gateName, phase, state: 'passed', elapsedMilliseconds: 400
        }
      };
    }

    function profilesReadingOf(gateName: string, phase: GatePhase, cacheReport: GateCacheReport | null): GateProfilesReading {
      return {
        verdict:  'readable',
        profiles: {
          formatVersion: 2,
          nextRunNumber: 2,
          runs:          [{
            profileRunId:        'P1',
            gateId:              'gate-1',
            fromDraft:           false,
            phase,
            gate:                { name: gateName, run: 'bun run verify' },
            gateHash:            'h',
            prepare:             [],
            state:               'passed',
            stopRequested:       false,
            elapsedMilliseconds: 400,
            ...(cacheReport === null ? {} : { cacheReport }),
          }],
          extra: [],
        },
      };
    }

    test('mark each gate whose newest job run reported a hit, a partial or a miss in its phase, and no gate that reported nothing', () => {
      const logRecords = [
        gateRanRecordOf('build', [{ gateName: 'verify', cacheReport: 'miss' }, { gateName: 'lint', cacheReport: 'hit' }]),
        gateRanRecordOf('build', [{ gateName: 'verify', cacheReport: 'hit' }, { gateName: 'lint', cacheReport: null }]),
        gateRanRecordOf('merge', [{ gateName: 'audit', cacheReport: 'partial' }]),
      ];

      expect(pipelineFactsOf(inputOf({ logRecords })).gateCacheMarks).toEqual([
        { gateName: 'verify', phase: 'build', cacheReport: 'hit' },
        { gateName: 'audit', phase: 'merge', cacheReport: 'partial' },
      ]);
    });

    test('take the run that ended last, a profile run or a job\'s, and keep a profile\'s mark the log does not name', () => {
      const gateProfilesReading = profilesReadingOf('verify', 'build', 'partial');
      const jobRun = gateRanRecordOf('build', [{ gateName: 'verify', cacheReport: 'hit' }]);
      const profiled = profiledRecordOf('verify', 'build');
      const marksOf = (logRecords: LogRecord[]) => pipelineFactsOf(inputOf({ logRecords, gateProfilesReading })).gateCacheMarks;

      expect([marksOf([]), marksOf([profiled, jobRun]), marksOf([jobRun, profiled])]).toEqual([
        [{ gateName: 'verify', phase: 'build', cacheReport: 'partial' }],
        [{ gateName: 'verify', phase: 'build', cacheReport: 'hit' }],
        [{ gateName: 'verify', phase: 'build', cacheReport: 'partial' }],
      ]);
    });

    test('mark nothing on a board whose gates never reported', () => {
      const unreported: LogRecord = { kind: 'gate-ran', at: AT, fields: { tree: 'example-tree', outcome: 'passed', cached: false } };
      expect(pipelineFactsOf(inputOf({ logRecords: [unreported], gateProfilesReading: profilesReadingOf('verify', 'build', null) })).gateCacheMarks).toEqual([]);
    });
  });

  describe('the step run times', () => {
    function stepRanRecordOf(at: string, fields: LogRecordFieldsOf<'pipeline-step-ran'>): LogRecord {
      return { kind: 'pipeline-step-ran', at, fields };
    }

    const FIRST_AT = '2026-11-19T09:00:00+01:00';
    const LATER_AT = '2026-11-19T10:00:00+01:00';

    test('serve the newest run of each step, kept apart by phase, an install step with no phase', () => {
      const logRecords = [
        stepRanRecordOf(FIRST_AT, {
          stepKind: 'gate', stepName: 'verify', phase: 'build', runMilliseconds: 9000, ending: 'failed'
        }),
        stepRanRecordOf(FIRST_AT, {
          stepKind: 'gate', stepName: 'verify', phase: 'merge', runMilliseconds: 7000, ending: 'passed'
        }),
        stepRanRecordOf(FIRST_AT, {
          stepKind: 'prepare', stepName: 'install', runMilliseconds: 61_000, ending: 'passed'
        }),
        stepRanRecordOf(LATER_AT, {
          stepKind: 'gate', stepName: 'verify', phase: 'build', runMilliseconds: 900_000, ending: 'time-bound'
        }),
      ];

      expect(pipelineFactsOf(inputOf({ logRecords })).stepRunTimes).toEqual([
        {
          stepKind: 'gate', stepName: 'verify', phase: 'build', runMilliseconds: 900_000, ending: 'time-bound', at: LATER_AT
        },
        {
          stepKind: 'gate', stepName: 'verify', phase: 'merge', runMilliseconds: 7000, ending: 'passed', at: FIRST_AT
        },
        {
          stepKind: 'prepare', stepName: 'install', runMilliseconds: 61_000, ending: 'passed', at: FIRST_AT
        },
      ]);
    });

    test('keep a prepare step and a gate of one name apart', () => {
      const logRecords = [
        stepRanRecordOf(FIRST_AT, {
          stepKind: 'prepare', stepName: 'build', phase: 'build', runMilliseconds: 20_000, ending: 'passed'
        }),
        stepRanRecordOf(FIRST_AT, {
          stepKind: 'gate', stepName: 'build', phase: 'build', runMilliseconds: 30_000, ending: 'failed'
        }),
      ];

      expect(pipelineFactsOf(inputOf({ logRecords })).stepRunTimes).toEqual([
        {
          stepKind: 'prepare', stepName: 'build', phase: 'build', runMilliseconds: 20_000, ending: 'passed', at: FIRST_AT
        },
        {
          stepKind: 'gate', stepName: 'build', phase: 'build', runMilliseconds: 30_000, ending: 'failed', at: FIRST_AT
        },
      ]);
    });

    test('serve none on a board whose log holds no step run', () => {
      expect(pipelineFactsOf(inputOf({ logRecords: [] })).stepRunTimes).toEqual([]);
    });
  });

  test('the newest pipeline records first, without a setup\'s own steps, and no more than the list shows', () => {
    const resumed: LogRecord = { kind: 'hephaestus-set', at: AT, fields: { state: 'running' } };
    const finding: LogRecord = {
      kind: 'pipeline-finding-recorded', at: AT, setupId: 'S1', fields: { findingId: 'F1', topic: 'stack' }
    };
    const removed = (name: string): LogRecord => ({ kind: 'pipeline-gate-removed', at: AT, fields: { name } });
    const records = [...Array.from({ length: PIPELINE_HISTORY_RECORDS_SHOWN }, (_unused, i) => removed(`gate-${String(i)}`)), finding, resumed];
    const history = pipelineFactsOf(inputOf({}, { logRecords: records })).pipelineHistory;
    expect(history).toHaveLength(PIPELINE_HISTORY_RECORDS_SHOWN);
    expect(history[0]).toEqual(resumed);
    expect(history.some((record) => record.kind === 'pipeline-finding-recorded')).toBe(false);
  });
});
