/**
 * Synthetic pipeline facts in the page's board contract, one whole board per artboard state by name (`docs/design/board.md`, "The pipeline
 * artboards and their fixtures"), so a spec reads `pipelineBoardStateOf('A2-question-open')` and no view keeps fixtures of its own.
 * Test-only.
 */
import { act }                                from '@testing-library/react';
import { createElement, useEffect, useState } from 'react';

import type { BoardDocument, BoardUsageWindowDocument } from '../../@types/board/BoardDocument.ts';
import type {
  BoardAgentPairDocument,
  BoardApplyStateDocument,
  BoardBillingDocument,
  BoardConstitutionDraftDocument,
  BoardPipelineChoicesDocument,
  BoardPipelineFactsDocument,
  BoardPipelineSetupDocument,
  BoardSetupEditDocument,
  BoardSetupQuestionDocument,
  BoardSetupRecordDocument
} from '../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardDeliversEntryDocument,
  BoardGateDefinitionDocument,
  BoardGatesStatisticsDocument,
  BoardPipelineDraftChangeDocument,
  BoardPipelineDraftReadingDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPipelineRecordDocument,
  BoardPipelineVersionDocument,
  BoardPipelineVersionReadingDocument,
  BoardPipelineVersionsDocument,
  BoardStepContextEntryDocument,
  BoardSwitchableApprovalStepDocument
} from '../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument }                    from '../../@types/board/BoardTicketDocuments.ts';
import type { ProfileLogFollower, TranscriptFollower } from '../@types/BoardServices.ts';
import type { PipelineRecordClient }                   from '../api/PipelineRecordClient.ts';
import { BoardClockContext, type BoardClock }          from '../shared/BoardClock.ts';
import { PipelineRecordReaderContext }                 from '../views/pipeline/PipelineRecordReading.ts';
import { PipelineView }                                from '../views/pipeline/PipelineView.tsx';
import { BoardArtifactsReaderContext }                 from '../views/pipeline/panels/board-artifacts/BoardArtifactsReading.ts';
import { ArtifactStoragesReaderContext }               from '../views/pipeline/storage/StorageReading.ts';
import {
  EXAMPLE_AGENT_TOOLS,
  EXAMPLE_NOT_LAUNCHED,
  EXAMPLE_PIPELINE_AGENT,
  exampleBoardAgent,
  nothingFoundBoardAgent
} from './AgentFixture.ts';
import { fakeBoardArtifactsClient } from './BoardArtifactsFixture.ts';
import {
  boardStateFixture,
  exampleAgentJob,
  examplePageTicketFacts,
  exampleTicket
} from './BoardStateFixture.ts';
import { EXAMPLE_HOOK_POINTS, VERSION_TWO_HOOK_POINTS }                                from './ExampleHooksFixture.ts';
import { fakeControls, type FakeControls }                                             from './FakeControls.ts';
import { EXAMPLE_PREPARE_STEPS_RUN, gateStatisticsBeforeAnyRunOf, NO_GATE_STATISTICS } from './GateStatisticsFixture.ts';
import { EXAMPLE_HOOK_RULES }                                                          from './HookRulesFixture.ts';
import { onBoard }                                                                     from './OnBoard.ts';
import { ARTIFACT_STORAGES_FIXTURE }                                                   from './TicketArtifactsFixture.ts';

export type PipelineFixtureName =
  | 'A0'
  | 'A0-unreadable'
  | 'A0b-running'
  | 'A0b-at-billing'
  | 'A0b-at-billing-api'
  | 'A0b-stopped'
  | 'A0b-main-moved'
  | 'A0b-recheck'
  | 'A0b-apply-pending'
  | 'A1'
  | 'A1-not-launched'
  | 'landing-found'
  | 'landing-nothing-found'
  | 'view-mode-no-agent'
  | 'forge-settings'
  | 'forge-settings-billing-not-offered'
  | 'A3b'
  | 'A3b-anchored-line-edited'
  | 'A2'
  | 'A2-question-open'
  | 'A2-designing'
  | 'header-both-usage-windows'
  | 'header-no-usage-windows'
  | 'view-mode'
  | 'view-mode-with-draft'
  | 'view-mode-review-off'
  | 'view-mode-unreadable'
  | 'view-mode-after-setup'
  | 'edit-mode-new-board'
  | 'edit-mode-review-off';

export const PIPELINE_FIXTURE_SETUP_ID = 'S1';

export const PIPELINE_FIXTURE_AGENT_JOB_ID = 'J4';

/** The moment a pipeline spec's clock stands at: 2 minutes 40 seconds after the pipeline agent's launch in `A1`. */
export const PIPELINE_FIXTURE_NOW = new Date('2026-11-12T09:30:00Z');

const PIPELINE_AGENT_LAUNCHED_AT = '2026-11-12T09:27:20Z';

/** What the Pipeline view takes beside its facts and route: followers that stream nothing, and a clock that stands still. */
export function pipelineViewServicesOf(followTranscript: TranscriptFollower = () => ({ close: () => undefined })): {
  readonly followTranscript: TranscriptFollower;
  readonly followProfileLog: ProfileLogFollower;
  readonly clock:            BoardClock;
  readonly boardStore:       null;
} {
  return {
    followTranscript,
    followProfileLog: () => () => undefined,
    clock:            { now: () => PIPELINE_FIXTURE_NOW, everySecond: () => () => undefined, after: () => () => undefined },
    boardStore:       null,
  };
}

/** A clock a spec moves on: it stands at the pipeline specs' moment until `moveBy`, which also runs every callback whose wait has passed. */
export interface MovingClock {
  readonly clock:  BoardClock;
  readonly moveBy: (milliseconds: number) => Promise<void>;
}

