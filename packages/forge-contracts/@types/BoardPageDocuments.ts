/**
 * The board document's `page`: every ticket with its frontmatter and its body, the task rows, the worded log, the epics, the open filing
 * drafts, and the Board's facts of each row and ticket, so a view draws the tickets, the chart and the epics without a rule of its own.
 */
import type {
  BoardTicketGateSetDocument,
  BoardTrackCommandKindDocument,
  BoardTrackKindDocument,
  BoardTrackMergeKindDocument,
  BoardTrackStateDocument,
  DisplayState,
  DocumentStanding,
  DraftStage,
  DraftState,
  DraftWait,
  TaskStatus,
  TicketPriority,
  TicketSize,
  TicketStatus,
  TicketType
} from '../constants/BoardVocabulary.ts';
import type { BoardTicketHookPointDocument }                        from './BoardJobDocuments.ts';
import type { BoardTicketFactsDocument, BoardTicketOffersDocument } from './BoardReadingDocuments.ts';


/** A `##` section of a ticket body as source text, which a view shows escaped, never as HTML. */
export interface BoardTicketSectionDocument {
  readonly heading:  string;
  readonly markdown: string;
}

/** A numbered Acceptance item as text; `waived` when the Acceptance marks it `Waived:`. */
export interface BoardAcceptanceItemDocument {
  readonly label:  string;
  readonly text:   string;
  readonly waived: boolean;
}

/** Where one ticket document stands; `null` numbers while it has no version, or no approval. */
export interface TicketDocumentSummaryDocument {
  readonly standing:       DocumentStanding;
  readonly headNumber:     number | null;
  readonly approvedNumber: number | null;
}

/** The documents of a ticket in the spec-then-plan route; `buildHeld` while they keep a committed ticket from its build. */
export interface BoardTicketDocumentsSummaryDocument {
  readonly spec:      TicketDocumentSummaryDocument;
  readonly plan:      TicketDocumentSummaryDocument;
  readonly buildHeld: boolean;
}

/** The live spec or plan agent writing a draft's stage. */
export interface BoardDraftAgentDocument {
  readonly jobId:  string;
  /** `spec-agent` or `plan-agent`. */
  readonly role:   string;
  /** The tokens its session spent so far. */
  readonly tokens: number;
  /** The stamp of the job's newest launch, only ever shown; `null` while launching or when the log lost it. */
  readonly since:  string | null;
}

/**
 * Where a ticket being written stands, from forge 4.4: its stage, what of it waits on the user, the agent writing it, and when that wait
 * began, which orders the drafts a view walks and is only ever shown.
 */
export interface BoardTicketDraftDocument {
  readonly stage:        DraftStage;
  /** `null` while nothing of the stage waits on the user. */
  readonly waitsOnUser:  DraftWait | null;
  /** `null` while no agent writes the stage's document. */
  readonly agent:        BoardDraftAgentDocument | null;
  /** When the wait `waitsOnUser` names began, even when a wait it ranks before is older; `null` with `waitsOnUser`. */
  readonly waitingSince: string | null;
}

/** `asked-again`: signed off at a version that is no longer the file's current one. */
export type BoardApprovalFileStandingDocument = 'to-sign-off' | 'signed-off' | 'asked-again';

/** What a sign-off names: a file of the ticket by its name, or the ticket's code. */
export type BoardSignOffSubjectDocument = { readonly kind: 'artifact'; readonly fileName: string } | { readonly kind: 'code' };

/**
 * A file the approval asks User to sign off, at its current version: a file's hex SHA-256, or the commit of the code. What changed since
 * the version signed off is the difference of the two versions' bytes, which `GET /api/v1/tickets/{ticketId}/artifacts/{fileName}` serves.
 */
export interface BoardApprovalFileDocument {
  readonly subject:        BoardSignOffSubjectDocument;
  readonly currentVersion: string;
  /** The newest version signed off at this approval in this pass; `null` for none. */
  readonly signedVersion:  string | null;
  readonly standing:       BoardApprovalFileStandingDocument;
}

/**
 * From forge 7.1: the approval, or the hook done by User, a ticket waits at for User's sign-off of each file of "You must sign off", and
 * since when it waits, which is only ever shown.
 */
