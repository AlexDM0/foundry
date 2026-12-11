/**
 * The contract's board document of `GET /api/v6/board`, built from the same reading as `GET /api/state` and the monitor, part
 * by part through the board document's mappers, with the Board's offers and the readings a view would otherwise recompute. Its return
 * type is the proof that the served document is the contract's.
 */
import type { BoardTicketHookPointDocument }                          from 'forge-contracts/BoardJobDocuments';
import type { BoardTicketApprovalDocument, BoardTicketDraftDocument } from 'forge-contracts/BoardPageDocuments';
import type { ForgeBoardDocument }                                    from 'forge-contracts/ForgeBoardDocument';

import type { TrackBranchFactsByEpicKey, TrackCommandRefusals }          from '../../adapters/@types/BoardStateParts.ts';
import type { BringUpGatesOf, CodeApprovalGitReads }                     from '../../adapters/@types/CodeApprovalParts.ts';
import { BoardAgentMappingUtil }                                         from '../../adapters/board-document/utils/BoardAgentMappingUtil.ts';
import { BoardConversationMappingUtil }                                  from '../../adapters/board-document/utils/BoardConversationMappingUtil.ts';
import { BoardJobMappingUtil }                                           from '../../adapters/board-document/utils/BoardJobMappingUtil.ts';
import { BoardMergeQueueMappingUtil }                                    from '../../adapters/board-document/utils/BoardMergeQueueMappingUtil.ts';
import { BoardPageMappingUtil, type TicketReadings, type TrackReadings } from '../../adapters/board-document/utils/BoardPageMappingUtil.ts';
import { BoardPipelineMappingUtil }                                      from '../../adapters/board-document/utils/BoardPipelineMappingUtil.ts';
import { BoardReadingMappingUtil }                                       from '../../adapters/board-document/utils/BoardReadingMappingUtil.ts';
import { CodeApprovalMappingUtil }                                       from '../../adapters/board-document/utils/CodeApprovalMappingUtil.ts';
import { PipelineRecordMappingUtil }                                     from '../../adapters/board-document/utils/PipelineRecordMappingUtil.ts';
import { TicketRecordedCommitMappingUtil }                               from '../../adapters/board-document/utils/TicketRecordedCommitMappingUtil.ts';
import type { LineRange }                                                from '../../domain/tracker-model/@types/ArtifactSession.ts';
import type { CodeApprovalStage }                                        from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { Decision }                                                 from '../../domain/tracker-model/@types/Decision.ts';
import type { LogRecord }                                                from '../../domain/tracker-model/@types/LogRecord.ts';
import type { TicketRecord, TicketRecordReading }                        from '../../domain/tracker-model/@types/TicketRecord.ts';
import { answeredQuestionsByTicketOf }                                   from '../../domain/tracker-model/AnsweredQuestions.ts';
import type { Board }                                                    from '../../domain/tracker-model/Board.ts';
import type { HookWait }                                                 from '../../domain/tracker-model/HookRuns.ts';
import { approvalMovePastIsOffered }                                     from '../../domain/tracker-model/MoveOffers.ts';
import { HookPointStateUtil }                                            from '../../domain/tracker-model/utils/HookPointStateUtil.ts';
import { TicketHookPointViewUtil }                                       from '../../domain/tracker-model/utils/TicketHookPointViewUtil.ts';
import type { PageTicket }                                               from '../../shared/@types/PagePayload.ts';
import { attentionEntriesOf }                                            from '../../shared/monitor/AttentionEntries.ts';
import { todayCalendarDateOf, todayFiguresOf }                           from '../../shared/monitor/TodayFigures.ts';
import { NoticeWordingUtil }                                             from '../../shared/monitor/utils/NoticeWordingUtil.ts';
import { OpenDecisionsUtil }                                             from '../../shared/monitor/utils/OpenDecisionsUtil.ts';
import type { BoardState }                                               from './BoardState.ts';
import { CodeApprovalAssembly }                                          from './CodeApprovalAssembly.ts';
import { DraftProgressReading }                                          from './DraftProgressReading.ts';
import { TicketDocumentsAssembly }                                       from './TicketDocumentsAssembly.ts';

