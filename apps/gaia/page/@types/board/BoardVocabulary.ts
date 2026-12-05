/**
 * The unions of the values the page's board contract carries, and the ordered lists a view iterates. Gaia's own, written out here, never
 * the forge's; the server maps its board model into them (`BoardDocumentMapUtil`), so a value the model gains is a compile error there.
 */

export type BoardTicketStatus = 'draft' | 'ready-for-review' | 'committed' | 'in-progress' | 'in-review' | 'reviewed' | 'delivered' | 'abandoned';

export type BoardTicketPriority = 'low' | 'normal' | 'high';

export type BoardTicketType = 'ticket' | 'bug' | 'research';

export type BoardTicketSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export type BoardTaskStatus = 'committed' | 'in-progress' | 'paused' | 'in-review' | 're-review' | 'reviewed' | 'delivered' | 'abandoned';

export type BoardDisplayState =
  | 'draft'
  | 'ready-for-review'
  | 'committed'
  | 'in-progress'
  | 'paused'
  | 'in-review'
  | 'reviewing'
  | 're-review'
  | 'reviewed'
  | 'delivered'
  | 'abandoned';

export type BoardDraftState = 'waiting' | 'researching' | 'resumable';

export type BoardJobState =
  | 'launching'
  | 'preparing'
  | 'running'
  | 'waiting-for-answer'
  | 'interrupted'
  | 'awaiting-answer'
  | 'in-customs'
  | 'gating'
  | 'merging-main'
  | 'merging'
  | 'landing'
  | 'stopping';

/** In the order the phases run. */
export const BOARD_GATE_PHASES = ['build', 'review', 'merge'] as const;

export type BoardGatePhase = (typeof BOARD_GATE_PHASES)[number];

/** In the order a view lists the roles. */
export const BOARD_PIPELINE_AGENT_ROLES = [
  'productOwner',
  'specAgent',
  'planAgent',
  'builder',
  'reviewer',
  'reReviewer',
  'conflictReReviewer',
  'pipelineAgent',
  'assistant',
] as const;

export type BoardPipelineAgentRole = (typeof BOARD_PIPELINE_AGENT_ROLES)[number];

/** From the least effort to the most. */
export const BOARD_AGENT_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;

export type BoardAgentEffort = (typeof BOARD_AGENT_EFFORTS)[number];

export type BoardAgentModel = 'haiku' | 'sonnet' | 'opus' | 'fable';

export type BoardHephaestusState = 'serving' | 'held-by-install-change' | 'restarting' | 'down';

/** Where the user left the board: `paused` starts no new job until the user's go. */
export type BoardHephaestusSetting = 'running' | 'paused';

export type BoardAttentionKind =
  | 'escalated-question'
  | 'question'
  | 'draft-ticket'
  | 'filing-draft'
  | 'review'
  | 'merge-accept'
  | 'ticket-held'
  | 'hook-wait'
  | 'sign-off'
  | 'code-asked-again'
  | 'bring-up-stalled';

export type BoardAttentionStampWord = 'opened' | 'filed' | 'ready since' | 'reviewed' | 'held since' | 'waiting since';

export type BoardAttentionActionLabel = 'Answer' | 'Ready' | 'Review' | 'Accept' | 'Open';

export type BoardTargetSubject = 'decision' | 'ticket' | 'draft' | 'job' | 'incident';

export type BoardInterruptionCause =
  | 'child-lost'
  | 'agent-crashed'
  | 'reboot'
  | 'answer-delivery'
  | 'usage-limit'
  | 'handoff-red'
  | 'forced-stop-refused'
  | 'authentication-failed'
  | 'talos-paused'
  | 'lease-ended'
  | 'network-outage'
  | 'forge-stopped'
  | 'forge-crashed';

/** What a waiting job follows: `nothing` resumes by itself at the next pass, `never` by no resume. */
export type BoardResumeWait = 'instruction' | 'answer' | 'decision' | 'nothing' | 'never';

export type BoardJobStopRequest = 'stop' | 'wind-down' | 'fresh';

export type BoardJobStopMode = 'stop' | 'wind-down';

export type BoardJobTurn = 'between-turns' | 'mid-turn';

export type BoardSubagentState = 'running' | 'ended';

export type BoardSessionLineRole = 'assistant' | 'user';

export type BoardLostLineKind = 'gate' | 'install';

export type BoardMergePrediction = 'clean' | 'conflicting' | 'prediction-failed';

