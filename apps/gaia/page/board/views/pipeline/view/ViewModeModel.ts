/**
 * View mode's model, pure: the phases and rows a version's definition draws, read only, with each row's Details and the hook points
 * between them with their hooks; the footer's note; the
 * earlier versions the menu offers; the strip of an earlier version and its rollback question; and the routes of an earlier version.
 */
import { PAGE_CONTRACT_VERSIONS }    from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument } from '../../../../@types/board/BoardCommandDocument.ts';
import type {
  BoardApprovalListsDocument,
  BoardApprovalStepDocument,
  BoardContextEntryDocument,
  BoardAgentStepKeyDocument,
  BoardDeliversEntryDocument,
  BoardGateFailureActionDocument,
  BoardGateIdDocument,
  BoardHookDocument,
  BoardHookIdDocument,
  BoardHookPointNameDocument,
  BoardHowThePlanIsMadeDocument,
  BoardNetworkReachDocument,
  BoardPipelineDraftStandingDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPipelineVersionSummaryDocument,
  BoardPipelineVersionsDocument,
  BoardSignOffHookEntryDocument,
  BoardStepContextEntryDocument,
  BoardWhenItSaysNoDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardAgentEffort, BoardAgentModel }                          from '../../../../@types/board/BoardVocabulary.ts';
import type { BoardRoute }                                                 from '../../../../shared/BoardRouter.ts';
import { MILLISECONDS_PER_MINUTE }                                         from '../../../../shared/constants/TimeUnits.ts';
import { HookPointNameUtil }                                               from '../../../utils/HookPointNameUtil.ts';
import { TimeUtil, type TimestampSlices }                                  from '../../../utils/TimeUtil.ts';
import { CONSTITUTION_FILE_NAME, KEPT_BY_FORGE_FILE_NAMES }                from '../constants/ArtifactFileNames.ts';
import { MODEL_WORDS }                                                     from '../constants/ModelWords.ts';
import { GateFiguresModel, type GateFigureSources }                        from '../gates/GateFiguresModel.ts';
import { HookPointModel }                                                  from '../hooks/HookPointModel.ts';
import type { PipelinePhase }                                              from '../parts/PhaseArea.tsx';
import type { PipelineRowKind }                                            from '../parts/PipelineRow.tsx';
import { NOTES_OF_EARLIER_REVIEWS, SHOW_ME_WORDS, THE_CODE_OF_THE_TICKET } from '../parts/SignOffListsModel.ts';

/**
 * A value of a row's Details: words, or machine values as mono chips with the words shown while there is none, a line of words before
 * the chips where one leads them, and words after them where an entry is no file, such as the code.
 */
export type ViewRowDetailValue =
  | { readonly kind: 'text'; readonly text: string }
  | {
    readonly kind:        'chips';
    readonly chips:       readonly string[];
    readonly emptyText:   string;
    readonly lead?:       string;
    readonly afterWords?: string;
  };

export interface ViewRowDetail {
  readonly label: string;
  readonly value: ViewRowDetailValue;
}

export interface ViewRow {
  /** Unique on the page: a step's key, or a fixed row's key with its phase. */
  readonly rowKey:     string;
  readonly name:       string;
  /** The name its Details are called by: with its phase where the name repeats on the page. */
  readonly detailName: string;
  /** `null` is "Done on main". */
  readonly kind:       PipelineRowKind | null;
  readonly tag:        string | null;
  readonly isOff:      boolean;
  /** Empty for a row with no Details: "Done on main" and a step that is off. */
  readonly details:    readonly ViewRowDetail[];
}

/** A hook's row, which carries the hook its dialog edits. */
export interface ViewHookRow extends ViewRow {
  readonly hookId: BoardHookIdDocument;
  readonly hook:   BoardHookDocument;
}

/** A hook point that is drawn: live, or dormant with hooks kept. */
export interface ViewHookPoint {
  readonly hookPoint: BoardHookPointNameDocument;
  /** "after the build". */
  readonly name:      string;
  readonly isDormant: boolean;
  readonly hooks:     readonly ViewHookRow[];
}

export type ViewPhaseEntry = { readonly kind: 'row'; readonly row: ViewRow } | { readonly kind: 'hook-point'; readonly hookPoint: ViewHookPoint };