/** One reading of the board: the state the monitor reads, the Board it was read from for the offers, and the clock's moment. */
export interface BoardDocumentSource {
  state: BoardState;
  board:            Pick<
    Board,
    | 'ticketOffersOf' | 'jobOffersOf' | 'editedDocumentsOf' | 'pipelineOfTicket' | 'ticketDocuments' | 'ticketLineOf' | 'trackEpics' | 'trackCommandRefusalOf'
    | 'hookWaitsOf' | 'signOffWaitsOf' | 'hookOfRun' | 'pipelineVersions' | 'approvalWaitOf' | 'waiversOfTicket' | 'jobs' | 'hookRunStandingsOf'
    | 'movesByHandOf' | 'ticketIsAtApproveTheCode' | 'codeApprovalStandingOf' | 'codeApprovalOffersOf' | 'logRecordsSoFar'
    | 'ticketRecordReadingsAsWritten'
  >;
  logRecords:            readonly LogRecord[];
  /** What git tells of each track's branch, read outside the hold by the reader of the board state. */
  trackBranchFacts:      TrackBranchFactsByEpicKey;
  /** Today is this moment's local calendar date; the moment is only shown, never compared. */
  now:                   Date;
  /** The git of a ticket at Approve the code; without it its branch reads as unknown and no summary is served. */
  codeApprovalGitReads?: CodeApprovalGitReads;
  /** A bring-up's gates read from its job folder; without it none are served. */
  bringUpGatesOf?:       BringUpGatesOf;
}

/** The log's kinds of a move User makes by hand on a ticket, so the Board is asked for the moves only of a ticket the log holds one for. */
const MOVE_BY_HAND_RECORD_KINDS: ReadonlySet<LogRecord['kind']> = new Set(['hook-moved-past', 'hook-red-accepted', 'approval-moved-past']);

/** The refusal each of a track's four commands would meet now, for every track of the board; `null` where the command would proceed. */
function trackCommandRefusalsOf(board: BoardDocumentSource['board']): TrackCommandRefusals {
  return Object.fromEntries(board.trackEpics().map(({ frontmatter: { key } }) => [key, {
    'track-merge-to-main':      board.trackCommandRefusalOf(key, 'track-merge-to-main'),
    'track-bring-main-in':      board.trackCommandRefusalOf(key, 'track-bring-main-in'),
    'track-kind-set':           board.trackCommandRefusalOf(key, 'track-kind-set'),
    'track-kind-switch-cancel': board.trackCommandRefusalOf(key, 'track-kind-switch-cancel'),
  }]));
}

/** Where a spec or plan agent's question stands on its document's head now; `null` for any other decision. */
function placementAtHeadOf(board: BoardDocumentSource['board'], decision: Readonly<Decision>): LineRange | null {
  const [ticketId] = decision.ticketIds;
  if (decision.document === undefined || decision.anchor === undefined || ticketId === undefined) return null;
  return board.ticketDocuments().placementAtHeadOf(ticketId, decision.document, decision.anchor);
}

/** Where the ticket stands while it is written, with the live facts of the agent writing it; `null` for a ticket not being written. */
function draftOf(source: BoardDocumentSource, ticket: PageTicket): BoardTicketDraftDocument | null {
  const { state, board } = source;
  const progress = DraftProgressReading.draftProgressOf(state, board, ticket);
  if (progress === null) return null;
  const agent = state.jobs.find((job) => job.id === progress.agentJobId) ?? null;
  return BoardPageMappingUtil.draftOf(progress, agent);
}

