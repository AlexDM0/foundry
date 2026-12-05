/**
 * The pipeline facts of the board state (`docs/reference/hephaestus-api.md`, "BoardState"): the board settings, the setup facts with the
 * Apply's refusal and the version it makes, the pipeline agent's defaults, gate cache marks and step run times; no case runs git.
 */
import { describe, expect, test } from 'bun:test';

import type { Draft }                                     from '../../domain/tracker-model/@types/Draft.ts';
import type { GatePhase }                                 from '../../domain/tracker-model/@types/GatePhase.ts';
import type { GateProfilesReading }                       from '../../domain/tracker-model/@types/GateProfile.ts';
import type { GateCacheReport, GateRunCacheReports, Job } from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord, LogRecordFieldsOf }              from '../../domain/tracker-model/@types/LogRecord.ts';
import {
  type BoardDocumentChange,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  PIPELINE_DRAFT_FORMAT_VERSION,
  type Pipeline,
  type PipelineDraftRecord
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { StoredPipelineRecords }                                   from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { PipelineSetup, SetupQuestion }                            from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Task }                                                    from '../../domain/tracker-model/@types/Task.ts';
import type { Ticket }                                                  from '../../domain/tracker-model/@types/Ticket.ts';
import { Board }                                                        from '../../domain/tracker-model/Board.ts';
import { noStoredPipelineRecords }                                      from '../../domain/tracker-model/BoardRecords.ts';
import { createLogger }                                                 from '../../domain/tracker-model/Logger.ts';
import { NO_IDENTIFIERS_ISSUED }                                        from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionOfPipelineUtil, type DefinitionBase }        from '../../domain/tracker-model/utils/PipelineDefinitionOfPipelineUtil.ts';
import { PipelineDefinitionUtil }                                       from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { boardDocumentPathOf }                                          from '../../shared/constants/BoardDocuments.ts';
import { pipelineVersionFixture }                                       from '../../testing/BoardFixtures.ts';
import { pipelineFactsOf, type MainLineTexts, type PipelineFactsInput } from './PipelineFactsAssembly.ts';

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

/** A setup's draft holding the pipeline's definition, with the changes and board documents a case gives it. */
function setupDraftOf(pipeline: Pipeline, changes: Partial<PipelineDraftRecord> = {}): PipelineDraftRecord {
  const { definition, identifiersIssued } = PipelineDefinitionOfPipelineUtil.definitionOf(pipeline, defaultDefinitionBaseOf());
  return {
    formatVersion:           PIPELINE_DRAFT_FORMAT_VERSION,
    definitionFormatVersion: PIPELINE_DEFINITION_FORMAT_VERSION,
    purpose:                 'setup',
    baseVersionNumber:       null,
    revision:                3,
    identifiersIssued,
    definition,
    changes:                 [],
    boardDocumentChanges:    [],
    leftDialogs:             [],
    ...changes,
  };
}

/** The draft's change of the constitution, written on a main line that held none. */
function constitutionChangeOf(markdown: string): BoardDocumentChange {
  return { document: { kind: 'constitution' }, change: { kind: 'write', markdown }, mainBlobWhenStarted: null };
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
    formatVersion: 7,
    setupId:       'S1',
    stepStates:    {
      billing: 'done', research: 'done', constitution: 'in-progress', pipeline: 'not-started', apply: 'not-started'
    },
    currentStep:                'constitution',
    shownStep:                  'constitution',
    leftAt:                     AT,
    billing:                    { mode: 'subscription' },
    agent:                      { vendor: 'example-agent', program: { follows: 'machine' } },
    agentNotFound:              null,
    agentJobId:                 'J4',
    snapshotCommit:             '1'.repeat(40),
    readyToContinue:            [],
    findings:                   [],
    questions:                  [],
    replacesUnreadablePipeline: false,
    applyRequest:               null,
    nextNumbers:                { finding: 1, question: 1 },
    extra:                      [],
    ...changes,
  };
}

