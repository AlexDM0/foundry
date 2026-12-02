/** A track's own kinds, User's commands only: Merge to main, Bring main in, and the switch of the track's kind now or after a ticket. */
import type { TrackCommandKind, TrackMergeKind } from '../../domain/tracker-model/@types/Track.ts';
import type { ControlCommandOf as CommandOf }    from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                   from '../../shared/@types/ControlContext.ts';
import type { TrackMergeTicketFacts }            from '../../shared/@types/TrackMergeTicketWording.ts';
import { branchNamesOf }                         from '../../shared/BranchNames.ts';
import { OperationRefusal }                      from '../../shared/OperationRefusal.ts';
import { mainLineOf }                            from '../lifecycle/MergeTargets.ts';
import type { BoardTransaction }                 from '../tracker/BoardTransaction.ts';
import { ticketIdOfReference }                   from './ControlTicketLookup.ts';

const COMMAND_KIND_OF_MERGE: Readonly<Record<TrackMergeKind, TrackCommandKind>> = Object.freeze({
  'merge-to-main': 'track-merge-to-main',
  'bring-main-in': 'track-bring-main-in',
});

/** The refusal the Board would meet comes first, so the ticket's wording reads only a track that exists. */
function refuseWhatTheBoardRefuses(change: BoardTransaction, epicKey: string, commandKind: TrackCommandKind): void {
  const refusal = change.board.trackCommandRefusalOf(epicKey, commandKind);
  if (refusal !== null) throw new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: refusal });
}

/** The tickets a track-merge ticket carries: every ticket on the track but the abandoned ones and the track-merge tickets themselves. */
function carriedTicketIdsOf(change: BoardTransaction, ticketIds: readonly string[]): string[] {
  return ticketIds.filter((ticketId) => {
    const frontmatter = change.board.ticketByReference(ticketId)?.frontmatter;
    return frontmatter !== undefined && frontmatter.trackMerge === undefined && frontmatter.status !== 'abandoned';
  });
}

function mergeTicketFactsOf(change: BoardTransaction, epicKey: string): TrackMergeTicketFacts {
  const trackFacts = change.board.trackFactsOf(epicKey);
  return {
    epicKey,
    epicTitle:   change.board.epicByKey(epicKey)?.frontmatter.title ?? epicKey,
    trackBranch: branchNamesOf(change.board.branchNamespace()).trackBranchOf(epicKey),
    mainLine:    mainLineOf(change.workspace.rootDirectory),
    ticketIds:   carriedTicketIdsOf(change, trackFacts?.ticketIds ?? []),
  };
}

/** The ticket is worded in `cli/`; a context without that wording is a relayed one, which no track command may come through. */
function fileTrackMergeTicket(epicKey: string, merge: TrackMergeKind, change: BoardTransaction, context: ControlContext) {
  const commandKind = COMMAND_KIND_OF_MERGE[merge];
  const wording     = context.trackMergeTicketWording;
  if (wording === undefined) throw new OperationRefusal('refused', { kind: 'role-command-refused', reason: 'command-not-allowed-for-role', commandKind });
  refuseWhatTheBoardRefuses(change, epicKey, commandKind);
  const text   = wording.textOf(merge, mergeTicketFactsOf(change, epicKey));
  const ticket = change.records.newTicket({
    title: text.title, type: 'ticket', priority: 'high', requestFor: () => text.body, at: change.at
  });
  return change.board.fileTrackMergeTicket(epicKey, merge, ticket, change.at);
}

function setTrackKind(command: CommandOf<'track-kind-set'>, change: BoardTransaction) {
  const afterTicketId = command.afterTicketReference === null ? null : ticketIdOfReference(change, command.afterTicketReference);
  return change.board.setTrackKind(command.epicKey, command.trackKind, afterTicketId, change.at);
}

export const TRACK_CONTROLS = {
  'track-merge-to-main': (command: CommandOf<'track-merge-to-main'>, change: BoardTransaction, context: ControlContext) => fileTrackMergeTicket(
    command.epicKey,
    'merge-to-main',
    change,
    context,
  ),
  'track-bring-main-in': (command: CommandOf<'track-bring-main-in'>, change: BoardTransaction, context: ControlContext) => fileTrackMergeTicket(
    command.epicKey,
    'bring-main-in',
    change,
    context,
  ),
  'track-kind-set':           setTrackKind,
  'track-kind-switch-cancel': (command: CommandOf<'track-kind-switch-cancel'>, change: BoardTransaction) => change.board.cancelPendingTrackKindSwitch(
    command.epicKey,
    change.at,
  ),
} as const;
