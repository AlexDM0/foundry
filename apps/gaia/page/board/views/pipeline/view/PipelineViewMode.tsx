/**
 * View mode: the applied version of the pipeline, read only, or an earlier version under its strip. The head's title with "Artifacts", the
 * four phases, the footer with the note of the applied version and its draft, "More for this pipeline" and the button that opens edit
 * mode, and the Artifacts panel, whose names fold a step's Details open.
 */
import { useEffect, useState }               from 'react';
import type { BoardPipelineVersionDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { ActionBar, Button, Text }           from '../../../../lib/design-system/DesignSystemInterface.ts';

import type { BoardRoute }         from '../../../../shared/BoardRouter.ts';
import type { BoardClock }         from '../../../shared/BoardClock.ts';
import { useBoardNavigation }      from '../../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                from '../../../utils/TimeUtil.ts';
import { MoreForThisPipelineMenu } from '../MoreForThisPipelineMenu.tsx';
import type { ShownPipelineRow }   from '../PipelinePhases.tsx';
import {
  usePaintedPipelineScreen,
  useVersionReading,
  useVersionsReading,
  type RecordReading
} from '../PipelineRecordReading.ts';
import type { PipelineViewFacts }                                  from '../PipelineViewModel.ts';
import { ArtifactsPanel, ArtifactsPanelButton, useArtifactsPanel } from '../panels/ArtifactsPanel.tsx';
import { EarlierVersionStrip }                                     from './EarlierVersionStrip.tsx';
import { ViewModeModel, type StampSurroundings }                   from './ViewModeModel.ts';
import { ViewModePhases }                                          from './ViewModePhases.tsx';

const PAGE_TITLE = 'Your pipeline';

const MILLISECONDS_PER_MINUTE = 60_000;

export interface PipelineViewModeProps {
  readonly facts:                PipelineViewFacts;
  /** The earlier version the route opens; `null` for the applied one. */
  readonly earlierVersionNumber: number | null;
  readonly clock:                BoardClock;
  /** Where "Edit pipeline" and "Continue editing" lead: edit mode, on a copy of the applied version or on the draft. */
  readonly editRoute:            BoardRoute;
}

/** The moment the footer's "applied …" is said against: read again on each new board and each minute, so "just now" ages. */
function useViewModeNow(clock: BoardClock, board: unknown): Date {
  const [now, setNow] = useState(() => clock.now());
  const [readFor, setReadFor] = useState(board);
  if (board !== readFor) {
    setReadFor(board);
    setNow(clock.now());
  }
  useEffect(() => clock.after(MILLISECONDS_PER_MINUTE, () => setNow(clock.now())), [clock, now]);
  return now;
}

/** The strip's words for an earlier version as its reading stands. */
function earlierVersionTextOf(versionNumber: number, reading: RecordReading<BoardPipelineVersionDocument | string>, surroundings: StampSurroundings): string {
  if (reading.state === 'reading') return `Reading version ${String(versionNumber)}…`;
  if (reading.state === 'failed') return reading.sentence;
  if (typeof reading.reading === 'string') return reading.reading;
  return ViewModeModel.earlierVersionTextOf(reading.reading, surroundings);
}

/** One version's reading as a version, or the sentence that says why it cannot be shown. */
function useEarlierVersion(versionNumber: number | null): RecordReading<BoardPipelineVersionDocument | string> {
  const reading = useVersionReading(versionNumber);
  if (reading.state !== 'read') return reading;
  const versionReading = reading.reading;
  if (versionReading.readingVerdict === 'readable') return { state: 'read', reading: versionReading.version };
  return { state: 'read', reading: versionReading.readingVerdict === 'older' ? 'This version is in an older format and cannot be read.' : versionReading.reason };
}

interface ReadableViewModeProps {
  readonly applied:              BoardPipelineVersionDocument;
  readonly draftChangeCount:     number;
  readonly earlierVersionNumber: number | null;
  readonly surroundings:         StampSurroundings;
  readonly editRoute:            BoardRoute;
}

function ReadableViewMode({
  applied, draftChangeCount, earlierVersionNumber, surroundings, editRoute
}: ReadableViewModeProps) {
  const navigateTo = useBoardNavigation();
  const painted = usePaintedPipelineScreen();
  const [askedRollbackOf, setAskedRollbackOf] = useState<number | null>(painted.rollbackIsAsked === true ? earlierVersionNumber : null);
  const versions = useVersionsReading(String(applied.versionNumber));
  const earlierNumber = earlierVersionNumber === applied.versionNumber ? null : earlierVersionNumber;
  const earlier = useEarlierVersion(earlierNumber);
  const earlierVersion = earlier.state === 'read' && typeof earlier.reading !== 'string' ? earlier.reading : null;
  const shownDefinition = earlierNumber === null ? applied.definition : earlierVersion?.definition ?? null;
  const artifactsPanel = useArtifactsPanel();
  const [shownRow, setShownRow] = useState<ShownPipelineRow | null>(null);
  const footer = earlierNumber === null
    ? (
      <ActionBar
        label="The applied version"
        start={<Text muted>{ViewModeModel.footerNoteOf(applied, draftChangeCount, surroundings)}</Text>}
        end={(
          <>
            <MoreForThisPipelineMenu versions={versions} surroundings={surroundings} />
            <Button label={ViewModeModel.editLabelOf(draftChangeCount)} onPress={() => navigateTo(editRoute)} />
          </>
        )}
      />
    )
    : <ActionBar label="An earlier version" start={null} end={<MoreForThisPipelineMenu versions={versions} surroundings={surroundings} />} />;
  return (
    <>
      <div className="board-pipeline-view-main">
        <div className="board-pipeline-view-head">
          <Text typeRole="display" element="h2">{PAGE_TITLE}</Text>
          {shownDefinition === null ? null : <ArtifactsPanelButton panel={artifactsPanel} />}
        </div>
        {earlierNumber === null
          ? null
          : (
            <EarlierVersionStrip
              key={`strip-${String(earlierNumber)}`}
              versionNumber={earlierNumber}
              text={earlierVersionTextOf(earlierNumber, earlier, surroundings)}
              canRollBack={earlierVersion !== null}
              appliedVersionNumber={applied.versionNumber}
              draftChangeCount={draftChangeCount}
              rollbackIsAsked={askedRollbackOf === earlierNumber}
              onAskRollback={() => setAskedRollbackOf(earlierNumber)}
              onCancelRollback={() => setAskedRollbackOf(null)}
              onRolledBack={() => {
                setAskedRollbackOf(null);
                navigateTo(ViewModeModel.liveRoute);
              }}
            />
          )}
        {shownDefinition === null
          ? null
          : <ViewModePhases key={`phases-${String(earlierNumber ?? 'applied')}`} phases={ViewModeModel.phasesOf(shownDefinition)} shownRow={shownRow} />}
      </div>
      <div className="board-pipeline-view-footer">{footer}</div>
      {artifactsPanel.state === 'closed' || shownDefinition === null
        ? null
        : (
          <ArtifactsPanel
            definition={shownDefinition}
            panel={artifactsPanel}
            onShowRow={(rowKey) => setShownRow({ rowKey, serial: (shownRow?.serial ?? 0) + 1 })}
          />
        )}
    </>
  );
}

/** View mode is picked only for a readable applied version; an unreadable one is set up again. */
export function PipelineViewMode({
  facts, earlierVersionNumber, clock, editRoute
}: PipelineViewModeProps) {
  const now = useViewModeNow(clock, facts.pipeline);
  const { appliedVersion, draft } = facts.pipeline.record;
  if (appliedVersion.readingVerdict !== 'readable') return null;
  const surroundings: StampSurroundings = { now, slices: TimeUtil.timestampSlicesOf(facts) };
  return (
    <div className="board-pipeline-view">
      <ReadableViewMode
        applied={appliedVersion.version}
        draftChangeCount={ViewModeModel.draftChangeCountOf(draft)}
        earlierVersionNumber={earlierVersionNumber}
        surroundings={surroundings}
        editRoute={editRoute}
      />
    </div>
  );
}
