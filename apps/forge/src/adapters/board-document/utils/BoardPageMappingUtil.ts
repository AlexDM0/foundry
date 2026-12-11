/**
 * The board's page and the forge-wide figures beside it mapped into the contract's board document: the tickets, the task rows, the worded
 * log, the epics with their tracks, the drafts and the Board's facts of each row and ticket, then the limits, the concurrency, Hephaestus,
 * the usage windows and the notices. Every field is named, so a field the model gains reaches no reader until it is mapped here.
 */
import type { BoardTicketHookPointDocument } from 'forge-contracts/BoardJobDocuments';
import type { BoardLimitsDocument }          from 'forge-contracts/BoardLimitsDocument';
import type {
  BoardAnsweredQuestionDocument,
  BoardDraftQuestionDocument,
  BoardDraftSummaryDocument,
  BoardEpicRollupDocument,
  BoardLogEntryDocument,
  BoardPageDocument,
  BoardPageTicketFactsDocument,
  BoardProgressDocument,
  BoardReadyTicketDocument,
  BoardRowFactsDocument,
  BoardTaskDocument,
  BoardTicketApprovalDocument,
  BoardTicketCodeApprovalDocument,
  BoardTicketDocument,
  BoardTicketDocumentsSummaryDocument,
  BoardTicketDraftDocument,
  BoardTicketMoveByHandDocument,
  BoardTicketRecordedCommitDocument,
  BoardTicketWaiverDocument,
  BoardTrackDocument,
  BoardTrackOfferDocument
} from 'forge-contracts/BoardPageDocuments';
import type { BoardTicketFactsDocument, BoardTicketOffersDocument }                   from 'forge-contracts/BoardReadingDocuments';
import type { BoardConcurrencyDocument, BoardHephaestusDocument, BoardUsageDocument } from 'forge-contracts/ForgeBoardDocument';

import type { DraftQuestion, DraftSummary }  from '../../../domain/tracker-model/@types/Draft.ts';
import type { DraftProgress }                from '../../../domain/tracker-model/@types/DraftProgress.ts';
import type { EpicRollup }                   from '../../../domain/tracker-model/@types/Epic.ts';
import type { Task }                         from '../../../domain/tracker-model/@types/Task.ts';
import type { ReadyTicket }                  from '../../../domain/tracker-model/@types/Ticket.ts';
import type { TrackCommandKind, TrackFacts } from '../../../domain/tracker-model/@types/Track.ts';
import type { AnsweredQuestion }             from '../../../domain/tracker-model/AnsweredQuestions.ts';
import type { ApprovalWait }                 from '../../../domain/tracker-model/ApprovalSignOffs.ts';
import { TicketLineUtil }                    from '../../../domain/tracker-model/utils/TicketLineUtil.ts';
import type {
  PageBoardFacts,
  PageConcurrency,
  PageLimits,
  PagePayload,
  PageRowFacts,
  PageTicket,
  PageTicketFacts
} from '../../../shared/@types/PagePayload.ts';
import type { IdentifiedLogEntry } from '../../../shared/@types/WordedLogEntry.ts';
import { branchNamesOf }           from '../../../shared/BranchNames.ts';
import { OperationRefusal }        from '../../../shared/OperationRefusal.ts';
import { NoticeWordingUtil }       from '../../../shared/monitor/utils/NoticeWordingUtil.ts';
import type {
  HephaestusFacts,
  JobWithLiveFacts,
  TrackBranchFactsByEpicKey,
  TrackCommandRefusals,
  UsageFacts
} from '../../@types/BoardStateParts.ts';
import { OperationRefusalWordingUtil } from '../../utils/OperationRefusalWordingUtil.ts';
import { BoardReadingMappingUtil }     from './BoardReadingMappingUtil.ts';

/**
 * What forge reads of one ticket beyond its file: its facts, the commands it accepts now, where its documents stand, if it has any, where
 * it stands while it is written, waits at a hook point, at an approval or at Approve the code, the waivers its record keeps, the questions
 * answered on it, the moves User made by hand on it and the commits its record holds.
 */
