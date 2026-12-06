/**
 * Test-only: the screens of setting up a board, from the welcome to Apply, each as the board it paints from at the step its record shows,
 * the state its artboard draws at mount, the pipeline agent's conversation and, on Constitution, the board's documents the editor reads.
 * The applied pipeline is a screen of view mode.
 */
import type { BoardArtifactsReadingDocument } from '../@types/board/BoardArtifactsDocuments.ts';
import type { BoardDocument }                 from '../@types/board/BoardDocument.ts';
import type {
  BoardApplyStateDocument,
  BoardPipelineSetupDocument,
  BoardSetupQuestionDocument,
  BoardSetupRecordDocument
} from '../@types/board/BoardPipelineDocuments.ts';
import type { BoardPipelineDraftReadingDocument } from '../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTranscriptEntryDocument }      from '../@types/board/ConversationDocument.ts';
import { EXAMPLE_AGENT_KEY_VARIABLE_NAME }        from '../board/testing/AgentFixture.ts';
import { EDITED_BOARD_ARTIFACTS_READING }         from '../board/testing/BoardArtifactsFixture.ts';
import { gateStatisticsOfABenchmarkOf }           from '../board/testing/GateStatisticsFixture.ts';
import {
  exampleRecordDefinition,
  PIPELINE_FIXTURE_AGENT_JOB_ID,
  pipelineBoardStateOf,
  withPipelineFacts
} from '../board/testing/PipelineFixture.ts';
import { ARTIFACT_STORAGES_FIXTURE }  from '../board/testing/TicketArtifactsFixture.ts';
import { exampleTranscriptEntry }     from '../board/testing/TranscriptEntryFixture.ts';
import type { PaintedBoardDocument }  from '../board/views/documents/BoardDocumentView.tsx';
import type { PaintedPipelineScreen } from '../board/views/pipeline/PipelineRecordReading.ts';
import type { SetupComposerChip }     from '../board/views/pipeline/agent-panel/SetupComposerChip.ts';
import { FLEET_FIVE_FORGES_READINGS } from './fixtures/fleet-five-forges.ts';

export type SetupArtboard =
  | 'SU0' | 'SU1' | 'SU1b' | 'SU1c' | 'SU1d' | 'SU2' | 'SU2b' | 'SU2c' | 'SU4' | 'SU4b' | 'SU4c'
  | 'SU5' | 'SU5-proposing' | 'SU5b' | 'SU5c' | 'SU5d' | 'SU5e' | 'SU5f' | 'SU6' | 'SU6b' | 'SU6c' | 'SU6d';

export interface SetupScreen {
  readonly mark:            SetupArtboard;
  readonly title:           string;
  /** The artboard's file on the board "Context pipeline", or the onboarding's; `null` for a state the spec words and no artboard draws. */
  readonly designFile:      string | null;
  readonly board:           BoardDocument;
  /** The record as read and the step's state at mount, which a server render cannot reach by itself. */
  readonly painted:         PaintedPipelineScreen;
  /** The pipeline agent's conversation, which its panel shows. */
  readonly agentTranscript: readonly BoardTranscriptEntryDocument[];
  /** What the next message is about at mount, as "Not right" leaves it. */
  readonly composerChip:    SetupComposerChip | null;
  /** The board's documents as the constitution's editor reads them. */
  readonly boardDocument:   PaintedBoardDocument;
}

const THREE_COMMITTED_FILES = ['forge/constitution.md', 'forge/agents/builder.md', 'forge/agents/reviewer.md'];

/** The setup's draft revision every Pipeline and Apply screen stands at. */
const SETUP_DRAFT_REVISION = 7;

/** The definition the agent proposed, as the Pipeline step reads the setup's draft. */
const PROPOSED_DEFINITION = exampleRecordDefinition();

/** Each gate's benchmark in the proposed definition's gate order; e2e did not finish within its 120 s. */
const BENCHMARK_MILLISECONDS = [9_000, 4_000, 38_000, 120_000];

