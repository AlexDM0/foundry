/**
 * Test-only: the pipeline's artboards Gaia's page builds, painted from their fixtures for the visual pass: the setup's steps, view and edit
 * mode with their dialogs and panels, and a board document's editor, each in either theme.
 */
import { renderToStaticMarkup } from 'react-dom/server';

import type { BoardDocument }                                              from '../@types/board/BoardDocument.ts';
import type { BoardPipelineDraftReadingDocument }                          from '../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTranscriptEntryDocument }                               from '../@types/board/ConversationDocument.ts';
import { PaintedTranscriptsContext }                                       from '../board/conversation/TranscriptLog.tsx';
import { ControlSurroundingsContext }                                      from '../board/shared/commands/ControlAvailability.ts';
import { BoardDocumentRoute, type BoardDocumentRouteTarget }               from '../board/shared/routing/BoardDocumentRoute.ts';
import { BoardGoToContext, BoardTrackerContext }                           from '../board/shared/routing/BoardRouteLinks.ts';
import { EDITED_BOARD_ARTIFACTS_READING, EXAMPLE_BOARD_ARTIFACTS_READING } from '../board/testing/BoardArtifactsFixture.ts';
import { exampleAgentJob }                                                 from '../board/testing/BoardStateFixture.ts';
import { gateStatisticsOfABenchmarkOf, gateStatisticsOfThirtyRunsOf }      from '../board/testing/GateStatisticsFixture.ts';
import {
  boardJustAppliedAt,
  DRAWN_GATE_FIGURES,
  drawnGatesDefinitionOf,
  exampleRecordDefinition,
  gatesBoardStateOf,
  PIPELINE_VERSIONS_FIXTURE,
  pipelineBoardStateOf,
  pipelineDraftReadingOf,
  pipelineVersionReadingOf,
  REVIEW_OFF_DRAFT_DEFINITION
} from '../board/testing/PipelineFixture.ts';
import { ARTIFACT_STORAGES_FIXTURE, withArtifactsTicket }                            from '../board/testing/TicketArtifactsFixture.ts';
import { exampleTranscriptEntry }                                                    from '../board/testing/TranscriptEntryFixture.ts';
import { DocumentCommentUtil }                                                       from '../board/utils/DocumentCommentUtil.ts';
import { BoardDocumentView, PaintedBoardDocumentContext, type PaintedBoardDocument } from '../board/views/documents/BoardDocumentView.tsx';
import { PaintedDocumentDraftContext }                                               from '../board/views/documents/DocumentAgentPanel.tsx';
import type { DocumentViewMode }                                                     from '../board/views/documents/DocumentAgentStripModel.ts';
import { type PaintedPipelineScreen }                                                from '../board/views/pipeline/PipelineRecordReading.ts';
import type { SetupProgress }                                                        from '../shared/@types/SetupProgress.ts';
import { type BoardRoute }                                                           from '../shared/BoardRouter.ts';
import { HashRouter }                                                                from '../shared/HashRouter.ts';
import { SETUP_STEPS }                                                               from '../shared/constants/SetupSteps.ts';
import type { OpenForgeSetup }                                                       from '../shell/RailModel.ts';
import {
  type ArtboardScreen,
  documentAround,
  OPEN_CHATS_AT_THEIR_END_SCRIPT,
  PAINTED_CONTROLS,
  type PaintedSetupSurroundings,
  type ScreenTheme,
  screenMarkupOf,
  TICKET_DOCUMENT_ARTBOARD_SIZE_PIXELS
} from './ArtboardScreens.tsx';
import type { SetupScreen }                                 from './SetupArtboards.ts';
import { FLEET_FIVE_FORGES, FLEET_FIVE_FORGES_TRACKER_IDS } from './fixtures/fleet-five-forges.ts';
import { fleetStorefrontInSetupAt }                         from './fixtures/fleet-storefront-in-setup.ts';


const TRACKER_IDS = FLEET_FIVE_FORGES_TRACKER_IDS;

function doNothing(): void {
  return undefined;
}

/** The board document artboards: a step's copy of its instructions in each view, forge's default, the comparison of the defaults, and the constitution. */
export type BoardDocumentArtboard = 'ED1' | 'ED2' | 'ED4' | 'ED5' | 'ED6' | 'ED8';

export interface BoardDocumentScreen {
  readonly artboard:   BoardDocumentArtboard;
  readonly title:      string;
  readonly designFile: string;
  readonly target:     BoardDocumentRouteTarget;
  readonly view:       DocumentViewMode;
}

const BUILDER_COPY_TARGET: BoardDocumentRouteTarget = {
  document: { kind: 'instructions-copy', agentStep: 'builder' }, mode: 'edit', origin: { kind: 'step', stepKey: 'builder' }, comparesTheDefaults: false, earlierCommit: null,
};