export function movingClockOf(): MovingClock {
  let nowMilliseconds = PIPELINE_FIXTURE_NOW.getTime();
  let waits: { readonly dueAt: number; readonly callback: () => void }[] = [];
  const clock: BoardClock = {
    now:         () => new Date(nowMilliseconds),
    everySecond: () => () => undefined,
    after:       (milliseconds, callback) => {
      const wait = { dueAt: nowMilliseconds + milliseconds, callback };
      waits.push(wait);
      return () => {
        waits = waits.filter((candidate) => candidate !== wait);
      };
    },
  };
  return {
    clock,
    moveBy: async (milliseconds) => {
      nowMilliseconds += milliseconds;
      const due = waits.filter((wait) => wait.dueAt <= nowMilliseconds);
      waits = waits.filter((wait) => wait.dueAt > nowMilliseconds);
      await act(async () => {
        due.forEach((wait) => wait.callback());
        await Promise.resolve();
        await Promise.resolve();
      });
    },
  };
}

export const PIPELINE_CHOICES_FIXTURE: BoardPipelineChoicesDocument = {
  models:  ['haiku', 'sonnet', 'opus', 'fable'],
  efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
};

/** The pipeline agent's default pair as the forge serves it. */
export const PIPELINE_AGENT_DEFAULTS_FIXTURE: BoardAgentPairDocument = { model: 'opus', effort: 'high' };

const WORKER_SETTINGS: BoardAgentPairDocument = { model: 'opus', effort: 'medium' };

const FIXTURE_THRESHOLD_LINES = 750;

const FIXTURE_RE_REVIEW_THRESHOLD_STEP_LINES = 50;

const COMMITTED_TICKETS: readonly BoardTicketDocument[] = ['11', '12', '13'].map((ticketId) => exampleTicket({
  id: ticketId, title: `Example committed ticket ${ticketId}`, status: 'committed', updated: '2026-11-12T09:00:00',
}));

const CONSTITUTION_MARKDOWN = [
  '# Example Agency constitution',
  '',
  '## Code',
  '- Use TypeScript in strict mode.',
  '- Name every identifier in full words.',
  '',
  '## Tests',
  '- Put each spec beside its module.',
  '- Never call a real network service in a spec.',
  '',
  '## Commits',
  '- Write one plain subject line per commit.',
  '',
  '## Reviews',
  '- Explain every finding with the file and the line.',
  '',
].join('\n');

const ANCHORED_LINE = '- Use TypeScript in strict mode.';

function constitutionDraft(changes: Partial<BoardConstitutionDraftDocument> = {}): BoardConstitutionDraftDocument {
  return {
    markdown:    CONSTITUTION_MARKDOWN,
    annotations: [
      {
        lineText: ANCHORED_LINE, occurrence: 1, kind: 'research', path: 'tsconfig.json',
      },
      {
        lineText: '- Put each spec beside its module.', occurrence: 1, kind: 'contributing', path: 'CONTRIBUTING.md',
      },
      {
        lineText: '- Write one plain subject line per commit.', occurrence: 1, kind: 'installed-default', path: null,
      },
    ],
    draftedFrom: { contributing: true, research: true, installedDefault: false },
    revision:    3,
    ...changes,
  };
}

function setupQuestion(changes: Partial<BoardSetupQuestionDocument> & Pick<BoardSetupQuestionDocument, 'questionId' | 'step'>): BoardSetupQuestionDocument {
  return {
    subject:     null,
    question:    'Should the example browser tests run before every merge?',
    context:     'They need the example registry and take four minutes.',
    options:     [{ letter: 'a', text: 'Yes, in the merge phase' }, { letter: 'b', text: 'No, leave them out' }],
    recommended: ['a'],
    multiple:    false,
    answer:      null,
    ...changes,
  };
}

const PIPELINE_AGENT_JOB = exampleAgentJob({
  id: PIPELINE_FIXTURE_AGENT_JOB_ID, kind: 'pipeline-agent', role: 'pipeline-agent', ticketIds: [], launchedAt: PIPELINE_AGENT_LAUNCHED_AT
});

const ANSWERED_RESEARCH_QUESTION = setupQuestion({
  questionId: 'Q1',
  step:       'research',
  subject:    { kind: 'finding', reference: 'F6' },
  question:   'Is the example dev server a gate?',
  answer:     { form: 'letters', letters: ['b'], answeredAt: '2026-11-12T09:20:00' },
});

const OPEN_DESIGN_QUESTION = setupQuestion({ questionId: 'Q3', step: 'pipeline', subject: { kind: 'gate', reference: 'browser-tests' } });

function exampleEdit(changes: Partial<BoardSetupEditDocument> & Pick<BoardSetupEditDocument, 'editId' | 'field'>): BoardSetupEditDocument {
  return {
    by: 'user', summary: '', undone: false, ...changes,
  };
}

const USER_EDITS: readonly BoardSetupEditDocument[] = [
  exampleEdit({
    editId: 'E1', by: 'agent', field: 'gate:typecheck', summary: 'Example: typecheck runs in every phase.'
  }),
  exampleEdit({ editId: 'E2', field: 'role:reviewer', summary: 'Example: the reviewer runs on opus.' }),
  exampleEdit({ editId: 'E3', field: 'approval:tickets', summary: 'Example: User readies each draft.' }),
];

