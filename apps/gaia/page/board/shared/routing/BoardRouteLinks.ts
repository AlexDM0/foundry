/**
 * The address a link of the board points at: a board route under the tracker the board is mounted for. Whoever mounts the board provides
 * `BoardServices.trackerId` here, so a link inside a card names its forge without every part being handed its tracker id. A track's page
 * and its gates link here too, so a view reaches another tab's route without importing that view.
 */
import { createContext, useContext } from 'react';

import { BoardRouter, type BoardRoute } from '../../../shared/BoardRouter.ts';
import { DetailRoute }                  from './DetailRoute.ts';

export const BoardTrackerContext = createContext<string | null>(null);

/** The pipeline route's first segment at a proto-track's level, `#pipeline/track/<key>`. */
export const TRACK_PIPELINE_LEVEL_SEGMENT = 'track';

function trackPageRouteOf(epicKey: string): BoardRoute {
  return { tab: 'epics', item: DetailRoute.trackItemTextOf(epicKey) };
}

/** Where a link to an epic goes: a track's own page, since the Epics list leaves tracks out; a plain epic's place in that list. */
function epicPageRouteOf(epicKey: string, epicIsATrack: boolean): BoardRoute {
  return epicIsATrack ? trackPageRouteOf(epicKey) : { tab: 'epics', item: DetailRoute.epicItemTextOf(epicKey) };
}

/** The pipeline page at a proto-track's level, where its gate set is shown and edited. */
function trackPipelineRouteOf(epicKey: string): BoardRoute {
  return { tab: 'pipeline', item: `${TRACK_PIPELINE_LEVEL_SEGMENT}/${epicKey}` };
}

export const BoardRouteLinks = Object.freeze({ trackPageRouteOf, epicPageRouteOf, trackPipelineRouteOf });

export function useBoardHrefOf(): (route: BoardRoute) => string {
  const trackerId = useContext(BoardTrackerContext);
  if (trackerId === null) throw new Error('A board link was drawn outside a mounted board: no BoardTrackerContext names its tracker.');
  return (route) => BoardRouter.fragmentOf(trackerId, route);
}

/** The address of the mounted board alone, which opens the tab this viewer used last. */
export function useBoardHomeHref(): string {
  const trackerId = useContext(BoardTrackerContext);
  if (trackerId === null) throw new Error('A board link was drawn outside a mounted board: no BoardTrackerContext names its tracker.');
  return BoardRouter.boardFragmentOf(trackerId);
}

/** Moves Gaia's address to a fragment, as `BoardServices.goTo` does; whoever mounts the board provides it beside the tracker id. */
export const BoardGoToContext = createContext<((fragment: string) => void) | null>(null);

/** Goes to a board route of the mounted board, as following its link would; a route followed outside a mounted board throws when followed. */
export function useBoardNavigation(): (route: BoardRoute) => void {
  const trackerId = useContext(BoardTrackerContext);
  const goTo = useContext(BoardGoToContext);
  return (route) => {
    if (trackerId === null || goTo === null) throw new Error('A board route was followed outside a mounted board: no BoardTrackerContext or BoardGoToContext.');
    goTo(BoardRouter.fragmentOf(trackerId, route));
  };
}