export interface ViewPhase {
  readonly phase:          PipelinePhase;
  readonly name:           string;
  /** The phase's setting as quiet text, such as "Spec, then plan"; `null` for a phase with none. */
  readonly setting:        string | null;
  /** A phase that is off is drawn as its one line. */
  readonly isOff:          boolean;
  /** The steps' rows alone. */
  readonly rows:           readonly ViewRow[];
  /** The steps' rows with the hook points inside the phase, in run order. */
  readonly entries:        readonly ViewPhaseEntry[];
  /** The hook point between this phase and the next, or after the last; `null` where none is drawn. */
  readonly hookPointAfter: ViewHookPoint | null;
  /** The hooks a phase that is off keeps, counted on its one line. */
  readonly keptHookCount:  number;
}

export interface EarlierVersionItem {
  readonly versionNumber: number;
  readonly label:         string;
  readonly description:   string;
}

/** What a stamp is shown against: the viewer's now, and the board's slices of a stamp. */
export interface StampSurroundings {
  readonly now:    Date;
  readonly slices: TimestampSlices;
}

interface AgentStepSettings {
  readonly name:                     string;
  readonly model:                    BoardAgentModel;
  readonly effort:                   BoardAgentEffort;
  readonly context:                  readonly BoardStepContextEntryDocument[];
  readonly delivers:                 readonly BoardDeliversEntryDocument[];
  readonly turnsUntilFirstDelivery?: number;
  readonly boundTurns?:              number;
  readonly howThePlanIsMade?:        BoardHowThePlanIsMadeDocument;
  readonly readsTheCode?:            boolean;
  readonly thresholdLines?:          number;
}

interface GateStepSettings {
  readonly name:           string;
  readonly placedGateIds:  readonly BoardGateIdDocument[];
  readonly whenAGateFails: BoardGateFailureActionDocument;
}

/** What a row's Details read beside the definition: each gate's figure, and the words of each agent step's instructions. */
export interface ViewReadings {
  readonly figureSources?:      GateFigureSources;
  /** "Forge's default", "Your copy": the source of a step's instructions, `null` while it is not read. */
  readonly instructionsTextOf?: (stepKey: BoardAgentStepKeyDocument) => string | null;
}

/** A row before its Details name is known; `phase` tells a repeated name apart. */
interface PlacedRow extends Omit<ViewRow, 'detailName'> {
  readonly phase: PipelinePhase;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

const PHASE_NAMES: Readonly<Record<PipelinePhase, string>> = {
  ticket: 'Ticket',
  build:  'Build',
  review: 'Review',
  merge:  'Merge',
};

const WORK_DONE_BY = 'Work done by';

const OFF_WORD = 'Off';

const MERGE_MAIN_INTO_THE_TREE = 'Merge main into the tree';

const MERGE_MAIN_LINE = 'Merges main into the ticket\'s tree before the gates. A conflict goes to the builder.';

const BUILDER_FIXES_THE_MERGE = 'Builder fixes the merge';

const BUILDER_FIXES_THE_MERGE_LINE = 'The builder\'s own session, resumed. Set on Builder.';

/** The one label of a row whose Details are one line. */
const WHAT_IT_DOES = 'What it does';

/** A version applied this long ago or less reads "just now". */
const JUST_NOW_MILLISECONDS = MILLISECONDS_PER_MINUTE;

const EARLIER_VERSION_ITEM_PREFIX = 'version/';

const LIVE_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: null });

function textDetail(label: string, text: string): ViewRowDetail {
  return { label, value: { kind: 'text', text } };
}

function agentWorkOf(step: AgentStepSettings): ViewRowDetail {
  return textDetail(WORK_DONE_BY, `Agent · ${MODEL_WORDS[step.model]} · ${step.effort}`);
}

const BY_YOU = textDetail(WORK_DONE_BY, 'You');

const BY_HEPHAESTUS = textDetail(WORK_DONE_BY, 'Hephaestus');

const HOW_THE_PLAN_IS_MADE_WORDS: Readonly<Record<BoardHowThePlanIsMadeDocument, string>> = {
  'the-planner-works-alone':    'The planner works alone',
  'in-a-conversation-with-you': 'In a conversation with you',
};

/** "75 turns until it first delivers" for Spec, Ticket and Plan, whose conversation has no bound after that; "150 turns" for the others. */
function boundTextOf(step: AgentStepSettings): string {
  if (step.turnsUntilFirstDelivery !== undefined) return `${unitsOf(step.turnsUntilFirstDelivery, 'turn')} until it first delivers`;
  return unitsOf(step.boundTurns ?? 0, 'turn');
}