function setupRecord(changes: Partial<BoardSetupRecordDocument> = {}): BoardSetupRecordDocument {
  return {
    setupId:    PIPELINE_FIXTURE_SETUP_ID,
    mode:       'setup',
    stepStates: {
      billing: 'done', research: 'done', constitution: 'done', pipeline: 'in-progress', apply: 'not-started',
    },
    currentStep:     'pipeline',
    billing:         { mode: 'subscription' },
    agent:           EXAMPLE_PIPELINE_AGENT,
    tools:           EXAMPLE_AGENT_TOOLS,
    agentJobId:      PIPELINE_FIXTURE_AGENT_JOB_ID,
    snapshotCommit:  '1111111111111111111111111111111111111111',
    readyToContinue: [],
    findings:        [
      {
        findingId: 'F1', topic: 'stack', label: 'Language', value: 'TypeScript', sourcePaths: ['tsconfig.json'], script: null, needsRecheck: false,
      },
      {
        findingId: 'F2', topic: 'conventions', label: 'Specs', value: 'beside their module', sourcePaths: ['CONTRIBUTING.md'], script: null, needsRecheck: false,
      },
      {
        findingId:   'F3',
        topic:       'scripts',
        label:       'typecheck',
        value:       null,
        sourcePaths: ['package.json'],
        script:      {
          name: 'typecheck', run: 'bun run typecheck', meaning: 'Checks the example types.', gateCandidate: 'gate', needs: [],
        },
        needsRecheck: false,
      },
      {
        findingId:   'F4',
        topic:       'scripts',
        label:       'browser-tests',
        value:       null,
        sourcePaths: ['package.json'],
        script:      {
          name: 'browser-tests', run: 'bun run test:browser', meaning: 'Runs the example browser tests.', gateCandidate: 'unsure', needs: ['network'],
        },
        needsRecheck: false,
      },
    ],
    questions:                  [ANSWERED_RESEARCH_QUESTION],
    constitution:               constitutionDraft(),
    draftRevision:              7,
    edits:                      [...USER_EDITS],
    replacesUnreadablePipeline: false,
    check:                      null,
    shownStep:                  changes.currentStep ?? 'pipeline',
    leftAt:                     '2026-11-12T10:00:00',
    agentNotFound:              null,
    ...changes,
  };
}

function setupFacts(record: BoardSetupRecordDocument, changes: Partial<BoardPipelineSetupDocument> = {}): BoardPipelineSetupDocument {
  const { constitution } = record;
  return {
    record,
    summary: {
      stackItemCount:                record.findings.filter((finding) => finding.topic === 'stack').length,
      scriptCount:                   record.findings.filter((finding) => finding.script !== null).length,
      answeredResearchQuestionCount: record.questions.filter((question) => question.step === 'research' && question.answer !== null).length,
      prepareStepCount:              1,
      gateCountByPhase:              { build: 3, review: 3, merge: 3 },
      userEditsKeptCount:            record.edits.filter((edit) => edit.by === 'user' && !edit.undone).length,
    },
    openQuestionCount:   record.questions.filter((question) => question.answer === null).length,
    agentJobState:       'running',
    mainMovedByCommits:  0,
    constitutionHtml:    constitution === null ? null : '<h1>Example Agency constitution</h1>',
    constitutionOutline: constitution === null ? null : { sectionCount: 4, ruleCount: 6 },
    annotations:         constitution === null ? [] : constitution.annotations,
    readByRoles:         ['builder', 'reviewer', 'reReviewer', 'conflictReReviewer'],
    applyState:          null,
    applyRefusal:        null,
    continueHold:        null,
    billingKey:          null,
    apply:               { committedPaths: ['forge/constitution.md'], storageAdapterId: 'files' },
    ...changes,
  };
}

/** The record's rules of a new hook beside no gate's statistics, as a board with no version applied has them. */
const RULES_BEFORE_ANY_RUN = { hookRules: EXAMPLE_HOOK_RULES, gateStatistics: NO_GATE_STATISTICS, prepareStepsRun: EXAMPLE_PREPARE_STEPS_RUN } as const;

/** The pipeline facts of a board with no pipeline, no stored billing and no setup, unless the changes say otherwise. */
function pipelineFactsOf(changes: Partial<BoardPipelineFactsDocument>): BoardPipelineFactsDocument {
  return {
    record:         { appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, ...RULES_BEFORE_ANY_RUN },
    storedBilling:  null,
    setup:          null,
    profileRuns:    [],
    gateCacheMarks: [],
    stepRunTimes:   [],
    choices:        PIPELINE_CHOICES_FIXTURE,
    agentDefaults:  PIPELINE_AGENT_DEFAULTS_FIXTURE,
    ...changes,
  };
}

/**
 * The base board with three more committed tickets, a limit of two, the pipeline facts given, and the worker effort, rework threshold,
 * re-review step and re-reviewers' default briefs the forge serves for its pipeline dialogs.
 */
function pipelineBoardState(pipelineChanges: Partial<BoardPipelineFactsDocument>, changes: Partial<BoardDocument> = {}): BoardDocument {
  const base = boardStateFixture();
  const tickets = [...base.page.tickets, ...COMMITTED_TICKETS];
  return boardStateFixture({
    pipeline: pipelineFactsOf(pipelineChanges),
    limits:   {
      ...base.limits,
      workerEffort:               WORKER_SETTINGS.effort,
      reworkRoundThresholdLines:  FIXTURE_THRESHOLD_LINES,
      reReviewThresholdStepLines: FIXTURE_RE_REVIEW_THRESHOLD_STEP_LINES,
      defaultAgentPairOfRole:     {
        ...base.limits.defaultAgentPairOfRole,
        productOwner:       WORKER_SETTINGS,
        builder:            WORKER_SETTINGS,
        reviewer:           WORKER_SETTINGS,
        reReviewer:         WORKER_SETTINGS,
        conflictReReviewer: WORKER_SETTINGS,
      },
      defaultInstructionsOfRole: {
        ...base.limits.defaultInstructionsOfRole,
        reReviewer:         [{ kind: 'constitution' }, { kind: 'default-brief', role: 'reviewer' }, { kind: 'default-brief', role: 'reReviewer' }],
        conflictReReviewer: [{ kind: 'constitution' }, { kind: 'default-brief', role: 'reviewer' }, { kind: 'default-brief', role: 'conflictReReviewer' }],
      },
    },
    concurrency: { limit: 2, agentsInFlight: 0 },
    page:        { ...base.page, tickets, facts: { ...base.page.facts, tickets: tickets.map(examplePageTicketFacts) } },
    ...changes,
  });
}

