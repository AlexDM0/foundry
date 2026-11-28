/**
 * A proto-track's three phase tables, each gate marked against the board's: the board's own gate, changed from it, only on this track,
 * off on this track (the board runs it, the track does not), or drafted (the open draft changes it). The shown set is the draft's while
 * the draft holds the track, else the stored one.
 */
import type { BoardPipelineDefinitionDocument, BoardPipelineGateDocument, BoardPipelineTrackGatesDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { BOARD_GATE_PHASES, type BoardGatePhase }                                                           from '../../../../@types/board/BoardVocabulary.ts';

export type TrackGateMark = 'same-as-the-board' | 'changed-from-the-board' | 'only-on-this-track' | 'off-on-this-track' | 'drafted';

export interface TrackGateRowModel {
  readonly name:        string;
  /** The track's command, or the board's for a gate off on this track. */
  readonly run:         string;
  readonly mark:        TrackGateMark;
  readonly markText:    string;
  /** The gate runs in this phase of the track. */
  readonly runsOnTrack: boolean;
}

export interface TrackPhaseTableModel {
  readonly phase: BoardGatePhase;
  readonly title: string;
  readonly rows:  readonly TrackGateRowModel[];
}

const MARK_TEXTS: Readonly<Record<TrackGateMark, string>> = {
  'same-as-the-board':      'the board\'s',
  'changed-from-the-board': 'changed',
  'only-on-this-track':     'this track',
  'off-on-this-track':      'off',
  'drafted':                'draft',
};

const PHASE_TITLES: Readonly<Record<BoardGatePhase, string>> = { build: 'Build', review: 'Review', merge: 'Merge' };

function gateNamed(gates: readonly BoardPipelineGateDocument[], name: string): BoardPipelineGateDocument | null {
  return gates.find((gate) => gate.name === name) ?? null;
}

function gatesAreEqual(first: BoardPipelineGateDocument | null, second: BoardPipelineGateDocument | null): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

function runsIn(set: Pick<BoardPipelineTrackGatesDocument, 'phases'>, phase: BoardGatePhase, name: string): boolean {
  return set.phases[phase].includes(name);
}

/** The draft changed the gate, or whether it runs in this phase, since the stored set. */
function isDrafted(name: string, phase: BoardGatePhase, stored: BoardPipelineTrackGatesDocument, draft: BoardPipelineTrackGatesDocument | null): boolean {
  if (draft === null) return false;
  return !gatesAreEqual(gateNamed(draft.gates, name), gateNamed(stored.gates, name)) || runsIn(draft, phase, name) !== runsIn(stored, phase, name);
}

function markOf(name: string, phase: BoardGatePhase, board: BoardPipelineTrackGatesDocument, shown: BoardPipelineTrackGatesDocument): TrackGateMark {
  if (!runsIn(shown, phase, name)) return 'off-on-this-track';
  if (!runsIn(board, phase, name)) return 'only-on-this-track';
  return gatesAreEqual(gateNamed(shown.gates, name), gateNamed(board.gates, name)) ? 'same-as-the-board' : 'changed-from-the-board';
}

/** The track's gates in its phase order, then each gate the board runs there and the track does not. */
function phaseTablesOf(
  board: BoardPipelineTrackGatesDocument,
  stored: BoardPipelineTrackGatesDocument,
  draft: BoardPipelineTrackGatesDocument | null
): TrackPhaseTableModel[] {
  const shown = draft ?? stored;
  return BOARD_GATE_PHASES.map((phase) => {
    const names = [...shown.phases[phase], ...board.phases[phase].filter((name) => !runsIn(shown, phase, name))];
    return {
      phase,
      title: PHASE_TITLES[phase],
      rows:  names.map((name) => {
        const mark = isDrafted(name, phase, stored, draft) ? 'drafted' : markOf(name, phase, board, shown);
        const runsOnTrack = runsIn(shown, phase, name);
        const gate = runsOnTrack ? gateNamed(shown.gates, name) : gateNamed(board.gates, name);
        return {
          name, run: gate?.run ?? '', mark, markText: MARK_TEXTS[mark], runsOnTrack
        };
      }),
    };
  });
}

/** The board's pipeline with the track's set in place of its gates and phases: what the gate dialog edits at the track's level. */
function trackDefinitionOf(board: BoardPipelineDefinitionDocument, set: BoardPipelineTrackGatesDocument): BoardPipelineDefinitionDocument {
  return { ...board, gates: set.gates, phases: set.phases };
}

export const TrackGateMarkModel = Object.freeze({ phaseTablesOf, trackDefinitionOf });