/** Two days before the painted screens' clock: the day the step was left. */
const LEFT_ON_AN_EARLIER_DAY = '2026-11-10T16:05:00';

const ANSWERED_AT = '2026-11-12T09:25:00';

/** The setup's board as Example Storefront's, named as the fleet names it. */
function boardInSetupOf(board: BoardDocument): BoardDocument {
  return { ...board, project: FLEET_FIVE_FORGES_READINGS.exampleStorefront.project };
}

function withSetup(board: BoardDocument, setupChanges: Partial<BoardPipelineSetupDocument>, recordChanges: Partial<BoardSetupRecordDocument> = {}): BoardDocument {
  const { setup } = board.pipeline;
  if (setup === null) throw new Error('the board has no setup');
  return withPipelineFacts(board, { setup: { ...setup, ...setupChanges, record: { ...setup.record, ...recordChanges } } });
}

type QuestionFields = Partial<BoardSetupQuestionDocument> & Pick<BoardSetupQuestionDocument, 'questionId' | 'step' | 'question' | 'subject' | 'options'>;

function question(fields: QuestionFields): BoardSetupQuestionDocument {
  return {
    context: '', recommended: ['a'], multiple: false, answer: null, ...fields,
  };
}

function answered(open: BoardSetupQuestionDocument): BoardSetupQuestionDocument {
  return { ...open, answer: { form: 'letters', letters: ['a'], answeredAt: ANSWERED_AT } };
}

function agentSays(cursor: string, text: string): BoardTranscriptEntryDocument {
  return exampleTranscriptEntry({ cursor, role: 'assistant', text });
}

function turnEnds(cursor: string): BoardTranscriptEntryDocument {
  return exampleTranscriptEntry({ cursor, role: 'turn-end', text: '' });
}

const NOTHING_PAINTED = {
  painted: {}, agentTranscript: [], composerChip: null, boardDocument: {},
} as const;

const BILLING_BOARD = boardInSetupOf(withSetup(pipelineBoardStateOf('A0b-at-billing'), { continueHold: { kind: 'billing-not-chosen' } }));

const BILLING_SCREENS: readonly SetupScreen[] = [
  {
    ...NOTHING_PAINTED, mark: 'SU0', title: 'Welcome to a new forge', designFile: 'onboarding/Main.dc.html', board: boardInSetupOf(pipelineBoardStateOf('landing-found')),
  },
  {
    ...NOTHING_PAINTED, mark: 'SU1', title: 'CPO · 1 · Billing', designFile: 'colour-PO-1-Billing.dc.html', board: BILLING_BOARD,
  },
  {
    ...NOTHING_PAINTED,
    mark:       'SU1b',
    title:      'CPB · Billing, no agent program found',
    designFile: 'colour-PB-BillingNoAgent.dc.html',
    board:      withSetup(BILLING_BOARD, { continueHold: { kind: 'no-agent-program' } }, { agentNotFound: { cause: 'not-found', programPath: null } }),
  },
  {
    ...NOTHING_PAINTED,
    mark:       'SU1c',
    title:      'CPB · Billing, the API key is not set',
    designFile: 'colour-PB-BillingKeyMissing.dc.html',
    board:      withSetup(
      BILLING_BOARD,
      {
        continueHold: { kind: 'api-key-not-set', keyVariableName: EXAMPLE_AGENT_KEY_VARIABLE_NAME },
        billingKey:   { keyVariableName: EXAMPLE_AGENT_KEY_VARIABLE_NAME, isSet: false },
      },
      { billing: { mode: 'api', maximumBudgetDollars: null } },
    ),
  },
  {
    ...NOTHING_PAINTED,
    mark:       'SU1d',
    title:      'CPB · Billing, an invalid cap',
    designFile: 'colour-PB-BillingCapInvalid.dc.html',
    board:      withSetup(BILLING_BOARD, { continueHold: { kind: 'cap-invalid' } }, { billing: { mode: 'api', maximumBudgetDollars: 0 } }),
  },
];