/** The pipeline record's gates of Example Storefront, defined once and placed per gate step. */
const RECORD_GATES: readonly BoardGateDefinitionDocument[] = [
  ['gate-1', 'lint', 'biome check .'],
  ['gate-2', 'typecheck', 'tsc -b'],
  ['gate-3', 'test', 'bun test --bail'],
  ['gate-4', 'e2e', 'playwright test'],
].map(([gateId, name, command]) => ({
  gateId:                gateId as BoardGateDefinitionDocument['gateId'],
  name:                  name ?? '',
  folder:                null,
  command:               command ?? '',
  fixCommand:            null,
  network:               gateId === 'gate-4' ? { kind: 'reaches', domains: ['staging.example.com'] } : { kind: 'does-not-reach' },
  writesOutsideWorktree: [],
  definedBy:             [],
  forgeOnly:             false,
}));

const RECORD_THRESHOLD_LINES = 750;

const CONSTITUTION = { kind: 'constitution' } as const;

/** What the builder and the reviewers read by default: the ticket's own document of both routes, the plan and the constitution. */
const CODE_READER_CONTEXT: readonly BoardStepContextEntryDocument[] = [
  { kind: 'delivered-file', fileName: 'ticket.md' },
  { kind: 'delivered-file', fileName: 'spec.md' },
  { kind: 'delivered-file', fileName: 'plan.md' },
  CONSTITUTION,
];

const SPEC_DELIVERS: readonly BoardDeliversEntryDocument[] = [{ fileName: 'spec.md', expects: { kind: 'exactly-one' } }];

const TICKET_DELIVERS: readonly BoardDeliversEntryDocument[] = [{ fileName: 'ticket.md', expects: { kind: 'exactly-one' } }];

/** The plan with its illustrations and notes; the test criteria are the hook Test criteria's. */
const PLAN_DELIVERS: readonly BoardDeliversEntryDocument[] = [
  { fileName: 'plan.md', expects: { kind: 'exactly-one' } },
  { fileName: 'illustration-*.html', expects: { kind: 'any-number', atMost: null } },
  { fileName: 'notes-*.md', expects: { kind: 'at-least-one', atMost: 5 } },
];

/** Example Storefront's pipeline as version 3 holds it: spec, then plan, every approval on, Review on, User approving the code, five hooks. */
export function exampleRecordDefinition(changes: Partial<BoardPipelineRecordDefinitionDocument> = {}): BoardPipelineRecordDefinitionDocument {
  const agentStep = (name: string, delivers: readonly BoardDeliversEntryDocument[] = [], context: readonly BoardStepContextEntryDocument[] = CODE_READER_CONTEXT) => ({
    name, model: 'opus', effort: 'high', context, delivers
  } as const);
  const returnsTheWorkTwice = { kind: 'returns-the-work', atMostTimes: 2 } as const;
  const approvalStep = (name: string, fileNames: readonly string[]): BoardSwitchableApprovalStepDocument => ({
    name, enabled: true, mustSignOff: fileNames.map((fileName) => ({ kind: 'delivered-file', fileName })), alsoSee: [], showMe: 'what-changed-since-signed-off',
  });
  return {
    ticketPhase: {
      route:        'spec-then-plan',
      spec:         { ...agentStep('Spec', SPEC_DELIVERS, [CONSTITUTION]), turnsUntilFirstDelivery: 75 },
      specApproval: approvalStep('Approve the spec', ['spec.md']),
      plan:         {
        ...agentStep('Plan', PLAN_DELIVERS, [{ kind: 'delivered-file', fileName: 'spec.md' }, CONSTITUTION]),
        turnsUntilFirstDelivery: 75,
        howThePlanIsMade:        'in-a-conversation-with-you',
      },
      planApproval: {
        ...approvalStep('Approve the plan and test criteria', ['plan.md', 'test-criteria.md', 'illustration-*.html']),
        alsoSee: [{ kind: 'delivered-file', fileName: 'notes-*.md' }],
      },
      ticket:         { ...agentStep('Ticket', TICKET_DELIVERS, [CONSTITUTION]), turnsUntilFirstDelivery: 75 },
      ticketApproval: approvalStep('Approve the ticket', ['ticket.md']),
    },
    buildPhase: {
      builder:    { ...agentStep('Builder'), boundTurns: 150 },
      buildGates: {
        name: 'Build gates', placedGateIds: ['gate-1', 'gate-2', 'gate-3'], enabled: true, whenAGateFails: returnsTheWorkTwice
      },
    },
    reviewPhase: {
      enabled:     true,
      reviewGates: {
        name: 'Review gates', placedGateIds: ['gate-2', 'gate-3'], enabled: true, whenAGateFails: returnsTheWorkTwice
      },
      reviewer: { ...agentStep('Reviewer'), boundTurns: 75, readsTheCode: true },
      reReview: {
        ...agentStep('Re-review'), boundTurns: 75, readsTheCode: true, thresholdLines: RECORD_THRESHOLD_LINES
      },
    },
    mergePhase: {
      codeApprover: 'you-approve-the-code',
      codeApproval: {
        name:                               'Approve the code',
        mustSignOff:                        [],
        alsoSee:                            [{ kind: 'delivered-file', fileName: 'spec.md' }],
        showMe:                             'what-changed-since-signed-off',
        askedAgainAfterMergeThresholdLines: RECORD_THRESHOLD_LINES,
      },
      airlockMerge: {
        name:                                'Airlock merge',
        placedGateIds:                       ['gate-2', 'gate-3', 'gate-4'],
        whenAGateFails:                      returnsTheWorkTwice,
        runMergeGates:                       true,
        reReviewAfterConflictThresholdLines: RECORD_THRESHOLD_LINES,
      },
    },
    hookPoints:   EXAMPLE_HOOK_POINTS,
    gates:        RECORD_GATES,
    prepareSteps: [{
      prepareStepId: 'prepare-1', name: 'install', folder: null, command: 'bun install', network: { kind: 'does-not-reach' },
    }],
    ticketArtifactStorage: { adapterId: 'files' },
    ...changes,
  };
}