/** The board command kinds a ticket may offer, the forge's own kind names. */
export type BoardOfferedCommandKind =
  | 'agent-look-again'
  | 'chart-range-set'
  | 'code-approve'
  | 'code-bring-up'
  | 'code-bring-up-abandon'
  | 'code-review-as-it-is'
  | 'decision-answer'
  | 'gate-profile-start'
  | 'gate-profile-stop'
  | 'intake-close'
  | 'intake-start'
  | 'job-fresh'
  | 'job-message'
  | 'job-stop'
  /** No forge offers these two any more, and no view names them; they leave with the contract's mirrored kinds. */
  | 'merge-accept'
  | 'merge-update'
  | 'pipeline-agent-advise'
  | 'pipeline-agent-set'
  | 'pipeline-apply'
  | 'pipeline-apply-cancel'
  | 'pipeline-assistant-set'
  | 'pipeline-check'
  | 'pipeline-constitution-edit'
  | 'pipeline-draft-discard'
  | 'pipeline-draft-edit'
  | 'pipeline-draft-undo'
  | 'pipeline-setup-agent'
  | 'pipeline-setup-answer'
  | 'pipeline-setup-billing'
  | 'pipeline-setup-resume'
  | 'pipeline-setup-start'
  | 'pipeline-setup-start-over'
  | 'pipeline-setup-step'
  | 'pipeline-document-agent-start'
  | 'pipeline-document-agent-message'
  | 'pipeline-document-agent-writes'
  | 'pipeline-document-agent-proposal'
  | 'pipeline-tools-set'
  | 'pipeline-update-start'
  | 'ticket-approval-move-past'
  | 'ticket-deliver-by-hand'
  | 'ticket-hold'
  | 'ticket-hook-move-past'
  | 'ticket-hook-red-accept'
  | 'ticket-hook-run-again'
  | 'ticket-network'
  | 'ticket-park'
  | 'ticket-priority'
  | 'ticket-ready'
  | 'ticket-sign-off'
  | 'ticket-track-set'
  | 'ticket-unhold'
  | 'track-bring-main-in'
  | 'track-kind-set'
  | 'track-kind-switch-cancel'
  | 'track-merge-to-main'
  | 'tracker-clear';

/** Both kinds run the board's gates. */
export type BoardTrackKind = 'normal' | 'proto';

export type BoardTrackMergeKind = 'merge-to-main' | 'bring-main-in';

/** `merging-to-main`: an open merge-to-main ticket freezes the track. */
export type BoardTrackState = 'open' | 'merging-to-main';

/** Whether a ticket's newest green was judged by the gate set its track runs now. */
export type BoardTicketGateSet = 'current' | 'an-earlier-set' | 'none-yet';

/** The commands a track offers, each offered or refused with the forge's sentence. */
export type BoardTrackCommandKind = 'track-merge-to-main' | 'track-bring-main-in' | 'track-kind-set' | 'track-kind-switch-cancel';

export type BoardPipelineApproval = 'tickets' | 'merge' | 'spec' | 'plan';

export type BoardBillingMode = 'subscription' | 'api';

/** The five steps a setup walks; its agent is chosen behind Billing. */
export type BoardSetupStep = 'billing' | 'research' | 'constitution' | 'pipeline' | 'apply';

/** Why an agent's program does not run: what the choice names, where the program lies, or how its run with its version arguments ended. */
export type BoardAgentProgramRefusalCause =
  | 'no-agent-chosen'
  | 'other-vendor'
  | 'no-machine-program'
  | 'billing-not-offered'
  | 'relative-path'
  | 'inside-forbidden-root'
  | 'batch-target'
  | 'not-there'
  | 'not-executable'
  | 'no-adapter'
  | 'did-not-start'
  | 'timed-out'
  | 'failed'
  | 'not-this-agent';

/** Where a pipeline runs a tool: a prepare step, a gate, or every job, as git is. */
export type BoardAgentToolUseKind = 'prepare' | 'gate' | 'every-job';

export type BoardSetupStepState = 'not-started' | 'in-progress' | 'done' | 'needs-recheck';

export type BoardSetupMode = 'setup' | 'update' | 'advise';

export type BoardFindingTopic = 'stack' | 'scripts' | 'conventions' | 'continuous-integration' | 'note';

export type BoardGateCandidacy = 'gate' | 'not-a-gate' | 'unsure';

