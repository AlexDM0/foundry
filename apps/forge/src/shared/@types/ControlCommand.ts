/**
 * One control a person, a UI or a relayed session can issue, as data: the only shape `src/services/control/ControlService.ts` applies.
 * Every value is plain JSON, so a command survives a Hatch file or an HTTP body unchanged; a body or request file is read before the
 * command is built, which carries its text. A ticket is named as it was written (`3`, `003`, `#3`), resolved inside the hold.
 */
import type {
  CommentAnchor,
  LineEdit,
  LineRange,
  ProposalMode
} from '../../domain/tracker-model/@types/ArtifactSession.ts';
import type { AgentAssignment, TaskAnnotation, TaskCorrection } from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { DecisionAnswerForm }                              from '../../domain/tracker-model/@types/Decision.ts';
import type { DraftNoteKind, DraftQuestionAsking }              from '../../domain/tracker-model/@types/Draft.ts';
import type { TicketDocumentKind }                              from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { GatePhase }                                       from '../../domain/tracker-model/@types/GatePhase.ts';
import type { JobStopMode, PictureReference }                   from '../../domain/tracker-model/@types/Job.ts';
import type { OptionNote }                                      from '../../domain/tracker-model/@types/OptionConsequences.ts';
import type {
  BoardDocument,
  DocumentAgentWrites,
  PipelineAgent,
  PipelineApproval,
  PipelineBilling,
  PipelineGate,
  PipelineStep,
  PipelineTool
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit, LeftDialogMove } from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type {
  PipelineSetupStep,
  ResearchFindingRecording,
  SetupAgentNotFound,
  SetupQuestionStep,
  SetupQuestionSubject
} from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { TaskStatus } from '../../domain/tracker-model/@types/Task.ts';
import type {
  AgentEffort,
  AgentModel,
  TicketPriority,
  TicketSize,
  TicketStatus,
  TicketType
} from '../../domain/tracker-model/@types/Ticket.ts';
import type { TicketLineChoice, TrackKind, TrackProposal } from '../../domain/tracker-model/@types/Track.ts';

export type ListEdit = 'replace' | 'add' | 'remove';

/** An option of a document agent's question as the agent writes it: only `label` is required, and at most one option is recommended. */
export interface DocumentQuestionOptionSubmission extends OptionNote {
  description?: string;
  recommended?: boolean;
}

export type WorktreeRepairStep = 'prune' | 'reinstall' | 'recreate' | 'unlock';

/** A chart axis as `range` writes it: each bound a timestamp, `start`, `now` or a signed offset from now, read against the hold's time. */
export type ChartRangeRequest =
  | { kind: 'automatic' }
  | { kind: 'window'; from: string; to: string; tickMinutes: number | null };

/** `tasks-and-log` keeps the tickets, as `clear` does; `everything` also deletes the tickets, the epics and the pictures, as `clear --all`. */
export type TrackerClearScope = 'tasks-and-log' | 'everything';

/**
 * What Hephaestus stamps on a ticket its Hatch filed: the filing job, from the Hatch folder's job record, and, on a worker's finding,
 * the tickets of that job (the finders), which the finding waits for.
 */
export interface FilingAdmission {
  filedByJob:       string;
  finderTicketIds?: string[];
}

/**
 * What User's resume of interrupted work names (decision 41): one job, one ticket (its interrupted job and its `interrupted:` hold), every
 * job that waits for an instruction with every `interrupted:` hold, or every job that ended on a network outage (decision 35).
 */
export type ResumeTarget = { jobId: string } | { ticketReference: string } | 'all' | 'network-outage';

/** A fact the approval of the code asks User to confirm before the commit is taken. */
export type CodeApprovalConfirm = 'uncommitted-changes' | 'not-descending-from-the-review-start';

/** One file User signs off, `null` for the code, at the version User saw; with none, at its current version. */
export interface TicketSignOffRequest {
  file:     string | null;
  version?: string;
}