/** Version 1 ran a ticket on the one-ticket route; version 2 merged without e2e or Changelog note; version 3, applied today, is the definition above. */
const BASE_DEFINITION = exampleRecordDefinition();

const VERSION_DEFINITIONS: Readonly<Record<number, BoardPipelineRecordDefinitionDocument>> = {
  1: exampleRecordDefinition({ ticketPhase: { ...BASE_DEFINITION.ticketPhase, route: 'single-ticket' } }),
  2: exampleRecordDefinition({
    mergePhase: { ...BASE_DEFINITION.mergePhase, airlockMerge: { ...BASE_DEFINITION.mergePhase.airlockMerge, placedGateIds: ['gate-2', 'gate-3'] } },
    hookPoints: VERSION_TWO_HOOK_POINTS,
  }),
  3: BASE_DEFINITION,
};

function recordVersion(
  versionNumber: number,
  appliedAt: string,
  application: BoardPipelineVersionDocument['application'],
): BoardPipelineVersionDocument {
  return {
    versionNumber,
    appliedAt,
    application,
    appliedThrough:       'api',
    rolledBackTo:         null,
    boardDocumentsCommit: null,
    definition:           VERSION_DEFINITIONS[versionNumber] ?? exampleRecordDefinition(),
  };
}

const RECORD_VERSIONS: readonly BoardPipelineVersionDocument[] = [
  recordVersion(1, '2026-11-03T14:05:00+00:00', 'apply-pipeline'),
  recordVersion(2, '2026-11-10T11:40:00+00:00', 'update-pipeline'),
  recordVersion(3, '2026-11-12T08:30:00+00:00', 'update-pipeline'),
];

/** The newest of the record's three versions, which a board with a record applies. */
const APPLIED_RECORD_VERSION: BoardPipelineVersionDocument = RECORD_VERSIONS[RECORD_VERSIONS.length - 1] ?? RECORD_VERSIONS[0] as BoardPipelineVersionDocument;

/** What `PipelineRecordClient.readVersions` reads of the record: its three versions, the third applied. */
export const PIPELINE_VERSIONS_FIXTURE: BoardPipelineVersionsDocument = {
  readingVerdict:       'readable',
  versions:             RECORD_VERSIONS.map(({ definition, ...summary }) => summary),
  appliedVersionNumber: APPLIED_RECORD_VERSION.versionNumber,
};

/** What `PipelineRecordClient.readVersion` reads of the record for a number: that version, or a malformed reading for a number with none. */
export function pipelineVersionReadingOf(versionNumber: number): BoardPipelineVersionReadingDocument {
  const version = RECORD_VERSIONS.find((candidate) => candidate.versionNumber === versionNumber);
  return version === undefined ? { readingVerdict: 'malformed', reason: `version ${String(versionNumber)} has no file` } : { readingVerdict: 'readable', version };
}

/**
 * A stand-in for the relay's reads of the record: the fixture's versions, each version by its number, noting each number read, and the
 * draft as `draftReading` holds it, counting the reads of it.
 */
export function fakePipelineRecordClient(
  versions: BoardPipelineVersionsDocument = PIPELINE_VERSIONS_FIXTURE,
  draftReading: BoardPipelineDraftReadingDocument = { readingVerdict: 'absent' },
): PipelineRecordClient & { readonly readVersionNumbers: number[]; readonly draftReadCount: () => number } {
  const readVersionNumbers: number[] = [];
  let draftReadCount = 0;
  return {
    readVersionNumbers,
    draftReadCount: () => draftReadCount,
    readVersions:   () => Promise.resolve({ verdict: 'read', reading: versions }),
    readVersion:    (versionNumber) => {
      readVersionNumbers.push(versionNumber);
      if (RECORD_VERSIONS.some((version) => version.versionNumber === versionNumber)) {
        return Promise.resolve({ verdict: 'read', reading: pipelineVersionReadingOf(versionNumber) });
      }
      const knownNumbers = RECORD_VERSIONS.map((version) => String(version.versionNumber)).join(', ');
      return Promise.resolve({ verdict: 'refused', refusal: `There is no pipeline version ${String(versionNumber)}: the versions are ${knownNumbers}. Nothing was written.` });
    },
    readDraft: () => {
      draftReadCount += 1;
      return Promise.resolve({ verdict: 'read', reading: draftReading });
    },
  };
}

/** One change of a fixture's draft: a direct action of User's through Gaia, a minute apart. */
function draftChange(changeNumber: number): BoardPipelineDraftChangeDocument {
  return {
    changeNumber, by: 'user', through: 'api', editKinds: ['set-step-switch'], rows: [], at: `2026-11-12T09:${String(changeNumber).padStart(2, '0')}:00+00:00`,
  };
}

/** The draft a board's standing names, read whole with `definition`; a board with no draft reads none. */
export function pipelineDraftReadingOf(board: BoardDocument, definition: BoardPipelineRecordDefinitionDocument = exampleRecordDefinition()): BoardPipelineDraftReadingDocument {
  const standing = board.pipeline.record.draft;
  if (standing.readingVerdict !== 'readable') return standing;
  const changes = Array.from({ length: standing.draft.changeCount }, (_change, changeIndex) => draftChange(changeIndex + 1));
  return {
    readingVerdict: 'readable',
    draft:          {
      ...standing.draft, definition, changes, artifactChanges: [], leftDialogs: [], updateRequest: null, artifactAgent: null
    }
  };
}

/** The draft of `edit-mode-review-off`: Review off and the Airlock alone approving the merge, three changes from version 3. */
export const REVIEW_OFF_DRAFT_DEFINITION: BoardPipelineRecordDefinitionDocument = exampleRecordDefinition({
  reviewPhase: { ...exampleRecordDefinition().reviewPhase, enabled: false },
  mergePhase:  { ...exampleRecordDefinition().mergePhase, codeApprover: 'airlock-only' },
});