export const BOARD_DOCUMENT_SCREENS: readonly BoardDocumentScreen[] = [
  {
    artboard: 'ED1', title: 'Builder instructions', designFile: 'colour-PA-InstructionsEditor.dc.html', target: BUILDER_COPY_TARGET, view: 'preview',
  },
  {
    artboard:   'ED2',
    title:      'Planner instructions, forge\'s default',
    designFile: 'colour-PA-InstructionsDefault.dc.html',
    target:     { ...BUILDER_COPY_TARGET, document: { kind: 'forge-default', agentStep: 'plan' }, origin: { kind: 'step', stepKey: 'plan' } },
    view:       'preview',
  },
  {
    artboard: 'ED4', title: 'CPB · Builder instructions, the Code view', designFile: 'colour-PB-EditorCode.dc.html', target: BUILDER_COPY_TARGET, view: 'code',
  },
  {
    artboard: 'ED5', title: 'CPB · Builder instructions, the Split view', designFile: 'colour-PB-EditorSplit.dc.html', target: BUILDER_COPY_TARGET, view: 'split',
  },
  {
    artboard:   'ED6',
    title:      'CPB · Builder instructions, what changed in forge\'s default',
    designFile: 'colour-PB-InstructionsChanged.dc.html',
    target:     { ...BUILDER_COPY_TARGET, document: { kind: 'forge-default', agentStep: 'builder' }, comparesTheDefaults: true },
    view:       'preview',
  },
  {
    artboard:   'ED8',
    title:      'CPC · Constitution, opened from Board artifacts',
    designFile: 'colour-PC-ConstitutionEditor.dc.html',
    target:     { ...BUILDER_COPY_TARGET, document: { kind: 'constitution' }, origin: { kind: 'board-artifacts' } },
    view:       'preview',
  },
];

/** The pipeline agent's job beside a board document that can change. */
const DOCUMENT_AGENT_JOB_ID = 'J9';

/** The constitution's conversation: a comment the agent applied, and the newest one it is answering while it reads. */
const APPLIED_COMMENT = DocumentCommentUtil.messageOf({ line: 9, quote: 'Put each spec beside its module.', text: 'Also the DOM specs.' });

const ANSWERED_COMMENT = DocumentCommentUtil.messageOf({ line: 4, quote: 'Use TypeScript in strict mode.', text: 'Is the admin app strict too?' });

const CONSTITUTION_AGENT_TRANSCRIPT: readonly BoardTranscriptEntryDocument[] = [
  exampleTranscriptEntry({
    cursor: '1.1', role: 'user', clientAct: 'chat', sentBy: 'user', text: APPLIED_COMMENT,
  }),
  exampleTranscriptEntry({ cursor: '1.2', role: 'assistant', text: 'Added: a DOM spec sits beside its module too.' }),
  exampleTranscriptEntry({ cursor: '1.3', role: 'turn-end', text: '' }),
  exampleTranscriptEntry({
    cursor: '2.1', role: 'user', clientAct: 'chat', sentBy: 'user', text: ANSWERED_COMMENT,
  }),
  exampleTranscriptEntry({ cursor: '2.2', role: 'assistant', text: 'Reading apps/admin for this comment.' }),
];

/** The draft as the editor's agent panel reads it: the pipeline agent beside the screen's document, asking first, its job on the board. */
function documentAgentDraftOf(board: BoardDocument, screen: BoardDocumentScreen): BoardPipelineDraftReadingDocument | undefined {
  const { document } = screen.target;
  if (document.kind !== 'constitution' && document.kind !== 'instructions-copy') return undefined;
  const reading = pipelineDraftReadingOf(board);
  if (reading.readingVerdict !== 'readable') return undefined;
  const artifact = document.kind === 'constitution' ? { kind: 'constitution' } as const : { kind: 'instructions-copy', agentStep: document.agentStep } as const;
  return {
    ...reading,
    draft: {
      ...reading.draft,
      artifactAgent: {
        jobId: DOCUMENT_AGENT_JOB_ID, artifact, writes: 'ask-first', proposedEdit: null,
      },
    },
  };
}

/** The board document's editor as the board's panel holds it, with every control live, painted from the example's board artifacts. */
export function boardDocumentScreenMarkupOf(screen: BoardDocumentScreen): string {
  const painted: PaintedBoardDocument = { artifacts: EDITED_BOARD_ARTIFACTS_READING, view: screen.view };
  const viewModeBoard = pipelineBoardStateOf('view-mode-with-draft');
  const board = {
    ...viewModeBoard,
    jobs: [...viewModeBoard.jobs, exampleAgentJob({
      id: DOCUMENT_AGENT_JOB_ID, kind: 'pipeline-agent', role: 'pipeline-agent', ticketIds: []
    })]
  };
  const transcripts = new Map(screen.artboard === 'ED8' ? [[DOCUMENT_AGENT_JOB_ID, CONSTITUTION_AGENT_TRANSCRIPT]] : []);
  return renderToStaticMarkup(
    <BoardTrackerContext value={TRACKER_IDS.exampleStorefront}>
      <BoardGoToContext value={doNothing}>
        <ControlSurroundingsContext value={PAINTED_CONTROLS}>
          <PaintedBoardDocumentContext value={painted}>
            <PaintedDocumentDraftContext value={documentAgentDraftOf(board, screen)}>
              <PaintedTranscriptsContext value={transcripts}>
                <div className="board-shell" style={{ height: `${TICKET_DOCUMENT_ARTBOARD_SIZE_PIXELS.height}px` }}>
                  <main className="board-panel" data-tab="documents">
                    <BoardDocumentView board={board} route={BoardDocumentRoute.editorRouteOf(screen.target)} />
                  </main>
                </div>
              </PaintedTranscriptsContext>
            </PaintedDocumentDraftContext>
          </PaintedBoardDocumentContext>
        </ControlSurroundingsContext>
      </BoardGoToContext>
    </BoardTrackerContext>,
  );
}