/** The research read: no question left and Continue free. */
const RESEARCH_BOARD = boardInSetupOf(withSetup(pipelineBoardStateOf('A1'), { continueHold: null }, { questions: [] }));

const RESEARCH_TRANSCRIPT: readonly BoardTranscriptEntryDocument[] = [
  agentSays('1.1', 'I read 23 files and ran nothing. Four of the six scripts can be gates. Tell me what I got wrong.'),
  turnEnds('1.2'),
];

const RESEARCH_SCREENS: readonly SetupScreen[] = [
  {
    ...NOTHING_PAINTED, mark: 'SU2', title: 'CPO · 2 · Research', designFile: 'colour-PO-2-Research.dc.html', board: RESEARCH_BOARD, agentTranscript: RESEARCH_TRANSCRIPT,
  },
  {
    ...NOTHING_PAINTED,
    mark:            'SU2b',
    title:           'CPO · 2b · Research running',
    designFile:      'colour-PO-2b-ResearchRunning.dc.html',
    board:           withSetup(RESEARCH_BOARD, { continueHold: { kind: 'agent-reading' } }, { readyToContinue: [] }),
    agentTranscript: [agentSays('1.1', 'Reading package.json and the workflows.')],
  },
  {
    ...NOTHING_PAINTED,
    mark:            'SU2c',
    title:           'CPB · Research, a finding marked not right',
    designFile:      'colour-PB-ResearchNotRight.dc.html',
    board:           RESEARCH_BOARD,
    agentTranscript: RESEARCH_TRANSCRIPT,
    composerChip:    { kind: 'subject', subjectName: 'browser-tests', findingId: 'F4' },
  },
];

const PRICES_QUESTION = question({
  questionId: 'Q2',
  step:       'constitution',
  subject:    { kind: 'rule', reference: 'Conventions' },
  question:   'Are prices whole cents in the admin app too?',
  options:    [{ letter: 'a', text: 'Yes, everywhere' }, { letter: 'b', text: 'Only in the storefront' }],
});

const CONSTITUTION_BOARD = boardInSetupOf(withSetup(pipelineBoardStateOf('A3b'), { continueHold: { kind: 'questions-open', count: 1 } }, { questions: [PRICES_QUESTION] }));

const CONSTITUTION_TRANSCRIPT: readonly BoardTranscriptEntryDocument[] = [
  agentSays('1.1', 'I drafted the constitution from CONTRIBUTING.md and the lint configuration. One rule needs your word.'),
  turnEnds('1.2'),
];

const CONSTITUTION_DOCUMENTS: PaintedBoardDocument = { artifacts: EDITED_BOARD_ARTIFACTS_READING, view: 'preview' };

/** The board's documents before the first draft: the draft holds no constitution yet, and none is on the main line. */
function withoutAConstitution(reading: BoardArtifactsReadingDocument): BoardArtifactsReadingDocument {
  if (reading.readingVerdict !== 'readable') return reading;
  const { artifacts } = reading;
  return { ...reading, artifacts: { ...artifacts, constitution: { ...artifacts.constitution, onMainLine: null, inDraft: null } } };
}