/** The version a new board's setup applied: one ticket and the Airlock alone approving the merge. */
const NEW_BOARD_DEFINITION: BoardPipelineRecordDefinitionDocument = exampleRecordDefinition({
  ticketPhase: { ...exampleRecordDefinition().ticketPhase, route: 'single-ticket' },
  mergePhase:  { ...exampleRecordDefinition().mergePhase, codeApprover: 'airlock-only' },
});

const REVIEW_OFF_DRAFT_CHANGE_COUNT = 3;

export interface RenderedViewMode {
  readonly controls:  FakeControls;
  readonly client:    ReturnType<typeof fakePipelineRecordClient>;
  /** Hands the view a newer board, as the board's stream does. */
  readonly showBoard: (facts: BoardDocument) => Promise<void>;
}

type BoardShower = (facts: BoardDocument) => void;

interface ViewModeHostProps {
  readonly initialFacts:  BoardDocument;
  readonly item:          string | null;
  readonly clock:         BoardClock;
  /** Receives the way to hand the mounted view a newer board. */
  readonly onBoardShower: (showBoard: BoardShower) => void;
}

function ViewModeHost({
  initialFacts, item, clock, onBoardShower
}: ViewModeHostProps) {
  const [facts, setFacts] = useState(initialFacts);
  useEffect(() => onBoardShower(setFacts), [onBoardShower]);
  return createElement(PipelineView, {
    facts, route: { tab: 'pipeline', item }, ...pipelineViewServicesOf(), clock,
  });
}