/** A whole page for a browser, at the artboards' 1440 by 900, in the screen's theme. */
export function boardDocumentScreenDocumentOf(screen: BoardDocumentScreen, theme: ScreenTheme): string {
  return documentAround(`Documents ${screen.artboard} ${screen.title}, ${theme}`, theme, `<div id="gaia-root">${boardDocumentScreenMarkupOf(screen)}</div>`);
}

/** The open setup's step, as the board's route names it; the welcome before a setup opens. */
function setupRouteOf(board: BoardDocument): BoardRoute {
  const record = board.pipeline.setup?.record ?? null;
  return { tab: 'pipeline', item: record === null ? null : `setup/${record.shownStep}` };
}

/** Where the setup stands as the board tells the page once it shows, which a server render runs no effect to learn. */
function setupProgressOf(board: BoardDocument): SetupProgress {
  const record = board.pipeline.setup?.record ?? null;
  return record === null ? { stage: 'not-started' } : { stage: 'setting-up', stepNumber: SETUP_STEPS.indexOf(record.currentStep) + 1, stepCount: SETUP_STEPS.length };
}

/** Example Storefront in place at its setup's step, drawn from the screen's board with the agent's conversation and the screen's state at mount. */
export function setupScreenMarkupOf(screen: SetupScreen, theme: ScreenTheme): string {
  const record = screen.board.pipeline.setup?.record ?? null;
  const storefrontInSetup: ArtboardScreen = {
    artboard:      'B1',
    title:         screen.title,
    designFile:    screen.designFile ?? '',
    fleetDocument: fleetStorefrontInSetupAt(record?.currentStep ?? null),
    fragment:      HashRouter.fragmentOf({ view: 'forge', trackerId: TRACKER_IDS.exampleStorefront, boardRoute: setupRouteOf(screen.board) }),
    viewState:     'as-routed',
  };
  const openForgeSetup: OpenForgeSetup = { trackerId: TRACKER_IDS.exampleStorefront, progress: setupProgressOf(screen.board) };
  const agentJobId = record?.agentJobId ?? null;
  const transcripts = new Map(agentJobId === null ? [] : [[agentJobId, screen.agentTranscript]]);
  const surroundings: PaintedSetupSurroundings = { composerChip: screen.composerChip, boardDocument: screen.boardDocument };
  return screenMarkupOf(storefrontInSetup, theme, screen.board, transcripts, openForgeSetup, screen.painted, {}, surroundings);
}

/** A whole page for a browser at the page's artboard size, in the screen's theme, with the agent's chat at its end and a dialog shown. */
export function setupScreenDocumentOf(screen: SetupScreen, theme: ScreenTheme): string {
  const dialogScript = screen.painted.storageDialog === undefined ? '' : SHOW_DIALOG_SCRIPT;
  const bodyMarkup = `<div id="gaia-root">${setupScreenMarkupOf(screen, theme)}</div>\n${OPEN_CHATS_AT_THEIR_END_SCRIPT}${SHOW_HELP_PANEL_SCRIPT}${dialogScript}`;
  return documentAround(`Setup ${screen.mark} ${screen.title}, ${theme}`, theme, bodyMarkup);
}

/** The marks of the pipeline's view mode that the page builds, from `docs/design/pipeline.md`, "The artboards". */
export type PipelineViewArtboard = 'PV1' | 'PV2' | 'PV3' | 'PV4' | 'PV5' | 'PV6' | 'PV7' | 'PV8' | 'SU7';

/** The marks of the pipeline's edit mode that the page builds. */
export type PipelineEditArtboard =
  | 'PE1' | 'PE2' | 'PE3' | 'PE4' | 'PE5' | 'PE6' | 'PE7' | 'PE8' | 'PE9' | 'PE10' | 'PE11' | 'PE12' | 'PE13' | 'PE14' | 'PE15'
  | 'PD1' | 'PD2' | 'PD3' | 'PD4' | 'PD5' | 'PD6' | 'PD7' | 'PD8' | 'PD9' | 'PD10' | 'PD11' | 'PD12' | 'PD13' | 'PD14' | 'PD15' | 'PD16' | 'PD17' | 'PD18'
  | 'PD19' | 'PD20' | 'PD21' | 'PD22' | 'PD23' | 'PD24' | 'PD25' | 'PD26' | 'PD27' | 'PD28' | 'PD29' | 'PD30' | 'PD31' | 'PD32' | 'PD33';

export interface PipelineViewScreen {
  readonly mark:       PipelineViewArtboard | PipelineEditArtboard;
  /** The artboard's title on the board "Context pipeline". */
  readonly title:      string;
  readonly designFile: string;
  readonly board:      BoardDocument;
  readonly boardRoute: BoardRoute;
  /** The record as read and the screen's state at mount, which a server render cannot reach by itself. */
  readonly painted:    PaintedPipelineScreen;
}