const CONSTITUTION_SCREENS: readonly SetupScreen[] = [
  {
    mark:            'SU4',
    title:           'CPO · 4 · Constitution',
    designFile:      'colour-PO-4-Constitution.dc.html',
    board:           CONSTITUTION_BOARD,
    painted:         {},
    agentTranscript: CONSTITUTION_TRANSCRIPT,
    composerChip:    null,
    boardDocument:   CONSTITUTION_DOCUMENTS,
  },
  {
    mark:            'SU4b',
    title:           'CPO · 4b · Constitution, first draft not written yet',
    designFile:      'colour-PO-4b-ConstitutionDrafting.dc.html',
    board:           withSetup(CONSTITUTION_BOARD, { continueHold: { kind: 'agent-writing' }, constitutionHtml: null, constitutionOutline: null }, { questions: [] }),
    painted:         {},
    agentTranscript: [agentSays('1.1', 'Writing the first draft from CONTRIBUTING.md.')],
    composerChip:    null,
    boardDocument:   { artifacts: withoutAConstitution(EDITED_BOARD_ARTIFACTS_READING), view: 'preview' },
  },
  {
    mark:            'SU4c',
    title:           'CPC · Setup, coming back to an unfinished step',
    designFile:      'colour-PC-SetupResume.dc.html',
    board:           withSetup(CONSTITUTION_BOARD, {}, { leftAt: LEFT_ON_AN_EARLIER_DAY }),
    painted:         {},
    agentTranscript: CONSTITUTION_TRANSCRIPT,
    composerChip:    null,
    boardDocument:   CONSTITUTION_DOCUMENTS,
  },
];

const E2E_QUESTION = question({
  questionId: 'Q4',
  step:       'pipeline',
  subject:    { kind: 'gate', reference: 'gate-4' },
  question:   'e2e did not finish within the benchmark\'s 120 s. Run it as a merge gate?',
  options:    [{ letter: 'a', text: 'Yes, at merge only' }, { letter: 'b', text: 'Leave it out' }],
});

const ARCHITECTURE_CHECK_QUESTION = question({
  questionId: 'Q5',
  step:       'pipeline',
  subject:    { kind: 'node', reference: 'hook-2' },
  question:   'When the check finds a problem, should it send the work back?',
  options:    [{ letter: 'a', text: 'Yes, at most 2 times' }, { letter: 'b', text: 'No, it only reports' }],
});

/** The setup's draft is the one draft of purpose `setup`, with the gates' benchmarks in the statistics. */
function atThePipelineStep(setupChanges: Partial<BoardPipelineSetupDocument>, recordChanges: Partial<BoardSetupRecordDocument>): BoardDocument {
  const board = boardInSetupOf(pipelineBoardStateOf('A2'));
  const withTheDraft = withPipelineFacts(board, {
    record: {
      ...board.pipeline.record,
      draft: {
        readingVerdict: 'readable',
        draft:          {
          purpose: 'setup', baseVersionNumber: null, revision: SETUP_DRAFT_REVISION, changeCount: 3, differs: true,
        },
      },
      gateStatistics: gateStatisticsOfABenchmarkOf(PROPOSED_DEFINITION, BENCHMARK_MILLISECONDS),
    },
  });
  return withSetup(withTheDraft, setupChanges, { draftRevision: SETUP_DRAFT_REVISION, ...recordChanges });
}

const SETUP_DRAFT_READING: BoardPipelineDraftReadingDocument = {
  readingVerdict: 'readable',
  draft:          {
    purpose:           'setup',
    baseVersionNumber: null,
    revision:          SETUP_DRAFT_REVISION,
    changeCount:       3,
    differs:           true,
    definition:        PROPOSED_DEFINITION,
    changes:           [],
    artifactChanges:   [],
    leftDialogs:       [],
    updateRequest:     null,
    artifactAgent:     null,
  },
};

const PIPELINE_PAINTED: PaintedPipelineScreen = { draft: SETUP_DRAFT_READING, storages: ARTIFACT_STORAGES_FIXTURE };

const COPIED_INSTRUCTIONS_MESSAGE = agentSays(
  '1.1',
  'Every agent works by forge\'s default instructions. I copied the builder\'s and the reviewer\'s: the builder now runs the typecheck before it '
    + 'finishes.',
);

const PROPOSAL_TRANSCRIPT: readonly BoardTranscriptEntryDocument[] = [
  COPIED_INSTRUCTIONS_MESSAGE,
  agentSays('1.2', 'Proposed from the research: lint, typecheck and test as gates, and an architecture check from CONTRIBUTING.md.'),
  turnEnds('1.3'),
];

