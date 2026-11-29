/**
 * The branch of every track, made at the main line's tip on the first pass after its epic got its track mark. A track whose branch a pass
 * saw is never asked of git again, and a board with no track asks git nothing.
 */
import type { HephaestusLog }       from '../../adapters/@types/HephaestusLogRecord.ts';
import type { Board }               from '../../domain/tracker-model/Board.ts';
import type { BranchNames }         from '../../shared/BranchNames.ts';
import type { HephaestusRefNaming } from '../lifecycle/@types/RefMoves.ts';
import { TrackWorktrees }           from './TrackWorktrees.ts';

export interface TrackBranchesContext {
  repositoryRoot: string;
  worktreesRoot:  string;
  mainLine:       string;
  branchNames:    Pick<BranchNames, 'trackBranchOf'>;
  log:            HephaestusLog;
}

/** `trackBranchesSeen` lives as long as the Hephaestus that serves the board; a branch git could not make is asked again next pass. */
function makeMissingTrackBranches(context: TrackBranchesContext, board: Board, trackBranchesSeen: Set<string>): void {
  for (const epic of board.trackEpics()) {
    const trackBranch = context.branchNames.trackBranchOf(epic.frontmatter.key);
    if (trackBranchesSeen.has(trackBranch)) continue;
    const made = TrackWorktrees.makeTrackBranch(context.repositoryRoot, context.worktreesRoot, trackBranch, context.mainLine);
    if (made.verdict === 'made') context.log({ kind: 'track-branch-made', trackBranch, commit: made.commit });
    if (made.verdict === 'made' || made.verdict === 'present') trackBranchesSeen.add(trackBranch);
  }
}

/**
 * The ref-moves check's naming of the tracks' branches: the one a merge-to-main ticket's landing deletes, read from the ticket since its
 * epic is plain once it landed, and every track's, which Hephaestus makes.
 */
function trackRefNamingOf(branchNames: Pick<BranchNames, 'trackBranchOf'>, board: Board): Pick<HephaestusRefNaming, 'mergedTrackBranchOf' | 'trackBranches'> {
  return {
    mergedTrackBranchOf: (ticketId) => {
      const frontmatter = board.ticketByReference(ticketId)?.frontmatter;
      const epicKey = frontmatter?.trackMerge === 'merge-to-main' ? frontmatter.epics?.[0] : undefined;
      return epicKey === undefined ? null : branchNames.trackBranchOf(epicKey);
    },
    trackBranches: board.trackEpics().map((epic) => branchNames.trackBranchOf(epic.frontmatter.key)),
  };
}

export const TrackBranches = Object.freeze({ makeMissingTrackBranches, trackRefNamingOf });
