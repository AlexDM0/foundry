/** The ticket kinds of the control contract, each applied to the Board a `writeTracker` hold carries. */
import { readFileSync }         from 'node:fs';
import { TicketAcceptanceUtil } from '../../adapters/tickets/utils/TicketAcceptanceUtil.ts';
import type { ByHandMove }      from '../../domain/tracker-model/@types/TicketRecord.ts';
import { ApprovalWaitUtil }     from '../../domain/tracker-model/utils/ApprovalWaitUtil.ts';
import { GitProcess }           from '../../lib/git/GitProcess.ts';

import type { ControlCommandOf as CommandOf } from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                from '../../shared/@types/ControlContext.ts';
import { filledTemplateOf }                   from '../../shared/FilledTemplate.ts';
import { OperationRefusal }                   from '../../shared/OperationRefusal.ts';
import { resourceFilePathOf }                 from '../../shared/ResourceFilePath.ts';
import type { BoardTransaction }              from '../tracker/BoardTransaction.ts';
import { projectLocationOf }                  from '../tracker/ProjectLocation.ts';
import { ticketIdOfReference }                from './ControlTicketLookup.ts';

const TICKET_BODY_TEMPLATE_PATH = ['templates', 'TicketBody.md'];

function requestForNewTicket(bodyText: string | null, ticketId: string, title: string): string {
  if (bodyText !== null && bodyText.trim() !== '') return bodyText;
  return filledTemplateOf(readFileSync(resourceFilePathOf(...TICKET_BODY_TEMPLATE_PATH), 'utf8'), { id: ticketId, title });
}

/**
 * The track a worker's finding joins: its finders' one track, when every finder is on it, none merges it to main and it is not frozen.
 * Finders on two lines would put the finding on one track waiting on the other's delivery, so the finding goes to the main line.
 */
function finderTrackOf(command: CommandOf<'ticket-add'>, change: BoardTransaction): string | undefined {
  const finderTicketIds = command.admission?.finderTicketIds ?? [];
  const finderLines     = finderTicketIds.map((ticketId) => change.board.ticketLineOf(ticketId));
  const [firstLine]     = finderLines;
  if (firstLine?.kind !== 'track') return undefined;
  const everyFinderIsOnTheTrack = finderLines.every((line) => line.kind === 'track' && line.epicKey === firstLine.epicKey && line.merge !== 'merge-to-main');
  if (!everyFinderIsOnTheTrack || change.board.trackIsFrozen(firstLine.epicKey)) return undefined;
  return firstLine.epicKey;
}

/**
 * A worker's finding waits for its finders (`dependsOn`) on their track, and is submitted at once: so it builds only after the finders
 * land, against their code.
 */
function addTicket(command: CommandOf<'ticket-add'>, change: BoardTransaction) {
  const finderTicketIds = command.admission?.finderTicketIds ?? [];
  const asksForALine    = command.track !== undefined || command.trackProposal !== undefined;
  const finderTrack     = asksForALine ? undefined : finderTrackOf(command, change);
  const ticket = change.records.newTicket({
    title:      command.title,
    type:       command.type,
    ...(command.priority === undefined ? {} : { priority: command.priority }),
    requestFor: (ticketId) => requestForNewTicket(command.bodyText, ticketId, command.title),
    at:         change.at,
  });
  const dependsOn = [...new Set([...command.dependsOn, ...finderTicketIds])];
  if (dependsOn.length > 0) ticket.frontmatter.dependsOn = dependsOn;
  if (command.epics.length > 0) ticket.frontmatter.epics = [...command.epics];
  if (command.introducedBy !== null) ticket.frontmatter.introducedBy = command.introducedBy;
  if (command.foundInReview !== null) ticket.frontmatter.foundInReview = command.foundInReview;
  if (command.size !== undefined) ticket.frontmatter.size = command.size;
  if (command.model !== undefined) ticket.frontmatter.model = command.model;
  if (command.effort !== undefined) ticket.frontmatter.effort = command.effort;
  if (command.admission !== undefined) ticket.frontmatter.filedByJob = command.admission.filedByJob;
  if (command.trackProposal !== undefined) ticket.frontmatter.trackProposal = { ...command.trackProposal };
  if (command.network.length > 0) change.board.refuseANetworkAFilingCannotSet(ticket.frontmatter.id, command.network);
  // The requested track and proposal are judged by the filing itself, so a refused line leaves no ticket behind.
  const filing     = change.board.fileTicket(ticket, change.at, command.track);
  const lineSet    = finderTrack === undefined ? [] : change.board.setTicketLine([ticket.frontmatter.id], { kind: 'track', epicKey: finderTrack }, change.at).logged;
  const networkSet = command.network.length === 0 ? [] : change.board.setTicketNetwork(ticket.frontmatter.id, command.network, change.at).logged;
  const submitted  = finderTicketIds.length === 0 || ticket.frontmatter.status !== 'draft'
    ? []
    : change.board.submitDraftTickets([ticket.frontmatter.id], TicketAcceptanceUtil.readinessGapsOf, change.at).logged;
  return { ...filing, logged: [...filing.logged, ...lineSet, ...networkSet, ...submitted] };
}