export type BoardSetupQuestionStep = Extract<BoardSetupStep, 'research' | 'constitution' | 'pipeline'>;

export type BoardSetupQuestionSubjectKind = 'node' | 'gate' | 'rule' | 'finding';

/** What holds back a setup step's Continue: the agent's work or its open questions, or on Billing what the agent's launch lacks. */
export type BoardSetupContinueHoldKind =
  | 'agent-not-started'
  | 'agent-reading'
  | 'agent-writing'
  | 'agent-proposing'
  | 'questions-open'
  | 'agent-stopped'
  | 'no-agent-program'
  | 'billing-not-chosen'
  | 'api-key-not-set'
  | 'cap-invalid';

/** How the pipeline agent beside a board document writes it: each write held for User's word, or saved at once. */
export type BoardDocumentAgentWrites = 'ask-first' | 'auto-apply';

export type BoardSourceAnnotationKind = 'contributing' | 'research' | 'installed-default';

export type BoardEditAuthor = 'agent' | 'user';

export type BoardApplyRequestState = 'committing' | 'held' | 'refused';

export type BoardApplyRequestReason =
  | 'interrupted'
  | 'not-on-target-branch'
  | 'dirty-checkout'
  | 'target-file-held'
  | 'git-failed'
  | 'constitution-commit-unsigned'
  | 'constitution-commit-unexpected-paths'
  | 'constitution-moved'
  | 'pipeline-moved';

export type BoardCheckState = 'queued' | 'running' | 'checked' | 'cannot-run' | 'stopped';

export type BoardCheckedGateVerdict = 'green' | 'red' | 'cannot-run' | 'disagreeing';

export type BoardPipelineNodeKind =
  | 'ticket-creation'
  | 'human-ticket-review'
  | 'spec-writing'
  | 'human-spec-review'
  | 'plan-writing'
  | 'human-plan-review'
  | 'builder'
  | 'gates'
  | 'review'
  | 're-review'
  | 'merge-main-into-tree'
  | 'human-code-review'
  | 'ready-for-airlock'
  | 'airlock'
  | 'fast-forward-main';

export type BoardPipelineNodeMark = 'unchanged' | 'proposed' | 'changed' | 'new' | 'removed';

export type BoardMergePlacement = 'before-review' | 'before-human-code-review' | 'airlock';

export type BoardDerivedSettingsSource = 'last-worker' | 'builder';

export type BoardSwitchState = 'on' | 'off';

export type BoardNodeDialogTarget = 'agent-step' | 'review-step' | 'review-step-re-review' | 'merge-step' | 'merge-step-re-review' | 'gates-tab';

export type BoardEdgeTone = 'forward' | 'rollback' | 'loop';

export type BoardEdgeLabelKind =
  | 'all-green'
  | 'red-builder-fixes'
  | 'conflict-or-red-builder-fixes'
  | 'red-reviewer-fixes'
  | 'red-last-worker-fixes'
  | 'gates-again-after-re-review';

export type BoardInsertableStep = 'build-gates' | 'review' | 'human-code-review' | 'review-gates' | 're-review' | 'merge-gates' | 'airlock-re-review';

export type BoardOccupantKind = 'ticket' | 'draft';

export type BoardGateRowKind = 'prepare' | 'gate';

export type BoardChangeKind = 'changed' | 'new' | 'removed';

export type BoardFlowStage = 'proposal' | 'live' | 'editing';

export type BoardProfileRunState = 'queued' | 'running' | 'passed' | 'red' | 'cannot-run' | 'timed-out' | 'stopped';

export type BoardCacheReport = 'hit' | 'partial' | 'miss';

export type BoardStepKind = 'prepare' | 'gate';

export type BoardStepEnding = 'passed' | 'failed' | 'time-bound';

/** The pipeline records the live view's history shows. */
export type BoardPipelineHistoryKind =
  | 'pipeline-gate-added'
  | 'pipeline-gate-removed'
  | 'pipeline-gates-none'
  | 'pipeline-gates-ordered'
  | 'pipeline-prepare-step-set'
  | 'pipeline-approval-set'
  | 'pipeline-assistant-set'
  | 'pipeline-setup-opened'
  | 'pipeline-draft-discarded'
  | 'pipeline-setup-discarded'
  | 'hephaestus-set';

/** In the order a view offers them. */
export const BOARD_TICKET_WRITING_ROUTES = ['one-ticket', 'spec-then-plan'] as const;

