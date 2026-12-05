/**
 * A forge's board page as Gaia holds it: every ticket with the facts and offers the forge serves for it, the task rows, the worded log, the
 * epics, the open filing drafts, and the facts of each row and ticket. Where the forge leaves a field out, the model holds `null` or an
 * empty list.
 */
import type { BoardTicketHookPoint } from './BoardJob.ts';
import type {
  BoardDisplayState,
  BoardDocumentStanding,
  BoardDraftStage,
  BoardDraftState,
  BoardDraftWait,
  BoardOfferedCommandKind,
  BoardHephaestusSetting,
  BoardTaskStatus,
  BoardTicketPriority,
  BoardTicketSize,
  BoardTicketStatus,
  BoardTicketType,
  BoardTrackCommandKind,
} from './BoardVocabulary.ts';

export type BoardTrackKind      = 'normal' | 'proto';
export type BoardTrackMergeKind = 'merge-to-main' | 'bring-main-in';
export type BoardTrackState     = 'open' | 'merging-to-main';
export type BoardTicketGateSet  = 'current' | 'an-earlier-set' | 'none-yet';

/** A filer's proposed new track, present until the ticket is made ready. */
export interface BoardTrackProposal {
  readonly epicKey: string;
  readonly title:   string;
  readonly kind:    BoardTrackKind;
  readonly reason:  string | null;
}

/** A `##` section of a ticket body as source text, shown escaped. */
export interface BoardTicketSection {
  readonly heading:  string;
  readonly markdown: string;
}

export interface BoardAcceptanceItem {
  readonly label:  string;
  readonly text:   string;
  readonly waived: boolean;
}

/** What the forge serves in place of a view's own rule over a ticket's status, priority and row. */
export interface BoardTicketFacts {
  readonly resolvedPriority:                BoardTicketPriority;
  /** For a dependent on the ticket's own line; `settlesADependencyOnAnotherLine` for a dependent on any other line. */
  readonly settlesADependency:              boolean;
  readonly settlesADependencyOnAnotherLine: boolean;
  readonly isClosed:                        boolean;
  readonly noAgentHasPickedItUp:            boolean;
  readonly reviewRound:                     number | null;
  readonly isRepeatReview:                  boolean;
}

/** The command kinds the ticket accepts now, and the priorities it may move to. */
export interface BoardTicketOffers {
  readonly kinds:           readonly BoardOfferedCommandKind[];
  readonly priorityChoices: readonly BoardTicketPriority[];
}

/** Where one ticket document stands; a `null` number while it has no version, or no approval. */
export interface BoardTicketDocumentSummary {
  readonly standing:       BoardDocumentStanding;
  readonly headNumber:     number | null;
  readonly approvedNumber: number | null;
}

/** `buildHeld` while the documents keep a committed ticket from its build. */
export interface BoardTicketDocumentsSummary {
  readonly spec:      BoardTicketDocumentSummary;
  readonly plan:      BoardTicketDocumentSummary;
  readonly buildHeld: boolean;
}

/** The live spec or plan agent writing a draft's stage. */
export interface BoardDraftAgent {
  readonly jobId:  string;
  readonly role:   string;
  readonly tokens: number;
  /** The job's newest launch, only ever shown; `null` while launching or when the forge's log lost it. */
  readonly since:  string | null;
}

/** Where a ticket being written stands; `waitingSince` orders the drafts that wait on the user, oldest first, and is only ever shown. */
export interface BoardTicketDraft {
  readonly stage:        BoardDraftStage;
  readonly waitsOnUser:  BoardDraftWait | null;
  readonly agent:        BoardDraftAgent | null;
  readonly waitingSince: string | null;
}

/** `asked-again`: signed off at a version that is no longer the file's current one. */
export type BoardApprovalFileStanding = 'to-sign-off' | 'signed-off' | 'asked-again';

/** What a sign-off names: a file of the ticket by its name, or the ticket's code. */
export type BoardSignOffSubject = { readonly kind: 'artifact'; readonly fileName: string } | { readonly kind: 'code' };

/** A file the approval asks the user to sign off at its current version: a file's hex SHA-256, or the commit of the code. */
export interface BoardApprovalFile {
  readonly subject:        BoardSignOffSubject;
  readonly currentVersion: string;
  /** The newest version signed off at this approval in this pass; `null` for none. */
  readonly signedVersion:  string | null;
  readonly standing:       BoardApprovalFileStanding;
}

/** The approval, or the hook done by the user, a ticket waits at for the user's sign-offs; `waitingSince` is only ever shown. */
export interface BoardTicketApproval {
  /** The approval's step key, or the hook's id. */
  readonly approvalRowId: string;
  readonly waitingSince:  string;
  readonly files:         readonly BoardApprovalFile[];
}