/** Only User readies, a draft or a ticket in `ready-for-review`: no role the Bouncer admits relays `ticket ready`. */
function readyTickets(command: CommandOf<'ticket-ready'>, change: BoardTransaction) {
  const ticketIds = command.ticketReferences.map((reference) => ticketIdOfReference(change, reference));
  return change.board.readyTicketsOfUser(ticketIds, TicketAcceptanceUtil.readinessGapsOf, change.at);
}

/** Only User signs off: the verb is never relayed from a job. */
function signOff(command: CommandOf<'ticket-sign-off'>, change: BoardTransaction) {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  const requested = command.signOffs === 'every-open-file'
    ? command.signOffs
    : command.signOffs.map((signOff) => ({ subject: ApprovalWaitUtil.subjectOfLoggedFile(signOff.file), version: signOff.version ?? null }));
  return change.board.signOffAtApproval(ticketId, requested, TicketAcceptanceUtil.readinessGapsOf, change.at);
}

function editTicket(command: CommandOf<'ticket-edit'>, change: BoardTransaction) {
  return change.board.editTicket(ticketIdOfReference(change, command.ticketReference), {
    ...(command.title === undefined ? {} : { title: command.title }),
    ...(command.requestText === null ? {} : { body: { text: command.requestText, appends: false } }),
    writtenBy: 'command',
  }, change.at);
}

function setDependencies(command: CommandOf<'ticket-depends'>, change: BoardTransaction) {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  if (command.edit === 'add') return change.board.addTicketDependencies(ticketId, command.ticketIds, change.at);
  if (command.edit === 'remove') return change.board.removeTicketDependencies(ticketId, command.ticketIds, change.at);
  return change.board.setTicketDependencies(ticketId, command.ticketIds, change.at);
}

function setEpics(command: CommandOf<'ticket-epic'>, change: BoardTransaction) {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  if (command.edit === 'add') return change.board.addTicketEpics(ticketId, command.epicKeys, change.at);
  if (command.edit === 'remove') return change.board.removeTicketEpics(ticketId, command.epicKeys, change.at);
  return change.board.setTicketEpics(ticketId, command.epicKeys, change.at);
}

/** The answer carries each ticket as the hold left it, which the verb prints. */
function setTicketLine(command: CommandOf<'ticket-track-set'>, change: BoardTransaction) {
  const ticketIds = [...new Set(command.ticketReferences.map((reference) => ticketIdOfReference(change, reference)))];
  const lineSet   = change.board.setTicketLine(ticketIds, command.line, change.at);
  const tickets   = ticketIds.flatMap((ticketId) => {
    const ticket = change.board.ticketByReference(ticketId);
    return ticket === undefined ? [] : [ticket];
  });
  return { ...lineSet, tickets };
}

/** A commit User names for the ticket's record, as the repository resolves it; one the repository does not hold is refused before the change. */
function resolvedCommitNamedByHand(change: BoardTransaction, ticketId: string, commit: string | undefined): string | null {
  if (commit === undefined) return null;
  const resolved = GitProcess.resolvedCommitOf(projectLocationOf(change.workspace.rootDirectory).repositoryRoot, commit);
  if (resolved === null) throw new OperationRefusal('refused', { kind: 'commit-does-not-resolve', ticketId, commit });
  return resolved;
}

/** A move by hand that names a commit records it as the ticket's `by-hand` end, which keeps it reachable. */
function recordCommitNamedByHand(change: BoardTransaction, ticketId: string, move: ByHandMove, commit: string | null): void {
  if (commit === null) return;
  change.board.recordCommitWhereUsable({
    ticketId, moment: 'end', madeBy: { kind: 'by-hand', move, userId: 'USER' }, commit, returnedBy: null
  }, change.at);
}

/** User's runs of the ticket that an abandon or a delivery by hand leaves without a sign-off of the code end at the branch's commit now. */
function endOpenPersonRunsAtTheBranch(change: BoardTransaction, ticketId: string): void {
  if (change.board.openPersonRunsOf(ticketId).length === 0) return;
  const branch = change.board.ticketByReference(ticketId)?.frontmatter.branch;
  const branchCommit = branch === undefined
    ? null
    : GitProcess.resolvedCommitOf(projectLocationOf(change.workspace.rootDirectory).repositoryRoot, `refs/heads/${branch}`);
  change.board.endOpenPersonRuns(ticketId, branchCommit, change.at);
}

