/**
 * The Gates panel, pure: its head's line, the Prepare section's line and rows, and the matrix "Where each gate runs", where each gate defined
 * once shows its figure in each gate step that places it and "–" where none does, with the total of each column.
 */
import type { BoardGateProfileRunDocument, BoardStepRunTimeDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardGateDefinitionDocument,
  BoardGateIdDocument,
  BoardGateStepKeyDocument,
  BoardGatesStatisticsDocument,
  BoardNetworkReachDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPrepareStepDefinitionDocument,
  BoardPrepareStepIdDocument,
  BoardPrepareStepStatisticsDocument,
  BoardPrepareStepsRunDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { type GateFigure, GateFiguresModel } from './GateFiguresModel.ts';

export type GatesPanelColumn = 'build' | 'review' | 'merge';

export interface GatesPanelColumnHead {
  readonly column:  GatesPanelColumn;
  readonly heading: string;
  /** The gate step whose gates the column shows. */
  readonly stepKey: BoardGateStepKeyDocument;
}

export const GATES_PANEL_COLUMNS: readonly GatesPanelColumnHead[] = [
  { column: 'build', heading: 'Build', stepKey: 'build-gates' },
  { column: 'review', heading: 'Review', stepKey: 'review-gates' },
  { column: 'merge', heading: 'Merge', stepKey: 'airlock-merge' },
];

/** One column of a gate's row: not placed, the lone "–"; placed, its time over its note, or "–" over "no runs". */
export type GatesPanelCell =
  | { readonly column: GatesPanelColumn; readonly isPlaced: false; readonly accessibleText: string }
  | {
    readonly column:         GatesPanelColumn;
    readonly isPlaced:       true;
    readonly timeText:       string;
    readonly noteText:       string;
    readonly accessibleText: string;
  };

/** A fact of an open row: its words, or its values as mono chips. */
export interface GatesPanelFact {
  readonly label:   string;
  readonly text:    string;
  readonly isMono?: boolean;
  readonly chips?:  readonly string[];
}

export interface GatesPanelGateRow {
  readonly gateId:           BoardGateIdDocument;
  readonly name:             string;
  /** "Has a fix", the folder and "network", where the gate has them. */
  readonly lineParts:        readonly string[];
  /** A gate with no figure anywhere reads "No runs yet" under its name. */
  readonly noRunsYet:        boolean;
  readonly cells:            readonly GatesPanelCell[];
  readonly facts:            readonly GatesPanelFact[];
  /** In setup, the benchmark the limit stopped, which the pipeline agent asks about. */
  readonly stoppedBenchmark: string | null;
}

export interface GatesPanelPrepareRow {
  readonly prepareStepId:   BoardPrepareStepIdDocument;
  readonly name:            string;
  readonly command:         string;
  readonly reachesNetwork:  boolean;
  /** "12 s", the step's typical time over its newest runs; `null` before any. */
  readonly typicalTimeText: string | null;
  /** Its newest run ended before it could run its command: no shell, no command, or a signal. */
  readonly couldNotRunLast: boolean;
  readonly facts:           readonly GatesPanelFact[];
}

export interface GatesPanelTotal {
  readonly column:         GatesPanelColumn;
  readonly text:           string;
  readonly accessibleText: string;
}

export interface GatesPanelView {
  /** "Last 30 runs", or "No runs yet" before any run. */
  readonly runsLine:    string;
  readonly prepareLine: string;
  readonly prepareRows: readonly GatesPanelPrepareRow[];
  readonly gateRows:    readonly GatesPanelGateRow[];
  readonly totals:      readonly GatesPanelTotal[];
}

export interface GatesPanelSources {
  readonly definition:            BoardPipelineRecordDefinitionDocument;
  readonly statistics:            BoardGatesStatisticsDocument;
  readonly prepareStepsRun:       BoardPrepareStepsRunDocument;
  readonly profileRuns:           readonly BoardGateProfileRunDocument[];
  readonly prepareStepStatistics: readonly BoardPrepareStepStatisticsDocument[];
  readonly stepRunTimes:          readonly BoardStepRunTimeDocument[];
  readonly inSetup:               boolean;
}

const AFTER_EACH_MERGE_LINE = 'Run once per worktree and again after each merge of main, before the build gates, in this order';

const PREPARE_LINES: Readonly<Record<BoardPrepareStepsRunDocument, string>> = { 'once-per-worktree-and-after-each-merge-of-the-main-line': AFTER_EACH_MERGE_LINE, };

const THE_PROJECTS_FOLDER = 'The project\'s folder';

const NOT_PLACED_TEXT = '–';

function placedGateIdsOf(definition: BoardPipelineRecordDefinitionDocument, column: GatesPanelColumn): readonly BoardGateIdDocument[] {
  if (column === 'build') return definition.buildPhase.buildGates.placedGateIds;
  if (column === 'review') return definition.reviewPhase.reviewGates.placedGateIds;
  return definition.mergePhase.airlockMerge.placedGateIds;
}

function networkFactOf(network: BoardNetworkReachDocument): GatesPanelFact {
  if (network.kind === 'does-not-reach') return { label: 'Network', text: 'Does not reach the network' };
  return { label: 'Network', text: 'Reaches the network', chips: network.domains };
}

function folderTextOf(folder: string | null): GatesPanelFact {
  return folder === null ? { label: 'Folder', text: THE_PROJECTS_FOLDER } : { label: 'Folder', text: folder, isMono: true };
}

function cellOf(column: GatesPanelColumnHead, isPlaced: boolean, figure: GateFigure): GatesPanelCell {
  if (!isPlaced) return { column: column.column, isPlaced: false, accessibleText: `Does not run in ${column.heading}` };
  const timeText = GateFiguresModel.figureTimeTextOf(figure);
  const noteText = GateFiguresModel.figureNoteOf(figure);
  if (timeText === null) return {
    column: column.column, isPlaced: true, timeText: NOT_PLACED_TEXT, noteText, accessibleText: `Runs in ${column.heading}; no runs yet`
  };
  const accessibleText = figure.kind === 'benchmark'
    ? `${column.heading}, benchmark: ${timeText}`
    : figure.kind === 'stopped' ? `${column.heading}: stopped at ${timeText}` : `${column.heading}: ${timeText}, ${noteText}`;
  return {
    column: column.column, isPlaced: true, timeText, noteText, accessibleText,
  };
}

function gateRowOf(gate: BoardGateDefinitionDocument, sources: GatesPanelSources): GatesPanelGateRow {
  const figure = GateFiguresModel.figureOf(gate, sources);
  const lineParts = [
    ...(gate.fixCommand === null ? [] : ['Has a fix']),
    ...(gate.folder === null ? [] : [gate.folder]),
    ...(gate.network.kind === 'reaches' ? ['network'] : []),
  ];
  const facts: GatesPanelFact[] = [
    { label: 'Command', text: gate.command, isMono: true },
    gate.fixCommand === null ? { label: 'Fix command', text: 'No fix command' } : { label: 'Fix command', text: gate.fixCommand, isMono: true },
    folderTextOf(gate.folder),
    networkFactOf(gate.network),
  ];
  const stoppedBenchmark = sources.inSetup && figure.kind === 'stopped'
    ? `Stopped at ${GateFiguresModel.secondsTextOf(figure.milliseconds)}, the benchmark's limit. The pipeline agent asks about it:`
    : null;
  return {
    gateId:    gate.gateId,
    name:      gate.name,
    lineParts,
    noRunsYet: figure.kind === 'no-runs',
    cells:     GATES_PANEL_COLUMNS.map((column) => cellOf(column, placedGateIdsOf(sources.definition, column.column).includes(gate.gateId), figure)),
    facts,
    stoppedBenchmark,
  };
}

/** The sum of a column's known times; a stopped gate or a gate with no time makes it "at least". */
function totalOf(column: GatesPanelColumnHead, sources: GatesPanelSources): GatesPanelTotal {
  const placedGates = placedGateIdsOf(sources.definition, column.column)
    .flatMap((gateId) => sources.definition.gates.filter((gate) => gate.gateId === gateId));
  if (placedGates.length === 0) return { column: column.column, text: NOT_PLACED_TEXT, accessibleText: `No gate runs in ${column.heading}` };
  const figures = placedGates.map((gate) => GateFiguresModel.figureOf(gate, sources));
  const knownMilliseconds = figures.reduce((sum, figure) => sum + (figure.kind === 'no-runs' ? 0 : figure.milliseconds), 0);
  const isAtLeast = figures.some((figure) => figure.kind === 'no-runs' || figure.kind === 'stopped');
  if (figures.every((figure) => figure.kind === 'no-runs')) return { column: column.column, text: NOT_PLACED_TEXT, accessibleText: `${column.heading}: no time yet` };
  const timeText = `${isAtLeast ? 'at least ' : ''}${GateFiguresModel.timeTextOf(knownMilliseconds)}`;
  return { column: column.column, text: timeText, accessibleText: `All gates, ${column.heading}: ${timeText}` };
}

function prepareRowOf(step: BoardPrepareStepDefinitionDocument, sources: GatesPanelSources): GatesPanelPrepareRow {
  const statistics = sources.prepareStepStatistics.find((entry) => entry.prepareStepId === step.prepareStepId);
  const newestRun = sources.stepRunTimes.find((run) => run.stepKind === 'prepare' && run.stepName === step.name);
  const typicalMilliseconds = statistics?.source === 'runs' ? statistics.typicalMilliseconds : null;
  return {
    prepareStepId:   step.prepareStepId,
    name:            step.name,
    command:         step.command,
    reachesNetwork:  step.network.kind === 'reaches',
    typicalTimeText: typicalMilliseconds === null ? null : GateFiguresModel.timeTextOf(typicalMilliseconds),
    couldNotRunLast: newestRun?.ending === 'cannot-run',
    facts:           [{ label: 'Command', text: step.command, isMono: true }, folderTextOf(step.folder), networkFactOf(step.network)],
  };
}

function viewOf(sources: GatesPanelSources): GatesPanelView {
  const runsLine = GateFiguresModel.anyGateHasRuns(sources.statistics, sources.inSetup)
    ? `Last ${String(sources.statistics.runsCountedAtMost)} runs`
    : 'No runs yet';
  return {
    runsLine,
    prepareLine: PREPARE_LINES[sources.prepareStepsRun],
    prepareRows: sources.definition.prepareSteps.map((step) => prepareRowOf(step, sources)),
    gateRows:    sources.definition.gates.map((gate) => gateRowOf(gate, sources)),
    totals:      GATES_PANEL_COLUMNS.map((column) => totalOf(column, sources)),
  };
}

export const GatesPanelModel = Object.freeze({
  placedGateIdsOf,
  viewOf,
});