function questionOf(questionId: string, subject: SetupQuestion['subject'], answered = false): SetupQuestion {
  return {
    questionId,
    step:        'pipeline',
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
  /** The one draft the board holds: a setup's, which the setup facts read. */
  setupDraft?: PipelineDraftRecord;
  /** The open setup record the Board itself holds, which the Apply's refusal is judged against. */
  setup?:      PipelineSetup;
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
    ...(example.setupDraft === undefined ? {} : { pipelineRecords: { ...noStoredPipelineRecords(), draftReading: { verdict: 'readable', draft: example.setupDraft } } }),
    ...(example.setup === undefined ? {} : { pipelineSetup: { verdict: 'readable', setup: example.setup } }),
  });
  return {
    board,
    pipelineRecords:      recordsOfPipeline(FULL_PIPELINE),
    pipelineSetupReading: { verdict: 'absent' },
    gateProfilesReading:  { verdict: 'absent' },
    logRecords,
    mainLine:             'main',
    mainLineTexts:        NO_TEXTS,
    defaultSettingsOf:    () => ({ model: 'opus', effort: 'medium' }),
    ...changes,
  };
}

describe('the applied version and the board settings', () => {
  test('a readable record carries its newest version, and readable board settings carry themselves', () => {
    const pipelineRecords = {
      ...noStoredPipelineRecords(),
      versionsReading:      { verdict: 'readable', versions: [pipelineVersionFixture(), pipelineVersionFixture({ versionNumber: 4, appliedAt: AT })] },
      boardSettingsReading: { verdict: 'readable', boardSettings: { formatVersion: 1, assistant: true } },
    } as const;
    const facts = pipelineFactsOf(inputOf({ pipelineRecords }));
    expect(facts.pipelineRecord).toEqual({ appliedVersion: { verdict: 'readable', version: pipelineRecords.versionsReading.versions[1] }, draft: { verdict: 'absent' } });
    expect(facts.boardSettings).toEqual({ formatVersion: 1, assistant: true });
  });

  test('no stored version is absent; older versions are their verdict, and settings that cannot be read are none', () => {
    const recordsWith = (changes: Partial<StoredPipelineRecords>) => pipelineFactsOf(inputOf({ pipelineRecords: { ...noStoredPipelineRecords(), ...changes } }));
    expect(recordsWith({}).pipelineRecord.appliedVersion).toEqual({ verdict: 'absent' });
    const older = recordsWith({ versionsReading: { verdict: 'older', location: '/example/versions/1.json' } });
    expect(older.pipelineRecord.appliedVersion).toEqual({ verdict: 'older' });
    const problem = { code: 'not-a-list', field: 'gates' } as const;
    const malformedSettings = recordsWith({
      versionsReading:      { verdict: 'readable', versions: [pipelineVersionFixture()] },
      boardSettingsReading: { verdict: 'malformed', location: '/example/board-settings.json', problem },
    });
    expect(malformedSettings.boardSettings).toBeNull();
  });
});