export interface BoardTicketApprovalDocument {
  /** The approval's step key, or the hook's id. */
  readonly approvalRowId: string;
  readonly waitingSince:  string;
  readonly files:         readonly BoardApprovalFileDocument[];
}

/** From forge 7.1: a waiver of an Acceptance item User granted, kept in the ticket's `meta.json`; `acceptanceItem` is n of `A<n>`. */
export interface BoardTicketWaiverDocument {
  readonly acceptanceItem: number;
  readonly reason:         string;
}

/** From forge 7.1: one question an agent asked on the ticket, with User's answer as the log keeps it once the question is settled. */
export interface BoardAnsweredQuestionDocument {
  /** The decision or the incident the question was asked in. */
  readonly askedIn:        string;
  readonly question:       string;
  readonly answer:         string;
  /** The kind of the job that asked; `null` for a question no job asked, or one whose job the log no longer names. */
  readonly askedByJobKind: string | null;
  readonly answeredAt:     string;
}

export interface BoardTicketTrackProposalDocument {
  readonly epicKey: string;
  readonly title:   string;
  readonly kind:    BoardTrackKindDocument;
  readonly reason?: string;
}

/** A ticket as filed. An optional field is absent where the ticket names nothing; an absent `priority` reads as `normal`. */
export interface BoardTicketDocument {
  readonly id:                string;
  readonly title:             string;
  readonly type:              TicketType;
  readonly status:            TicketStatus;
  readonly priority?:         TicketPriority;
  readonly size?:             TicketSize;
  /** Present while a hold holds the ticket, holding its reason, empty when none was given. */
  readonly hold?:             string;
  /** The keys of the epics the ticket belongs to, its primary epic first. */
  readonly epics?:            readonly string[];
  /** The key of the track epic the ticket lands on; absent on the main line. */
  readonly track?:            string;
  /** Present only on a ticket a track's Merge to main or Bring main in filed. */
  readonly trackMerge?:       BoardTrackMergeKindDocument;
  /** A filer's proposed new track, present until the ticket is made ready. */
  readonly trackProposal?:    BoardTicketTrackProposalDocument;
  /** The ids of the tickets this one waits on, in the order written. */
  readonly dependsOn?:        readonly string[];
  readonly branch?:           string;
  /** Why an abandoned ticket was abandoned. */
  readonly reason?:           string;
  /** The public domains the ticket's agents may reach. */
  readonly network?:          readonly string[];
  /** On a bug only: the delivered ticket whose change introduced it. */
  readonly introducedBy?:     string;
  /** The ticket whose review found this one. */
  readonly foundInReview?:    string;
  /** The job that filed the ticket. */
  readonly filedByJob?:       string;
  /** The id of the ticket's own task row; `null` while it has none. */
  readonly task:              number | null;
  readonly filed:             string;
  readonly updated:           string;
  readonly started:           string | null;
  readonly finished:          string | null;
  readonly delivered:         string | null;
  readonly abandonedAt:       string | null;
  /** The body's Markdown as stored, its acceptance items separated by blank lines: agent-written, so a reader renders it with raw HTML escaped. */
  readonly bodyMarkdown:      string;
  readonly sections:          readonly BoardTicketSectionDocument[];
  /** Empty when the body has no `## Acceptance` or it numbers no item. */
  readonly acceptanceItems:   readonly BoardAcceptanceItemDocument[];
  readonly facts:             BoardTicketFactsDocument;
  readonly offers:            BoardTicketOffersDocument;
  /** Present only on a ticket with a documents record. */
  readonly documents?:        BoardTicketDocumentsSummaryDocument;
  /** From forge 4.4: present on a draft of the spec-then-plan route and on a ticket in `ready-for-review`. */
  readonly draft?:            BoardTicketDraftDocument;
  /** From forge 6.3: present only while the ticket waits at a hook point, with its hooks and their runs. */
  readonly hookPoint?:        BoardTicketHookPointDocument;
  /** From forge 7.1: present only while the ticket waits at an approval, or a hook done by User, for User's sign-off of its files. */
  readonly approval?:         BoardTicketApprovalDocument;
  /** From forge 7.1, in the order granted. */
  readonly waivers:           readonly BoardTicketWaiverDocument[];
  /** From forge 7.1, oldest answer first. */
  readonly answeredQuestions: readonly BoardAnsweredQuestionDocument[];
}

