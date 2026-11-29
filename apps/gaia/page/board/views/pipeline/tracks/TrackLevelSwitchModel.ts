/**
 * The pipeline page's level switch beside proto-tracks: Board, then each proto-track marked PROTO, the shown level current. A track the
 * open draft holds before an Apply stored it is named by its key, as the applied pipeline has no title for it yet.
 */
import type { BoardDocument } from '../../../../@types/board/BoardDocument.ts';
import type { BoardRoute }    from '../../../../shared/BoardRouter.ts';
import { BoardRouteLinks }    from '../../../shared/routing/BoardRouteLinks.ts';
import { PipelineViewModel }  from '../PipelineViewModel.ts';

export interface TrackLevelOption {
  /** `null` for the board's own level. */
  readonly epicKey:   string | null;
  readonly label:     string;
  readonly isProto:   boolean;
  readonly isCurrent: boolean;
  readonly route:     BoardRoute;
}

const BOARD_OPTION_LABEL = 'Board';

const BOARD_ROUTE: BoardRoute = Object.freeze({ tab: 'pipeline', item: null });

function titleOf(facts: Pick<BoardDocument, 'pipeline'>, epicKey: string): string {
  const { applied } = facts.pipeline;
  const level = applied.readingVerdict === 'readable' ? applied.trackLevels.find((candidate) => candidate.epicKey === epicKey) : undefined;
  return level?.title ?? epicKey;
}

/** No switch on a board without a proto-track: there is only the board's level. */
function levelOptionsOf(facts: Pick<BoardDocument, 'pipeline'>, currentTrackKey: string | null): TrackLevelOption[] {
  const trackKeys = PipelineViewModel.protoTrackKeysOf(facts);
  if (trackKeys.length === 0) return [];
  return [
    {
      epicKey: null, label: BOARD_OPTION_LABEL, isProto: false, isCurrent: currentTrackKey === null, route: BOARD_ROUTE
    },
    ...trackKeys.map((epicKey) => ({
      epicKey, label: titleOf(facts, epicKey), isProto: true, isCurrent: epicKey === currentTrackKey, route: BoardRouteLinks.trackPipelineRouteOf(epicKey)
    })),
  ];
}

export const TrackLevelSwitchModel = Object.freeze({ levelOptionsOf, titleOf });