describe('the setup facts', () => {
  test('count the findings, answered questions, the setup draft\'s prepare steps and gates and User\'s changes, with the agent job\'s state', () => {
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
    });
    const setupDraft = setupDraftOf({ ...FULL_PIPELINE, prepare: [{ name: 'install', run: 'bun install' }] }, {
      changes: [
        {
          changeNumber: 1, by: 'user', through: 'api', editKinds: ['set-review-phase'], rows: [{ kind: 'phase', phase: 'review' }], at: AT
        },
        {
          changeNumber: 2, by: 'pipeline-agent', through: 'command-line', editKinds: ['define-gate'], rows: [{ kind: 'gate', gateId: 'gate-1' }], at: AT
        },
      ],
    });
    const facts = pipelineFactsOf(inputOf({
      pipelineSetupReading: { verdict: 'readable', setup: record },
      mainLineTexts:        { ...NO_TEXTS, mainMovedByCommitsOf: (snapshotCommit) => (snapshotCommit === '1'.repeat(40) ? 3 : 0) },
    }, {
      setupDraft,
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
      draftRevision:        3,
    });
    expect(pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: record } })).pipelineSetup?.agentJobState).toBeNull();
  });

  test('the constitution is the setup draft\'s, byte for byte, outlined by its ## lines and top-level - items', () => {
    const setupDraft = setupDraftOf(MINIMAL_PIPELINE, { boardDocumentChanges: [constitutionChangeOf(CONSTITUTION_MARKDOWN)] });
    const setup = pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf() } }, { setupDraft })).pipelineSetup;
    expect(setup?.constitutionMarkdown).toBe(CONSTITUTION_MARKDOWN);
    expect(setup?.constitutionOutline).toEqual({ sectionCount: 2, ruleCount: 3 });
  });

  test('with no change of the constitution in the draft, the constitution is main\'s', () => {
    const facts = pipelineFactsOf(inputOf({
      pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf() },
      mainLineTexts:        {
        ...NO_TEXTS,
        mainConstitution: () => ({ verdict: 'read', constitution: { path: 'forge/constitution.md', markdown: CONSTITUTION_MARKDOWN, blob: 'b'.repeat(40) } }),
      },
    }, { setupDraft: setupDraftOf(MINIMAL_PIPELINE) }));
    expect(facts.pipelineSetup?.constitutionMarkdown).toBe(CONSTITUTION_MARKDOWN);
  });

  test('hold the current step\'s Continue as the Board judges it: an open question of the step, then the agent\'s work, then nothing once ready', () => {
    const agentJob = jobFixture({
      id: 'J4', kind: 'pipeline-agent', role: 'pipeline-agent', target: null
    });
    const holdOf = (changes: Partial<PipelineSetup>): unknown => {
      const input = inputOf({ pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf(changes) } }, { jobs: [agentJob] });
      return pipelineFactsOf(input).pipelineSetup?.continueHold;
    };
    expect(holdOf({ questions: [{ ...questionOf('Q1', null), step: 'constitution' }] })).toEqual({ kind: 'questions-open', count: 1 });
    expect(holdOf({})).toEqual({ kind: 'agent-writing' });
    expect(holdOf({ readyToContinue: ['constitution'] })).toBeNull();
  });

  test('read the billing\'s API key by its variable, hold Billing while it is not set, and read none with no billing', () => {
    const atBilling = setupRecordOf({ currentStep: 'billing', shownStep: 'billing', billing: { mode: 'api', maxBudgetUsd: 5 } });
    const billingKeyReadingOf = () => ({ keyVariableName: 'EXAMPLE_API_KEY', isSet: false });
    const setup = pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: atBilling }, billingKeyReadingOf })).pipelineSetup;
    expect(setup?.billingKey).toEqual({ keyVariableName: 'EXAMPLE_API_KEY', isSet: false });
    expect(setup?.continueHold).toEqual({ kind: 'api-key-not-set', keyVariableName: 'EXAMPLE_API_KEY' });
    const withNoBilling = pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: { ...atBilling, billing: null } }, billingKeyReadingOf }));
    expect([withNoBilling.pipelineSetup?.billingKey, withNoBilling.pipelineSetup?.continueHold]).toEqual([null, { kind: 'billing-not-chosen' }]);
  });

  test('name the paths Apply commits, the setup draft\'s board documents in its order, and the storage the draft names', () => {
    const copy: BoardDocumentChange = { document: { kind: 'instructions-copy', agentStep: 'builder' }, change: { kind: 'remove' }, mainBlobWhenStarted: null };
    const setupDraft = setupDraftOf(MINIMAL_PIPELINE, { boardDocumentChanges: [constitutionChangeOf(CONSTITUTION_MARKDOWN), copy] });
    const setup = pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf() } }, { setupDraft })).pipelineSetup;
    expect(setup?.committedPaths).toEqual(['forge/constitution.md', boardDocumentPathOf(copy.document)]);
    expect(setup?.storageAdapterId).toBe(setupDraft.definition.ticketArtifactStorage.adapterId);
    const withNoDraft = pipelineFactsOf(inputOf({ pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf() } })).pipelineSetup;
    expect([withNoDraft?.committedPaths, withNoDraft?.storageAdapterId]).toEqual([[], null]);
  });

  test('a held Apply carries the blocking files of its newest held record and the ticket whose Airlock job holds main', () => {
    const held = (blockingFiles: string[]): LogRecord => ({
      kind: 'pipeline-apply-held', at: AT, setupId: 'S1', fields: { reason: 'dirty-checkout', blockingFiles }
    });
    const record = setupRecordOf({
      applyRequest: {
        draftRevision: 2, resumesBoard: false, through: 'command-line', commitJobId: null, state: 'held', reason: 'dirty-checkout'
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
      draftRevision:       2,
      resumesBoard:        false,
      through:             'command-line',
      commitJobId:         null,
      state:               'held',
      reason:              'dirty-checkout',
      blockingFiles:       ['CONSTITUTION.md'],
      ticketIdHoldingMain: '014',
    });
  });
});