export type BoardTicketWritingRoute = (typeof BOARD_TICKET_WRITING_ROUTES)[number];

/** In pipeline order: where two documents disagree, the later one wins. */
export const BOARD_TICKET_DOCUMENT_KINDS = ['spec', 'plan'] as const;

export type BoardTicketDocumentKind = (typeof BOARD_TICKET_DOCUMENT_KINDS)[number];

/** In the order a view offers them. */
export const BOARD_DOCUMENT_READING_RULES = ['always', 'if-person-approved', 'never'] as const;

export type BoardDocumentReadingRule = (typeof BOARD_DOCUMENT_READING_RULES)[number];

export type BoardProposalMode = 'ask-first' | 'auto-apply';

export type BoardDocumentStanding = 'unwritten' | 'drafting' | 'awaiting-review' | 'approved' | 'changed-since-approval' | 'out-of-date';

/** Where a ticket being written stands: the spec-then-plan route's stages, then the ticket's review. */
export type BoardDraftStage = 'spec' | 'spec-review' | 'plan' | 'plan-review' | 'ticket-review';

/** What of a draft's stage waits on the user: an agent's question, an agent's edit that waits for Apply, or the approval. */
export type BoardDraftWait = 'answer' | 'proposal' | 'approval';

export type BoardDocumentMessageState = 'queued' | 'sent' | 'applied' | 'withdrawn';

export type BoardDocumentProposalState = 'proposed' | 'applied' | 'discarded' | 'conflicted';

export type BoardDocumentAuthor = 'person' | 'agent';

export type BoardDocumentApprover = 'person' | 'pipeline';

/** `board`: the forge itself told the agent, such as an edit that conflicted. */
export type BoardDocumentMessageSender = 'person' | 'board';

export type BoardCommentView = 'preview' | 'code';

export type BoardEffectChange = 'adds' | 'changes' | 'removes' | 'unresolved';

export type BoardEffectReadingState = 'reading' | 'read' | 'failed';

export type BoardEffectUnresolvedReason = 'ambiguous' | 'no-match';

/** Where a hook of a ticket's wait stands: due, its run going on, passed, or stopped on a no that halts for User or a run that could not run. */
export type BoardHookStanding = 'due' | 'running' | 'passed' | 'said-no' | 'could-not-run';

export type BoardHookRunOutcome = 'said-yes' | 'said-no' | 'could-not-run';

/** User's moves on a hook a ticket waits on, each a command of its own; a no is passed only by its accept. */
export type BoardHookMoveKind = 'ticket-hook-run-again' | 'ticket-hook-move-past' | 'ticket-hook-red-accept';

/** Where a ticket at Approve the code stands: the choice before the review, the bring-up, a stalled one, the review, its end. */
export type BoardCodeApprovalStage = 'choosing' | 'bringing-up' | 'bring-up-stalled' | 'in-review' | 'signed-off' | 'moved-by-hand';

/** How a review of the code started: at once, as it is, after its bring-up, or after an abandoned one. */
export type BoardCodeReviewStart = 'up-to-date' | 'as-it-is' | 'brought-up-to-date' | 'bring-up-abandoned';

export type BoardBringUpAbandonCause = 'red-past-its-count' | 'cannot-resolve' | 'review-as-it-was-before' | 'stopped-by-user';

/** Where one gate of a bring-up's run stands; a gate after a red one never runs and stays `waiting`. */
export type BoardBringUpGateStanding = 'waiting' | 'running' | 'passed' | 'failed' | 'cannot-run';

/** Why the code is put before the user again: an agent's change at the merge, or a commit after the sign-off. */
export type BoardCodeAskedAgainCause = 'agent-change-at-the-merge' | 'changed-after-the-sign-off';

/** Each fact the approval of the code asks the user to confirm before the commit is taken. */
export type BoardCodeApprovalConfirm = 'uncommitted-changes' | 'not-descending-from-the-review-start';

/** The one fact going back from a stalled bring-up asks to confirm. */
export type BoardBringUpAbandonConfirm = 'drops-uncommitted-changes';

/** Whether one commit holds another in its history; `unknown` where git cannot tell. */
export type BoardCommitDescent = 'descends' | 'does-not-descend' | 'unknown';

/** The user's moves the forge takes at Approve the code now, in the order a view lists them. */
export type BoardCodeApprovalOffer = 'code-approve' | 'code-review-as-it-is' | 'code-bring-up' | 'code-bring-up-abandon' | 'ticket-approval-move-past';