/** A waiver of an Acceptance item the user granted; `acceptanceItem` is n of `A<n>`. */
export interface BoardTicketWaiver {
  readonly acceptanceItem: number;
  readonly reason:         string;
}

/** A question an agent asked on the ticket, with the user's answer; the job kind is `null` once the forge no longer names the job. */
export interface BoardAnsweredQuestion {
  readonly askedIn:        string;
  readonly question:       string;
  readonly answer:         string;
  readonly askedByJobKind: string | null;
  readonly answeredAt:     string;
}

export interface BoardTicket {
  readonly id:                string;
  readonly title:             string;
  readonly type:              BoardTicketType;
  readonly status:            BoardTicketStatus;
  /** As filed; `resolvedPriority` in `facts` is the one it runs at. */
  readonly priority:          BoardTicketPriority | null;
  readonly size:              BoardTicketSize | null;
  /** The hold's reason, empty when none was given; `null` while no hold holds the ticket. */
  readonly hold:              string | null;
  readonly epics:             readonly string[];
  /** The key of the track epic the ticket lands on; `null` on the main line. */
  readonly track:             string | null;
  /** Present only on a ticket a track's Merge to main or Bring main in filed. */
  readonly trackMerge:        BoardTrackMergeKind | null;
  readonly trackProposal:     BoardTrackProposal | null;
  readonly dependsOn:         readonly string[];
  readonly branch:            string | null;
  readonly reason:            string | null;
  readonly network:           readonly string[];
  /** The delivered ticket whose change let this bug out, `null` when the bug names none. */
  readonly introducedBy:      string | null;
  /** The review whose finding filed this ticket, `null` when no review filed it. */
  readonly foundInReview:     string | null;
  readonly filedByJob:        string | null;
  readonly task:              number | null;
  readonly filed:             string;
  readonly updated:           string;
  readonly started:           string | null;
  readonly finished:          string | null;
  readonly delivered:         string | null;
  readonly abandonedAt:       string | null;
  /** The body's Markdown as the forge serves it; agent-written, so the page contract carries it rendered with its raw HTML escaped. */
  readonly bodyMarkdown:      string;
  readonly sections:          readonly BoardTicketSection[];
  readonly acceptanceItems:   readonly BoardAcceptanceItem[];
  readonly facts:             BoardTicketFacts;
  readonly offers:            BoardTicketOffers;
  /** Present only on a ticket in the spec-then-plan route. */
  readonly documents?:        BoardTicketDocumentsSummary;
  /** Present only on a draft of the spec-then-plan route and a ticket in `ready-for-review`. */
  readonly draft?:            BoardTicketDraft;
  /** Present only while the ticket waits at a hook point. */
  readonly hookPoint?:        BoardTicketHookPoint;
  /** Present only while the ticket waits at an approval, or a hook done by the user, for the user's sign-off of its files. */
  readonly approval?:         BoardTicketApproval;
  readonly waivers:           readonly BoardTicketWaiver[];
  /** Oldest answer first. */
  readonly answeredQuestions: readonly BoardAnsweredQuestion[];
}

export interface BoardTaskPhase {
  readonly status: BoardTaskStatus;
  readonly at:     string;
}

/** A ticket's own row, a review bar of a ticket, or a free-standing task. */
export interface BoardTask {
  readonly id:             number;
  readonly name:           string;
  readonly status:         BoardTaskStatus;
  readonly start:          string | null;
  readonly end:            string | null;
  readonly owner:          string;
  readonly note:           string;
  readonly ticket:         string | null;
  readonly tokens:         number | null;
  readonly reviewed:       string | null;
  readonly reviewRound:    number | null;
  /** `null` on a row filed before phases were kept. */
  readonly history:        readonly BoardTaskPhase[] | null;
  readonly reviewOf:       string | null;
  readonly reviewBarRound: number | null;
}

/** A log record worded for people; a note carries no id lists, so they are `null` there. */
export interface BoardLogEntry {
  readonly at:        string;
  readonly text:      string;
  readonly taskIds:   readonly number[] | null;
  readonly ticketIds: readonly string[] | null;
}

export type BoardViewRange =
  | { readonly kind: 'auto' }
  | { readonly kind: 'absolute' | 'relative'; readonly from: string; readonly to: string; readonly tickMinutes: number | null };

export interface BoardProgress {
  readonly startedAt:         string;
  readonly view:              BoardViewRange;
  readonly hephaestusSetting: BoardHephaestusSetting;
  readonly tasks:             readonly BoardTask[];
  readonly log:               readonly BoardLogEntry[];
}