export interface TicketReadings {
  readonly facts:             BoardTicketFactsDocument;
  readonly offers:            BoardTicketOffersDocument;
  readonly documents:         BoardTicketDocumentsSummaryDocument | null;
  readonly draft:             BoardTicketDraftDocument | null;
  readonly hookPoint:         BoardTicketHookPointDocument | null;
  readonly approval:          BoardTicketApprovalDocument | null;
  readonly waivers:           readonly BoardTicketWaiverDocument[];
  readonly answeredQuestions: readonly BoardAnsweredQuestionDocument[];
  readonly codeApproval:      BoardTicketCodeApprovalDocument | null;
  readonly movesByHand:       readonly BoardTicketMoveByHandDocument[];
  readonly recordedCommits:   readonly BoardTicketRecordedCommitDocument[];
}

/** The approval a ticket waits at with each file it asks for; how long it waited is only ever shown. */
function ticketApprovalOf(wait: Readonly<ApprovalWait>, waitingSince: string, movePastOffered: boolean): BoardTicketApprovalDocument {
  return {
    approvalRowId: wait.approvalRowId,
    waitingSince,
    movePastOffered,
    files:         wait.files.map((file) => ({
      subject:        file.subject.kind === 'code' ? { kind: 'code' } : { kind: 'artifact', fileName: file.subject.fileName },
      currentVersion: file.currentVersion,
      signedVersion:  file.signedVersion,
      standing:       file.standing,
    })),
  };
}

/** The record's waivers by Acceptance item, in the order it holds them. */
function ticketWaiversOf(waivers: ReadonlyMap<number, string>): BoardTicketWaiverDocument[] {
  return [...waivers].map(([acceptanceItem, reason]) => ({ acceptanceItem, reason }));
}

function answeredQuestionOf(answered: Readonly<AnsweredQuestion>): BoardAnsweredQuestionDocument {
  return {
    askedIn:        answered.askedIn,
    question:       answered.question,
    answer:         answered.answer,
    askedByJobKind: answered.askedByJobKind,
    answeredAt:     answered.answeredAt,
  };
}

/** A draft's progress with its live agent's job, which the board names by its id; `agent` is `null` while the job is not on the board. */
function draftOf(progress: Readonly<DraftProgress>, agent: Readonly<JobWithLiveFacts> | null): BoardTicketDraftDocument {
  return {
    stage:       progress.stage,
    waitsOnUser: progress.waitsOnUser,
    agent:       agent === null ? null : {
      jobId: agent.id, role: agent.role ?? '', tokens: agent.live.tokens, since: agent.launchedAt
    },
    waitingSince: progress.waitingSince,
  };
}

/** The four commands of a track, in the order a track's offers list them. */
const TRACK_COMMAND_KINDS = ['track-merge-to-main', 'track-bring-main-in', 'track-kind-set', 'track-kind-switch-cancel'] as const satisfies readonly TrackCommandKind[];

/** What git and the Board's refusals tell of the board's tracks, which the epics' roll-ups do not hold. */
export interface TrackReadings {
  readonly branchFacts:     TrackBranchFactsByEpicKey;
  readonly commandRefusals: TrackCommandRefusals;
}