describe('the Apply\'s refusal and the version it makes', () => {
  const BUILDER_COPY = { kind: 'instructions-copy', agentStep: 'builder' } as const;
  const COPY_WRITTEN: BoardDocumentChange = { document: BUILDER_COPY, change: { kind: 'write', markdown: '# Builder\n' }, mainBlobWhenStarted: null };
  const COPY_ON_MAIN_BLOB = 'd'.repeat(40);

  function applyRefusalWith(mainConstitution: MainLineTexts['mainConstitution']): unknown {
    const setup = setupRecordOf();
    const setupDraft = setupDraftOf(MINIMAL_PIPELINE, { boardDocumentChanges: [COPY_WRITTEN] });
    const input = inputOf({ pipelineSetupReading: { verdict: 'readable', setup }, mainLineTexts: { ...NO_TEXTS, mainConstitution } }, { setupDraft, setup });
    return pipelineFactsOf(input).pipelineSetup?.applyRefusal;
  }

  test('judge every board document the draft changes, a copy main holds that the setup did not start from refusing board-document-on-main', () => {
    const copyPath = boardDocumentPathOf(BUILDER_COPY);
    const refusal = applyRefusalWith((constitutionPath) => (constitutionPath === copyPath
      ? { verdict: 'read', constitution: { path: copyPath, markdown: '# Builder of our own\n', blob: COPY_ON_MAIN_BLOB } }
      : { verdict: 'absent' }));
    expect(refusal).toEqual({
      kind:         'board-refusal',
      boardRefusal: {
        reason: 'board-document-on-main', setupId: 'S1', document: BUILDER_COPY, baseBlob: null, mainBlob: COPY_ON_MAIN_BLOB
      },
    });
    expect(applyRefusalWith(() => ({ verdict: 'absent' }))).toBeNull();
  });

  test('a board document git cannot read on main refuses board-document-unread-on-the-main-line, as the command does', () => {
    const copyPath = boardDocumentPathOf(BUILDER_COPY);
    const problem = { code: 'git-not-started', gitArguments: ['cat-file'] } as const;
    const refusal = applyRefusalWith((constitutionPath) => (constitutionPath === copyPath ? { verdict: 'unreadable', problem } : { verdict: 'absent' }));
    expect(refusal).toEqual({ kind: 'board-refusal', boardRefusal: { reason: 'board-document-unread-on-the-main-line', document: BUILDER_COPY } });
  });

  test('the version Apply makes: the next after the applied one, the applied one\'s own for a draft that changes nothing, 1 with none', () => {
    const versionOf = (pipelineRecords: StoredPipelineRecords, setupDraft: PipelineDraftRecord | undefined): unknown => {
      const example = setupDraft === undefined ? {} : { setupDraft };
      return pipelineFactsOf(inputOf({ pipelineRecords, pipelineSetupReading: { verdict: 'readable', setup: setupRecordOf() } }, example)).pipelineSetup?.applyVersionNumber;
    };
    const appliedFull = recordsOfPipeline(FULL_PIPELINE);
    expect(versionOf(appliedFull, setupDraftOf(MINIMAL_PIPELINE))).toBe(2);
    expect(versionOf(appliedFull, setupDraftOf(FULL_PIPELINE))).toBe(1);
    expect(versionOf(noStoredPipelineRecords(), setupDraftOf(MINIMAL_PIPELINE))).toBe(1);
    expect(versionOf(appliedFull, undefined)).toBeNull();
  });
});

describe('the defaults and the gates\' runs', () => {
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
});
