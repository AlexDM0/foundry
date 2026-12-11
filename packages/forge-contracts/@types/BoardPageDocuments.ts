/**
 * The board document's `page`: every ticket with its frontmatter and its body, the task rows, the worded log, the epics, the open filing
 * drafts, and the Board's facts of each row and ticket, so a view draws the tickets, the chart and the epics without a rule of its own.
 */
import type {
  BoardTicketGateSetDocument,
  BringUpAbandonCause,
  BringUpGateStanding,
  CodeApprovalStage,
  CodeAskedAgainCause,
  CodeReviewStart,
  CommitDescentDocument,
  GatePhase,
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
  readonly approvalRowId:   string;
  readonly waitingSince:    string;
  readonly files:           readonly BoardApprovalFileDocument[];
  /** From forge 7.2: forge takes `ticket-approval-move-past` now; never at the approval of a spec or a plan, nor during a bring-up. */
  readonly movePastOffered: boolean;
}

/**
 * From forge 7.2: one commit of a change, as git names it; `authorName` is the commit's author, an agent's or a person's. Who in the run made
 * it is `GET /api/v1/tickets/{ticketId}/code-change`'s, from forge 7.6.
 */
export interface BoardCodeCommitDocument {
  readonly commit:     string;
  readonly subject:    string;
  readonly authorName: string;
}

/** From forge 7.2: one file a change touches, with its lines added and removed; both `null` for a binary file. */
export interface BoardCodeFileChangeDocument {
  readonly path:         string;
  readonly linesAdded:   number | null;
  readonly linesRemoved: number | null;
}

/** From forge 7.2: a change of the code between two commits, its commits oldest first and the files it touches in path order. */
export interface BoardCodeChangeDocument {
  readonly fromCommit: string;
  readonly toCommit:   string;
  readonly commits:    readonly BoardCodeCommitDocument[];
  readonly files:      readonly BoardCodeFileChangeDocument[];
}

/**
 * From forge 7.2: what the user reviews at Approve the code, read from git when the board is read: the branch and its commit as forge's
 * repository has it, the change against the line it lands on, how far behind that line it is, and the worktree's uncommitted paths. Each
 * fact is `null` where git cannot tell.
 */
export interface BoardCodeSummaryDocument {
  readonly branch:                  string;
  /** The line the ticket lands on. */
  readonly target:                  string;
  readonly branchCommit:            string | null;
  readonly commitsBehind:           number | null;
  /** From where the branch left the target to the branch's commit. */
  readonly change:                  BoardCodeChangeDocument | null;
  /** The uncommitted paths of forge's worktree of the ticket, untracked files not ignored included; approving them asks a confirm. */
  readonly uncommittedPaths:        readonly string[] | null;
  /** Whether the branch's commit descends from the commit the review started at; one that does not asks a confirm. `null` before a review starts. */
  readonly descendsFromReviewStart: CommitDescentDocument | null;
}

/** From forge 7.2: the gates the code last passed: the phase of the ticket's newest green run and whether it judged the branch's tree as it is now. */
export interface BoardCodeGatesDocument {
  /** `null` before any gate run passed. */
  readonly greenPhase:     GatePhase | null;
  /** `null` where git cannot read the branch's tree, or no run passed. */
  readonly greenIsCurrent: boolean | null;
}

/** From forge 7.2: the review of the code under way, how it started, on which commit and when; the stamp is only ever shown. */
export interface BoardCodeReviewStartDocument {
  readonly how:       CodeReviewStart;
  readonly commit:    string;
  readonly startedAt: string;
}

/**
 * From forge 7.2: why the code is put before the user again. An agent's change at the merge names its merge commit and its lines against the
 * board's threshold; `resolution` is that change, from the commit signed off to the one put before the user, with the merge's own
 * resolution measured against git's automatic merge.
 */
export interface BoardCodeAskedAgainDocument {
  readonly because:        CodeAskedAgainCause;
  readonly signedCommit:   string;
  readonly putBeforeUser:  string;
  readonly mergeCommit:    string | null;
  readonly changedLines:   number | null;
  readonly thresholdLines: number | null;
  readonly resolution:     BoardCodeChangeDocument | null;
}

/** From forge 7.2: a bring-up that was abandoned: why, where the branch went back to and from, the commits taken off and kept, and the paths dropped. */
export interface BoardAbandonedBringUpDocument {
  readonly because:         BringUpAbandonCause;
  readonly resetTo:         string;
  readonly leftAt:          string;
  readonly commitsTakenOff: number;
  readonly droppedPaths:    readonly string[];
}

/** From forge 7.2: a bring-up whose agent could not run, so it stalled: its job and how the job ended. */
export interface BoardBringUpStallDocument {
  readonly jobId:   string;
  readonly outcome: string;
  readonly cause:   string | null;
}

/** From forge 7.6: one gate a bring-up runs once its agent merged the main line in, by its name. */
export interface BoardBringUpGateDocument {
  readonly name:     string;
  readonly standing: BringUpGateStanding;
}

/** From forge 7.6: the gates a bring-up runs again, its phase's gates in run order as its run fixed them, or the pipeline's before it starts. */
export interface BoardBringUpGatesDocument {
  readonly phase: GatePhase;
  readonly gates: readonly BoardBringUpGateDocument[];
}

