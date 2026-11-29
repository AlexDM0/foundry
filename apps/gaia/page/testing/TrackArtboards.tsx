/**
 * Test-only: the seven artboards of the Tracks design, ticket review with Where it lands, the intake's proposed track, Epics with its
 * Tracks section, a proto-track's page, the pipeline at the track's level, the Gate dialog on the track and Apply changes for the track,
 * each as the board it paints from, the route it shows and the chats it shows, and the dialog the last two draw over the track's level.
 */
import { renderToStaticMarkup } from 'react-dom/server';

import type { BoardDocument }                    from '../@types/board/BoardDocument.ts';
import type { BoardPipelineTrackGatesDocument }  from '../@types/board/BoardPipelineDocuments.ts';
import type { BoardTranscriptEntryDocument }     from '../@types/board/ConversationDocument.ts';
import { ControlSurroundingsContext }            from '../board/shared/commands/ControlAvailability.ts';
import { BoardGoToContext, BoardTrackerContext } from '../board/shared/routing/BoardRouteLinks.ts';
import { fakeControlSurroundingsOf }             from '../board/testing/FakeControlSurroundings.ts';
import { exampleTranscriptEntry }                from '../board/testing/TranscriptEntryFixture.ts';
import { ApplyChangesDialog }                    from '../board/views/pipeline/apply/ApplyChangesDialog.tsx';
import { GateDialog }                            from '../board/views/pipeline/dialogs/GateDialog.tsx';
import { MonorepoLevelContext }                  from '../board/views/pipeline/entities/MonorepoLevelContext.ts';
import { PipelineLevelModel }                    from '../board/views/pipeline/entities/PipelineLevelModel.ts';
import { usePipelineFlowEditSender }             from '../board/views/pipeline/flow/PipelineFlowEditSender.ts';
import { TrackGateMarkModel }                    from '../board/views/pipeline/tracks/TrackGateMarkModel.ts';
import type { BoardRoute }                       from '../shared/BoardRouter.ts';
import {
  SEARCH_REINDEX_TRACK_KEY,
  STOREFRONT_INTAKE_BOARD,
  STOREFRONT_INTAKE_JOB_ID,
  STOREFRONT_REVIEWED_TICKET_ID,
  STOREFRONT_TICKET_REVIEW_BOARD,
  STOREFRONT_TRACK_AGENT_JOB_ID,
  STOREFRONT_TRACK_GATES_EDITING_BOARD,
  STOREFRONT_TRACKS_BOARD
} from './fixtures/storefront-tracks-board.ts';

export type TrackArtboard = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7';

/** The dialog an artboard draws over its board: the Gate dialog of a track's gate, or Apply changes. */
export type TrackArtboardDialog = 'none' | 'gate' | 'apply';

export interface TrackScreen {
  readonly artboard:    TrackArtboard;
  readonly title:       string;
  /** The artboard's file among the owner's drawings of the Tracks design. */
  readonly designFile:  string;
  readonly board:       BoardDocument;
  readonly boardRoute:  BoardRoute;
  readonly dialog:      TrackArtboardDialog;
  /** The chats the screen shows, by their job id. */
  readonly transcripts: ReadonlyMap<string, readonly BoardTranscriptEntryDocument[]>;
}

/** User asks to keep the rewrite off main, and the product owner proposes the track, then makes it a proto-track. */
const INTAKE_TRANSCRIPT: readonly BoardTranscriptEntryDocument[] = [
  exampleTranscriptEntry({
    cursor: '1.1',
    role:   'user',
    text:   'The storage rewrite will leave checkout broken for weeks in between. Keep all of it off main until the new engine holds, then '
      + 'ship it in one go.',
  }),
  exampleTranscriptEntry({
    cursor: '1.2',
    role:   'assistant',
    text:   'I split the rewrite into eight drafts, from the write-ahead log to removing the old engine, and filed one more for the migration '
      + 'notes.\n\nThe eight do not leave the main line working until the last one lands, so I propose a new track for them, Storage engine '
      + 'rewrite. They build on its branch and reach main only when you merge the track. The migration notes are useful today, so I left '
      + 'that draft on the main line.',
  }),
  exampleTranscriptEntry({ cursor: '1.3', role: 'turn-end', text: '' }),
  exampleTranscriptEntry({ cursor: '2.1', role: 'user', text: 'Good. Make it a proto-track: while it is unfinished the end-to-end suite will fail anyway.' }),
  exampleTranscriptEntry({
    cursor: '2.2',
    role:   'assistant',
    text:   'Done: the track is a proto-track. Its gates start as a copy of the board\'s; you set what changes on the track\'s page once its first '
      + 'ticket is ready. I did not change the gates myself.',
  }),
  exampleTranscriptEntry({ cursor: '2.3', role: 'turn-end', text: '' }),
];