/** One status a row reached, and when. */
export interface BoardTaskPhaseDocument {
  readonly status: TaskStatus;
  readonly at:     string;
}

/** A task row: a ticket's own row, a review bar of a ticket, or a free-standing task. */
export interface BoardTaskDocument {
  readonly id:              number;
  readonly name:            string;
  readonly status:          TaskStatus;
  readonly start:           string | null;
  readonly end:             string | null;
  readonly owner:           string;
  readonly note:            string;
  /** The ticket this row belongs to; `null` for a free-standing task. */
  readonly ticket:          string | null;
  /** `null` when nobody reported a figure; `0` is an answer. */
  readonly tokens:          number | null;
  /** When the row first reached `reviewed`; kept through delivery. */
  readonly reviewed?:       string;
  /** Which review pass the row is in, counted from the second. */
  readonly reviewRound?:    number;
  /** The phases the row went through, oldest first; absent on a row filed before phases were kept. */
  readonly history?:        readonly BoardTaskPhaseDocument[];
  /** On a review bar: the ticket it reviews, whose own row it is drawn above. */
  readonly reviewOf?:       string;
  /** On a review bar: which review of its ticket it is, from 1. */
  readonly reviewBarRound?: number;
}

/** A log record worded for people. One worded from a record carries both id lists, empty when it concerns none; a note carries neither. */
export interface BoardLogEntryDocument {
  readonly at:         string;
  readonly text:       string;
  readonly taskIds?:   readonly number[];
  readonly ticketIds?: readonly string[];
}

/** The chart's range as the user last set it: a `relative` range's ends stay as written (`-2h`, `start`, `now`). */
export type BoardViewRangeDocument =
  | { readonly kind: 'auto' }
  | { readonly kind: 'absolute'; readonly from: string; readonly to: string; readonly tickMinutes: number | null }
  | { readonly kind: 'relative'; readonly from: string; readonly to: string; readonly tickMinutes: number | null };

/** Where the user left the board: `paused` starts no new job until the user's go. */
export type BoardHephaestusSetting = 'running' | 'paused';

export interface BoardProgressDocument {
  readonly startedAt:       string;
  readonly view:            BoardViewRangeDocument;
  readonly hephaestusState: BoardHephaestusSetting;
  readonly tasks:           readonly BoardTaskDocument[];
  readonly log:             readonly BoardLogEntryDocument[];
}

/** One per row of `progress.tasks`, at the same index. */
export interface BoardRowFactsDocument {
  readonly displayState:                   DisplayState;
  readonly deliveredRowCountsAsReviewed:   boolean;
  /** For a review bar: where its ticket's own row is in `progress.tasks`; `null` for every other row. */
  readonly ownRowPositionOfReviewedTicket: number | null;
}

/** The Board's facts of one ticket, joined to the ticket by `ticketId`. */
export interface BoardPageTicketFactsDocument {
  readonly ticketId:           string;
  readonly ownRowPosition:     number | null;
  /** Oldest filed first. */
  readonly reviewBarPositions: readonly number[];
  readonly displayState:       DisplayState;
  /** Empty for a closed ticket and for one whose dependencies are all settled. */
  readonly waitingOnTicketIds: readonly string[];
}

/** From the epic's first start to its last end, the end `null` while any of its work is open. */
export interface BoardEpicSpanDocument {
  readonly start: string;
  readonly end:   string | null;
}

export interface BoardTrackOfferDocument {
  readonly kind:     BoardTrackCommandKindDocument;
  readonly offered:  boolean;
  /** Present when `offered` is false: the refusal the command would meet, worded for the API. */
  readonly refusal?: { readonly reason: string; readonly text: string };
}

export interface BoardTrackDependencyNotBroughtInDocument {
  readonly ticketId:           string;
  readonly dependencyTicketId: string;
}