/** Every setting of an agent step's dialog, read only: an empty Delivers is left out, and the code reads as Context's last entry. */
function agentDetailsOf(step: AgentStepSettings, instructionsText: string | null): ViewRowDetail[] {
  const codeWords = step.readsTheCode === true ? { afterWords: 'A snapshot of the code' } : {};
  const context: ViewRowDetail = {
    label: 'Context',
    value: {
      kind: 'chips', chips: contextChipsOf(step.context), emptyText: 'Nothing', ...codeWords
    },
  };
  const delivers: ViewRowDetail[] = step.delivers.length === 0 ? [] : [{ label: 'Delivers', value: { kind: 'chips', chips: deliversChipsOf(step.delivers), emptyText: '' } }];
  const howItIsMade = step.howThePlanIsMade === undefined ? [] : [textDetail('How the plan is made', HOW_THE_PLAN_IS_MADE_WORDS[step.howThePlanIsMade])];
  const runsWhen = step.thresholdLines === undefined ? [] : [textDetail('Runs when', `A fix is over ${String(step.thresholdLines)} lines`)];
  const instructions = instructionsText === null ? [] : [textDetail('Instructions', instructionsText)];
  return [agentWorkOf(step), ...instructions, context, ...delivers, textDetail('Bound', boundTextOf(step)), ...howItIsMade, ...runsWhen];
}

function agentRow(stepKey: BoardAgentStepKeyDocument, phase: PipelinePhase, step: AgentStepSettings, readings: ViewReadings): PlacedRow {
  const instructionsText = readings.instructionsTextOf?.(stepKey) ?? null;
  return {
    rowKey: stepKey, phase, name: step.name, kind: 'agent', tag: null, isOff: false, details: agentDetailsOf(step, instructionsText),
  };
}

function signOffChipsOf(entries: readonly BoardSignOffHookEntryDocument[]): string[] {
  return entries.flatMap((entry) => {
    if (entry.kind === 'the-code') return [];
    return [entry.kind === 'constitution' ? CONSTITUTION_FILE_NAME : entry.fileName];
  });
}

/** A list of an approval or a hook done by User as chips, with the code, or Approve the code's fixed row, in words before them. */
function signOffListDetail(label: string, entries: readonly BoardSignOffHookEntryDocument[], fixedRow: string | null): ViewRowDetail {
  const namesTheCode = entries.some((entry) => entry.kind === 'the-code');
  const lead = fixedRow ?? (namesTheCode ? THE_CODE_OF_THE_TICKET : null);
  return {
    label,
    value: {
      kind: 'chips', chips: signOffChipsOf(entries), emptyText: lead === null ? 'Nothing' : '', ...(lead === null ? {} : { lead })
    },
  };
}

/** The Details an approval and a hook done by User share: who does the work, both lists and "Show me". */
function signOffDetailsOf(
  lists: BoardApprovalListsDocument<BoardSignOffHookEntryDocument>,
  fixedRows: { readonly mustSignOff: string; readonly alsoSee: string } | null,
): ViewRowDetail[] {
  return [
    BY_YOU,
    signOffListDetail('You must sign off', lists.mustSignOff, fixedRows?.mustSignOff ?? null),
    signOffListDetail('You also see', lists.alsoSee, fixedRows?.alsoSee ?? null),
    textDetail('Show me', SHOW_ME_WORDS[lists.showMe]),
  ];
}

/** An approval that is off stays in its place, muted and marked "Off", with no Details. */
function approvalRow(rowKey: string, phase: PipelinePhase, step: BoardApprovalStepDocument & { readonly enabled?: boolean }): PlacedRow {
  const isOff = step.enabled === false;
  return {
    rowKey, phase, name: step.name, kind: 'person', tag: isOff ? OFF_WORD : null, isOff, details: isOff ? [] : signOffDetailsOf(step, null),
  };
}

/** Approve the code: its fixed rows lead its lists, and it says when the person is asked again after the merge. */
function codeApprovalRow(definition: BoardPipelineRecordDefinitionDocument): PlacedRow {
  const { codeApproval } = definition.mergePhase;
  const fixedRows = { mustSignOff: THE_CODE_OF_THE_TICKET, alsoSee: NOTES_OF_EARLIER_REVIEWS };
  const askedAgain = `When an agent's change at the merge is over ${String(codeApproval.askedAgainAfterMergeThresholdLines)} lines`;
  return {
    ...approvalRow('approve-the-code', 'merge', codeApproval),
    details: [...signOffDetailsOf(codeApproval, fixedRows), textDetail('Asked again after the merge', askedAgain)],
  };
}