/** User asks the pipeline agent for two edits on Search reindex, and its turn says what it drafted. */
const TRACK_AGENT_TRANSCRIPT: readonly BoardTranscriptEntryDocument[] = [
  exampleTranscriptEntry({
    cursor: '1.1',
    role:   'user',
    text:   'Lint trips on the generated index files while we build. Skip it in build on this track, and run the index smoke test in review too.',
  }),
  exampleTranscriptEntry({
    cursor: '1.2',
    role:   'assistant',
    text:   'Two edits in the draft, both on this track only: lint is off in the build phase, and index-smoke runs in the review phase.\n\n'
      + 'Lint still runs in review and when a ticket lands on the track, so nothing unlinted reaches the branch.',
  }),
  exampleTranscriptEntry({ cursor: '1.3', role: 'turn-end', text: '' }),
];

const NO_TRANSCRIPTS: ReadonlyMap<string, readonly BoardTranscriptEntryDocument[]> = new Map();

const TRACK_AGENT_TRANSCRIPTS: ReadonlyMap<string, readonly BoardTranscriptEntryDocument[]> = new Map([[STOREFRONT_TRACK_AGENT_JOB_ID, TRACK_AGENT_TRANSCRIPT]]);

const TRACK_LEVEL_ROUTE: BoardRoute = { tab: 'pipeline', item: `track/${SEARCH_REINDEX_TRACK_KEY}` };

export const TRACK_SCREENS: readonly TrackScreen[] = [
  {
    artboard:    'T1',
    title:       'Ticket review, the product owner proposes a track',
    designFile:  'Main.dc.html',
    board:       STOREFRONT_TICKET_REVIEW_BOARD,
    boardRoute:  { tab: 'tickets', item: `ticket/${STOREFRONT_REVIEWED_TICKET_ID}` },
    dialog:      'none',
    transcripts: NO_TRANSCRIPTS,
  },
  {
    artboard:    'T2',
    title:       'Intake, drafts on a proposed track',
    designFile:  'ReviewToggle.dc.html',
    board:       STOREFRONT_INTAKE_BOARD,
    boardRoute:  { tab: 'intake', item: STOREFRONT_INTAKE_JOB_ID },
    dialog:      'none',
    transcripts: new Map([[STOREFRONT_INTAKE_JOB_ID, INTAKE_TRANSCRIPT]]),
  },
  {
    artboard:    'T3',
    title:       'Epics, tracks first',
    designFile:  'Epics.dc.html',
    board:       STOREFRONT_TRACKS_BOARD,
    boardRoute:  { tab: 'epics', item: null },
    dialog:      'none',
    transcripts: NO_TRANSCRIPTS,
  },
  {
    artboard:    'T4',
    title:       'A proto-track, its gates and its merge',
    designFile:  'Track.dc.html',
    board:       STOREFRONT_TRACKS_BOARD,
    boardRoute:  { tab: 'epics', item: `track/${SEARCH_REINDEX_TRACK_KEY}` },
    dialog:      'none',
    transcripts: NO_TRANSCRIPTS,
  },
  {
    artboard:    'T5',
    title:       'Pipeline, editing a proto-track\'s gates',
    designFile:  'TrackGates.dc.html',
    board:       STOREFRONT_TRACK_GATES_EDITING_BOARD,
    boardRoute:  TRACK_LEVEL_ROUTE,
    dialog:      'none',
    transcripts: TRACK_AGENT_TRANSCRIPTS,
  },
  {
    artboard:    'T6',
    title:       'The Gate dialog on a proto-track',
    designFile:  'TrackGateDialog.dc.html',
    board:       STOREFRONT_TRACK_GATES_EDITING_BOARD,
    boardRoute:  TRACK_LEVEL_ROUTE,
    dialog:      'gate',
    transcripts: TRACK_AGENT_TRANSCRIPTS,
  },
  {
    artboard:    'T7',
    title:       'Apply the track\'s changes',
    designFile:  'TrackGatesApply.dc.html',
    board:       STOREFRONT_TRACK_GATES_EDITING_BOARD,
    boardRoute:  TRACK_LEVEL_ROUTE,
    dialog:      'apply',
    transcripts: TRACK_AGENT_TRANSCRIPTS,
  },
];

