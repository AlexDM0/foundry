/**
 * View mode: the applied version of the pipeline, read only, or an earlier version under its strip. The head's title, the four phases, and
 * the footer with the note of the applied version and its draft, "More for this pipeline" and the button that opens edit mode; the help
 * panel opens over the column of the panels.
 */
import { useState }                                                                 from 'react';
import type { BoardPipelineVersionDocument, BoardUnreadablePipelineRecordDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { ActionBar, Banner, Text }                                                  from '../../../../lib/design-system/DesignSystemInterface.ts';

import { type BoardClock, useTickingNow }  from '../../../shared/BoardClock.ts';
import { CommandButton }                   from '../../../shared/commands/CommandButton.tsx';
import { useBoardNavigation }              from '../../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                        from '../../../utils/TimeUtil.ts';
import type { PipelineViewFacts }          from '../PipelineViewModel.ts';
import { UPDATE_START_COMMAND }            from '../flow/PipelineFlowEditSender.ts';
import { EarlierVersionStrip }             from './EarlierVersionStrip.tsx';
import { MoreForThisPipelineMenu }         from './MoreForThisPipelineMenu.tsx';
import { PipelineHelpPanel, useHelpPanel } from './PipelineHelpPanel.tsx';
import {
  usePaintedViewMode,
  useVersionReading,
  useVersionsReading,
  type RecordReading
} from './PipelineRecordReading.ts';
import { ViewModeModel, type StampSurroundings } from './ViewModeModel.ts';
import { ViewModePhases }                        from './ViewModePhases.tsx';

const PAGE_TITLE = 'Your pipeline';

/** Today's edit mode lives at this route until the draft's edit mode takes its place. */
const EDIT_ROUTE = Object.freeze({ tab: 'pipeline', item: 'edit' } as const);

export interface PipelineViewModeProps {
  readonly facts:                PipelineViewFacts;
  /** The earlier version the route opens; `null` for the applied one. */
  readonly earlierVersionNumber: number | null;
  readonly clock:                BoardClock;
}

function unreadableTextOf(unreadable: BoardUnreadablePipelineRecordDocument): string {
  const reason = unreadable.readingVerdict === 'older' ? 'it is in an older format' : unreadable.reason;
  return `The applied version of the pipeline cannot be read: ${reason}.`;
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
}

function ReadableViewMode({
  applied, draftChangeCount, earlierVersionNumber, surroundings
}: ReadableViewModeProps) {
  const navigateTo = useBoardNavigation();
  const painted = usePaintedViewMode();
  const [askedRollbackOf, setAskedRollbackOf] = useState<number | null>(painted.rollbackIsAsked === true ? earlierVersionNumber : null);
  const versions = useVersionsReading(String(applied.versionNumber));
  const earlierNumber = earlierVersionNumber === applied.versionNumber ? null : earlierVersionNumber;
  const earlier = useEarlierVersion(earlierNumber);
  const earlierVersion = earlier.state === 'read' && typeof earlier.reading !== 'string' ? earlier.reading : null;
  const shownDefinition = earlierNumber === null ? applied.definition : earlierVersion?.definition ?? null;
  const footer = earlierNumber === null
    ? (
      <ActionBar
        label="The applied version"
        start={<Text muted>{ViewModeModel.footerNoteOf(applied, draftChangeCount, surroundings)}</Text>}
        end={(
          <>
            <MoreForThisPipelineMenu versions={versions} surroundings={surroundings} />
            <CommandButton label={ViewModeModel.editLabelOf(draftChangeCount)} command={UPDATE_START_COMMAND} onApplied={() => navigateTo(EDIT_ROUTE)} />
          </>
        )}
      />
    )
    : <ActionBar label="An earlier version" start={null} end={<MoreForThisPipelineMenu versions={versions} surroundings={surroundings} />} />;
  return (
    <>
      <div className="board-pipeline-view-main">
        <Text typeRole="display" element="h2">{PAGE_TITLE}</Text>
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
        {shownDefinition === null ? null : <ViewModePhases key={`phases-${String(earlierNumber ?? 'applied')}`} phases={ViewModeModel.phasesOf(shownDefinition)} />}
      </div>
      <div className="board-pipeline-view-footer">{footer}</div>
    </>
  );
}

export function PipelineViewMode({ facts, earlierVersionNumber, clock }: PipelineViewModeProps) {
  const now = useTickingNow(clock, false);
  const painted = usePaintedViewMode();
  const help = useHelpPanel(painted.helpIsOpen ?? false);
  const { appliedVersion, draft } = facts.pipeline.record;
  const surroundings: StampSurroundings = { now, slices: TimeUtil.timestampSlicesOf(facts) };
  return (
    <div className="board-pipeline-view">
      {appliedVersion.readingVerdict === 'readable'
        ? (
          <ReadableViewMode
            applied={appliedVersion.version}
            draftChangeCount={ViewModeModel.draftChangeCountOf(draft)}
            earlierVersionNumber={earlierVersionNumber}
            surroundings={surroundings}
          />
        )
        : (
          <div className="board-pipeline-view-main">
            <Text typeRole="display" element="h2">{PAGE_TITLE}</Text>
            {appliedVersion.readingVerdict === 'absent' ? null : <Banner tone="error" text={unreadableTextOf(appliedVersion)} />}
          </div>
        )}
      {help.state === 'closed' ? null : <PipelineHelpPanel isClosing={help.state === 'closing'} onClosed={help.onClosed} onClose={help.close} />}
    </div>
  );
}