/** Each placed gate by its name, with its typical time where the figures are read and it has one: "lint · 9 s". */
function placedGateChipsOf(definition: BoardPipelineRecordDefinitionDocument, gateIds: readonly BoardGateIdDocument[], readings: ViewReadings): string[] {
  const { figureSources } = readings;
  return gateIds.flatMap((gateId) => definition.gates.filter((gate) => gate.gateId === gateId).map((gate) => {
    const timeText = figureSources === undefined ? null : GateFiguresModel.figureTimeTextOf(GateFiguresModel.figureOf(gate, figureSources));
    return timeText === null ? gate.name : `${gate.name} · ${timeText}`;
  }));
}

function whenAGateFailsTextOf(whenAGateFails: BoardGateFailureActionDocument): string {
  if (whenAGateFails.kind === 'halts-for-you') return 'Halts for you';
  return `Returns the work, at most ${unitsOf(whenAGateFails.atMostTimes, 'time')}`;
}

/** A gate step switched off stays in its place, muted and marked "Off", with no Details; Airlock merge is never off, its gates may be. */
function gateStepRow(
  rowKey: string,
  phase: PipelinePhase,
  step: GateStepSettings & { readonly enabled?: boolean; readonly runMergeGates?: boolean },
  definition: BoardPipelineRecordDefinitionDocument,
  readings: ViewReadings,
  laterDetails: readonly ViewRowDetail[] = [],
): PlacedRow {
  const isOff = step.enabled === false;
  const runsNoGates = step.runMergeGates === false;
  const gates: ViewRowDetail = runsNoGates
    ? textDetail('Gates, typical time', 'Runs no merge gates')
    : { label: 'Gates, typical time', value: { kind: 'chips', chips: placedGateChipsOf(definition, step.placedGateIds, readings), emptyText: 'No gate placed' } };
  const failure = runsNoGates ? [] : [textDetail('When a gate fails', whenAGateFailsTextOf(step.whenAGateFails))];
  return {
    rowKey, phase, name: step.name, kind: 'hephaestus', tag: isOff ? OFF_WORD : null, isOff, details: isOff ? [] : [BY_HEPHAESTUS, gates, ...failure, ...laterDetails],
  };
}

function fixedRow(rowKey: string, phase: PipelinePhase, name: string, kind: PipelineRowKind, line: string): PlacedRow {
  return {
    rowKey: `${rowKey}-${phase}`, phase, name, kind, tag: null, isOff: false, details: [textDetail(WHAT_IT_DOES, line)],
  };
}

function ticketRowsOf({ ticketPhase }: BoardPipelineRecordDefinitionDocument, readings: ViewReadings): PlacedRow[] {
  if (ticketPhase.route === 'single-ticket') {
    return [agentRow('ticket', 'ticket', ticketPhase.ticket, readings), approvalRow('approve-the-ticket', 'ticket', ticketPhase.ticketApproval)];
  }
  return [
    agentRow('spec', 'ticket', ticketPhase.spec, readings),
    approvalRow('approve-the-spec', 'ticket', ticketPhase.specApproval),
    agentRow('plan', 'ticket', ticketPhase.plan, readings),
    approvalRow('approve-the-plan-and-test-criteria', 'ticket', ticketPhase.planApproval),
  ];
}

function buildRowsOf(definition: BoardPipelineRecordDefinitionDocument, readings: ViewReadings): PlacedRow[] {
  const { buildPhase } = definition;
  return [
    agentRow('builder', 'build', buildPhase.builder, readings),
    fixedRow('merge-main-into-the-tree', 'build', MERGE_MAIN_INTO_THE_TREE, 'hephaestus', MERGE_MAIN_LINE),
    fixedRow('builder-fixes-the-merge', 'build', BUILDER_FIXES_THE_MERGE, 'agent', BUILDER_FIXES_THE_MERGE_LINE),
    gateStepRow('build-gates', 'build', buildPhase.buildGates, definition, readings),
  ];
}

