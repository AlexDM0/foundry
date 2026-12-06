/**
 * The finished readings of the board mapped into the contract's board document, so a view reads values and recomputes no rule of forge's:
 * what waits on User and what each entry opens, the worded notices and warnings, today's figures, each ticket's facts and offers, each
 * job's stop holds and offers, and the bounds and defaults forge's rules apply. Each reading is forge's own; this file only names fields.
 */
import type { BoardLimitsDocument } from 'forge-contracts/BoardLimitsDocument';
import type {
  BoardAttentionEntryDocument,
  BoardJobOffersDocument,
  BoardJobStopHoldsDocument,
  BoardNoticeDocument,
  BoardTicketFactsDocument,
  BoardTicketOffersDocument,
  BoardTodayDocument
} from 'forge-contracts/BoardReadingDocuments';
import type { PipelineAgentRole as ServedAgentRole } from 'forge-contracts/BoardVocabulary';

import type { PipelineAgentRole }                                                                              from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { Task }                                                                                           from '../../../domain/tracker-model/@types/Task.ts';
import type { TicketLine }                                                                                     from '../../../domain/tracker-model/@types/Track.ts';
import type { JobOffers, TicketOffers }                                                                        from '../../../domain/tracker-model/MoveOffers.ts';
import { CONCURRENCY_LIMIT_CEILING_AGENTS, DEFAULT_CONCURRENCY_LIMIT_AGENTS, LOWEST_CONCURRENCY_LIMIT_AGENTS } from '../../../domain/tracker-model/constants/ConcurrencyLimits.ts';
import { jobStopHoldOf }                                                                                       from '../../../domain/tracker-model/constants/JobStopHolds.ts';
import { DEFAULT_APPROVALS, DEFAULT_TICKET_WRITING_ROUTE, RE_REVIEW_THRESHOLD_STEP_LINES }                     from '../../../domain/tracker-model/constants/PipelineDefaults.ts';
import { FIRST_REPEAT_REVIEW_ROUND }                                                                           from '../../../domain/tracker-model/constants/ReviewRounds.ts';
import { TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP, TICKET_STATUSES_THAT_CLOSE_A_TICKET }                         from '../../../domain/tracker-model/constants/Statuses.ts';
import { DEFAULT_TICKET_PRIORITY }                                                                             from '../../../domain/tracker-model/constants/TicketFields.ts';
import { TicketDefaultsUtil }                                                                                  from '../../../domain/tracker-model/utils/TicketDefaultsUtil.ts';
import { TicketDependencyUtil }                                                                                from '../../../domain/tracker-model/utils/TicketDependencyUtil.ts';
import type { PageTicket, PageTicketFacts }                                                                    from '../../../shared/@types/PagePayload.ts';
import { DISPATCH_PROTOCOL }                                                                                   from '../../../shared/constants/DispatchProtocol.ts';
import { DEFAULT_AGENT_PAIR_OF_ROLE, WORKER_EFFORT, WORKER_MODEL }                                             from '../../../shared/constants/HephaestusLimits.ts';
import type { AttentionEntry }                                                                                 from '../../../shared/monitor/AttentionEntries.ts';
import type { TodayFigures }                                                                                   from '../../../shared/monitor/TodayFigures.ts';
import { type HeaderWarningFacts, NoticeWordingUtil }                                                          from '../../../shared/monitor/utils/NoticeWordingUtil.ts';
import { RefusalDocumentUtil }                                                                                 from '../../utils/RefusalDocumentUtil.ts';
import { UnreadableFileProblemWordingUtil }                                                                    from '../../utils/UnreadableFileProblemWordingUtil.ts';

/** The limits forge's rules apply, beside the page's figures in `limits`. */
export type BoardRuleLimitsDocument = Pick<BoardLimitsDocument,
  | 'concurrency'
  | 'workerModel'
  | 'workerEffort'
  | 'reworkRoundThresholdLines'
  | 'defaultTicketPriority'
  | 'firstRepeatReviewRound'
  | 'defaultInstructionsOfRole'
  | 'reReviewThresholdStepLines'
  | 'defaultAgentPairOfRole'
  | 'defaultDocumentsOfRole'
  | 'fixedDocumentsOfRole'
  | 'defaultApprovals'
  | 'defaultTicketWritingRoute'>;

