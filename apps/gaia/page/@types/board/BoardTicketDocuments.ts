/**
 * A forge's board page as the page reads it: every ticket with the facts and offers the forge serves for it, the task rows, the worded log,
 * the epics, the open filing drafts, and the facts of each row and ticket. Where the forge leaves a field out, it holds `null` or an empty
 * list.
 */
import type { BoardTicketHookPointDocument } from './BoardJobDocuments.ts';
import type {
  BoardBringUpAbandonCause,
  BoardBringUpGateStanding,
  BoardCodeApprovalOffer,
  BoardCodeApprovalStage,
  BoardCodeAskedAgainCause,
  BoardCodeReviewStart,
  BoardCommitDescent,
  BoardGatePhase,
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
  BoardTicketGateSet,
  BoardTicketType,
  BoardTrackCommandKind,
  BoardTrackKind,
  BoardTrackMergeKind,
  BoardTrackState,
} from './BoardVocabulary.ts';

/** A filer's proposed new track, present until the ticket is made ready. */
export interface BoardTrackProposalDocument {
  readonly epicKey: string;
  readonly title:   string;
  readonly kind:    BoardTrackKind;
  readonly reason:  string | null;
}

/** A `##` section of a ticket body as source text, shown escaped. */
export interface BoardTicketSectionDocument {
  readonly heading:  string;
  readonly markdown: string;
}

export interface BoardAcceptanceItemDocument {
  readonly label:  string;
  readonly text:   string;
  readonly waived: boolean;
}