function reviewRowsOf(definition: BoardPipelineRecordDefinitionDocument, readings: ViewReadings): PlacedRow[] {
  const { reviewPhase } = definition;
  const { reReview } = reviewPhase;
  const thresholdLines = String(reReview.thresholdLines);
  return [
    fixedRow('merge-main-into-the-tree', 'review', MERGE_MAIN_INTO_THE_TREE, 'hephaestus', MERGE_MAIN_LINE),
    gateStepRow('review-gates', 'review', reviewPhase.reviewGates, definition, readings),
    agentRow('reviewer', 'review', reviewPhase.reviewer, readings),
    { ...agentRow('re-review', 'review', reReview, readings), tag: `If a fix is over ${thresholdLines} lines` },
  ];
}

function mergeRowsOf(definition: BoardPipelineRecordDefinitionDocument, readings: ViewReadings): PlacedRow[] {
  const { mergePhase, reviewPhase } = definition;
  const { airlockMerge } = mergePhase;
  const reReviewText = reviewPhase.enabled
    ? `When the conflict fix is over ${String(airlockMerge.reReviewAfterConflictThresholdLines)} lines`
    : 'Review is off for this board';
  const approval = mergePhase.codeApprover === 'you-approve-the-code' ? [codeApprovalRow(definition)] : [];
  const doneOnMain: PlacedRow = {
    rowKey: 'done-on-main', phase: 'merge', name: 'Done on main', kind: null, tag: null, isOff: false, details: [],
  };
  return [...approval, gateStepRow('airlock-merge', 'merge', airlockMerge, definition, readings, [textDetail('Re-review after a conflict', reReviewText)]), doneOnMain];
}

/** A row's Details name: its own, or with its phase where another row on the page has the same name. */
function viewRowOf(placedRow: PlacedRow, placedRows: readonly PlacedRow[]): ViewRow {
  const { phase, ...row } = placedRow;
  const nameRepeats = placedRows.some((other) => other.rowKey !== row.rowKey && other.name === row.name);
  return { ...row, detailName: nameRepeats ? `${row.name}, ${PHASE_NAMES[phase]}` : row.name };
}

const SAYS_NO_TAGS: Readonly<Record<BoardWhenItSaysNoDocument['kind'], string>> = {
  'never-blocks':     'Never blocks',
  'returns-the-work': 'Returns the work',
  'halts-for-you':    'Halts for you',
};

function contextChipsOf(entries: readonly BoardContextEntryDocument[]): string[] {
  return entries.map((entry) => {
    if (entry.kind === 'kept-by-forge') return KEPT_BY_FORGE_FILE_NAMES[entry.file];
    return entry.kind === 'constitution' ? CONSTITUTION_FILE_NAME : entry.fileName;
  });
}

function deliversChipsOf(delivers: readonly BoardDeliversEntryDocument[]): string[] {
  return delivers.map((entry) => entry.fileName);
}

function networkDetailOf(network: BoardNetworkReachDocument): ViewRowDetail {
  if (network.kind === 'does-not-reach') return textDetail('Network', 'Does not reach the network');
  return {
    label: 'Network',
    value: {
      kind: 'chips', chips: network.domains, emptyText: '', lead: 'Reaches the network'
    }
  };
}

/** "Returns the work, at most 2 times". */
function saysNoTextOf(whenItSaysNo: BoardWhenItSaysNoDocument): string {
  if (whenItSaysNo.kind !== 'returns-the-work') return SAYS_NO_TAGS[whenItSaysNo.kind];
  return `Returns the work, at most ${String(whenItSaysNo.atMostTimes)} ${whenItSaysNo.atMostTimes === 1 ? 'time' : 'times'}`;
}

function unitsOf(count: number, unit: string): string {
  return `${String(count)} ${unit}${count === 1 ? '' : 's'}`;
}