/** What view mode shows as read on every painted screen: the record's versions, and the earlier versions the screens open. */
const PAINTED_RECORD: PaintedPipelineScreen = {
  versions:        PIPELINE_VERSIONS_FIXTURE,
  versionReadings: new Map([1, 2].map((versionNumber) => [versionNumber, pipelineVersionReadingOf(versionNumber)])),
  storages:        ARTIFACT_STORAGES_FIXTURE,
  boardArtifacts:  EXAMPLE_BOARD_ARTIFACTS_READING,
};

/** Version 3 as the gates' screens draw it, with its figures over the last 30 runs. */
const GATES_DEFINITION = drawnGatesDefinitionOf();

const GATES_BOARD = gatesBoardStateOf(GATES_DEFINITION, gateStatisticsOfThirtyRunsOf(GATES_DEFINITION, DRAWN_GATE_FIGURES));

/** Before any run: each gate's benchmark, and `audit` defined after it with no time yet. */
const GATES_BEFORE_ANY_RUN_DEFINITION = drawnGatesDefinitionOf(true);

const GATES_BEFORE_ANY_RUN_BOARD = gatesBoardStateOf(
  GATES_BEFORE_ANY_RUN_DEFINITION,
  gateStatisticsOfABenchmarkOf(GATES_BEFORE_ANY_RUN_DEFINITION, DRAWN_GATE_FIGURES.map((figure) => figure.milliseconds)),
);

/** The rows whose Details the screen draws open. */
const PV1_OPEN_DETAILS = ['plan', 'approve-the-plan-and-test-criteria', 'build-gates'] as const;

/** Twenty seconds before the painted screens' clock: the setup's Apply has just made version 1. */
const SETUP_APPLIED_AT = '2026-11-12T13:19:10+00:00';

/** Example Storefront's pipeline in view mode, each screen at the state its artboard draws; every one is painted in both themes. */
export const PIPELINE_VIEW_SCREENS: readonly PipelineViewScreen[] = [
  {
    mark:       'PV1',
    title:      'CPG · Header 1, left bar, under the guidelines',
    designFile: 'colour-PG-LeftBar.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: { tab: 'pipeline', item: null },
    painted:    { ...PAINTED_RECORD, openDetailRowKeys: PV1_OPEN_DETAILS },
  },
  {
    mark:       'PV2',
    title:      'CPA · View mode, earlier versions',
    designFile: 'colour-PA-EarlierVersions.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: { tab: 'pipeline', item: null },
    painted:    { ...PAINTED_RECORD, menuIsOpen: true },
  },
  {
    mark:       'PV3',
    title:      'CPA · View mode, the artifacts',
    designFile: 'colour-PA-ViewArtifacts.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: { tab: 'pipeline', item: null },
    painted:    { ...PAINTED_RECORD, artifactsPanel: { openRowId: 'spec:spec.md' } },
  },
  {
    mark:       'PV4',
    title:      'CPA · View mode, the gates',
    designFile: 'colour-PA-ViewGates.dc.html',
    board:      GATES_BOARD,
    boardRoute: { tab: 'pipeline', item: null },
    painted:    { ...PAINTED_RECORD, gatesPanel: { openRowId: 'gate-4' } },
  },
  {
    mark:       'PV5',
    title:      'CPC · An earlier version, read only',
    designFile: 'colour-PC-VersionOpened.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: { tab: 'pipeline', item: 'version/2' },
    painted:    PAINTED_RECORD,
  },
  {
    mark:       'PV6',
    title:      'CPC · Rolling back, asked in place',
    designFile: 'colour-PC-RollbackConfirm.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: { tab: 'pipeline', item: 'version/2' },
    painted:    { ...PAINTED_RECORD, rollbackIsAsked: true },
  },
  {
    mark:       'PV7',
    title:      'CPC · Board artifacts, view mode',
    designFile: 'colour-PC-ViewBoardArtifacts.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: { tab: 'pipeline', item: null },
    painted:    { ...PAINTED_RECORD, boardArtifactsPanel: { openRowId: null } },
  },
  {
    mark:       'PV8',
    title:      'CPC · The page\'s help panel',
    designFile: 'colour-PC-Help.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: { tab: 'pipeline', item: null },
    painted:    { ...PAINTED_RECORD, helpIsOpen: true },
  },
  {
    mark:       'SU7',
    title:      'CPO · 8 · Applied',
    designFile: 'colour-PO-8-Applied.dc.html',
    board:      boardJustAppliedAt(SETUP_APPLIED_AT),
    boardRoute: { tab: 'pipeline', item: null },
    painted:    PAINTED_RECORD,
  },
];

const EDIT_ROUTE: BoardRoute = { tab: 'pipeline', item: 'edit' };

/** Example Storefront's draft in edit mode, as read: version 3 with four changes, or the definition a screen draws. */
function editingDraftOf(definition = exampleRecordDefinition()): PaintedPipelineScreen {
  return { ...PAINTED_RECORD, draft: pipelineDraftReadingOf(pipelineBoardStateOf('view-mode-with-draft'), definition) };
}