const REPEAT_REVIEW_DISPLAY_STATE = 're-review';

function attentionEntryOf(entry: AttentionEntry): BoardAttentionEntryDocument {
  return {
    key:                     entry.key,
    kind:                    entry.kind,
    idText:                  entry.idText,
    ticketIds:               [...entry.ticketIds],
    subject:                 entry.subject,
    jobId:                   entry.jobId,
    askedBy:                 entry.askedBy,
    decisionKind:            entry.decisionKind,
    escalatedFromIncidentId: entry.escalatedFromIncidentId,
    metaText:                entry.metaText,
    stamp:                   entry.stamp,
    stampWord:               entry.stampWord,
    actionLabel:             entry.actionLabel,
    target:                  { subject: entry.target.subject, id: entry.target.id },
  };
}

/** Each notice that names a kind, its kind no fact of its own, with forge's sentence, and an incident default's cause worded too. */
function noticesOf(notices: readonly unknown[]): BoardNoticeDocument[] {
  return NoticeWordingUtil.noticeFactsIn(notices).map((notice) => {
    const causeSentence = NoticeWordingUtil.causeSentenceOf(notice);
    return {
      kind:     notice.kind,
      facts:    RefusalDocumentUtil.jsonFieldsOf(notice, 'kind'),
      sentence: NoticeWordingUtil.noticeSentenceOf(notice),
      ...(causeSentence === null ? {} : { causeSentence }),
    };
  });
}

/** The header's warnings as the monitor serves them, with the facts each sentence names. */
function warningsOf(notices: readonly unknown[], header: HeaderWarningFacts): BoardNoticeDocument[] {
  return NoticeWordingUtil.wordedWarningsOf(NoticeWordingUtil.noticeFactsIn(notices), header)
    .map((warning) => ({
      kind:     warning.kind,
      facts:    warning.problem === undefined ? { ...warning.facts } : { ...warning.facts, reason: UnreadableFileProblemWordingUtil.sentenceOfCarried(warning.problem) },
      sentence: warning.text,
    }));
}

function todayOf(calendarDate: string, figures: TodayFigures): BoardTodayDocument {
  return { calendarDate, deliveredTickets: figures.deliveredTickets, tokens: figures.tokens };
}

/**
 * What a view would derive from the ticket's status, priority, line and own row: the status classes the Board's rules single out, and the
 * round of a repeat review, which the views read as the first repeat round while the row counts none.
 */
function ticketFactsOf(ticket: PageTicket, boardFacts: PageTicketFacts | undefined, ownRow: Readonly<Task> | undefined, line: TicketLine): BoardTicketFactsDocument {
  const { status } = ticket;
  const isRepeatReview = boardFacts?.displayState === REPEAT_REVIEW_DISPLAY_STATE;
  const standing = { status, line };
  // A track ticket settles every other line as it settles the main line; a main-line ticket settles every line alike.
  const anotherLine: TicketLine = line.kind === 'main-line' ? line : { kind: 'main-line' };
  return {
    resolvedPriority:                TicketDefaultsUtil.ticketPriorityOf(ticket),
    settlesADependency:              TicketDependencyUtil.dependencySettlesFor(standing, line),
    settlesADependencyOnAnotherLine: TicketDependencyUtil.dependencySettlesFor(standing, anotherLine),
    isClosed:                        TICKET_STATUSES_THAT_CLOSE_A_TICKET.includes(status),
    noAgentHasPickedItUp:            TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP.includes(status),
    reviewRound:                     ownRow?.reviewRound ?? (isRepeatReview ? FIRST_REPEAT_REVIEW_ROUND : null),
    isRepeatReview,
  };
}

function ticketOffersOf(offers: TicketOffers): BoardTicketOffersDocument {
  return { kinds: [...offers.kinds], priorityChoices: [...offers.priorityChoices] };
}

function jobOffersOf(offers: JobOffers): BoardJobOffersDocument {
  return { stopModes: [...offers.stopModes], takesFresh: offers.takesFresh, takesMessage: offers.takesMessage };
}

function jobStopHoldsOf(jobId: string): BoardJobStopHoldsDocument {
  return { stop: jobStopHoldOf('stop', jobId), windDown: jobStopHoldOf('wind-down', jobId) };
}

/**
 * The instruction lists and reading rules of the retired pipeline file, which the contract's limits still carry: no version holds them and
 * forge reads none of them, so they are served as the figures they always were.
 */