/** Every setting of a hook's dialog, read only, in the order of a row's Details. */
function hookDetailsOf(hook: BoardHookDocument): ViewRowDetail[] {
  if (hook.workDoneBy === 'you') return signOffDetailsOf(hook, null);
  const codeWords = hook.codeAccess === 'none' ? {} : { afterWords: hook.codeAccess === 'worktree' ? 'The ticket\'s worktree' : 'A snapshot of the code' };
  const delivers: ViewRowDetail = { label: 'Delivers', value: { kind: 'chips', chips: deliversChipsOf(hook.delivers), emptyText: 'Nothing' } };
  const saysNo = textDetail('When it says no', saysNoTextOf(hook.whenItSaysNo));
  if (hook.workDoneBy === 'agent') {
    const mayChange = hook.codeAccess === 'worktree' ? [textDetail('May change the code', 'Its commits pass the gates again.')] : [];
    return [
      textDetail(WORK_DONE_BY, `Agent · ${MODEL_WORDS[hook.model]} · ${hook.effort}`),
      textDetail('Instructions', `This board's, forge/agents/${hook.hookId}.md`),
      {
        label: 'Context',
        value: {
          kind: 'chips', chips: contextChipsOf(hook.context), emptyText: 'Nothing', ...codeWords
        }
      },
      delivers,
      networkDetailOf(hook.network),
      textDetail('Bound', unitsOf(hook.boundTurns, 'turn')),
      ...mayChange,
      saysNo,
    ];
  }
  const secrets: ViewRowDetail[] = hook.secrets.length === 0 ? [] : [{ label: 'Secrets', value: { kind: 'chips', chips: hook.secrets, emptyText: '' } }];
  return [
    textDetail(WORK_DONE_BY, 'Script'),
    { label: 'Command', value: { kind: 'chips', chips: [hook.command], emptyText: '' } },
    {
      label: 'Reads',
      value: {
        kind: 'chips', chips: contextChipsOf(hook.reads), emptyText: 'Nothing', ...codeWords
      }
    },
    delivers,
    networkDetailOf(hook.network),
    textDetail('Bound', unitsOf(hook.boundMinutes, 'minute')),
    ...secrets,
    saysNo,
  ];
}

function hookRowOf(hook: BoardHookDocument): ViewHookRow {
  return {
    rowKey:     hook.hookId,
    name:       hook.name,
    detailName: hook.name,
    kind:       hook.workDoneBy === 'you' ? 'person' : hook.workDoneBy,
    tag:        hook.workDoneBy === 'you' ? null : SAYS_NO_TAGS[hook.whenItSaysNo.kind],
    isOff:      false,
    details:    hookDetailsOf(hook),
    hookId:     hook.hookId,
    hook,
  };
}

/** A hook point as drawn, `null` where none is: hidden behind a phase that is off, or dormant with no hook to keep. */
function viewHookPointOf(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument): ViewHookPoint | null {
  if (!HookPointModel.hookPointIsDrawn(hookPoint, definition)) return null;
  return {
    hookPoint,
    name:      HookPointNameUtil.hookPointNameOf(hookPoint, definition),
    isDormant: HookPointNameUtil.hookPointIsDormant(hookPoint, definition),
    hooks:     definition.hookPoints[hookPoint].map(hookRowOf),
  };
}

/** The hook point that follows each step's row inside its phase; the others stand between the phases. */
const HOOK_POINT_AFTER_ROW: Readonly<Record<string, BoardHookPointNameDocument>> = {
  'spec':             'after-the-spec-or-ticket-step',
  'ticket':           'after-the-spec-or-ticket-step',
  'plan':             'after-the-plan',
  'approve-the-code': 'after-approve-the-code',
};

/** On "Single ticket" the hook point after the plan, dormant, stands after the ticket's approval; Approve the code's stands before Airlock merge. */
const DORMANT_PLAN_HOOK_POINT_AFTER_ROW = 'approve-the-ticket';

function entriesOf(rows: readonly ViewRow[], definition: BoardPipelineRecordDefinitionDocument): ViewPhaseEntry[] {
  return rows.flatMap((row): ViewPhaseEntry[] => {
    const own = Object.hasOwn(HOOK_POINT_AFTER_ROW, row.rowKey) ? HOOK_POINT_AFTER_ROW[row.rowKey] : undefined;
    const dormant: BoardHookPointNameDocument | undefined = row.rowKey === DORMANT_PLAN_HOOK_POINT_AFTER_ROW ? 'after-the-plan' : undefined;
    const placedAfter = [own, dormant].filter((hookPoint) => hookPoint !== undefined);
    const codeApprovalIsOut = row.rowKey === 'airlock-merge' && definition.mergePhase.codeApprover === 'airlock-only';
    const before = codeApprovalIsOut ? hookPointEntries(['after-approve-the-code'], definition) : [];
    return [...before, { kind: 'row', row }, ...hookPointEntries(placedAfter, definition)];
  });
}

