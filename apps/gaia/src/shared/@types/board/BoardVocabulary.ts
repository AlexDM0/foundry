/**
 * Gaia's own unions of the values a forge's board carries. Each is written out here, never taken from the forge's contract, and
 * `VocabularyMapUtil` maps each forge value into one, so a value a forge adds is a compile error in that util and nowhere else.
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

export type BoardTicketStage = 'build' | 'package-build' | 'package-review' | 'adapt' | 'review';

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

export type BoardGatePhase = 'build' | 'review' | 'merge';

export type BoardPipelineAgentRole =
  | 'productOwner'
  | 'specAgent'
  | 'planAgent'
  | 'builder'
  | 'reviewer'
  | 'reReviewer'
  | 'conflictReReviewer'
  | 'pipelineAgent'
  | 'assistant';

export type BoardForgeLevelAgentRole = Extract<BoardPipelineAgentRole, 'productOwner' | 'specAgent' | 'planAgent' | 'pipelineAgent' | 'assistant'>;

export type BoardEntityAgentRole = Exclude<BoardPipelineAgentRole, BoardForgeLevelAgentRole>;

export type BoardEntityKind = 'app' | 'package' | 'root';

export type BoardAgentEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export type BoardAgentModel = 'haiku' | 'sonnet' | 'opus' | 'fable';

export type BoardHephaestusState = 'serving' | 'held-by-install-change' | 'restarting' | 'down';

/** Where the user left the board: `paused` starts no new job until the user's go. */
export type BoardHephaestusSetting = 'running' | 'paused';

export type BoardAttentionKind = 'escalated-question' | 'question' | 'draft-ticket' | 'filing-draft' | 'review' | 'merge-accept';

export type BoardAttentionStampWord = 'opened' | 'filed' | 'ready since' | 'reviewed';

export type BoardAttentionActionLabel = 'Answer' | 'Ready' | 'Review' | 'Accept';

/** A tab of a forge's board, where a board route opens. */
export type BoardTabName = 'kanban' | 'waves' | 'progress' | 'epics' | 'tickets' | 'agents' | 'questions' | 'assistant' | 'intake' | 'pipeline';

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

/** What an interrupted job, or one whose lost line waits, follows: `nothing` resumes by itself at the next pass, `never` by no resume. */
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
  | 'decision-answer'
  | 'gate-profile-start'
  | 'gate-profile-stop'
  | 'intake-close'
  | 'intake-start'
  | 'job-fresh'
  | 'job-message'
  | 'job-stop'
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
  | 'pipeline-tools-set'
  | 'pipeline-update-start'
  | 'ticket-deliver-by-hand'
  | 'ticket-hold'
  | 'ticket-network'
  | 'ticket-park'
  | 'ticket-priority'
  | 'ticket-ready'
  | 'ticket-track-set'
  | 'ticket-unhold'
  | 'track-bring-main-in'
  | 'track-kind-set'
  | 'track-kind-switch-cancel'
  | 'track-merge-to-main'
  | 'tracker-clear';

/** The commands a track offers, each offered or refused with the forge's sentence. */
export type BoardTrackCommandKind = 'track-merge-to-main' | 'track-bring-main-in' | 'track-kind-set' | 'track-kind-switch-cancel';

export type BoardPipelineApproval = 'tickets' | 'merge' | 'spec' | 'plan';

export type BoardBillingMode = 'subscription' | 'api';

export type BoardSetupStep = 'agent' | 'billing' | 'research' | 'entities' | 'constitution' | 'design' | 'apply';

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

export type BoardFindingTopic = 'stack' | 'scripts' | 'conventions' | 'continuous-integration' | 'note' | 'layout';

export type BoardGateCandidacy = 'gate' | 'not-a-gate' | 'unsure';

export type BoardSetupQuestionStep = Extract<BoardSetupStep, 'research' | 'entities' | 'constitution' | 'design'>;

export type BoardSetupQuestionSubjectKind = 'node' | 'gate' | 'rule' | 'finding';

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
  | 'pipeline-moved'
  | 'entity-named-by-tickets'
  | 'entities-while-tickets-in-flight'
  | 'track-gates-moved'
  | 'track-edits-of-a-normal-track'
  | 'entities-beside-proto-tracks'
  | 'track-is-landing';

export type BoardCheckState = 'queued' | 'running' | 'checked' | 'cannot-run' | 'stopped';

export type BoardCheckedGateVerdict = 'green' | 'red' | 'cannot-run' | 'disagreeing';

export type BoardEntityRefusalReason =
  | 'more-than-one-root'
  | 'equal-homes'
  | 'reach-inside-another-home'
  | 'unknown-whitelist-key'
  | 'unknown-dependency-key'
  | 'whitelisted-entity-not-package'
  | 'whitelisted-package-without-review'
  | 'dependency-circle';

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

export type BoardAssignedBy = 'product-owner' | 'user';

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

export type BoardTicketWritingRoute = 'one-ticket' | 'spec-then-plan';

/** In pipeline order: where two documents disagree, the later one wins. */
export type BoardTicketDocumentKind = 'spec' | 'plan';

export type BoardDocumentReadingRule = 'always' | 'if-person-approved' | 'never';

export type BoardProposalMode = 'ask-first' | 'auto-apply';

export type BoardDocumentStanding = 'unwritten' | 'drafting' | 'awaiting-review' | 'approved' | 'changed-since-approval' | 'out-of-date';

/** Where a ticket being written stands: the spec-then-plan route's stages, then a ticket that waits for its review on either route. */
export type BoardDraftStage = 'spec' | 'spec-review' | 'plan' | 'plan-review' | 'ticket-review';

/** What of a draft's stage waits on the user: an agent's question, an agent's edit that waits for Apply, or the approval. */
export type BoardDraftWait = 'answer' | 'proposal' | 'approval';

export type BoardDocumentMessageState = 'queued' | 'sent' | 'applied' | 'withdrawn';

export type BoardDocumentProposalState = 'proposed' | 'applied' | 'discarded' | 'conflicted';

export type BoardDocumentAuthor = 'person' | 'agent';

export type BoardDocumentApprover = 'person' | 'pipeline';

/** `board`: the forge itself told the agent, such as an effect reading's result or an edit that conflicted. */
export type BoardDocumentMessageSender = 'person' | 'board';

export type BoardCommentView = 'preview' | 'code';

export type BoardEffectChange = 'adds' | 'changes' | 'removes' | 'unresolved';

export type BoardEffectReadingState = 'reading' | 'read' | 'failed';

export type BoardEffectUnresolvedReason = 'ambiguous' | 'no-match';