function ticketOf(ticket: PageTicket, readings: TicketReadings, trackEpicKeys: ReadonlySet<string>): BoardTicketDocument {
  const line = TicketLineUtil.lineOfTicket(ticket, trackEpicKeys);
  const { trackProposal } = ticket;
  return {
    id:     ticket.id,
    title:  ticket.title,
    type:   ticket.type,
    status: ticket.status,
    ...(ticket.priority === undefined ? {} : { priority: ticket.priority }),
    ...(ticket.size === undefined ? {} : { size: ticket.size }),
    ...(ticket.hold === undefined ? {} : { hold: ticket.hold }),
    ...(ticket.epics === undefined ? {} : { epics: [...ticket.epics] }),
    ...(line.kind === 'track' ? { track: line.epicKey } : {}),
    ...(ticket.trackMerge === undefined ? {} : { trackMerge: ticket.trackMerge }),
    ...(trackProposal === undefined ? {} : {
      trackProposal: {
        epicKey: trackProposal.epicKey,
        title:   trackProposal.title,
        kind:    trackProposal.kind,
        ...(trackProposal.reason === undefined ? {} : { reason: trackProposal.reason }),
      },
    }),
    ...(ticket.dependsOn === undefined ? {} : { dependsOn: [...ticket.dependsOn] }),
    ...(ticket.branch === undefined ? {} : { branch: ticket.branch }),
    ...(ticket.reason === undefined ? {} : { reason: ticket.reason }),
    ...(ticket.network === undefined ? {} : { network: [...ticket.network] }),
    ...(ticket.introducedBy === undefined ? {} : { introducedBy: ticket.introducedBy }),
    ...(ticket.foundInReview === undefined ? {} : { foundInReview: ticket.foundInReview }),
    ...(ticket.filedByJob === undefined ? {} : { filedByJob: ticket.filedByJob }),
    task:              ticket.task,
    filed:             ticket.filed,
    updated:           ticket.updated,
    started:           ticket.started,
    finished:          ticket.finished,
    delivered:         ticket.delivered,
    abandonedAt:       ticket.abandonedAt,
    bodyMarkdown:      ticket.bodyMarkdown,
    sections:          ticket.sections.map((section) => ({ heading: section.heading, markdown: section.markdown })),
    acceptanceItems:   ticket.acceptanceItems.map((item) => ({ label: item.label, text: item.text, waived: item.waived })),
    facts:             readings.facts,
    offers:            readings.offers,
    ...(readings.documents === null ? {} : { documents: readings.documents }),
    ...(readings.draft === null ? {} : { draft: readings.draft }),
    ...(readings.hookPoint === null ? {} : { hookPoint: readings.hookPoint }),
    ...(readings.approval === null ? {} : { approval: readings.approval }),
    waivers:           [...readings.waivers],
    answeredQuestions: [...readings.answeredQuestions],
    ...(readings.codeApproval === null ? {} : { codeApproval: readings.codeApproval }),
    movesByHand:       [...readings.movesByHand],
    recordedCommits:   [...readings.recordedCommits],
  };
}

function taskOf(task: Readonly<Task>): BoardTaskDocument {
  return {
    id:     task.id,
    name:   task.name,
    status: task.status,
    start:  task.start,
    end:    task.end,
    owner:  task.owner,
    note:   task.note,
    ticket: task.ticket,
    tokens: task.tokens,
    ...(task.reviewed === undefined ? {} : { reviewed: task.reviewed }),
    ...(task.reviewRound === undefined ? {} : { reviewRound: task.reviewRound }),
    ...(task.history === undefined ? {} : { history: task.history.map((phase) => ({ status: phase.status, at: phase.at })) }),
    ...(task.reviewOf === undefined ? {} : { reviewOf: task.reviewOf }),
    ...(task.reviewBarRound === undefined ? {} : { reviewBarRound: task.reviewBarRound }),
  };
}

function logEntryOf(entry: IdentifiedLogEntry): BoardLogEntryDocument {
  return {
    at:   entry.at,
    text: entry.text,
    ...(entry.taskIds === undefined ? {} : { taskIds: [...entry.taskIds] }),
    ...(entry.ticketIds === undefined ? {} : { ticketIds: [...entry.ticketIds] }),
  };
}

function progressOf(progress: PagePayload['progress']): BoardProgressDocument {
  return {
    startedAt: progress.startedAt,
    view:      progress.view.kind === 'auto' ? { kind: 'auto' } : {
      kind: progress.view.kind, from: progress.view.from, to: progress.view.to, tickMinutes: progress.view.tickMinutes
    },
    // An absent setting is a board the user never started, which reads as paused.
    hephaestusState: progress.hephaestusState ?? 'paused',
    tasks:           progress.tasks.map(taskOf),
    log:             progress.log.map(logEntryOf),
  };
}

function rowFactsOf(row: PageRowFacts): BoardRowFactsDocument {
  return {
    displayState:                   row.displayState,
    deliveredRowCountsAsReviewed:   row.deliveredRowCountsAsReviewed,
    ownRowPositionOfReviewedTicket: row.ownRowPositionOfReviewedTicket,
  };
}

function ticketFactsOf(facts: PageTicketFacts): BoardPageTicketFactsDocument {
  return {
    ticketId:           facts.ticketId,
    ownRowPosition:     facts.ownRowPosition,
    reviewBarPositions: [...facts.reviewBarPositions],
    displayState:       facts.displayState,
    waitingOnTicketIds: [...facts.waitingOnTicketIds],
  };
}