export interface BoardTrackDocument {
  readonly kind:                     BoardTrackKindDocument;
  /** The branch as git names it, the board's namespace included. */
  readonly branch:                   string;
  readonly pendingKindSwitch:        { readonly kind: BoardTrackKindDocument; readonly afterTicketId: string } | null;
  readonly state:                    BoardTrackStateDocument;
  readonly mergeTicketId:            string | null;
  readonly bringMainInTicketId:      string | null;
  readonly unsettledTicketIds:       readonly string[];
  /** Commits on the track and not on main, and the reverse; null while the branch is not made or git cannot count. */
  readonly aheadOfMain:              number | null;
  readonly behindMain:               number | null;
  readonly mainLastInAt:             string;
  readonly ticketGateSets:           readonly { readonly ticketId: string; readonly gateSet: BoardTicketGateSetDocument }[];
  /** Track tickets whose dependency on another line was delivered after main last came in: the track lacks that code. */
  readonly dependenciesNotBroughtIn: readonly BoardTrackDependencyNotBroughtInDocument[];
  readonly offers:                   readonly BoardTrackOfferDocument[];
}

export interface BoardEpicRollupDocument {
  readonly key:                 string;
  readonly title:               string;
  readonly slot:                number;
  /** Every ticket naming the epic, in ticket id order. */
  readonly ticketIds:           readonly string[];
  readonly ticketCountByStatus: Readonly<Record<TicketStatus, number>>;
  readonly tokens:              number;
  /** `null` while none of its rows has started. */
  readonly span:                BoardEpicSpanDocument | null;
  readonly track:               BoardTrackDocument | null;
  readonly mergedToMainAt:      string | null;
}

/** An epic's description as stored Markdown, joined to its roll-up by key. */
export interface BoardEpicDescriptionDocument {
  readonly key:                 string;
  readonly descriptionMarkdown: string;
}

/** A ready ticket, in the order to take them. */
export interface BoardReadyTicketDocument {
  readonly id:    string;
  /** Present only on a held ticket. */
  readonly held?: true;
}

export interface BoardDraftQuestionOptionDocument {
  /** `a` to `d`, in the order the options were given. */
  readonly letter: string;
  readonly text:   string;
}

/** The chosen option letters in the order given, or free text: never both. */
export type BoardDraftAnswerDocument =
  | { readonly letters: readonly string[]; readonly answeredAt: string }
  | { readonly text: string; readonly answeredAt: string };

/** `Q1`, `Q2`, …: a filing draft's question with its follow-ups under it. */
export interface BoardDraftQuestionDocument {
  readonly id:          string;
  readonly question:    string;
  readonly context:     string;
  readonly options:     readonly BoardDraftQuestionOptionDocument[];
  /** A multi-select question's recommendation and answer may name several letters. */
  readonly multiple:    boolean;
  readonly recommended: readonly string[];
  /** `null` while the question is open. */
  readonly answer:      BoardDraftAnswerDocument | null;
  readonly followUps:   readonly BoardDraftQuestionDocument[];
}

/** An open filing draft, which is no ticket yet, with its whole question tree. */
export interface BoardDraftSummaryDocument {
  readonly id:                string;
  readonly title:             string;
  /** `null` while nobody holds the draft. */
  readonly claimOwner:        string | null;
  readonly openedAt:          string;
  readonly state:             DraftState;
  readonly openQuestionCount: number;
  readonly questions:         readonly BoardDraftQuestionDocument[];
}

/** A draft's request in the user's own words, joined to its summary by id. */
export interface BoardDraftRequestDocument {
  readonly id:      string;
  readonly request: string;
}

export interface BoardPageFactsDocument {
  readonly rows:         readonly BoardRowFactsDocument[];
  readonly tickets:      readonly BoardPageTicketFactsDocument[];
  /** Every epic with its roll-up, ordered by key. */
  readonly epics:        readonly BoardEpicRollupDocument[];
  readonly readyTickets: readonly BoardReadyTicketDocument[];
  /** Every open draft, ordered by id. */
  readonly drafts:       readonly BoardDraftSummaryDocument[];
}

export interface BoardPagePayloadDocument {
  readonly progress:         BoardProgressDocument;
  readonly epicDescriptions: readonly BoardEpicDescriptionDocument[];
  /** One per open draft. */
  readonly draftRequests:    readonly BoardDraftRequestDocument[];
  readonly boardFacts:       BoardPageFactsDocument;
}

export interface BoardPageDocument {
  readonly payload: BoardPagePayloadDocument;
  readonly tickets: readonly BoardTicketDocument[];
}