/** From forge 7.2: the notes of an earlier review of the code, kept as `code-approval-notes-<review>.md`, and the sign-off that wrote them. */
export interface BoardCodeReviewNotesDocument {
  readonly review:       number;
  readonly fileName:     string;
  readonly signedCommit: string;
  /** Only ever shown. */
  readonly signedAt:     string;
}

/** From forge 7.2: the user's moves forge takes at Approve the code now, in the order a view lists them. */
export type BoardCodeApprovalOfferDocument = 'code-approve' | 'code-review-as-it-is' | 'code-bring-up' | 'code-bring-up-abandon' | 'ticket-approval-move-past';

/**
 * From forge 7.2: a ticket at Approve the code, which `approval` also names for its files. `review` is N, the number of the review open or
 * last signed off; the stage's facts are set only in their stage, `abandonedBringUp` in the review it started and `askedAgain` in the pass
 * it started.
 */
export interface BoardTicketCodeApprovalDocument {
  readonly stage:            CodeApprovalStage;
  readonly review:           number;
  /** The bring-up's job while `bringing-up` or `bring-up-stalled`; `null` until the pass launches the job asked for. */
  readonly bringUpJobId:     string | null;
  readonly stall:            BoardBringUpStallDocument | null;
  /** From forge 7.6: the bring-up's gates while `bringing-up` or `bring-up-stalled`; `null` in every other stage. */
  readonly bringUpGates:     BoardBringUpGatesDocument | null;
  readonly reviewStart:      BoardCodeReviewStartDocument | null;
  readonly askedAgain:       BoardCodeAskedAgainDocument | null;
  readonly abandonedBringUp: BoardAbandonedBringUpDocument | null;
  readonly signedCommit:     string | null;
  /** When the user moved the ticket past Approve the code by hand; only ever shown. */
  readonly movedByHandAt:    string | null;
  readonly gates:            BoardCodeGatesDocument;
  /** `null` while forge reads no git for the board. */
  readonly summary:          BoardCodeSummaryDocument | null;
  /** The notes of every earlier review, oldest first. */
  readonly earlierNotes:     readonly BoardCodeReviewNotesDocument[];
  readonly offers:           readonly BoardCodeApprovalOfferDocument[];
}

/** From forge 7.2: one move the user made by hand on a ticket, with who and why: past a hook, a hook's red accepted, or past an approval. */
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

/** A step that changes the code: an agent's, or forge's own merge of the main line into the tree in Build or in Review. */
export type CodeChangingStepDocument =
  | 'builder'
  | 'merge-main-into-the-tree-in-build'
  | 'builder-fixes-the-merge'
  | 'merge-main-into-the-tree-in-review'
  | 'reviewer'
  | 're-review';

/** The part of Airlock merge that made a commit: forge's merge of the main line, an agent's change, the conflict re-review, the landing. */
export type AirlockMergePartDocument = 'merge-main-in' | 'agent-change' | 'conflict-re-review' | 'landing';

/**
 * Who a recorded commit belongs to, as the ticket's record names the run: a round of a step's, a hook's, a bring-up's or the Airlock's job,
 * User's run at the approval of the code (`approval` its step key, `review` its number) or at a hook done by User (`approval` the hook's id,
 * `review` `null`), or a move by hand. From forge 7.10.
 */
export type RecordedCommitMakerDocument =
  | { readonly kind: 'step'; readonly step: CodeChangingStepDocument; readonly round: number; readonly jobId: string }
  | { readonly kind: 'hook'; readonly hookId: string; readonly round: number; readonly jobId: string }
  | { readonly kind: 'bring-up'; readonly round: number; readonly jobId: string }
  | { readonly kind: 'airlock'; readonly part: AirlockMergePartDocument; readonly round: number; readonly jobId: string }
  | { readonly kind: 'person'; readonly approval: string; readonly review: number | null; readonly userId: 'USER' }
  | { readonly kind: 'by-hand'; readonly move: 'abandoned' | 'delivered-by-hand'; readonly userId: 'USER' };

/** The row whose no returned the work, by its step key or hook id, or Customs' check. From forge 7.10. */
export type ReturnedWorkSourceDocument = { readonly kind: 'row'; readonly rowId: string } | { readonly kind: 'customs' };

/** One `commit-recorded` entry of the ticket's `meta.json`: the commit a round of a run started from or ended on. From forge 7.10. */
export interface BoardTicketRecordedCommitDocument {
  readonly moment:     'start' | 'end';
  readonly madeBy:     RecordedCommitMakerDocument;
  /** The full object name; `null` only on an end that had no commit to read. */
  readonly commit:     string | null;
  /** On a start: what returned the work; `null` on an end and on a start the flow or User made. */
  readonly returnedBy: ReturnedWorkSourceDocument | null;
  readonly at:         string;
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
  /** From forge 7.2: present only while the ticket is at Approve the code. */
  readonly codeApproval?:     BoardTicketCodeApprovalDocument;
  /** From forge 7.2: every move the user made by hand on the ticket, oldest first. */
  readonly movesByHand:       readonly BoardTicketMoveByHandDocument[];
  /** From forge 7.10: the commits the ticket's record holds, in the order recorded; empty while the record cannot be used. */
  readonly recordedCommits:   readonly BoardTicketRecordedCommitDocument[];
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