/** A hook screen of edit mode on the draft of version 3, at the state its artboard draws. */
function hookScreen(mark: PipelineEditArtboard, title: string, designFile: string, painted: PaintedPipelineScreen): PipelineViewScreen {
  return {
    mark, title, designFile, board: pipelineBoardStateOf('view-mode-with-draft'), boardRoute: EDIT_ROUTE, painted: { ...editingDraftOf(), ...painted },
  };
}

const SINGLE_TICKET_DEFINITION = exampleRecordDefinition({ ticketPhase: { ...exampleRecordDefinition().ticketPhase, route: 'single-ticket' } });

const REFUSED_MOVE_SENTENCE = 'The pipeline\'s draft would not be a pipeline the board can run: definition.hookPoints.after-the-ticket[0]: Test criteria can\'t go '
  + 'after Approve the plan and test criteria, which signs off "test-criteria.md". Nothing was written.';

const NO_INSTRUCTIONS_SENTENCE = 'The pipeline cannot be updated: definition.hookPoints.after-the-merge[0]: Changelog note has no instructions yet; write '
  + 'forge/agents/hook-4.md on the main line. Nothing was written.';

const REFUSED_TEST_CRITERIA_MOVE: PaintedPipelineScreen = { refusedMove: { hookId: 'hook-1', toHookPoint: 'after-the-ticket', refusal: REFUSED_MOVE_SENTENCE } };

const AT_CHANGELOG_NOTE = { row: { kind: 'hook', hookId: 'hook-4' }, field: null } as const;

const CHANGELOG_NOTE_UPDATE_REFUSAL: PaintedPipelineScreen = { updateRefusal: { refusal: NO_INSTRUCTIONS_SENTENCE, place: AT_CHANGELOG_NOTE } };

const ADDING_A_HOOK_DONE_BY_YOU: PaintedPipelineScreen = { hookDialog: { kind: 'add', hookPoint: 'after-the-build', workDoneBy: 'you' } };

const ARCHITECTURE_CHECK_CHANGING_THE_CODE: PaintedPipelineScreen = { hookDialog: { kind: 'edit', hookId: 'hook-2', changesTheCode: true } };

function movingArchitectureCheck(by: 'pointer' | 'keyboard'): PaintedPipelineScreen {
  return { hookMove: { hookId: 'hook-2', by, toHookPoint: 'after-the-review' } };
}

/** The hooks of edit mode: the screens of moving them, a refused move and update, and each hook dialog. */
const PIPELINE_HOOK_SCREENS: readonly PipelineViewScreen[] = [
  {
    mark:       'PE3',
    title:      'CPG · Edit mode, Ticket as a single ticket',
    designFile: 'colour-PG-SingleTicket.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: EDIT_ROUTE,
    painted:    { ...editingDraftOf(SINGLE_TICKET_DEFINITION), openDormantHookPoints: ['after-the-plan'] },
  },
  hookScreen('PE5', 'CPG · Edit mode, a hook move refused', 'colour-PG-LeftBarMoveRefused.dc.html', REFUSED_TEST_CRITERIA_MOVE),
  hookScreen('PE6', 'CPA · Edit mode, Update pipeline refused', 'colour-PA-UpdateRefused.dc.html', CHANGELOG_NOTE_UPDATE_REFUSAL),
  hookScreen('PE10', 'CPB · Edit mode, moving a hook', 'colour-PB-HookMoving.dc.html', movingArchitectureCheck('pointer')),
  hookScreen('PE11', 'CPB · Edit mode, moving a hook by keyboard', 'colour-PB-HookMovingKeyboard.dc.html', movingArchitectureCheck('keyboard')),
  hookScreen('PD1', 'CPG · Edit mode, editing a hook', 'colour-PG-LeftBarEditDialog.dc.html', { hookDialog: { kind: 'edit', hookId: 'hook-2' } }),
  hookScreen('PD2', 'CPA · Edit mode, adding a hook after the build', 'colour-PA-HookNew.dc.html', { hookDialog: { kind: 'add', hookPoint: 'after-the-build' } }),
  hookScreen('PD3', 'CPA · Edit mode, editing a script hook', 'colour-PA-HookScript.dc.html', { hookDialog: { kind: 'edit', hookId: 'hook-3' } }),
  hookScreen('PD25', 'CPB · Edit mode, adding a hook done by you', 'colour-PB-HookNewYou.dc.html', ADDING_A_HOOK_DONE_BY_YOU),
  hookScreen('PD26', 'CPB · Edit mode, editing the test criteria hook', 'colour-PB-HookTestCriteria.dc.html', { hookDialog: { kind: 'edit', hookId: 'hook-1' } }),
  hookScreen('PD27', 'CPB · Edit mode, editing the changelog note hook', 'colour-PB-HookChangelog.dc.html', { hookDialog: { kind: 'edit', hookId: 'hook-4' } }),
  hookScreen('PD28', 'CPB · Edit mode, editing the post to #storefront hook', 'colour-PB-HookPost.dc.html', { hookDialog: { kind: 'edit', hookId: 'hook-5' } }),
  hookScreen('PD29', 'CPC · A hook that may change the code', 'colour-PC-HookMayChangeCode.dc.html', ARCHITECTURE_CHECK_CHANGING_THE_CODE),
];