const E2E_FOLLOW_UP: readonly BoardTranscriptEntryDocument[] = [agentSays('2.1', 'e2e now runs in Airlock merge only.'), turnEnds('2.2')];

const ARCHITECTURE_CHECK_FOLLOW_UP: readonly BoardTranscriptEntryDocument[] = [
  agentSays('3.1', 'Architecture check returns the work at most 2 times.'),
  turnEnds('3.2'),
];

const TWO_QUESTIONS_OPEN = atThePipelineStep({ continueHold: { kind: 'questions-open', count: 2 } }, { questions: [E2E_QUESTION, ARCHITECTURE_CHECK_QUESTION] });

/** The agent ended before it finished the proposal: forge lists its job as ended in failure. */
const AGENT_FAILED_BOARD: BoardDocument = {
  ...atThePipelineStep({ continueHold: { kind: 'agent-stopped' }, agentJobState: null }, { questions: [] }),
  endedJobs: [{
    id: PIPELINE_FIXTURE_AGENT_JOB_ID, kind: 'pipeline-agent', role: 'pipeline-agent', ticketIds: [], attempt: 1, outcome: 'failed', cause: null, endedAt: ANSWERED_AT,
  }],
};

const PIPELINE_SCREENS: readonly SetupScreen[] = [
  {
    ...NOTHING_PAINTED,
    mark:            'SU5',
    title:           'CPO · 6 · Pipeline',
    designFile:      'colour-PO-6-Pipeline.dc.html',
    board:           TWO_QUESTIONS_OPEN,
    painted:         PIPELINE_PAINTED,
    agentTranscript: PROPOSAL_TRANSCRIPT,
  },
  {
    ...NOTHING_PAINTED,
    mark:            'SU5-proposing',
    title:           'Pipeline, the agent still proposing',
    designFile:      null,
    board:           atThePipelineStep({ continueHold: { kind: 'agent-proposing' } }, { questions: [] }),
    painted:         PIPELINE_PAINTED,
    agentTranscript: [COPIED_INSTRUCTIONS_MESSAGE],
  },
  {
    ...NOTHING_PAINTED,
    mark:            'SU5b',
    title:           'CPO · The proposed pipeline, its gates',
    designFile:      'colour-PO-6b-PipelineGates.dc.html',
    board:           TWO_QUESTIONS_OPEN,
    painted:         { ...PIPELINE_PAINTED, gatesPanel: { openRowId: 'gate-4' } },
    agentTranscript: PROPOSAL_TRANSCRIPT,
  },
  {
    ...NOTHING_PAINTED,
    mark:            'SU5c',
    title:           'CPO · 6c · Pipeline, the agent failed',
    designFile:      'colour-PO-6c-PipelineAgentFailed.dc.html',
    board:           AGENT_FAILED_BOARD,
    painted:         PIPELINE_PAINTED,
    agentTranscript: [COPIED_INSTRUCTIONS_MESSAGE],
  },
  {
    ...NOTHING_PAINTED,
    mark:            'SU5d',
    title:           'CPB · Pipeline, one question answered',
    designFile:      'colour-PB-PipelineAnswered.dc.html',
    board:           atThePipelineStep({ continueHold: { kind: 'questions-open', count: 1 } }, { questions: [answered(E2E_QUESTION), ARCHITECTURE_CHECK_QUESTION] }),
    painted:         PIPELINE_PAINTED,
    agentTranscript: [...PROPOSAL_TRANSCRIPT, ...E2E_FOLLOW_UP],
  },
  {
    ...NOTHING_PAINTED,
    mark:       'SU5e',
    title:      'CPB · Pipeline, both questions answered',
    designFile: 'colour-PB-PipelineAllAnswered.dc.html',
    board:      atThePipelineStep(
      { continueHold: null },
      { questions: [answered(E2E_QUESTION), answered(ARCHITECTURE_CHECK_QUESTION)], readyToContinue: ['research', 'constitution', 'pipeline'] },
    ),
    painted:         PIPELINE_PAINTED,
    agentTranscript: [...PROPOSAL_TRANSCRIPT, ...E2E_FOLLOW_UP, ...ARCHITECTURE_CHECK_FOLLOW_UP],
  },
  {
    ...NOTHING_PAINTED,
    mark:            'SU5f',
    title:           'CPB · Pipeline, the artifacts',
    designFile:      'colour-PB-SetupArtifacts.dc.html',
    board:           TWO_QUESTIONS_OPEN,
    painted:         { ...PIPELINE_PAINTED, artifactsPanel: { openRowId: 'plan:plan.md' } },
    agentTranscript: PROPOSAL_TRANSCRIPT,
  },
];