/** Abandoning ends the ticket, so a hook point it waits at is cleared first, with its record. */
function abandonTicket(command: CommandOf<'ticket-abandon'>, change: BoardTransaction) {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  const namedCommit = resolvedCommitNamedByHand(change, ticketId, command.commit);
  endOpenPersonRunsAtTheBranch(change, ticketId);
  recordCommitNamedByHand(change, ticketId, 'abandoned', namedCommit);
  const cleared  = change.board.clearHookPoint(ticketId, { how: 'abandoned' }, change.at).logged;
  const moved    = change.board.moveTicket(ticketId, 'abandoned', {
    checksLegality: true,
    ...(command.branch === undefined ? {} : { branch: command.branch }),
    ...(command.commit === undefined ? {} : { commit: command.commit }),
    ...(command.reason === undefined ? {} : { reason: command.reason }),
    ...(command.tokens === undefined ? {} : { tokens: command.tokens }),
  }, change.at);
  return { ...moved, logged: [...cleared, ...moved.logged] };
}

/**
 * A ticket User finished and landed outside Hephaestus, recorded delivered in the hold, merging, landing and spawning nothing. A live
 * Hephaestus the context names and a live job of the ticket refuse it, both judged inside the hold, so a Hephaestus starting meanwhile reads the
 * ticket delivered or not at all, and on a live board only Hephaestus's own hold records it.
 */
function deliverTicketByHand(command: CommandOf<'ticket-deliver-by-hand'>, change: BoardTransaction, context: ControlContext) {
  const liveHephaestus = context.liveHephaestusOf(change.workspace.trackerDirectory);
  if (liveHephaestus !== null) {
    throw new OperationRefusal('refused', { kind: 'hephaestus-owns-the-lifecycle', url: liveHephaestus.url, hephaestusLockFilePath: liveHephaestus.hephaestusLockFilePath });
  }
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  const liveJob  = change.board.liveJobOfTicket(ticketId);
  if (liveJob !== undefined) throw new OperationRefusal('refused', {
    kind: 'ticket-has-live-job', ticketId, jobId: liveJob.id, state: liveJob.state
  });
  const namedCommit = resolvedCommitNamedByHand(change, ticketId, command.commit);
  endOpenPersonRunsAtTheBranch(change, ticketId);
  recordCommitNamedByHand(change, ticketId, 'delivered-by-hand', namedCommit);
  const cleared = change.board.clearHookPoint(ticketId, { how: 'set-by-hand', status: 'delivered' }, change.at).logged;
  const moved   = change.board.moveTicket(ticketId, 'delivered', {
    checksLegality: false,
    byHand:         true,
    ...(command.branch === undefined ? {} : { branch: command.branch }),
    ...(command.commit === undefined ? {} : { commit: command.commit }),
  }, change.at);
  // Forge never saw the code land, so nothing is handed over; the command's commit stays on the move's record.
  const entered = change.board.enterHookPoint(ticketId, { hookPoint: 'after-the-merge', entry: 'delivered-by-hand', handedOver: null }, change.at).logged;
  return { ...moved, logged: [...cleared, ...moved.logged, ...entered] };
}

export const TICKET_CONTROLS = {
  'ticket-add':      addTicket,
  'ticket-edit':     editTicket,
  'ticket-depends':  setDependencies,
  'ticket-priority': (command: CommandOf<'ticket-priority'>, change: BoardTransaction) => change.board.setTicketPriority(
    ticketIdOfReference(change, command.ticketReference),
    command.priority,
    change.at,
  ),
  'ticket-epic':     setEpics,
  'ticket-abandon':  abandonTicket,
  'ticket-ready':    readyTickets,
  'ticket-sign-off': signOff,
  'ticket-submit':   (command: CommandOf<'ticket-submit'>, change: BoardTransaction) => change.board.submitDraftTickets(
    command.ticketReferences.map((reference) => ticketIdOfReference(change, reference)),
    TicketAcceptanceUtil.readinessGapsOf,
    change.at,
  ),
  'ticket-network': (command: CommandOf<'ticket-network'>, change: BoardTransaction) => change.board.setTicketNetwork(
    ticketIdOfReference(change, command.ticketReference),
    command.domains,
    change.at,
  ),
  'ticket-track-set': setTicketLine,
  'ticket-hold':      (command: CommandOf<'ticket-hold'>, change: BoardTransaction) => change.board.holdTicket(
    ticketIdOfReference(change, command.ticketReference),
    command.reason,
    change.at,
  ),
  'ticket-unhold': (command: CommandOf<'ticket-unhold'>, change: BoardTransaction) => change.board.unholdTicket(
    ticketIdOfReference(change, command.ticketReference),
    change.at,
  ),
  'ticket-deliver-by-hand': deliverTicketByHand,
} as const;