const CHOOSING_A_FILE_TO_SIGN_OFF: PaintedPipelineScreen = { approvalDialog: { stepKey: 'approve-the-plan-and-test-criteria', menuIsOpen: 'mustSignOff' } };

/** Each approval's dialog in edit mode, one with the menu of "You must sign off" open. */
const PIPELINE_APPROVAL_SCREENS: readonly PipelineViewScreen[] = [
  hookScreen('PD10', 'CPG · Edit mode, editing an approval', 'colour-PG-SignoffEdit.dc.html', { approvalDialog: { stepKey: 'approve-the-plan-and-test-criteria' } }),
  hookScreen('PD11', 'CPA · Approval, choosing an artifact to sign off', 'colour-PA-ApprovalChoose.dc.html', CHOOSING_A_FILE_TO_SIGN_OFF),
  hookScreen('PD21', 'CPB · Edit mode, editing Approve the spec', 'colour-PB-ApprovalSpec.dc.html', { approvalDialog: { stepKey: 'approve-the-spec' } }),
  hookScreen('PD22', 'CPB · Edit mode, editing Approve the code', 'colour-PB-ApprovalCode.dc.html', { approvalDialog: { stepKey: 'approve-the-code' } }),
];

/** The rows whose Details the screen of the merge's Details draws open: both rows without a setting in Build, and Architecture check. */
const PE12_OPEN_DETAILS = ['merge-main-into-the-tree-build', 'builder-fixes-the-merge-build', 'hook-2'] as const;

/** A bound over 200 turns, as the screen of the bound's warning draws it on Plan. */
const PD30_BOUND_TURNS = 240;

const PLAN_WITH_SPEC_RENAMED: PaintedPipelineScreen = { stepDialog: { stepKey: 'plan', renamedDelivery: { index: 0, fileName: 'spec.md' } } };

/** Each agent step's dialog in edit mode, Plan also with "Add context" open, a file name refused and a bound over 200 turns; and the merge's Details. */
const PIPELINE_STEP_SCREENS: readonly PipelineViewScreen[] = [
  hookScreen('PD4', 'CPG · Spec, then plan, editing the plan step', 'colour-PG-PlanStep.dc.html', { stepDialog: { stepKey: 'plan' } }),
  hookScreen('PD5', 'CPG · Plan step, adding context', 'colour-PG-PlanStepAddContext.dc.html', { stepDialog: { stepKey: 'plan', contextMenuIsOpen: true } }),
  hookScreen('PD6', 'CPA · Plan step, a file name refused', 'colour-PA-DeliversRefused.dc.html', PLAN_WITH_SPEC_RENAMED),
  hookScreen('PD7', 'CPG · Edit mode, editing the builder step', 'colour-PG-LeftBarEditStep.dc.html', { stepDialog: { stepKey: 'builder' } }),
  hookScreen('PD17', 'CPB · Spec, then plan, editing the spec step', 'colour-PB-StepSpec.dc.html', { stepDialog: { stepKey: 'spec' } }),
  {
    mark:       'PD18',
    title:      'CPB · Single ticket, editing the ticket step',
    designFile: 'colour-PB-StepTicket.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: EDIT_ROUTE,
    painted:    { ...editingDraftOf(SINGLE_TICKET_DEFINITION), stepDialog: { stepKey: 'ticket' } },
  },
  hookScreen('PD19', 'CPB · Edit mode, editing the reviewer step', 'colour-PB-StepReviewer.dc.html', { stepDialog: { stepKey: 'reviewer' } }),
  hookScreen('PD20', 'CPB · Edit mode, editing the re-review step', 'colour-PB-StepReReview.dc.html', { stepDialog: { stepKey: 're-review' } }),
  hookScreen('PD30', 'CPC · A bound over 200 turns', 'colour-PC-BoundWarning.dc.html', { stepDialog: { stepKey: 'plan', boundTurns: PD30_BOUND_TURNS } }),
  hookScreen('PE12', 'CPB · Edit mode, Details of Merge main into the tree', 'colour-PB-PipelineDetailsMerge.dc.html', { openDetailRowKeys: PE12_OPEN_DETAILS }),
];

/** A gates' screen of edit mode on the draft of version 3 as the gates' screens draw it, at the state its artboard draws. */
function gatesScreen(mark: PipelineEditArtboard, title: string, designFile: string, painted: PaintedPipelineScreen, definition = GATES_DEFINITION): PipelineViewScreen {
  const board = definition === GATES_BEFORE_ANY_RUN_DEFINITION ? GATES_BEFORE_ANY_RUN_BOARD : GATES_BOARD;
  return {
    mark, title, designFile, board, boardRoute: EDIT_ROUTE, painted: { ...PAINTED_RECORD, draft: pipelineDraftReadingOf(board, definition), ...painted },
  };
}

const E2E_OPEN_IN_THE_PANEL: PaintedPipelineScreen = { gatesPanel: { openRowId: 'gate-4' } };

const EDITING_E2E: PaintedPipelineScreen = { ...E2E_OPEN_IN_THE_PANEL, gateDialogs: { definition: { kind: 'edit-gate', gateId: 'gate-4' } } };