/** Every step before Apply finished, and the files Apply commits. */
function atApply(setupChanges: Partial<BoardPipelineSetupDocument> = {}): BoardDocument {
  return atThePipelineStep(
    { continueHold: null, apply: { committedPaths: THREE_COMMITTED_FILES, storageAdapterId: 'files', versionNumber: 1 }, ...setupChanges },
    {
      currentStep: 'apply',
      shownStep:   'apply',
      stepStates:  {
        billing: 'done', research: 'done', constitution: 'done', pipeline: 'done', apply: 'in-progress',
      },
      questions:       [answered(E2E_QUESTION), answered(ARCHITECTURE_CHECK_QUESTION)],
      readyToContinue: ['research', 'constitution', 'pipeline'],
    },
  );
}

const APPLY_PAINTED: PaintedPipelineScreen = { ...PIPELINE_PAINTED, versions: { readingVerdict: 'absent' } };

/** Forge's sentence for an Apply it refuses at once: a board document the draft writes already stands on the main line. */
const APPLY_REFUSED_AT_ONCE = 'Pipeline setup S1 was not applied: forge/constitution.md already exists on the main line, and forge did not write it. '
  + 'Move or remove it on the main line, then apply again. Nothing was written.';

const APPLY_COMMITTING: BoardApplyStateDocument = {
  draftRevision:       SETUP_DRAFT_REVISION,
  resumesBoard:        true,
  state:               'committing',
  reason:              null,
  blockingFiles:       [],
  ticketIdHoldingMain: null,
};

const APPLY_SCREENS: readonly SetupScreen[] = [
  {
    ...NOTHING_PAINTED, mark: 'SU6', title: 'CPO · 7 · Apply', designFile: 'colour-PO-7-Apply.dc.html', board: atApply(), painted: APPLY_PAINTED,
  },
  {
    ...NOTHING_PAINTED,
    mark:       'SU6b',
    title:      'CPO · 7b · Apply, where artifacts are stored',
    designFile: 'colour-PO-7b-ApplyStorage.dc.html',
    board:      atApply(),
    painted:    { ...APPLY_PAINTED, storageDialog: { pickedAdapterId: null } },
  },
  {
    ...NOTHING_PAINTED,
    mark:       'SU6c',
    title:      'CPO · 7c · Apply refused',
    designFile: 'colour-PO-7c-ApplyRefused.dc.html',
    board:      atApply(),
    painted:    { ...APPLY_PAINTED, applyRefusal: APPLY_REFUSED_AT_ONCE },
  },
  {
    ...NOTHING_PAINTED,
    mark:       'SU6d',
    title:      'CPB · Apply, applying',
    designFile: 'colour-PB-Applying.dc.html',
    board:      atApply({ applyState: APPLY_COMMITTING }),
    painted:    APPLY_PAINTED,
  },
];

/** Example Storefront from its welcome to Apply, each screen at the state its artboard draws; every one is painted in both themes. */
export const SETUP_SCREENS: readonly SetupScreen[] = [...BILLING_SCREENS, ...RESEARCH_SCREENS, ...CONSTITUTION_SCREENS, ...PIPELINE_SCREENS, ...APPLY_SCREENS];