function defaultInstructionsOfRoleOf(): BoardLimitsDocument['defaultInstructionsOfRole'] {
  const constitutionAnd = (...roles: readonly ServedAgentRole[]): Array<BoardLimitsDocument['defaultInstructionsOfRole'][ServedAgentRole][number]> => [
    { kind: 'constitution' }, ...roles.map((role) => ({ kind: 'default-brief' as const, role })),
  ];
  return {
    productOwner:       [{ kind: 'default-brief', role: 'productOwner' }],
    specAgent:          constitutionAnd('specAgent'),
    planAgent:          constitutionAnd('planAgent'),
    builder:            constitutionAnd('builder'),
    reviewer:           constitutionAnd('reviewer'),
    reReviewer:         constitutionAnd('reviewer', 'reReviewer'),
    conflictReReviewer: constitutionAnd('reviewer', 'conflictReReviewer'),
    pipelineAgent:      constitutionAnd('pipelineAgent'),
    assistant:          [{ kind: 'default-brief', role: 'assistant' }],
  };
}

function defaultAgentPairOfRoleOf(): BoardLimitsDocument['defaultAgentPairOfRole'] {
  const pairOf = (role: PipelineAgentRole) => ({ model: DEFAULT_AGENT_PAIR_OF_ROLE[role].model, effort: DEFAULT_AGENT_PAIR_OF_ROLE[role].effort });
  return {
    productOwner:       pairOf('productOwner'),
    specAgent:          pairOf('specAgent'),
    planAgent:          pairOf('planAgent'),
    builder:            pairOf('builder'),
    reviewer:           pairOf('reviewer'),
    reReviewer:         pairOf('reReviewer'),
    conflictReReviewer: pairOf('conflictReReviewer'),
    pipelineAgent:      pairOf('pipelineAgent'),
    assistant:          pairOf('assistant'),
  };
}

function defaultDocumentsOfRoleOf(): BoardLimitsDocument['defaultDocumentsOfRole'] {
  return { builder: { spec: 'always', plan: 'always' }, reviewer: { spec: 'always', plan: 'always' } };
}

function fixedDocumentsOfRoleOf(): BoardLimitsDocument['fixedDocumentsOfRole'] {
  return { builder: [], reviewer: ['spec'] };
}

function defaultApprovalsOf(): BoardLimitsDocument['defaultApprovals'] {
  return {
    tickets: DEFAULT_APPROVALS.tickets,
    merge:   DEFAULT_APPROVALS.merge,
    spec:    DEFAULT_APPROVALS.spec,
    plan:    DEFAULT_APPROVALS.plan,
  };
}

function ruleLimitsOf(): BoardRuleLimitsDocument {
  return {
    concurrency: {
      lowest:  LOWEST_CONCURRENCY_LIMIT_AGENTS,
      ceiling: CONCURRENCY_LIMIT_CEILING_AGENTS,
      default: DEFAULT_CONCURRENCY_LIMIT_AGENTS,
    },
    workerModel:                WORKER_MODEL,
    workerEffort:               WORKER_EFFORT,
    reworkRoundThresholdLines:  DISPATCH_PROTOCOL.REWORK_ROUND_THRESHOLD_LINES,
    defaultTicketPriority:      DEFAULT_TICKET_PRIORITY,
    firstRepeatReviewRound:     FIRST_REPEAT_REVIEW_ROUND,
    defaultInstructionsOfRole:  defaultInstructionsOfRoleOf(),
    reReviewThresholdStepLines: RE_REVIEW_THRESHOLD_STEP_LINES,
    defaultAgentPairOfRole:     defaultAgentPairOfRoleOf(),
    defaultDocumentsOfRole:     defaultDocumentsOfRoleOf(),
    fixedDocumentsOfRole:       fixedDocumentsOfRoleOf(),
    defaultApprovals:           defaultApprovalsOf(),
    defaultTicketWritingRoute:  DEFAULT_TICKET_WRITING_ROUTE,
  };
}

export const BoardReadingMappingUtil = Object.freeze({
  attentionEntryOf,
  noticesOf,
  warningsOf,
  todayOf,
  ticketFactsOf,
  ticketOffersOf,
  jobOffersOf,
  jobStopHoldsOf,
  ruleLimitsOf,
});