const E2E_WITHOUT_A_DOMAIN: PaintedPipelineScreen = {
  ...E2E_OPEN_IN_THE_PANEL,
  gateDialogs: { definition: { kind: 'edit-gate', gateId: 'gate-4' }, definitionForm: { domains: [] } },
};

const DEFINING_A_GATE_IN_BUILD: PaintedPipelineScreen = { gateDialogs: { stepKey: 'build-gates', definition: { kind: 'new-gate', placeInGateStep: 'build-gates' } } };

const EDITING_INSTALL: PaintedPipelineScreen = {
  gatesPanel:  { openRowId: 'prepare-1' },
  gateDialogs: { definition: { kind: 'edit-prepare-step', prepareStepId: 'prepare-1' } },
};

const ADDING_A_PREPARE_STEP: PaintedPipelineScreen = { gatesPanel: { openRowId: null }, gateDialogs: { definition: { kind: 'new-prepare-step' } } };

const GATES_PANEL_OPEN: PaintedPipelineScreen = { gatesPanel: { openRowId: null } };

const REVIEW_OFF_BOARD = pipelineBoardStateOf('edit-mode-review-off');

/** The Gates panel, the gate steps' dialogs and the dialogs of a gate and a prepare step, in edit mode. */
const PIPELINE_GATE_SCREENS: readonly PipelineViewScreen[] = [
  gatesScreen('PE9', 'CPA · Edit mode, the gates', 'colour-PA-Gates.dc.html', GATES_PANEL_OPEN),
  gatesScreen('PE13', 'CPB · Edit mode, the gates before any run', 'colour-PB-GatesNoRuns.dc.html', GATES_PANEL_OPEN, GATES_BEFORE_ANY_RUN_DEFINITION),
  gatesScreen('PD8', 'CPG · Edit mode, editing the build gates', 'colour-PG-GateEdit.dc.html', { gateDialogs: { stepKey: 'build-gates' } }),
  gatesScreen('PD9', 'CPA · Build gates, adding a gate', 'colour-PA-GateAddMenu.dc.html', { gateDialogs: { stepKey: 'build-gates', addGateMenuIsOpen: true } }),
  gatesScreen('PD12', 'CPA · Editing a gate', 'colour-PA-GateEditDefinition.dc.html', EDITING_E2E),
  gatesScreen('PD13', 'CPA · Defining a new gate', 'colour-PA-GateNew.dc.html', DEFINING_A_GATE_IN_BUILD),
  gatesScreen('PD14', 'CPA · Editing a prepare step', 'colour-PA-PrepareEdit.dc.html', EDITING_INSTALL),
  gatesScreen('PD23', 'CPB · Edit mode, editing Review gates', 'colour-PB-GatesReview.dc.html', { gateDialogs: { stepKey: 'review-gates' } }),
  gatesScreen('PD24', 'CPB · Edit mode, editing Airlock merge', 'colour-PB-AirlockMerge.dc.html', { gateDialogs: { stepKey: 'airlock-merge' } }),
  gatesScreen('PD31', 'CPC · Network on without a domain', 'colour-PC-NetworkRefused.dc.html', E2E_WITHOUT_A_DOMAIN),
  gatesScreen('PD32', 'CPC · A new prepare step', 'colour-PC-PrepareNew.dc.html', ADDING_A_PREPARE_STEP),
  {
    mark:       'PD33',
    title:      'CPC · Airlock merge with Review off',
    designFile: 'colour-PC-AirlockMergeReviewOff.dc.html',
    board:      REVIEW_OFF_BOARD,
    boardRoute: EDIT_ROUTE,
    painted:    { ...PAINTED_RECORD, draft: pipelineDraftReadingOf(REVIEW_OFF_BOARD, REVIEW_OFF_DRAFT_DEFINITION), gateDialogs: { stepKey: 'airlock-merge' } },
  },
];

/** The Board artifacts panel in edit mode, with the constitution open and with no row open. */
const PIPELINE_BOARD_ARTIFACTS_SCREENS: readonly PipelineViewScreen[] = [
  hookScreen('PE14', 'CPB · Board artifacts, one selected', 'colour-PB-ArtifactsBoardArtifact.dc.html', { boardArtifactsPanel: { openRowId: 'constitution' } }),
  hookScreen('PE15', 'CPC · Board artifacts, edit mode', 'colour-PC-BoardArtifacts.dc.html', { boardArtifactsPanel: { openRowId: null } }),
];