export type ControlCommand =
  | {
    kind:           'ticket-add';
    title:          string;
    type:           TicketType;
    priority?:      TicketPriority;
    size?:          TicketSize;
    model?:         AgentModel;
    effort?:        AgentEffort;
    /** An existing track the ticket joins: it goes first in `epics`. */
    track?:         string;
    /** A proposed new track, realised when the ticket moves to committed. */
    trackProposal?: TrackProposal;
    dependsOn:      string[];
    epics:          string[];
    network:        string[];
    introducedBy:   string | null;
    foundInReview:  string | null;
    /** Null files the ticket template's body. */
    bodyText:       string | null;
    /** Set only by `Bouncer`'s admission of a relayed filing, never by a request: a request carrying it is refused. */
    admission?:     FilingAdmission;
  }
  | {
    kind:            'ticket-edit';
    ticketReference: string;
    title?:          string;
    /** The ticket's request in full, which replaces it; null leaves the request as it is. */
    requestText:     string | null;
  }
  /** User's new text of one of a ticket's files, while the file is at its step. */
  | { kind: 'artifact-edit'; ticketReference: string; fileName: string; text: string }
  /**
   * A worker hands over what its job folder holds; it names no file. `jobId` is stamped by `Bouncer`, and the folder is listed before the
   * hold into the context's `handedOverFolder`.
   */
  | { kind: 'artifact-hand-over'; jobId?: string }
  | { kind: 'ticket-depends'; ticketReference: string; edit: ListEdit; ticketIds: string[] }
  | { kind: 'ticket-priority'; ticketReference: string; priority: TicketPriority }
  | { kind: 'ticket-epic'; ticketReference: string; edit: ListEdit; epicKeys: string[] }
  | {
    kind:            'ticket-abandon';
    ticketReference: string;
    reason?:         string;
    branch?:         string;
    commit?:         string;
    tokens?:         number;
  }
  | { kind: 'ticket-ready'; ticketReferences: string[] }
  /** The filer's close of its drafts, judged by the board's ticket review switch. */
  | { kind: 'ticket-submit'; ticketReferences: string[] }
  /** Holds `parked:<kind>` (`parked:user` with no incident) and opens a `parked` decision; `reason` is what User should know. */
  | { kind: 'ticket-park'; ticketReference: string; reason: string; incidentId?: string }
  | { kind: 'incident-answer'; incidentId: string; text: string }
  | { kind: 'incident-note'; incidentId: string; text: string }
  | { kind: 'incident-escalate'; incidentId: string }
  | { kind: 'ticket-network'; ticketReference: string; domains: string[] }
  /** Sets the line of tickets no agent has picked up: the main line, an existing track or a proposed new track. */
  | { kind: 'ticket-track-set'; ticketReferences: string[]; line: TicketLineChoice }
  | { kind: 'track-merge-to-main'; epicKey: string }
  | { kind: 'track-bring-main-in'; epicKey: string }
  /** A `null` `afterTicketReference` switches now; a ticket switches inside the hold that lands that ticket on the track. */
  | { kind: 'track-kind-set'; epicKey: string; trackKind: TrackKind; afterTicketReference: string | null }
  | { kind: 'track-kind-switch-cancel'; epicKey: string }
  | { kind: 'ticket-hold'; ticketReference: string; reason: string }
  | { kind: 'ticket-unhold'; ticketReference: string }
  /** User's run again of a hook the ticket waits on, whose run ended with no yes, and User's move of the ticket past one; each says why. */
  | { kind: 'ticket-hook-run-again'; ticketReference: string; hookId: string; reason: string }
  /** User's sign-off of files at the approval the ticket waits at; `every-open-file` signs each file not signed off at its current version. */
  | { kind: 'ticket-sign-off'; ticketReference: string; signOffs: readonly TicketSignOffRequest[] | 'every-open-file' }
  | { kind: 'ticket-hook-move-past'; ticketReference: string; hookId: string; reason: string }
  /** User's accept of the red of a hook the ticket waits on, whose no halts for User; the log keeps who accepted which run's no and why. */
  | { kind: 'ticket-hook-red-accept'; ticketReference: string; hookId: string; reason: string }
  /** User's move by hand of the ticket past the approval it waits at, Approve the code included; the log keeps who moved it and why. */
  | { kind: 'ticket-approval-move-past'; ticketReference: string; reason: string }
  | { kind: 'epic-add'; key: string; title: string; bodyText: string }
  | { kind: 'draft-open'; title: string; request: string; owner: string }
  | { kind: 'draft-claim'; draftId: string; owner: string; forces: boolean }
  | { kind: 'draft-release'; draftId: string }
  | { kind: 'draft-note'; draftId: string; text: string; noteKind: DraftNoteKind }
  | { kind: 'draft-ask'; draftId: string; asking: DraftQuestionAsking }
  | { kind: 'draft-answer'; draftId: string; questionId: string; answer: string }
  | { kind: 'draft-drop'; draftId: string; itemId: string }
  | { kind: 'draft-close'; draftId: string; ticketReferences: string[] }
  | { kind: 'draft-abandon'; draftId: string; reason: string }
  | { kind: 'decision-answer'; decisionId: string; answer: DecisionAnswerForm }
  | { kind: 'hephaestus-pause' }
  /** Undoes a pause; resuming interrupted work is `interrupted-work-resume`. */
  | { kind: 'hephaestus-unpause' }
  | { kind: 'interrupted-work-resume'; target: ResumeTarget }
  /** Runtime only: sent to the live Hephaestus, which stops; the board is never changed by it. */
  | { kind: 'hephaestus-stop'; now: boolean }
  /** Runtime only: sent to the live Hephaestus, which hands the board to a successor on the code on disk. */
  | { kind: 'hephaestus-restart'; now: boolean }
  /** Runtime only: sent to the live Hephaestus, which has Talos quit cleanly and starts the right one; never relayed from a job. */
  | { kind: 'talos-restart' }
  | { kind: 'job-stop'; jobId: string; mode: Exclude<JobStopMode, 'fresh'> }
  /** `incidentId` names the incident the move handles, in the same hold; the orchestrator must name one. */
  | { kind: 'job-fresh'; jobId: string; incidentId?: string }
  | { kind: 'job-stop-all'; mode: Exclude<JobStopMode, 'fresh'> }
  /**
   * Code-implemented repairs of a ticket's worktree (design section 8.3): `git worktree prune`, the install line rerun by the next launch,
   * the worktree recreated from its branch after its changes are saved, a stale `index.lock` removed. `incidentId` as on `job-fresh`.
   */
  | { kind: 'worktree-repair'; ticketReference: string; step: WorktreeRepairStep; incidentId?: string }
  | { kind: 'gate-retry'; jobId: string; incidentId?: string }
  /** `pictures` name pictures uploaded to `POST /api/pictures` first; only a client holding the token sends them, and only to a product owner. */
  | { kind: 'job-message'; jobId: string; text: string; pictures?: PictureReference[]; incidentId?: string }
  /** With pictures the text may be blank. */
  | { kind: 'intake-start'; text: string; pictures?: PictureReference[] }
  /** Retired with the advise record: refused `setup-mode-retired`, kept while the contract names it. */
  | { kind: 'pipeline-agent-advise' }
  /** Relayed by a product owner without `jobId`: the role policy stamps its own job, from the Hatch folder. */
  | { kind: 'intake-close'; jobId?: string; proposedDraftSets: string[][] }
  /** The product owner's short title for its intake; relayed without `jobId` like `intake-close`. */
  | { kind: 'intake-title'; jobId?: string; title: string }
  /** An agent's notes for the options of the question it asks next; relayed without `jobId`, the role policy stamps its own job. */
  | { kind: 'question-options'; jobId?: string; question: string; options: OptionNote[] }
  | { kind: 'concurrency-set'; limit: number }
  /** Machine-wide, never a board change: Hephaestus writes `<monitor>/machine-limits.json`; applied to a board it is refused as runtime only. */
  | { kind: 'machine-agent-limit-set'; limit: number }
  | { kind: 'machine-agent-program-set'; vendor: string; programPath: string }
  | { kind: 'pipeline-prepare-step-set'; step: PipelineStep }
  /** With no `phases`, a new gate runs in every phase and a replaced one keeps its phases. */
  | { kind: 'pipeline-gate-add'; gate: PipelineGate; phases?: GatePhase[] }
  /** `names` is the whole new run order of the gates `phase` already runs. */
  | { kind: 'pipeline-gate-order'; phase: GatePhase; names: string[] }
  | { kind: 'pipeline-gates-none' }
  | { kind: 'pipeline-gate-remove'; name: string }
  | { kind: 'pipeline-approval-set'; approval: PipelineApproval; on: boolean }
  /** The board's switch for the Assistant; off also winds a live Assistant down at the end of its turn. */
  | { kind: 'pipeline-assistant-set'; on: boolean }
  // The agent's program was checked, and each tool found, before the command reached the board.
  | { kind: 'pipeline-agent-set'; agent: PipelineAgent; billing?: PipelineBilling }
  | { kind: 'pipeline-tools-set'; tools: PipelineTool[] | null }
  | { kind: 'agent-look-again' }
  /** The whole reach, each a repository path leading with `/`; an empty list clears it. */
  | { kind: 'pipeline-reach-set'; paths: string[] }
  /**
   * User's setup of the pipeline: it opens the setup record and its draft; `replacesUnreadablePipeline` lets Apply write over unreadable
   * versions. With no `agent` the check before the hold finds the machine's program, or sets `agentNotFound`, which no client sends.
   */
  | {
    kind:                       'pipeline-setup-start';
    agent?:                     PipelineAgent;
    agentNotFound?:             SetupAgentNotFound;
    billing?:                   PipelineBilling;
    replacesUnreadablePipeline: boolean;
  }
  | { kind: 'pipeline-setup-billing'; setupId: string; billing: PipelineBilling }
  | { kind: 'pipeline-setup-agent'; setupId: string; agent: PipelineAgent }
  /** `continue` finishes the current step; `open` shows a step already reached, as "Back" and a finished step's link do. */
  | { kind: 'pipeline-setup-step'; setupId: string; step: PipelineSetupStep; move: 'continue' | 'open' }
  | { kind: 'pipeline-setup-start-over'; setupId: string }
  /** Opens the record's pipeline agent again; when main moved, its snapshot moves to main's tip first. */
  | { kind: 'pipeline-setup-resume'; setupId: string }
  | { kind: 'pipeline-setup-answer'; setupId: string; questionId: string; answer: DecisionAnswerForm }
  /** `markdown` is the whole document; `draftedFrom` the SOURCES ticks; `revision` the constitution revision User saw. */
  | {
    kind:         'pipeline-constitution-edit';
    setupId:      string;
    revision:     number;
    markdown?:    string;
    draftedFrom?: Readonly<Record<string, boolean>>;
  }
  /** One command's edits of the pipeline's one draft, at the revision the sender saw: one change. It opens the draft where none is open. */
  | { kind: 'pipeline-edit'; revision: number; edits: readonly DraftEdit[] }
  /** The draft those edits would leave, stored nowhere: a dialog's check of a field as it changes. */
  | { kind: 'pipeline-edit-check'; revision: number; edits: readonly DraftEdit[] }
  /** Applies the draft as the next version. */
  | { kind: 'pipeline-update' }
  /**
   * The whole text of a board document written into the pipeline's draft, by User outside a job or by the pipeline agent beside the editor;
   * relayed without `jobId`, which the role policy stamps.
   */
  | { kind: 'pipeline-board-document-write'; jobId?: string; document: BoardDocument; markdown: string }
  /** User starts the pipeline agent beside one board document of the edit draft, its writes held for User's word or saved at once. */
  | { kind: 'pipeline-document-agent-start'; document: BoardDocument; writes: DocumentAgentWrites }
  /** User's chat turn to the pipeline agent beside a board document. */
  | { kind: 'pipeline-document-agent-message'; text: string }
  /** Switches how the pipeline agent beside a board document writes it: "Ask first" or "Auto-apply". */
  | { kind: 'pipeline-document-agent-writes'; writes: DocumentAgentWrites }
  /** User's word on the write the agent proposed under "Ask first": saved into the draft, or dropped. */
  | { kind: 'pipeline-document-agent-proposal'; move: 'apply' | 'discard' }
  /** A dialog left for another, with its unsaved values; "Add a hook" left the first time is given its reserved hook id. No change. */
  | { kind: 'pipeline-dialog-leave'; move: Extract<LeftDialogMove, { kind: 'leave' }> }
  /** A left dialog saved, cancelled or closed. No change. */
  | { kind: 'pipeline-dialog-drop'; move: Extract<LeftDialogMove, { kind: 'drop' }> }
  /** Drops the draft and its changes. */
  | { kind: 'pipeline-discard' }
  /**
   * Applies an earlier version's definition as the next version. A draft with changes is dropped only with `discardsDraft`, which a client
   * sends once it warned of the drop; else the rollback is refused.
   */
  | { kind: 'pipeline-rollback'; versionNumber: number; discardsDraft?: boolean }
  /** Retired with the update record: refused `setup-mode-retired`, kept while the contract names it. */
  | { kind: 'pipeline-update-start' }
  /** Retired with the setup record's own draft: each is refused `setup-mode-retired`, kept while the contract names it. */
  | { kind: 'pipeline-draft-edit'; setupId: string; draftRevision: number; edits: readonly unknown[] }
  | { kind: 'pipeline-draft-undo'; setupId: string; editId: string }
  | { kind: 'pipeline-draft-discard'; setupId: string }
  /** User's press: one gate in one phase, from the pipeline's one draft with `fromDraft`, else from the applied pipeline. */
  | { kind: 'gate-profile-start'; fromDraft: boolean; gateName: string; phase: GatePhase }
  | { kind: 'gate-profile-stop'; profileRunId: string }
  /** Stage 1 of an Apply of the draft at `draftRevision`; `resumesBoard` resumes a paused board once the pipeline is stored. */
  | { kind: 'pipeline-apply'; setupId: string; draftRevision: number; resumesBoard: boolean }
  | { kind: 'pipeline-apply-cancel'; setupId: string }
  /** User's press: Hephaestus runs the gates the draft changes or adds twice, in a fresh worktree of main, and tells the agent. */
  | { kind: 'pipeline-check'; setupId: string }
  /**
   * The pipeline agent's moves on the setup record it serves. Relayed without `jobId` or `setupId`: the role policy stamps its own job and
   * that job's setup, from the Hatch folder and the record.
   */
  | ({ kind: 'pipeline-finding-record'; jobId?: string; setupId?: string } & ResearchFindingRecording)
  /** `options` are the option texts in letter order, `a` first; `recommended` their letters. */
  | {
    kind:        'pipeline-question-ask';
    jobId?:      string;
    setupId?:    string;
    step:        SetupQuestionStep;
    subject:     SetupQuestionSubject | null;
    question:    string;
    context:     string;
    options:     string[];
    recommended: string[];
    multiple:    boolean;
  }
  /** The whole constitution each time, never a section: the setup's draft's `forge/constitution.md`. */
  | { kind: 'pipeline-constitution-draft'; jobId?: string; setupId?: string; markdown: string }
  /** The agent's edits of the setup's draft, of the closed kinds User's edits have: one change by the pipeline agent. */
  | { kind: 'pipeline-draft-propose'; jobId?: string; setupId?: string; edits: DraftEdit[] }
  /** The agent's suggestion that User may continue the step; it never moves a step. */
  | { kind: 'pipeline-step-ready'; jobId?: string; setupId?: string; step: SetupQuestionStep }
  /** Retired: refused with the verb that replaced it, kept while the contract's mapper names it. */
  | { kind: 'merge-accept'; ticketReference: string }
  /** Retired: refused with the verb that replaced it, kept while the contract's mapper names it. */
  | { kind: 'merge-update'; ticketReference: string }
  /** User's approval of the code at the branch's commit, with the review's notes as written; `confirmed` names each fact User confirmed. */
  | { kind: 'code-approve'; ticketReference: string; notes: string; confirmed: readonly CodeApprovalConfirm[] }
  /** "Bring up to date first" while User chooses, and "Run again" at a stalled bring-up. */
  | { kind: 'code-bring-up'; ticketReference: string }
  /** "Review it as it is" while User chooses. */
  | { kind: 'code-review-as-it-is'; ticketReference: string }
  /** "Review it as it was before" at a stalled bring-up: the bring-up is abandoned and the branch goes back. */
  | { kind: 'code-bring-up-abandon'; ticketReference: string; confirmed: readonly 'drops-uncommitted-changes'[] }
  /** The board's default chart axis, as `range` stores it. Only User's own surfaces send it: it is never relayed from a job. */
  | { kind: 'chart-range-set'; range: ChartRangeRequest }
  /** `clear`, refused while a job other than the Assistant is live. Only User's own surfaces send it: it is never relayed from a job. */
  | { kind: 'tracker-clear'; scope: TrackerClearScope }
  /**
   * Records a ticket User finished and landed outside Hephaestus, refused while a job of the ticket is live. The verb is refused while a
   * Hephaestus is live; the live Hephaestus applies this command in its own hold. Never relayed from a job.
   */
  | { kind: 'ticket-deliver-by-hand'; ticketReference: string; branch?: string; commit?: string }
  /**
   * User's moves on a ticket's documents, sent only from a client: no verb builds them. A save names the version it was made on, `null` for
   * the first; an approval the version approved; an applied proposal may carry User's own replacement lines, one list per edit.
   */
  | { kind: 'ticket-document-save'; ticketReference: string; document: TicketDocumentKind; baseVersion: number | null; markdown: string }
  | { kind: 'ticket-document-comment'; ticketReference: string; document: TicketDocumentKind; anchor: CommentAnchor | null; text: string }
  | { kind: 'ticket-document-comment-withdraw'; ticketReference: string; document: TicketDocumentKind; messageId: string }
  | { kind: 'ticket-document-proposal-apply'; ticketReference: string; document: TicketDocumentKind; proposalId: string; replacementLines?: string[][] }
  | { kind: 'ticket-document-proposal-discard'; ticketReference: string; document: TicketDocumentKind; proposalId: string }
  | { kind: 'ticket-document-mode-set'; ticketReference: string; document: TicketDocumentKind; mode: ProposalMode }
  | { kind: 'ticket-document-approve'; ticketReference: string; document: TicketDocumentKind; version: number }
  | { kind: 'ticket-document-effect-read'; ticketReference: string; document: TicketDocumentKind; version: number }
  /**
   * User's moves on the edit session of any markdown file of a ticket, known by the ticket and the file name, sent only from a client: the
   * spec's and the plan's files go to their documents' moves. A turn stop ends the running turn; Compact and Clear end the file's agent so its
   * next turn starts a fresh one with the file at its current version, after Compact with the conversation so far. Findings go to the agent
   * that made the file only.
   */
  | { kind: 'artifact-session-save'; ticketReference: string; fileName: string; baseVersion: number | null; markdown: string }
  | { kind: 'artifact-session-comment'; ticketReference: string; fileName: string; anchor: CommentAnchor | null; text: string }
  | { kind: 'artifact-session-comment-withdraw'; ticketReference: string; fileName: string; messageId: string }
  | { kind: 'artifact-session-proposal-apply'; ticketReference: string; fileName: string; proposalId: string; replacementLines?: string[][] }
  | { kind: 'artifact-session-proposal-discard'; ticketReference: string; fileName: string; proposalId: string }
  | { kind: 'artifact-session-mode-set'; ticketReference: string; fileName: string; mode: ProposalMode }
  | { kind: 'artifact-session-turn-stop'; ticketReference: string; fileName: string }
  | { kind: 'artifact-session-compact'; ticketReference: string; fileName: string }
  | { kind: 'artifact-session-clear'; ticketReference: string; fileName: string }
  | { kind: 'artifact-findings-send'; ticketReference: string; fileName: string; text: string }
  /** Ends the document agent's running turn and keeps its session; its queued messages then go on in order. */
  | { kind: 'ticket-document-turn-stop'; ticketReference: string; document: TicketDocumentKind }
  /**
   * A document agent's moves, relayed without `jobId`: Bouncer stamps its own job, whose role and ticket name the document, and Hephaestus
   * the commit of the agent's snapshot as `constitutionCommit`. A proposal names the version its edits were made on, `null` for the first
   * write, and `answers` the message it answers.
   */
  | {
    kind:                'ticket-document-agent-propose';
    jobId?:              string;
    constitutionCommit?: string;
    baseVersion:         number | null;
    edits:               LineEdit[];
    summary:             string;
    answers?:            string;
  }
  | { kind: 'ticket-document-agent-ready'; jobId?: string; constitutionCommit?: string }
  /** A document agent's question to User, on lines of the version it read, with two to four options. */
  | {
    kind:     'ticket-document-agent-ask';
    jobId?:   string;
    version:  number;
    lines:    LineRange;
    question: string;
    /** Why the agent asks, the facts behind the question; absent with none. */
    context?: string;
    options:  DocumentQuestionOptionSubmission[];
  }
  /** The by-hand kinds below are User's own verbs outside a job: never relayed from a job, never accepted by `POST /api/commands`. */
  | {
    kind:               'task-add';
    name:               string;
    ticketReference?:   string;
    reviewOfReference?: string;
    owner?:             string;
    note?:              string;
    tokens?:            number;
    startsNow:          boolean;
    movesTheLink:       boolean;
  }
  | { kind: 'task-move'; taskId: number; status: Exclude<TaskStatus, 'abandoned'>; movesAnyway: boolean; annotation: TaskAnnotation }
  | { kind: 'task-correct'; taskId: number; correction: TaskCorrection; movesAnyway: boolean; annotation: TaskAnnotation }
  | { kind: 'task-remove'; taskId: number }
  | { kind: 'log-note'; text: string }
  | { kind: 'namespace-set'; namespace: string }
  | { kind: 'ticket-link'; ticketReference: string; taskId: number; movesTheLink: boolean }
  | { kind: 'ticket-size'; ticketReference: string; size: TicketSize }
  | { kind: 'ticket-agent'; ticketReference: string; model?: AgentModel; effort?: AgentEffort }
  /** `causeTicketId` is the padded id the verb parsed, `null` to clear. */
  | { kind: 'ticket-introduced-by'; ticketReference: string; causeTicketId: string | null }
  /** With a review bar, the next reviewer's bar opens in the same hold. */
  | { kind: 'ticket-rereview'; ticketReference: string; reviewBar: AgentAssignment | null }
  /** Back to `committed` through the legality matrix. */
  | { kind: 'ticket-reopen'; ticketReference: string; branch?: string; commit?: string; reason?: string; tokens?: number }
  /** A committed ticket no job has taken goes back into `draft`, to be edited there. */
  | { kind: 'ticket-unready'; ticketReference: string }
  /** The documented override: any status, skipping the legality matrix. */
  | { kind: 'ticket-status-set'; ticketReference: string; status: TicketStatus; branch?: string; commit?: string; reason?: string; tokens?: number }
  | { kind: 'epic-edit'; key: string; title?: string; body?: { text: string; appends: boolean } }
  | { kind: 'epic-remove'; key: string };

export type ControlCommandKind = ControlCommand['kind'];

export type ControlCommandOf<Kind extends ControlCommandKind> = Extract<ControlCommand, { kind: Kind }>;

/** A document agent's moves through its Hatch: they act on the ticket document its job writes. */
export type DocumentAgentHatchCommand = ControlCommandOf<
  'ticket-document-agent-propose' | 'ticket-document-agent-ready' | 'ticket-document-agent-ask'
>;