function hookPointEntries(hookPoints: readonly BoardHookPointNameDocument[], definition: BoardPipelineRecordDefinitionDocument): ViewPhaseEntry[] {
  return hookPoints.flatMap((hookPoint) => {
    const shown = viewHookPointOf(hookPoint, definition);
    return shown === null ? [] : [{ kind: 'hook-point', hookPoint: shown }];
  });
}

/** The four phases of a definition in their fixed order, as view mode draws them; a phase that is off holds no row. */
function phasesOf(definition: BoardPipelineRecordDefinitionDocument, readings: ViewReadings = {}): ViewPhase[] {
  const reviewIsOn = definition.reviewPhase.enabled;
  const placedRows = [
    ...ticketRowsOf(definition, readings),
    ...buildRowsOf(definition, readings),
    ...(reviewIsOn ? reviewRowsOf(definition, readings) : []),
    ...mergeRowsOf(definition, readings),
  ];
  const rowsOf = (phase: PipelinePhase): ViewRow[] => placedRows.filter((row) => row.phase === phase).map((row) => viewRowOf(row, placedRows));
  const ticketSetting = definition.ticketPhase.route === 'single-ticket' ? 'Single ticket' : 'Spec, then plan';
  const mergeSetting = definition.mergePhase.codeApprover === 'you-approve-the-code' ? 'You approve the code' : 'Airlock only';
  const phaseOf = (phase: PipelinePhase, setting: string | null, isOff: boolean, after: BoardHookPointNameDocument): ViewPhase => {
    const rows = rowsOf(phase);
    const keptHookCount = isOff ? definition.hookPoints['after-the-review'].length : 0;
    return {
      phase, name: PHASE_NAMES[phase], setting, isOff, rows, entries: entriesOf(rows, definition), hookPointAfter: viewHookPointOf(after, definition), keptHookCount,
    };
  };
  return [
    phaseOf('ticket', ticketSetting, false, 'after-the-ticket'),
    phaseOf('build', null, false, 'after-the-build'),
    phaseOf('review', reviewIsOn ? 'On' : OFF_WORD, !reviewIsOn, 'after-the-review'),
    phaseOf('merge', mergeSetting, false, 'after-the-merge'),
  ];
}

/** "21 November" from a stamp, sliced as written, never parsed; the year is added for another year than the viewer's. */
function dayTextOf(stamp: string, surroundings: StampSurroundings): string {
  const [year = '', month = '', day = ''] = stamp.slice(0, surroundings.slices.calendarDateLength).split('-');
  const monthName = MONTH_NAMES[Number(month) - 1] ?? month;
  const [viewerYear] = TimeUtil.calendarDateOf(surroundings.now.getTime()).split('-', 1);
  const dayAndMonth = `${String(Number(day))} ${monthName}`;
  return year === viewerYear ? dayAndMonth : `${dayAndMonth} ${year}`;
}

function clockTextOf(stamp: string, slices: TimestampSlices): string {
  return stamp.slice(slices.clockSliceStart, slices.clockSliceEnd);
}

function dayAndClockTextOf(stamp: string, surroundings: StampSurroundings): string {
  return `${dayTextOf(stamp, surroundings)}, ${clockTextOf(stamp, surroundings.slices)}`;
}

/** When a version was applied, for the footer: "just now", the clock alone on the viewer's day, else the day and the clock. */
function appliedWhenTextOf(stamp: string, surroundings: StampSurroundings): string {
  const appliedAtMilliseconds = TimeUtil.epochMillisecondsOf(stamp);
  // The clock decides only these words: a version applied within the last minute reads "just now".
  const ageMilliseconds = appliedAtMilliseconds === null ? null : surroundings.now.getTime() - appliedAtMilliseconds;
  if (ageMilliseconds !== null && ageMilliseconds >= 0 && ageMilliseconds <= JUST_NOW_MILLISECONDS) return 'just now';
  if (TimeUtil.stampIsFromDay(stamp, TimeUtil.calendarDateOf(surroundings.now.getTime()), surroundings.slices)) return clockTextOf(stamp, surroundings.slices);
  return dayAndClockTextOf(stamp, surroundings);
}

/** The changes of the one draft: zero while there is none, or while it no longer differs from its base. */
function draftChangeCountOf(draft: BoardPipelineDraftStandingDocument): number {
  return draft.readingVerdict === 'readable' ? draft.draft.changeCount : 0;
}