/** Example Storefront's pipeline in edit mode, each screen at the state its artboard draws; every one is painted in both themes. */
export const PIPELINE_EDIT_SCREENS: readonly PipelineViewScreen[] = [
  {
    mark:       'PE1',
    title:      'CPG · Edit mode, under the guidelines',
    designFile: 'colour-PG-LeftBarEdit.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: EDIT_ROUTE,
    painted:    { ...PAINTED_RECORD, draft: pipelineDraftReadingOf(pipelineBoardStateOf('view-mode-with-draft')) },
  },
  {
    mark:       'PE2',
    title:      'CPA · Edit mode, a new board\'s pipeline',
    designFile: 'colour-PA-PipelineEmpty.dc.html',
    board:      pipelineBoardStateOf('edit-mode-new-board'),
    boardRoute: EDIT_ROUTE,
    painted:    { ...PAINTED_RECORD, draft: { readingVerdict: 'absent' } },
  },
  {
    mark:       'PE4',
    title:      'CPG · Edit mode, review off, Airlock only',
    designFile: 'colour-PG-ReviewOff.dc.html',
    board:      pipelineBoardStateOf('edit-mode-review-off'),
    boardRoute: EDIT_ROUTE,
    painted:    { ...PAINTED_RECORD, draft: pipelineDraftReadingOf(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION) },
  },
  {
    mark:       'PE7',
    title:      'CPA · Edit mode, discarding the changes',
    designFile: 'colour-PA-DiscardConfirm.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: EDIT_ROUTE,
    painted:    { ...PAINTED_RECORD, draft: pipelineDraftReadingOf(pipelineBoardStateOf('view-mode-with-draft')), discardIsAsked: true },
  },
  {
    mark:       'PE8',
    title:      'CPG · Edit mode, the artifacts',
    designFile: 'colour-PG-Artifacts.dc.html',
    board:      pipelineBoardStateOf('view-mode-with-draft'),
    boardRoute: EDIT_ROUTE,
    painted:    { ...PAINTED_RECORD, draft: pipelineDraftReadingOf(pipelineBoardStateOf('view-mode-with-draft')), artifactsPanel: { openRowId: 'plan:plan.md' } },
  },
  {
    mark:       'PD15',
    title:      'CPA · Edit mode, where artifacts are stored',
    designFile: 'colour-PA-Storage.dc.html',
    board:      withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft')),
    boardRoute: EDIT_ROUTE,
    painted:    {
      ...PAINTED_RECORD,
      draft:          pipelineDraftReadingOf(pipelineBoardStateOf('view-mode-with-draft')),
      artifactsPanel: { openRowId: null },
      storageDialog:  { pickedAdapterId: null },
    },
  },
  {
    mark:       'PD16',
    title:      'CPA · Edit mode, choosing another place to store artifacts',
    designFile: 'colour-PA-StorageChange.dc.html',
    board:      withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft')),
    boardRoute: EDIT_ROUTE,
    painted:    {
      ...PAINTED_RECORD,
      draft:          pipelineDraftReadingOf(pipelineBoardStateOf('view-mode-with-draft')),
      artifactsPanel: { openRowId: null },
      storageDialog:  { pickedAdapterId: 'team-database' },
    },
  },
  ...PIPELINE_HOOK_SCREENS,
  ...PIPELINE_APPROVAL_SCREENS,
  ...PIPELINE_STEP_SCREENS,
  ...PIPELINE_GATE_SCREENS,
  ...PIPELINE_BOARD_ARTIFACTS_SCREENS,
];

/** Example Storefront in place at the screen's pipeline route, drawn from its board with the screen's state at mount. */
export function pipelineViewScreenMarkupOf(screen: PipelineViewScreen, theme: ScreenTheme): string {
  const storefrontInPlace: ArtboardScreen = {
    artboard:      'B1',
    title:         screen.title,
    designFile:    screen.designFile,
    fleetDocument: FLEET_FIVE_FORGES,
    fragment:      HashRouter.fragmentOf({ view: 'forge', trackerId: TRACKER_IDS.exampleStorefront, boardRoute: screen.boardRoute }),
    viewState:     'as-routed',
  };
  return screenMarkupOf(storefrontInPlace, theme, screen.board, new Map(), null, screen.painted);
}

/** A side panel slides in once the page has laid it out, which a server render never does, so the document shows the help and artifacts panels. */
const SHOW_HELP_PANEL_SCRIPT = [
  '<script>',
  'for (const panel of document.querySelectorAll(\'aside[aria-label="Help"], aside[aria-label="Artifacts"], aside[aria-label="Board artifacts"], aside[aria-label="Gates"]\')) '
    + 'panel.removeAttribute(\'data-motion\');',
  '</script>',
].join('');

/** A dialog opens modal once mounted, which a server render never does. */
const SHOW_DIALOG_SCRIPT = '<script>for (const dialog of document.querySelectorAll(\'dialog\')) if (!dialog.open) dialog.showModal();</script>';

/** A whole page for a browser at the page's artboard size, in the screen's theme, with an open help panel in place. */
export function pipelineViewScreenDocumentOf(screen: PipelineViewScreen, theme: ScreenTheme): string {
  const {
    storageDialog, hookDialog, approvalDialog, stepDialog, gateDialogs
  } = screen.painted;
  const opensADialog = [storageDialog, hookDialog, approvalDialog, stepDialog, gateDialogs].some((dialog) => dialog !== undefined);
  const dialogScript = opensADialog ? SHOW_DIALOG_SCRIPT : '';
  const bodyMarkup = `<div id="gaia-root">${pipelineViewScreenMarkupOf(screen, theme)}</div>\n${SHOW_HELP_PANEL_SCRIPT}${dialogScript}`;
  return documentAround(`Pipeline ${screen.mark} ${screen.title}, ${theme}`, theme, bodyMarkup);
}