/** A command whose refusal the reading lacks is not offered, since nothing says it would proceed. */
function trackOfferOf(kind: TrackCommandKind, refusals: TrackCommandRefusals[string] | undefined): BoardTrackOfferDocument {
  const refusal = refusals === undefined ? undefined : refusals[kind];
  if (refusal === undefined) return { kind, offered: false };
  if (refusal === null) return { kind, offered: true };
  const text = OperationRefusalWordingUtil.apiMessageOf(new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: refusal }));
  return { kind, offered: false, refusal: { reason: refusal.reason, text } };
}

function trackOf(track: TrackFacts, readings: TrackReadings): BoardTrackDocument {
  const { epicKey } = track;
  // A reading that lost git's facts of a track still names its branch, without a namespace, and counts nothing.
  const branchFacts = Object.hasOwn(readings.branchFacts, epicKey) ? readings.branchFacts[epicKey] : undefined;
  const refusals    = Object.hasOwn(readings.commandRefusals, epicKey) ? readings.commandRefusals[epicKey] : undefined;
  return {
    kind:                     track.kind,
    branch:                   branchFacts?.branch ?? branchNamesOf(null).trackBranchOf(epicKey),
    pendingKindSwitch:        track.pendingKindSwitch === null ? null : { kind: track.pendingKindSwitch.kind, afterTicketId: track.pendingKindSwitch.afterTicketId },
    state:                    track.state,
    mergeTicketId:            track.mergeTicketId,
    bringMainInTicketId:      track.bringMainInTicketId,
    unsettledTicketIds:       [...track.unsettledTicketIds],
    aheadOfMain:              branchFacts?.aheadOfMain ?? null,
    behindMain:               branchFacts?.behindMain ?? null,
    mainLastInAt:             track.mainLastInAt,
    ticketGateSets:           track.ticketGateSets.map((entry) => ({ ticketId: entry.ticketId, gateSet: entry.gateSet })),
    dependenciesNotBroughtIn: track.dependenciesNotBroughtIn.map((pair) => ({ ticketId: pair.ticketId, dependencyTicketId: pair.dependencyTicketId })),
    offers:                   TRACK_COMMAND_KINDS.map((kind) => trackOfferOf(kind, refusals)),
  };
}

function epicRollupOf(epic: EpicRollup, readings: TrackReadings): BoardEpicRollupDocument {
  const counts = epic.ticketCountByStatus;
  return {
    key:                 epic.key,
    title:               epic.title,
    slot:                epic.slot,
    ticketIds:           [...epic.ticketIds],
    ticketCountByStatus: {
      'draft':            counts.draft,
      'ready-for-review': counts['ready-for-review'],
      'committed':        counts.committed,
      'in-progress':      counts['in-progress'],
      'in-review':        counts['in-review'],
      'reviewed':         counts.reviewed,
      'delivered':        counts.delivered,
      'abandoned':        counts.abandoned,
    },
    tokens:         epic.tokens,
    span:           epic.span === null ? null : { start: epic.span.start, end: epic.span.end },
    track:          epic.track === null ? null : trackOf(epic.track, readings),
    mergedToMainAt: epic.mergedToMainAt,
  };
}

function readyTicketOf(ready: ReadyTicket): BoardReadyTicketDocument {
  return { id: ready.id, ...(ready.held === undefined ? {} : { held: ready.held }) };
}

function draftQuestionOf(question: Readonly<DraftQuestion>): BoardDraftQuestionDocument {
  const { answer } = question;
  return {
    id:          question.id,
    question:    question.question,
    context:     question.context,
    options:     question.options.map((option) => ({ letter: option.letter, text: option.text })),
    multiple:    question.multiple,
    recommended: [...question.recommended],
    answer:      answer === null ? null : 'text' in answer
      ? { text: answer.text, answeredAt: answer.answeredAt }
      : { letters: [...answer.letters], answeredAt: answer.answeredAt },
    followUps: question.followUps.map(draftQuestionOf),
  };
}