/** The gate the Gate dialog's artboard opens: unit-tests in the build phase, which the track runs on its own folder. */
const OPENED_GATE = { rowKind: 'gate', name: 'unit-tests', phase: 'build' } as const;

function doNothing(): void {
  return undefined;
}

/** The track's set the screen shows: the draft's while the open update holds it. */
function shownTrackSetOf(board: BoardDocument): BoardPipelineTrackGatesDocument | null {
  const draftTracks = board.pipeline.setup?.record.draft?.tracks ?? null;
  if (draftTracks !== null && Object.hasOwn(draftTracks, SEARCH_REINDEX_TRACK_KEY)) return draftTracks[SEARCH_REINDEX_TRACK_KEY] ?? null;
  const { applied } = board.pipeline;
  if (applied.readingVerdict !== 'readable') return null;
  return applied.trackLevels.find((level) => level.epicKey === SEARCH_REINDEX_TRACK_KEY)?.gates ?? null;
}

/** The Gate dialog as the track's phase tables open it on a row, its edits scoped to the track. */
function TrackGateDialogOver({ board }: { readonly board: BoardDocument }) {
  const record = board.pipeline.setup?.record ?? null;
  const editSender = usePipelineFlowEditSender(record === null ? null : { setupId: record.setupId, draftRevision: record.draftRevision });
  const boardPipeline = record?.draft ?? null;
  const trackSet = shownTrackSetOf(board);
  if (boardPipeline === null || trackSet === null) return null;
  return (
    <GateDialog
      subject={OPENED_GATE}
      draft={TrackGateMarkModel.trackDefinitionOf(boardPipeline, trackSet)}
      mark="unchanged"
      profileRuns={board.pipeline.profileRuns}
      setupId={record?.setupId ?? null}
      editSender={editSender}
      onClose={doNothing}
      trackContext={{ epicKey: SEARCH_REINDEX_TRACK_KEY, title: 'Search reindex', boardGate: boardPipeline.gates.find((gate) => gate.name === OPENED_GATE.name) ?? null }}
    />
  );
}

function TrackApplyDialogOver({ board }: { readonly board: BoardDocument }) {
  const { setup, flow, applied } = board.pipeline;
  if (setup === null || flow === null) return null;
  return <ApplyChangesDialog setup={setup} flow={flow} pipeline={applied} onClose={doNothing} />;
}

/** The artboard's dialog as the page draws it at the track's level, with every control live; an empty string where it draws none. */
export function trackDialogMarkupOf(screen: TrackScreen, trackerId: string): string {
  if (screen.dialog === 'none') return '';
  const dialog = screen.dialog === 'gate' ? <TrackGateDialogOver board={screen.board} /> : <TrackApplyDialogOver board={screen.board} />;
  const { surroundings } = fakeControlSurroundingsOf();
  const levelScope = { level: PipelineLevelModel.trackLevelOf(SEARCH_REINDEX_TRACK_KEY), forgeLevelHref: '#', wholeDraft: screen.board.pipeline.setup?.record.draft ?? null };
  return renderToStaticMarkup(
    <BoardTrackerContext value={trackerId}>
      <BoardGoToContext value={doNothing}>
        <ControlSurroundingsContext value={surroundings}>
          <MonorepoLevelContext value={levelScope}>{dialog}</MonorepoLevelContext>
        </ControlSurroundingsContext>
      </BoardGoToContext>
    </BoardTrackerContext>,
  );
}