function changesTextOf(changeCount: number): string {
  return changeCount === 1 ? '1 change' : `${String(changeCount)} changes`;
}

/** "Version 3 · applied 10:30 by you", or "applied just now" alone, with " · a draft with 4 changes" while the draft has changes. */
function footerNoteOf(version: BoardPipelineVersionSummaryDocument, draftChangeCount: number, surroundings: StampSurroundings): string {
  const appliedWhen = appliedWhenTextOf(version.appliedAt, surroundings);
  const note = `Version ${String(version.versionNumber)} · applied ${appliedWhen === 'just now' ? appliedWhen : `${appliedWhen} by you`}`;
  return draftChangeCount > 0 ? `${note} · a draft with ${changesTextOf(draftChangeCount)}` : note;
}

function editLabelOf(draftChangeCount: number): string {
  return draftChangeCount > 0 ? 'Continue editing' : 'Edit pipeline';
}

function versionDescriptionOf(version: BoardPipelineVersionSummaryDocument, surroundings: StampSurroundings): string {
  if (version.application === 'apply-pipeline') return `Applied at setup, ${dayTextOf(version.appliedAt, surroundings)}`;
  const when = dayAndClockTextOf(version.appliedAt, surroundings);
  if (version.application === 'rollback' && version.rolledBackTo !== null) return `Rolled back to version ${String(version.rolledBackTo)}, ${when}`;
  return `Applied ${when}`;
}

/** Every version but the applied one, newest first; none while the versions cannot be read. */
function earlierVersionItemsOf(versions: BoardPipelineVersionsDocument, surroundings: StampSurroundings): EarlierVersionItem[] {
  if (versions.readingVerdict !== 'readable') return [];
  return versions.versions
    .filter((version) => version.versionNumber !== versions.appliedVersionNumber)
    .toSorted((a, b) => b.versionNumber - a.versionNumber)
    .map((version) => ({ versionNumber: version.versionNumber, label: `Version ${String(version.versionNumber)}`, description: versionDescriptionOf(version, surroundings) }));
}

/** "Version 2, applied 21 November. Read only." */
function earlierVersionTextOf(version: BoardPipelineVersionSummaryDocument, surroundings: StampSurroundings): string {
  return `Version ${String(version.versionNumber)}, applied ${dayTextOf(version.appliedAt, surroundings)}. Read only.`;
}

/** "Roll back to version 2? It is applied as version 4.": a rollback is applied as the version after the applied one. */
function rollbackQuestionOf(versionNumber: number, appliedVersionNumber: number): string {
  return `Roll back to version ${String(versionNumber)}? It is applied as version ${String(appliedVersionNumber + 1)}.`;
}

/** "The 4 changes of your draft are discarded."; `null` without a draft that has changes. */
function rollbackConsequenceOf(draftChangeCount: number): string | null {
  if (draftChangeCount === 0) return null;
  return draftChangeCount === 1 ? 'The 1 change of your draft is discarded.' : `The ${String(draftChangeCount)} changes of your draft are discarded.`;
}

/** The forge discards a draft with changes only when the command says the view warned of it, which the question beside it does. */
function rollbackCommandOf(versionNumber: number, draftChangeCount: number): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-rollback', versionNumber, discardsDraft: draftChangeCount > 0,
  };
}

function earlierVersionRouteOf(versionNumber: number): BoardRoute {
  return { tab: 'pipeline', item: `${EARLIER_VERSION_ITEM_PREFIX}${String(versionNumber)}` };
}

/** The version number `pipeline/version/<n>` names, `null` for any other item. */
function earlierVersionNumberOf(item: string | null): number | null {
  if (item?.startsWith(EARLIER_VERSION_ITEM_PREFIX) !== true) return null;
  const numberText = item.slice(EARLIER_VERSION_ITEM_PREFIX.length);
  return /^[1-9]\d*$/.test(numberText) ? Number(numberText) : null;
}

export const ViewModeModel = Object.freeze({
  liveRoute: LIVE_ROUTE,
  phasesOf,
  draftChangeCountOf,
  footerNoteOf,
  editLabelOf,
  earlierVersionItemsOf,
  earlierVersionTextOf,
  rollbackQuestionOf,
  rollbackConsequenceOf,
  rollbackCommandOf,
  earlierVersionRouteOf,
  earlierVersionNumberOf,
});