/** The ticket's wait at its hook point with the hooks of the list it entered with; `null` at no hook point. */
function hookPointOf(source: BoardDocumentSource, hookWaits: readonly HookWait[], ticket: PageTicket): BoardTicketHookPointDocument | null {
  const { board } = source;
  const waitState = ticket.hookPoint;
  if (waitState === undefined) return null;
  const enteredVersion = board.pipelineVersions().find((version) => version.versionNumber === waitState.pipelineVersion) ?? null;
  const hooks = HookPointStateUtil.hooksAtHookPointOf(enteredVersion, waitState.hookPoint)
    .flatMap((hookId) => board.hookOfRun({ ticketIds: [ticket.id], hookId }) ?? []);
  return BoardJobMappingUtil.ticketHookPointOf(TicketHookPointViewUtil.hookPointViewOf({
    ticketId:   ticket.id,
    state:      waitState,
    hooks,
    wait:       hookWaits.find((wait) => wait.ticketId === ticket.id) ?? null,
    logRecords: source.logRecords,
    standings:  board.hookRunStandingsOf(ticket.id),
  }));
}

/**
 * The approval the ticket waits at for User's sign-offs: a hook done by User since its hook point was entered, any other since its last
 * change. At Approve the code the move by hand is offered by the stage `codeStage` names.
 */
function approvalOf(
  board: BoardDocumentSource['board'], signOffSinceByTicket: ReadonlyMap<string, string>, ticket: PageTicket, codeStage: CodeApprovalStage | null,
): BoardTicketApprovalDocument | null {
  const wait = board.approvalWaitOf(ticket.id);
  if (wait === null) return null;
  const movePastOffered = approvalMovePastIsOffered(wait.approvalRowId, codeStage);
  return BoardPageMappingUtil.ticketApprovalOf(wait, signOffSinceByTicket.get(ticket.id) ?? ticket.updated, movePastOffered);
}

function recordOf(reading: TicketRecordReading | undefined): TicketRecord | null {
  return reading?.verdict === 'read' ? reading.record : null;
}

function ticketReadingsOf(source: BoardDocumentSource): (ticket: PageTicket) => TicketReadings {
  const { state, board } = source;
  const hookWaits = board.hookWaitsOf();
  const signOffSinceByTicket = new Map(board.signOffWaitsOf().map((wait) => [wait.ticketId, wait.since]));
  const answeredQuestionsByTicket = answeredQuestionsByTicketOf(source.logRecords, board.jobs());
  const { boardFacts, progress } = state.page.payload;
  const boardFactsById = new Map(boardFacts.tickets.map((facts) => [facts.ticketId, facts]));
  const recordReadings = board.ticketRecordReadingsAsWritten();
  const ticketIdsMovedByHand = new Set(source.logRecords.flatMap((record) => (MOVE_BY_HAND_RECORD_KINDS.has(record.kind) && 'ticketId' in record ? [record.ticketId] : [])));
  return (ticket) => {
    const facts = boardFactsById.get(ticket.id);
    const ownRow = facts?.ownRowPosition === null || facts === undefined ? undefined : progress.tasks[facts.ownRowPosition];
    const reads = { gitReads: source.codeApprovalGitReads ?? null, bringUpGatesOf: source.bringUpGatesOf ?? null };
    const codeApproval = CodeApprovalAssembly.codeApprovalFactsOf(board, source.logRecords, ticket.id, ownRow, reads);
    return {
      facts:             BoardReadingMappingUtil.ticketFactsOf(ticket, facts, ownRow, board.ticketLineOf(ticket.id)),
      offers:            BoardReadingMappingUtil.ticketOffersOf(board.ticketOffersOf(ticket.id)),
      documents:         TicketDocumentsAssembly.documentsSummaryOf(ticket, board.editedDocumentsOf(ticket.id)),
      draft:             draftOf(source, ticket),
      hookPoint:         hookPointOf(source, hookWaits, ticket),
      approval:          approvalOf(board, signOffSinceByTicket, ticket, codeApproval?.standing.stage ?? null),
      waivers:           BoardPageMappingUtil.ticketWaiversOf(board.waiversOfTicket(ticket.id)),
      answeredQuestions: (answeredQuestionsByTicket.get(ticket.id) ?? []).map(BoardPageMappingUtil.answeredQuestionOf),
      codeApproval:      codeApproval === null ? null : CodeApprovalMappingUtil.codeApprovalOf(codeApproval),
      movesByHand:       ticketIdsMovedByHand.has(ticket.id) ? board.movesByHandOf(ticket.id).map(CodeApprovalMappingUtil.moveByHandOf) : [],
      recordedCommits:   TicketRecordedCommitMappingUtil.recordedCommitsOf(recordOf(recordReadings.get(ticket.id))),
    };
  };
}