/** Lets the record's reads, which answer at once, reach the view. */
export async function recordReadsSettled(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

/**
 * The Pipeline view at `pipeline/<item>` under enabled controls on the fixture's board, reading the pipeline record from `client` and the
 * time from `clock`, once the reads it makes as it opens have answered.
 */
export async function renderViewMode(
  facts: BoardDocument,
  item: string | null = null,
  client = fakePipelineRecordClient(),
  clock: BoardClock = pipelineViewServicesOf().clock,
  boardArtifactsClient = fakeBoardArtifactsClient(),
): Promise<RenderedViewMode> {
  const controls = fakeControls();
  let showBoard: BoardShower = () => undefined;
  const view = createElement(ViewModeHost, {
    initialFacts:  facts,
    item,
    clock,
    onBoardShower: (shower) => {
      showBoard = shower;
    },
  });
  const storagesReader = () => ({ readStorages: () => Promise.resolve({ verdict: 'read' as const, reading: ARTIFACT_STORAGES_FIXTURE }) });
  const withBoardArtifacts = createElement(BoardArtifactsReaderContext, { value: () => boardArtifactsClient }, view);
  const withStorages = createElement(ArtifactStoragesReaderContext, { value: storagesReader }, withBoardArtifacts);
  controls.render(onBoard(createElement(BoardClockContext, { value: clock }, createElement(PipelineRecordReaderContext, { value: () => client }, withStorages))));
  await recordReadsSettled();
  return {
    controls,
    client,
    showBoard: async (newerFacts) => {
      await act(async () => {
        showBoard(newerFacts);
        await Promise.resolve();
      });
    },
  };
}

const DRAWN_DRAFT_CHANGE_COUNT = 4;

const UNREADABLE_VERSION_THREE = { readingVerdict: 'malformed', reason: 'versions/3.json: gates[1] has no command' } as const;

function pipelineRecordOf(version: BoardPipelineVersionDocument, draftChangeCount: number): BoardPipelineRecordDocument {
  return {
    appliedVersion: { readingVerdict: 'readable', version },
    draft:          draftChangeCount === 0
      ? { readingVerdict: 'absent' }
      : {
        readingVerdict: 'readable',
        draft:          {
          purpose: 'edit', baseVersionNumber: version.versionNumber, revision: draftChangeCount, changeCount: draftChangeCount, differs: true,
        },
      },
    hookRules:       EXAMPLE_HOOK_RULES,
    gateStatistics:  gateStatisticsBeforeAnyRunOf(version.definition),
    prepareStepsRun: EXAMPLE_PREPARE_STEPS_RUN,
  };
}

/** A board whose applied pipeline is the record's `version`, with a draft of `draftChangeCount` changes or none. */
/** The billing a board's settings store once its setup was applied. */
const STORED_BILLING: BoardBillingDocument = { mode: 'subscription' };

function viewModeState(version: BoardPipelineVersionDocument, draftChangeCount: number, changes: Partial<BoardDocument> = {}): BoardDocument {
  return pipelineBoardState({ record: pipelineRecordOf(version, draftChangeCount), storedBilling: STORED_BILLING }, changes);
}

/** The board just after its setup was applied at `appliedAt`: version 1, on the one-ticket route, with no draft. */
export function boardJustAppliedAt(appliedAt: string): BoardDocument {
  const [firstVersion = APPLIED_RECORD_VERSION] = RECORD_VERSIONS;
  return viewModeState({ ...firstVersion, appliedAt }, 0);
}

/** A moment twenty seconds before the pipeline specs' clock, at which `view-mode-after-setup` applied its version 1. */
const JUST_APPLIED_AT = '2026-11-12T09:29:40+00:00';

function setupState(
  record: BoardSetupRecordDocument,
  factChanges: Partial<BoardPipelineSetupDocument> = {},
  pipelineChanges: Partial<BoardPipelineFactsDocument> = {},
  changes: Partial<BoardDocument> = {},
): BoardDocument {
  return pipelineBoardState({ setup: setupFacts(record, factChanges), ...pipelineChanges }, changes);
}

function applyState(changes: Partial<BoardApplyStateDocument> & Pick<BoardApplyStateDocument, 'state'>): BoardApplyStateDocument {
  return {
    draftRevision: 7, resumesBoard: true, reason: null, blockingFiles: [], ticketIdHoldingMain: null, ...changes,
  };
}

function usageState(windows: readonly BoardUsageWindowDocument[]): BoardDocument {
  return viewModeState(APPLIED_RECORD_VERSION, 0, { usage: { resetsAt: null, window: null, windows } });
}

/** A record a start opened, at its billing step with the billing as given and no pipeline agent launched yet. */
function billingStepState(billing: BoardBillingDocument | null): BoardDocument {
  return setupState(setupRecord({
    stepStates: {
      billing: 'in-progress', research: 'not-started', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started',
    },
    currentStep:     'billing',
    billing,
    agentJobId:      null,
    findings:        [],
    constitution:    null,
    draftRevision:   0,
    edits:           [],
    readyToContinue: [],
    questions:       [],
    tools:           [],
  }), { agentJobState: null });
}

const NOT_RUNNING_CHECK = { verdict: 'does-not-run', cause: EXAMPLE_NOT_LAUNCHED.cause, text: EXAMPLE_NOT_LAUNCHED.text } as const;

/** The example agent as a vendor that bills only by its login. */
const LOGIN_ONLY_VENDORS = exampleBoardAgent().vendors.map((vendor) => ({ ...vendor, billingOptions: vendor.billingOptions.filter((option) => option.mode === 'subscription'), }));

const LOGIN_ONLY_AGENT = exampleBoardAgent({ vendors: LOGIN_ONLY_VENDORS });

const UNCHOSEN_AGENT = exampleBoardAgent({
  choice: null, machineProgramPath: null, programPath: null, check: null, otherForgesFollowingMachine: 0
});

/** A board's only version, which the forge cannot read: it is set up again. */
const UNREADABLE_FIRST_VERSION = { readingVerdict: 'malformed', reason: 'gates[1] has no run line' } as const;

const FIXTURE_BUILDERS: Readonly<Record<PipelineFixtureName, () => BoardDocument>> = {
  'landing-found':         () => pipelineBoardState({}, { agent: UNCHOSEN_AGENT }),
  'landing-nothing-found': () => pipelineBoardState({}, { agent: nothingFoundBoardAgent() }),
  'A1-not-launched':       () => setupState(setupRecord({
    stepStates: {
      billing: 'done', research: 'in-progress', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started',
    },
    currentStep:     'research',
    findings:        [],
    constitution:    null,
    draftRevision:   0,
    edits:           [],
    readyToContinue: [],
    questions:       [],
  }), {}, {}, {
    jobs:  [...boardStateFixture().jobs, { ...PIPELINE_AGENT_JOB, state: 'launching', notLaunched: EXAMPLE_NOT_LAUNCHED }],
    agent: exampleBoardAgent({ check: NOT_RUNNING_CHECK }),
  }),
  'view-mode-no-agent':                 () => viewModeState(APPLIED_RECORD_VERSION, 0, { agent: UNCHOSEN_AGENT }),
  'forge-settings':                     () => viewModeState(APPLIED_RECORD_VERSION, 0),
  // A board billed by an API key, which this forge's agent does not offer: it bills only by its login, so no job launches.
  'forge-settings-billing-not-offered': () => {
    const board = viewModeState(APPLIED_RECORD_VERSION, 0, { agent: LOGIN_ONLY_AGENT });
    return { ...board, pipeline: { ...board.pipeline, storedBilling: { mode: 'api', maximumBudgetDollars: null } } };
  },
  'A0':                 () => pipelineBoardState({}),
  'A0-unreadable':      () => pipelineBoardState({ record: { appliedVersion: UNREADABLE_FIRST_VERSION, draft: { readingVerdict: 'absent' }, ...RULES_BEFORE_ANY_RUN } }),
  'A0b-running':        () => setupState(setupRecord()),
  'A0b-at-billing':     () => billingStepState(null),
  'A0b-at-billing-api': () => billingStepState({ mode: 'api', maximumBudgetDollars: 20 }),
  'A0b-stopped':        () => setupState(setupRecord(), { agentJobState: null }),
  'A0b-main-moved':     () => setupState(setupRecord(), { mainMovedByCommits: 3 }),
  'A0b-apply-pending':  () => setupState(setupRecord(), { applyState: applyState({ state: 'committing' }) }),
  'A0b-recheck':        () => setupState(setupRecord({
    stepStates: {
      billing: 'done', research: 'in-progress', constitution: 'needs-recheck', pipeline: 'needs-recheck', apply: 'not-started',
    },
    currentStep: 'research',
  })),
  'A1': () => setupState(setupRecord({
    stepStates: {
      billing: 'done', research: 'in-progress', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started',
    },
    currentStep:     'research',
    constitution:    null,
    draftRevision:   0,
    edits:           [],
    readyToContinue: ['research'],
    questions:       [setupQuestion({ questionId: 'Q1', step: 'research', subject: { kind: 'finding', reference: 'F4' } })],
  }), {}, {}, { jobs: [...boardStateFixture().jobs, PIPELINE_AGENT_JOB] }),
  'A3b': () => setupState(setupRecord({
    stepStates: {
      billing: 'done', research: 'done', constitution: 'in-progress', pipeline: 'not-started', apply: 'not-started',
    },
    currentStep: 'constitution',
  })),
  'A3b-anchored-line-edited': () => {
    const editedMarkdown = CONSTITUTION_MARKDOWN.replace(ANCHORED_LINE, '- Use TypeScript in its strictest mode.');
    const keptAnnotations = constitutionDraft().annotations.filter((annotation) => annotation.lineText !== ANCHORED_LINE);
    return setupState(setupRecord({
      stepStates: {
        billing: 'done', research: 'done', constitution: 'in-progress', pipeline: 'not-started', apply: 'not-started',
      },
      currentStep:  'constitution',
      constitution: constitutionDraft({ markdown: editedMarkdown, annotations: keptAnnotations, revision: 4 }),
    }));
  },
  'A2':                        () => setupState(setupRecord()),
  'A2-question-open':          () => setupState(setupRecord({ questions: [ANSWERED_RESEARCH_QUESTION, OPEN_DESIGN_QUESTION] })),
  'A2-designing':              () => setupState(setupRecord({ edits: [] })),
  'header-both-usage-windows': () => usageState([
    {
      window: 'five_hour', lengthHours: 5, utilization: 14, resetsAt: '2026-11-12T15:00:00'
    },
    {
      window: 'seven_day', lengthHours: 168, utilization: 18, resetsAt: '2026-11-16T09:00:00'
    },
  ]),
  'header-no-usage-windows': () => usageState([]),
  'view-mode':               () => viewModeState(APPLIED_RECORD_VERSION, 0),
  'view-mode-with-draft':    () => viewModeState(APPLIED_RECORD_VERSION, DRAWN_DRAFT_CHANGE_COUNT),
  'view-mode-review-off':    () => viewModeState({
    ...APPLIED_RECORD_VERSION,
    definition: exampleRecordDefinition({
      ticketPhase: { ...exampleRecordDefinition().ticketPhase, specApproval: { ...exampleRecordDefinition().ticketPhase.specApproval, enabled: false } },
      reviewPhase: { ...exampleRecordDefinition().reviewPhase, enabled: false },
      mergePhase:  { ...exampleRecordDefinition().mergePhase, codeApprover: 'airlock-only' },
    }),
  }, 0),
  'view-mode-unreadable':  () => pipelineBoardState({ record: { appliedVersion: UNREADABLE_VERSION_THREE, draft: { readingVerdict: 'absent' }, ...RULES_BEFORE_ANY_RUN } }),
  'view-mode-after-setup': () => boardJustAppliedAt(JUST_APPLIED_AT),
  'edit-mode-new-board':   () => viewModeState({ ...recordVersion(1, '2026-11-12T08:30:00+00:00', 'apply-pipeline'), definition: NEW_BOARD_DEFINITION, }, 0),
  'edit-mode-review-off':  () => viewModeState(APPLIED_RECORD_VERSION, REVIEW_OFF_DRAFT_CHANGE_COUNT),
};

/** The board of one named pipeline state; each call builds a fresh copy, so a spec may change what it gets. */
/** The board with its pipeline facts changed, for a state the named fixtures lack. */
export function withPipelineFacts(board: BoardDocument, changes: Partial<BoardPipelineFactsDocument>): BoardDocument {
  return { ...board, pipeline: { ...board.pipeline, ...changes } };
}

export function pipelineBoardStateOf(name: PipelineFixtureName): BoardDocument {
  return FIXTURE_BUILDERS[name]();
}

/** The gate steps as the gates' screens draw them: each returns the work at most 3 times. */
const RETURNS_THE_WORK_THREE_TIMES = { kind: 'returns-the-work', atMostTimes: 3 } as const;

/** The gate `audit`, defined after the benchmark and placed in Build gates, which the screen of the gates before any run draws. */
const AUDIT_GATE: BoardGateDefinitionDocument = {
  gateId:                'gate-5',
  name:                  'audit',
  folder:                null,
  command:               'bun audit',
  fixCommand:            null,
  network:               { kind: 'reaches', domains: ['registry.npmjs.org'] },
  writesOutsideWorktree: [],
  definedBy:             [],
  forgeOnly:             false,
};

/** Version 3's pipeline as the gates' screens draw it: e2e in `apps/web`, the prepare step reaching the registry, and `audit` where asked. */
export function drawnGatesDefinitionOf(withAudit = false): BoardPipelineRecordDefinitionDocument {
  const base = exampleRecordDefinition();
  const gates = base.gates.map((gate) => (gate.name === 'e2e' ? { ...gate, folder: 'apps/web', definedBy: ['apps/web/playwright.config.ts', 'apps/web/package.json'] } : gate));
  return exampleRecordDefinition({
    buildPhase: {
      ...base.buildPhase,
      buildGates: {
        ...base.buildPhase.buildGates,
        placedGateIds:  [...base.buildPhase.buildGates.placedGateIds, ...(withAudit ? [AUDIT_GATE.gateId] : [])],
        whenAGateFails: RETURNS_THE_WORK_THREE_TIMES,
      },
    },
    reviewPhase:  { ...base.reviewPhase, reviewGates: { ...base.reviewPhase.reviewGates, whenAGateFails: RETURNS_THE_WORK_THREE_TIMES } },
    mergePhase:   { ...base.mergePhase, airlockMerge: { ...base.mergePhase.airlockMerge, whenAGateFails: RETURNS_THE_WORK_THREE_TIMES } },
    gates:        withAudit ? [...gates, AUDIT_GATE] : gates,
    prepareSteps: [{
      prepareStepId: 'prepare-1', name: 'install', folder: null, command: 'bun install --frozen-lockfile', network: { kind: 'reaches', domains: ['registry.npmjs.org'] },
    }],
  });
}

/** The drawn figures over the last 30 runs: lint 9 s with 6 reds, typecheck 41 s, test 1m 02s, e2e 3m 40s. */
export const DRAWN_GATE_FIGURES = [
  { milliseconds: 9_000, redCount: 6 },
  { milliseconds: 41_000, redCount: 0 },
  { milliseconds: 62_000, redCount: 0 },
  { milliseconds: 220_000, redCount: 0 },
] as const;

/** Example Storefront with version 3 as the gates' screens draw it, the gates' statistics as given, and its draft of four changes. */
export function gatesBoardStateOf(definition: BoardPipelineRecordDefinitionDocument, statistics: BoardGatesStatisticsDocument): BoardDocument {
  const version: BoardPipelineVersionDocument = { ...APPLIED_RECORD_VERSION, definition };
  const board = viewModeState(version, DRAWN_DRAFT_CHANGE_COUNT);
  return { ...board, pipeline: { ...board.pipeline, record: { ...board.pipeline.record, gateStatistics: statistics } } };
}