/** What the forge serves in place of a view's own rule over a ticket's status, priority and row. */
export interface BoardTicketFactsDocument {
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
export interface BoardTicketOffersDocument {
  readonly kinds:           readonly BoardOfferedCommandKind[];
  readonly priorityChoices: readonly BoardTicketPriority[];
}

/** Where one ticket document stands; a `null` number while it has no version, or no approval. */
export interface BoardTicketDocumentSummaryDocument {
  readonly standing:       BoardDocumentStanding;
  readonly headNumber:     number | null;
  readonly approvedNumber: number | null;
}

/** `buildHeld` while the documents keep a committed ticket from its build. */
export interface BoardTicketDocumentsSummaryDocument {
  readonly spec:      BoardTicketDocumentSummaryDocument;
  readonly plan:      BoardTicketDocumentSummaryDocument;
  readonly buildHeld: boolean;
}

/** The live spec or plan agent writing a draft's stage. */
export interface BoardDraftAgentDocument {
  readonly jobId:  string;
  readonly role:   string;
  readonly tokens: number;
  /** The job's newest launch, only ever shown; `null` while launching or when the forge's log lost it. */
  readonly since:  string | null;
}

/** Where a ticket being written stands; `waitingSince` orders the drafts that wait on the user, oldest first, and is only ever shown. */
export interface BoardTicketDraftDocument {
  readonly stage:        BoardDraftStage;
  readonly waitsOnUser:  BoardDraftWait | null;
  readonly agent:        BoardDraftAgentDocument | null;
  readonly waitingSince: string | null;
}

/** `asked-again`: signed off at a version that is no longer the file's current one. */
export type BoardApprovalFileStandingDocument = 'to-sign-off' | 'signed-off' | 'asked-again';

/** What a sign-off names: a file of the ticket by its name, or the ticket's code. */
export type BoardSignOffSubjectDocument = { readonly kind: 'artifact'; readonly fileName: string } | { readonly kind: 'code' };

/** A file the approval asks the user to sign off at its current version: a file's hex SHA-256, or the commit of the code. */
export interface BoardApprovalFileDocument {
  readonly subject:        BoardSignOffSubjectDocument;
  readonly currentVersion: string;
  /** The newest version signed off at this approval in this pass; `null` for none. */
  readonly signedVersion:  string | null;
  readonly standing:       BoardApprovalFileStandingDocument;
}

/** The approval, or the hook done by the user, a ticket waits at for the user's sign-offs; `waitingSince` is only ever shown. */
export interface BoardTicketApprovalDocument {
  /** The approval's step key, or the hook's id. */
  readonly approvalRowId:   string;
  readonly waitingSince:    string;
  readonly files:           readonly BoardApprovalFileDocument[];
  /** The forge takes `ticket-approval-move-past` now; never at the approval of a spec or a plan, nor during a bring-up. */
  readonly movePastOffered: boolean;
}

/** One commit of a change as git names it; `authorName` is the commit's author, an agent's or a person's. */
export interface BoardCodeCommitDocument {
  readonly commit:     string;
  readonly subject:    string;
  readonly authorName: string;
}

/** One file a change touches with its lines added and removed; both `null` for a binary file. */
export interface BoardCodeFileChangeDocument {
  readonly path:         string;
  readonly linesAdded:   number | null;
  readonly linesRemoved: number | null;
}

/** A change of the code between two commits: its commits oldest first, the files it touches in path order. */
export interface BoardCodeChangeDocument {
  readonly fromCommit: string;
  readonly toCommit:   string;
  readonly commits:    readonly BoardCodeCommitDocument[];
  readonly files:      readonly BoardCodeFileChangeDocument[];
}

/** What the user reviews at Approve the code, as git read it when the board was read; each fact `null` where git could not tell. */
export interface BoardCodeSummaryDocument {
  readonly branch:                  string;
  /** The line the ticket lands on. */
  readonly target:                  string;
  readonly branchCommit:            string | null;
  readonly commitsBehind:           number | null;
  readonly change:                  BoardCodeChangeDocument | null;
  /** The uncommitted paths of forge's worktree of the ticket; approving them asks a confirm. */
  readonly uncommittedPaths:        readonly string[] | null;
  /** `null` before a review starts; a commit that does not descend from the review's start asks a confirm. */
  readonly descendsFromReviewStart: BoardCommitDescent | null;
}

/** The gates the code last passed: the phase of the newest green run, and whether it judged the branch's tree as it is now. */
export interface BoardCodeGatesDocument {
  readonly greenPhase:     BoardGatePhase | null;
  readonly greenIsCurrent: boolean | null;
}

export interface BoardCodeReviewUnderWayDocument {
  readonly how:       BoardCodeReviewStart;
  readonly commit:    string;
  /** Only ever shown. */
  readonly startedAt: string;
}

/** Why the code is put before the user again; `resolution` is an agent's change at the merge, its merge counted against git's own merge. */
export interface BoardCodeAskedAgainDocument {
  readonly because:        BoardCodeAskedAgainCause;
  readonly signedCommit:   string;
  readonly putBeforeUser:  string;
  readonly mergeCommit:    string | null;
  readonly changedLines:   number | null;
  readonly thresholdLines: number | null;
  readonly resolution:     BoardCodeChangeDocument | null;
}

/** A bring-up that was abandoned: why, where the branch went back to and from, the commits taken off and kept, and the paths dropped. */
export interface BoardAbandonedBringUpDocument {
  readonly because:         BoardBringUpAbandonCause;
  readonly resetTo:         string;
  readonly leftAt:          string;
  readonly commitsTakenOff: number;
  readonly droppedPaths:    readonly string[];
}

/** A bring-up whose agent could not run: its job and how the job ended. */
export interface BoardBringUpStallDocument {
  readonly jobId:   string;
  readonly outcome: string;
  readonly cause:   string | null;
}

/** The gates a bring-up runs again, in run order, with the phase they are of. */
export interface BoardBringUpGatesDocument {
  readonly phase: BoardGatePhase;
  readonly gates: readonly { readonly name: string; readonly standing: BoardBringUpGateStanding }[];
}

/** The notes of an earlier review of the code and the sign-off that wrote them. */
export interface BoardCodeReviewNotesDocument {
  readonly review:       number;
  readonly fileName:     string;
  readonly signedCommit: string;
  /** Only ever shown. */
  readonly signedAt:     string;
}

/** A ticket at Approve the code: `review` is N; each stage's facts are set only in their stage. */
export interface BoardTicketCodeApprovalDocument {
  readonly stage:            BoardCodeApprovalStage;
  readonly review:           number;
  readonly bringUpJobId:     string | null;
  readonly stall:            BoardBringUpStallDocument | null;
  /** While a bring-up runs or stalled; `null` in every other stage. */
  readonly bringUpGates:     BoardBringUpGatesDocument | null;
  readonly reviewStart:      BoardCodeReviewUnderWayDocument | null;
  readonly askedAgain:       BoardCodeAskedAgainDocument | null;
  readonly abandonedBringUp: BoardAbandonedBringUpDocument | null;
  readonly signedCommit:     string | null;
  /** Only ever shown. */
  readonly movedByHandAt:    string | null;
  readonly gates:            BoardCodeGatesDocument;
  /** `null` while the forge read no git for the board. */
  readonly summary:          BoardCodeSummaryDocument | null;
  readonly earlierNotes:     readonly BoardCodeReviewNotesDocument[];
  readonly offers:           readonly BoardCodeApprovalOffer[];
}

/** One move the user made by hand on a ticket, with who and why: past a hook, a hook's red accepted, or past an approval. */
export type BoardTicketMoveByHandDocument =
  | { readonly move: 'move-past-hook'; readonly hookId: string; readonly by: string; readonly reason: string; readonly at: string }
  | { readonly move: 'accept-red'; readonly hookId: string; readonly jobId: string; readonly by: string; readonly reason: string; readonly at: string }
  | {
    readonly move:     'move-past-approval';
    readonly approval: string;
    /** The branch's commit the move handed on at Approve the code; `null` at any other approval. */
    readonly commit:   string | null;
    readonly by:       string;
    readonly reason:   string;
    readonly at:       string;
  };

/** A waiver of an Acceptance item the user granted; `acceptanceItem` is n of `A<n>`. */
export interface BoardTicketWaiverDocument {
  readonly acceptanceItem: number;
  readonly reason:         string;
}

/** A question an agent asked on the ticket, with the user's answer; the job kind is `null` once the forge no longer names the job. */
export interface BoardAnsweredQuestionDocument {
  readonly askedIn:        string;
  readonly question:       string;
  readonly answer:         string;
  readonly askedByJobKind: string | null;
  readonly answeredAt:     string;
}

export interface BoardTicketDocument {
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
  readonly trackProposal:     BoardTrackProposalDocument | null;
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
  /** Agent-written markup: shown only inside a sandboxed frame. */
  readonly bodyHtml:          string;
  readonly sections:          readonly BoardTicketSectionDocument[];
  readonly acceptanceItems:   readonly BoardAcceptanceItemDocument[];
  readonly facts:             BoardTicketFactsDocument;
  readonly offers:            BoardTicketOffersDocument;
  /** Present only on a ticket in the spec-then-plan route. */
  readonly documents?:        BoardTicketDocumentsSummaryDocument;
  /** Present only on a draft of the spec-then-plan route and a ticket in `ready-for-review`. */
  readonly draft?:            BoardTicketDraftDocument;
  /** Present only while the ticket waits at a hook point. */
  readonly hookPoint?:        BoardTicketHookPointDocument;
  /** Present only while the ticket waits at an approval, or a hook done by the user, for the user's sign-off of its files. */
  readonly approval?:         BoardTicketApprovalDocument;
  readonly waivers:           readonly BoardTicketWaiverDocument[];
  /** Oldest answer first. */
  readonly answeredQuestions: readonly BoardAnsweredQuestionDocument[];
  /** Present only while the ticket is at Approve the code. */
  readonly codeApproval?:     BoardTicketCodeApprovalDocument;
  /** Every move the user made by hand on the ticket, oldest first. */
  readonly movesByHand:       readonly BoardTicketMoveByHandDocument[];
}

export interface BoardTaskPhaseDocument {
  readonly status: BoardTaskStatus;
  readonly at:     string;
}

/** A ticket's own row, a review bar of a ticket, or a free-standing task. */
export interface BoardTaskDocument {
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
  readonly history:        readonly BoardTaskPhaseDocument[] | null;
  readonly reviewOf:       string | null;
  readonly reviewBarRound: number | null;
}

/** A log record worded for people; a note carries no id lists, so they are `null` there. */
export interface BoardLogEntryDocument {
  readonly at:        string;
  readonly text:      string;
  readonly taskIds:   readonly number[] | null;
  readonly ticketIds: readonly string[] | null;
}

export type BoardViewRangeDocument =
  | { readonly kind: 'auto' }
  | { readonly kind: 'absolute' | 'relative'; readonly from: string; readonly to: string; readonly tickMinutes: number | null };

export interface BoardProgressDocument {
  readonly startedAt:         string;
  readonly view:              BoardViewRangeDocument;
  readonly hephaestusSetting: BoardHephaestusSetting;
  readonly tasks:             readonly BoardTaskDocument[];
  readonly log:               readonly BoardLogEntryDocument[];
}

/** One per task row, at the same index. */
export interface BoardRowFactsDocument {
  readonly displayState:                   BoardDisplayState;
  readonly deliveredRowCountsAsReviewed:   boolean;
  readonly ownRowPositionOfReviewedTicket: number | null;
}

export interface BoardPageTicketFactsDocument {
  readonly ticketId:           string;
  readonly ownRowPosition:     number | null;
  readonly reviewBarPositions: readonly number[];
  readonly displayState:       BoardDisplayState;
  readonly waitingOnTicketIds: readonly string[];
}

export interface BoardTrackOfferDocument {
  readonly kind:        BoardTrackCommandKind;
  readonly offered:     boolean;
  /** The forge's own sentence, shown verbatim; `null` when offered. */
  readonly refusalText: string | null;
}

/** A track ticket whose dependency on another line was delivered after main last came into the track: the track lacks that code. */
export interface BoardTrackDependencyNotBroughtInDocument {
  readonly ticketId:           string;
  readonly dependencyTicketId: string;
}

export interface BoardTrackDocument {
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
  readonly dependenciesNotBroughtIn: readonly BoardTrackDependencyNotBroughtInDocument[];
  readonly offers:                   readonly BoardTrackOfferDocument[];
}

export interface BoardEpicSpanDocument {
  readonly start: string;
  readonly end:   string | null;
}

export interface BoardEpicDocument {
  readonly key:                 string;
  readonly title:               string;
  readonly slot:                number;
  readonly ticketIds:           readonly string[];
  readonly ticketCountByStatus: Readonly<Record<BoardTicketStatus, number>>;
  readonly tokens:              number;
  readonly span:                BoardEpicSpanDocument | null;
  /** `null` on a plain epic. */
  readonly track:               BoardTrackDocument | null;
  /** When the epic's track merged to main; it is a plain epic since. */
  readonly mergedToMainAt:      string | null;
}

export interface BoardEpicDescriptionDocument {
  readonly key:             string;
  readonly descriptionHtml: string;
}

export interface BoardReadyTicketDocument {
  readonly id:     string;
  readonly isHeld: boolean;
}

export interface BoardQuestionOptionDocument {
  readonly letter: string;
  readonly text:   string;
}

/** The chosen letters in the order given, or free text: never both. */
export type BoardQuestionAnswerDocument =
  | { readonly form: 'letters'; readonly letters: readonly string[]; readonly answeredAt: string }
  | { readonly form: 'text'; readonly text: string; readonly answeredAt: string };

export interface BoardDraftQuestionDocument {
  readonly id:          string;
  readonly question:    string;
  readonly context:     string;
  readonly options:     readonly BoardQuestionOptionDocument[];
  readonly multiple:    boolean;
  readonly recommended: readonly string[];
  readonly answer:      BoardQuestionAnswerDocument | null;
  readonly followUps:   readonly BoardDraftQuestionDocument[];
}

/** An open filing draft, no ticket yet, with its whole question tree. */
export interface BoardFilingDraftDocument {
  readonly id:                string;
  readonly title:             string;
  readonly claimOwner:        string | null;
  readonly openedAt:          string;
  readonly state:             BoardDraftState;
  readonly openQuestionCount: number;
  readonly questions:         readonly BoardDraftQuestionDocument[];
}

export interface BoardDraftRequestDocument {
  readonly id:      string;
  readonly request: string;
}

export interface BoardPageFactsDocument {
  readonly rows:         readonly BoardRowFactsDocument[];
  readonly tickets:      readonly BoardPageTicketFactsDocument[];
  readonly epics:        readonly BoardEpicDocument[];
  readonly readyTickets: readonly BoardReadyTicketDocument[];
  readonly drafts:       readonly BoardFilingDraftDocument[];
}

export interface BoardPageDocument {
  readonly progress:         BoardProgressDocument;
  readonly epicDescriptions: readonly BoardEpicDescriptionDocument[];
  readonly draftRequests:    readonly BoardDraftRequestDocument[];
  readonly facts:            BoardPageFactsDocument;
  readonly tickets:          readonly BoardTicketDocument[];
}