function trackReadingsOf(source: BoardDocumentSource): TrackReadings {
  return { branchFacts: source.trackBranchFacts, commandRefusals: trackCommandRefusalsOf(source.board) };
}

function boardDocumentOf(source: BoardDocumentSource): ForgeBoardDocument {
  const { state, board } = source;
  const openDecisions = OpenDecisionsUtil.openDecisionsOf(state);
  const todayCalendarDate = todayCalendarDateOf(source.now);
  return {
    project:         state.project,
    hephaestus:      BoardPageMappingUtil.hephaestusOf(state.hephaestus),
    concurrency:     BoardPageMappingUtil.concurrencyOf(state.page.payload.concurrency),
    launchSlots:     BoardJobMappingUtil.launchSlotsOf(state.launchSlots),
    confinement:     state.confinement,
    usage:           BoardPageMappingUtil.usageOf(state.usage),
    page:            BoardPageMappingUtil.pageOf(state.page, ticketReadingsOf(source), trackReadingsOf(source)),
    mergeQueue:      BoardMergeQueueMappingUtil.mergeQueueOf(state.mergeQueue),
    jobs:            state.jobs.map((job) => BoardJobMappingUtil.jobOf(job, BoardReadingMappingUtil.jobOffersOf(board.jobOffersOf(job.id)), state.agent.agentName)),
    endedJobs:       state.endedJobs.map(BoardJobMappingUtil.endedJobOf),
    decisions:       state.decisions.map((decision) => BoardConversationMappingUtil.decisionOf(decision, placementAtHeadOf(board, decision))),
    incidents:       state.incidents.map(BoardConversationMappingUtil.incidentOf),
    questionHistory: state.questionHistory.map(BoardConversationMappingUtil.questionHistoryEntryOf),
    ticketForecasts: state.ticketForecasts.map(BoardJobMappingUtil.ticketForecastOf),
    pipelineRecord:  PipelineRecordMappingUtil.boardPipelineRecordOf(state.pipelineRecord, state.gateStatistics, state.prepareStepStatistics),
    boardSettings:   BoardPipelineMappingUtil.boardSettingsOf(state.boardSettings),
    pipelineSetup:   BoardPipelineMappingUtil.pipelineSetupOf(state.pipelineSetup, state.agent.setupTools),
    profileRuns:     state.profileRuns.map(BoardPipelineMappingUtil.profileRunOf),
    stepRunTimes:    state.stepRunTimes.map(BoardPipelineMappingUtil.stepRunTimeOf),
    pictureLimits:   BoardConversationMappingUtil.pictureLimitsOf(state.pictureLimits),
    agent:           BoardAgentMappingUtil.agentOf(state.agent),
    limits:          BoardPageMappingUtil.limitsOf(state.page.payload.limits),
    notices:         BoardReadingMappingUtil.noticesOf(state.notices),
    warnings:        BoardReadingMappingUtil.warningsOf(state.notices, NoticeWordingUtil.headerWarningFactsOf(state.hephaestus)),
    attention:       attentionEntriesOf(DraftProgressReading.attentionBoardOf(state, board)).map(BoardReadingMappingUtil.attentionEntryOf),
    today:           BoardReadingMappingUtil.todayOf(
      todayCalendarDate,
      todayFiguresOf(state, todayCalendarDate),
    ),
    openDecisionIds:      openDecisions.map(({ decision }) => decision.id),
    escalatedDecisionIds: openDecisions.filter(({ escalated }) => escalated).map(({ decision }) => decision.id),
  };
}

export const BoardDocumentAssembly = Object.freeze({ boardDocumentOf });