/** One per task row, at the same index. */
export interface BoardRowFacts {
  readonly displayState:                   BoardDisplayState;
  readonly deliveredRowCountsAsReviewed:   boolean;
  readonly ownRowPositionOfReviewedTicket: number | null;
}

export interface BoardPageTicketFacts {
  readonly ticketId:           string;
  readonly ownRowPosition:     number | null;
  readonly reviewBarPositions: readonly number[];
  readonly displayState:       BoardDisplayState;
  readonly waitingOnTicketIds: readonly string[];
}

export interface BoardTrackOffer {
  readonly kind:        BoardTrackCommandKind;
  readonly offered:     boolean;
  /** The forge's own sentence, shown verbatim; `null` when offered. */
  readonly refusalText: string | null;
}

/** A track ticket whose dependency on another line was delivered after main last came into the track: the track lacks that code. */
export interface BoardTrackDependencyNotBroughtIn {
  readonly ticketId:           string;
  readonly dependencyTicketId: string;
}

export interface BoardTrack {
  readonly kind:                     BoardTrackKind;
  /** The branch as git names it, the board's namespace included. */
  readonly branch:                   string;
  readonly pendingKindSwitch:        { readonly kind: BoardTrackKind; readonly afterTicketId: string } | null;
  readonly state:                    BoardTrackState;
  readonly mergeTicketId:            string | null;
  readonly bringMainInTicketId:      string | null;
  readonly unsettledTicketIds:       readonly string[];
  /** Commits on the track and not on main, and the reverse; `null` while the branch is not made or git cannot count. */
  readonly aheadOfMain:              number | null;
  readonly behindMain:               number | null;
  readonly mainLastInAt:             string;
  readonly ticketGateSets:           readonly { readonly ticketId: string; readonly gateSet: BoardTicketGateSet }[];
  readonly dependenciesNotBroughtIn: readonly BoardTrackDependencyNotBroughtIn[];
  readonly offers:                   readonly BoardTrackOffer[];
}

export interface BoardEpicSpan {
  readonly start: string;
  readonly end:   string | null;
}

export interface BoardEpic {
  readonly key:                 string;
  readonly title:               string;
  readonly slot:                number;
  readonly ticketIds:           readonly string[];
  readonly ticketCountByStatus: Readonly<Record<BoardTicketStatus, number>>;
  readonly tokens:              number;
  readonly span:                BoardEpicSpan | null;
  /** `null` on a plain epic. */
  readonly track:               BoardTrack | null;
  /** When the epic's track merged to main; it is a plain epic since. */
  readonly mergedToMainAt:      string | null;
}

export interface BoardEpicDescription {
  readonly key:                 string;
  readonly descriptionMarkdown: string;
}

export interface BoardReadyTicket {
  readonly id:     string;
  readonly isHeld: boolean;
}

export interface BoardQuestionOption {
  readonly letter: string;
  readonly text:   string;
}

/** The chosen letters in the order given, or free text: never both. */
export type BoardQuestionAnswer =
  | { readonly form: 'letters'; readonly letters: readonly string[]; readonly answeredAt: string }
  | { readonly form: 'text'; readonly text: string; readonly answeredAt: string };

export interface BoardDraftQuestion {
  readonly id:          string;
  readonly question:    string;
  readonly context:     string;
  readonly options:     readonly BoardQuestionOption[];
  readonly multiple:    boolean;
  readonly recommended: readonly string[];
  readonly answer:      BoardQuestionAnswer | null;
  readonly followUps:   readonly BoardDraftQuestion[];
}

/** An open filing draft, no ticket yet, with its whole question tree. */
export interface BoardFilingDraft {
  readonly id:                string;
  readonly title:             string;
  readonly claimOwner:        string | null;
  readonly openedAt:          string;
  readonly state:             BoardDraftState;
  readonly openQuestionCount: number;
  readonly questions:         readonly BoardDraftQuestion[];
}

export interface BoardDraftRequest {
  readonly id:      string;
  readonly request: string;
}

export interface BoardPageFacts {
  readonly rows:         readonly BoardRowFacts[];
  readonly tickets:      readonly BoardPageTicketFacts[];
  readonly epics:        readonly BoardEpic[];
  readonly readyTickets: readonly BoardReadyTicket[];
  readonly drafts:       readonly BoardFilingDraft[];
}

export interface BoardPage {
  readonly progress:         BoardProgress;
  readonly epicDescriptions: readonly BoardEpicDescription[];
  readonly draftRequests:    readonly BoardDraftRequest[];
  readonly facts:            BoardPageFacts;
  readonly tickets:          readonly BoardTicket[];
}