function draftSummaryOf(draft: DraftSummary): BoardDraftSummaryDocument {
  return {
    id:                draft.id,
    title:             draft.title,
    claimOwner:        draft.claimOwner,
    openedAt:          draft.openedAt,
    state:             draft.state,
    openQuestionCount: draft.openQuestionCount,
    questions:         draft.questions.map(draftQuestionOf),
  };
}

function boardFactsOf(facts: PageBoardFacts, trackReadings: TrackReadings): BoardPageDocument['payload']['boardFacts'] {
  return {
    rows:         facts.rows.map(rowFactsOf),
    tickets:      facts.tickets.map(ticketFactsOf),
    epics:        facts.epics.map((epic) => epicRollupOf(epic, trackReadings)),
    readyTickets: facts.readyTickets.map(readyTicketOf),
    drafts:       (facts.drafts ?? []).map(draftSummaryOf),
  };
}

function pageOf(
  page: { payload: PagePayload; tickets: readonly PageTicket[] },
  readingsOf: (ticket: PageTicket) => TicketReadings,
  trackReadings: TrackReadings,
): BoardPageDocument {
  const { payload } = page;
  const trackEpicKeys = new Set(payload.boardFacts.epics.flatMap((epic) => (epic.track === null ? [] : [epic.key])));
  return {
    payload: {
      progress:         progressOf(payload.progress),
      epicDescriptions: payload.epicDescriptions.map((description) => ({ key: description.key, descriptionMarkdown: description.descriptionMarkdown })),
      draftRequests:    (payload.draftRequests ?? []).map((draftRequest) => ({ id: draftRequest.id, request: draftRequest.request })),
      boardFacts:       boardFactsOf(payload.boardFacts, trackReadings),
    },
    tickets: page.tickets.map((ticket) => ticketOf(ticket, readingsOf(ticket), trackEpicKeys)),
  };
}

function limitsOf(limits: PageLimits): BoardLimitsDocument {
  return {
    tickStepLadderMinutes:      [...limits.tickStepLadderMinutes],
    maximumTicksPerAxis:        limits.maximumTicksPerAxis,
    axisMinimumSpanMinutes:     limits.axisMinimumSpanMinutes,
    axisPaddingMinutes:         limits.axisPaddingMinutes,
    minimumBarWidthPercent:     limits.minimumBarWidthPercent,
    hoursAxisLabelLimitMinutes: limits.hoursAxisLabelLimitMinutes,
    weekAxisLabelLimitMinutes:  limits.weekAxisLabelLimitMinutes,
    hourMinutes:                limits.hourMinutes,
    dayMinutes:                 limits.dayMinutes,
    tickCountSafetyBound:       limits.tickCountSafetyBound,
    dateAndClockLength:         limits.dateAndClockLength,
    calendarDateLength:         limits.calendarDateLength,
    monthAndDaySliceStart:      limits.monthAndDaySliceStart,
    clockSliceStart:            limits.clockSliceStart,
    clockSliceEnd:              limits.clockSliceEnd,
    ...BoardReadingMappingUtil.ruleLimitsOf(),
  };
}

function concurrencyOf(concurrency: PageConcurrency): BoardConcurrencyDocument {
  return { limit: concurrency.limit, agentsInFlight: concurrency.agentsInFlight };
}

function hephaestusOf(hephaestus: HephaestusFacts): BoardHephaestusDocument {
  return {
    state:          hephaestus.state,
    paused:         hephaestus.paused,
    codeVersion:    hephaestus.codeVersion,
    restartWarning: NoticeWordingUtil.restartWarningIn(hephaestus.restartWarning),
  };
}

function usageOf(usage: UsageFacts): BoardUsageDocument {
  return {
    resetsAt: usage.resetsAt,
    window:   usage.window,
    windows:  usage.windows.map((usageWindow) => ({
      window: usageWindow.window, lengthHours: usageWindow.lengthHours, utilization: usageWindow.utilization, resetsAt: usageWindow.resetsAt
    })),
  };
}

export const BoardPageMappingUtil = Object.freeze({
  pageOf,
  draftOf,
  ticketApprovalOf,
  ticketWaiversOf,
  answeredQuestionOf,
  limitsOf,
  concurrencyOf,
  hephaestusOf,
  usageOf,
});
