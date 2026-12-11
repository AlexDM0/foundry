/**
 * Words the Board's log records as sentences, so entries written by any version of the tool read alike: `status` through `wordedEntryOf`,
 * the page through `identifiedEntryOf`, which also carries every task and ticket id the record concerns, so a detail panel never reads ids
 * out of the sentence.
 */
import type { BringUpAbandonCause, CodeReviewStart } from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { IncidentDefaultCause }                 from '../../domain/tracker-model/@types/Incident.ts';
import type {
  JobStopMode,
  PipelineStepEnding,
  StartKind,
  StartOrigin
} from '../../domain/tracker-model/@types/Job.ts';
import type {
  AgentUsage,
  FlintBrainEndedReason,
  LogRecord,
  LogRecordContent,
  LogRecordFieldsOf,
  RetiredDispatcherState
} from '../../domain/tracker-model/@types/LogRecord.ts';
import type { TrackKind, TrackKindPendingCause, TrackMergeKind } from '../../domain/tracker-model/@types/Track.ts';
import type { ViewRange }                                        from '../../domain/tracker-model/@types/TrackerProgress.ts';
import { VocabularyUtil }                                        from '../../domain/tracker-model/utils/VocabularyUtil.ts';
import { TokenCountUtil }                                        from '../../lib/token-count/TokenCountUtil.ts';
import type { IdentifiedLogEntry, WordedLogEntry }               from '../../shared/@types/WordedLogEntry.ts';
import { HookPointPhraseUtil }                                   from './HookPointPhraseUtil.ts';
import type { MovedToStatus }                                    from './StatusWordingUtil.ts';
import { StatusWordingUtil }                                     from './StatusWordingUtil.ts';
import { TicketPhraseUtil }                                      from './TicketPhraseUtil.ts';

type TicketMoveKind = 'ticket-reopened' | 'ticket-started' | 'ticket-finished' | 'ticket-approved' | 'ticket-delivered';

const STATUS_REACHED_BY_MOVE_KIND: Readonly<Record<TicketMoveKind, MovedToStatus>> = {
  'ticket-reopened':  'committed',
  'ticket-started':   'in-progress',
  'ticket-finished':  'in-review',
  'ticket-approved':  'reviewed',
  'ticket-delivered': 'delivered',
};

const TRACK_KIND_TEXT: Readonly<Record<TrackKind, string>> = {
  normal: 'a normal track',
  proto:  'a proto-track',
};

const TRACK_MERGE_TEXT: Readonly<Record<TrackMergeKind, string>> = {
  'merge-to-main': 'to merge it to main',
  'bring-main-in': 'to bring main in',
};

const TRACK_KIND_PENDING_CAUSE_TEXT: Readonly<Record<TrackKindPendingCause, string>> = {
  'user':                   'User cancelled it',
  'ticket-left-the-track':  'its ticket left the track',
  'ticket-abandoned':       'its ticket was abandoned',
  'ticket-settled-by-hand': 'its ticket was settled by hand',
  'track-merged':           'the track merges to main',
};

/** The status a move by hand set, worded as the log words a status; a stored word no status spells is printed as it is. */
function statusSetByHandTextOf(status: string | undefined): string {
  if (status === undefined) return '';
  return `, so it is now ${VocabularyUtil.ticketStatusIsKnown(status) ? StatusWordingUtil.statusTextFor(status) : status}`;
}

function hookPointLeftTextOf(ticketId: string, left: LogRecordFieldsOf<'hook-point-left'>): string {
  const status = statusSetByHandTextOf(left.status);
  const hookPoint = HookPointPhraseUtil.hookPointTextOf(left.hookPoint);
  if (left.hookId !== undefined) return `Ticket #${ticketId} left the hook point ${hookPoint}: hook ${left.hookId} said no and returned the work`;
  const reason = left.reason === undefined || left.reason === '' ? '' : ` (${left.reason})`;
  return `Ticket #${ticketId} left the hook point ${hookPoint}: ${HookPointPhraseUtil.leavingTextOf(left.how)}${status}${reason}`;
}

/** Why a ticket's record holds it, as the hold logged the record's verdict. */
function unusableRecordTextOf(verdict: string): string {
  switch (verdict) {
    case 'absent':       return 'is missing from its storage';
    case 'damaged':      return 'was changed outside the program';
    case 'older-format': return 'is of an older format';
    case 'unreachable':  return 'cannot be reached in its storage';
    default:             return `cannot be used (${verdict})`;
  }
}

function trackProposalTextOf(ticketId: string, proposal: LogRecordFieldsOf<'ticket-track-proposal-set'>): string {
  if (proposal.epicKey === undefined) return `Ticket #${ticketId} proposes no new track`;
  const kindText   = proposal.trackKind === undefined ? '' : ` as ${TRACK_KIND_TEXT[proposal.trackKind]}`;
  const titleText  = proposal.title === undefined ? '' : ` (${proposal.title})`;
  const reasonText = proposal.reason === undefined ? '' : `: ${proposal.reason}`;
  return `Ticket #${ticketId} proposes the new track ${proposal.epicKey}${titleText}${kindText}${reasonText}`;
}

function retiredDispatcherStateTextOf(state: RetiredDispatcherState, runId: string | null): string {
  return runId === null ? state : `${state} (run ${runId})`;
}

function chartRangeTextOf(view: ViewRange): string {
  if (view.kind === 'auto') return 'automatic';
  const tick = view.tickMinutes === null ? '' : ` (tick ${view.tickMinutes}m)`;
  return `${view.from} → ${view.to}${tick}`;
}

/**
 * Formatted through `src/lib/token-count/TokenCountUtil.ts`, so the log and the chart's token column read in the same units. The cache-read
 * share is named beside the whole input because it is the figure that explains a long session and is invisible in a plain total.
 */
function agentStoppedTextOf(usage: AgentUsage): string {
  const label       = usage.agentLabel === undefined ? '' : ` "${usage.agentLabel}"`;
  const workflowRun = usage.workflowRunId === undefined ? '' : ` of workflow run ${usage.workflowRunId}`;
  return `Agent ${usage.agentId}${label} (${usage.agentType})${workflowRun} stopped: ${usage.apiCallCount} calls, `
    + `end context ${TokenCountUtil.formatTokenCount(usage.endContextTokens)}, `
    + `input ${TokenCountUtil.formatTokenCount(usage.totalInputTokens)} (cache read ${TokenCountUtil.formatTokenCount(usage.cacheReadInputTokens)}), `
    + `output ${TokenCountUtil.formatTokenCount(usage.outputTokens)}`;
}

function pipelineAppliedTextOf(setupId: string, applied: LogRecordFieldsOf<'pipeline-applied'>): string {
  const fieldGroups = [['changed', applied.changedFields], ['new', applied.newFields], ['removed', applied.removedFields]] as const;
  const changes     = fieldGroups.filter(([, fields]) => fields.length > 0).map(([change, fields]) => `${change} ${fields.join(', ')}`);
  return `Pipeline setup ${setupId} applied draft revision ${applied.revision}`
    + `${changes.length === 0 ? ', no field changed' : `: ${changes.join('; ')}`}`
    + `${applied.constitutionCommit === null ? '' : `; constitution committed as ${applied.constitutionCommit}`}`
    + `${applied.resumesBoard ? '; the board resumes' : ''}`;
}

function reviewRecordedTextOf(ticketId: string, review: LogRecordFieldsOf<'review-recorded'>): string {
  const findingWord = review.findings.length === 1 ? 'finding' : 'findings';
  return `Review ${review.round} of #${ticketId} recorded: ${review.verdict}, ${review.findings.length} ${findingWord}, `
    + `${review.totalReworkedCodeLines} lines of code reworked (${review.fixReworkedCodeLines} fixing, ${review.rebaseReworkedCodeLines} rebasing)`;
}

/** A stored `program` field: `machine`, or the path the forge alone runs. */
function agentProgramPhraseOf(program: string): string {
  return program === 'machine' ? 'the machine\'s program' : `the program ${program}`;
}

function epicsText(epicKeys: readonly string[]): string {
  if (epicKeys.length === 0) return 'no epic';
  return `${epicKeys.length === 1 ? 'epic' : 'epics'} ${epicKeys.join(', ')}`;
}

function sentenceOf(record: LogRecordContent): string {
  switch (record.kind) {
    case 'note':
      return record.fields.text;
    case 'ticket-filed':
      return `Ticket #${record.ticketId} filed: ${record.fields.title}`;
    case 'ticket-committed':
      return `Ticket #${record.ticketId} committed`;
    case 'ticket-submitted-for-review':
      return `Ticket #${record.ticketId} ready for review`;
    case 'ticket-unreadied':
      return `Ticket #${record.ticketId} unreadied`;
    case 'merge-queued':
      return `Ticket #${record.ticketId} queued to merge into ${record.fields.target}`;
    case 'sign-off':
      return `Ticket #${record.ticketId}: User signed off ${record.fields.file ?? 'the code'} at ${record.fields.version} for ${record.fields.approval}`;
    case 'recorded-commit-not-kept':
      return record.fields.commit === null
        ? `Ticket #${record.ticketId}: its kept commits were not dropped (${record.fields.gitMessage || 'git did not start'})`
        : `Ticket #${record.ticketId}: commit ${record.fields.commit} is recorded but not kept yet; the next sweep keeps it (${record.fields.gitMessage || 'git did not start'})`;
    case 'code-review-started':
      return `Ticket #${record.ticketId}: review ${record.fields.review} of the code started ${CODE_REVIEW_START_WORDS[record.fields.how]} at ${record.fields.commit}`;
    case 'code-bring-up-asked':
      return `Ticket #${record.ticketId}: its branch at ${record.fields.branchCommit} is to be brought up to date with ${record.fields.mainLineCommit} before review `
        + `${record.fields.review} of the code`;
    case 'code-bring-up-abandoned':
      return codeBringUpAbandonedTextOf(record.ticketId, record.fields);
    case 'code-asked-again':
      return codeAskedAgainTextOf(record.ticketId, record.fields);
    case 'ticket-reopened':
    case 'ticket-started':
    case 'ticket-finished':
    case 'ticket-approved':
    case 'ticket-delivered':
      return `Ticket #${record.ticketId} ${StatusWordingUtil.movedPhraseFor(STATUS_REACHED_BY_MOVE_KIND[record.kind])}`;
    case 'ticket-abandoned':
      return `Ticket #${record.ticketId} abandoned: ${record.fields.reason}`;
    case 'ticket-retitled':
      return `Ticket #${record.ticketId} renamed: ${record.fields.from} → ${record.fields.to}`;
    case 'ticket-rereviewed':
      return `Ticket #${record.ticketId} ${StatusWordingUtil.movedPhraseFor('in-review')}, round ${record.fields.round}`;
    case 'ticket-priority-changed':
      return `Ticket #${record.ticketId} priority ${record.fields.from} → ${record.fields.to}`;
    case 'ticket-size-changed':
      return record.fields.from === undefined
        ? `Ticket #${record.ticketId} sized ${record.fields.to}`
        : `Ticket #${record.ticketId} size ${record.fields.from} → ${record.fields.to}`;
    case 'ticket-dependencies-set': {
      const { dependsOn } = record.fields;
      return dependsOn.length === 0
        ? `Ticket #${record.ticketId} waits on no other ticket`
        : `Ticket #${record.ticketId} waits on ${TicketPhraseUtil.ticketReferencesText(dependsOn)}`;
    }
    case 'ticket-introduced-by-set':
      return record.fields.introducedBy === undefined
        ? `Ticket #${record.ticketId} introduced by no named ticket`
        : `Ticket #${record.ticketId} introduced by #${record.fields.introducedBy}`;
    case 'ticket-agents-changed':
      return `Ticket #${record.ticketId} agents ${TicketPhraseUtil.agentPairText(record.fields.from)} → ${TicketPhraseUtil.agentPairText(record.fields.to)}`;
    case 'ticket-held':
      return record.fields.reason === '' ? `Ticket #${record.ticketId} held` : `Ticket #${record.ticketId} held: ${record.fields.reason}`;
    case 'ticket-unheld':
      return `Ticket #${record.ticketId} unheld`;
    case 'ticket-record-held':
      return `Ticket #${record.ticketId} held: its record meta.json ${unusableRecordTextOf(record.fields.verdict)}`;
    case 'ticket-record-released':
      return `Ticket #${record.ticketId} no longer held: its record meta.json can be used again`;
    case 'ticket-interrupted-hold-lifted':
      return `Ticket #${record.ticketId} no longer held ${record.fields.hold}, as User asked to resume it`;
    case 'ticket-content-restored':
      return `Ticket #${record.ticketId} title and body restored to the content kept at its commit`;
    // The three retired kinds below are read in an older log and never logged: groups and release tickets became tracks.
    case 'ticket-release-marked':
      return `Ticket #${record.ticketId} marked as the release ticket of group ${record.fields.group}`;
    case 'ticket-release-cleared':
      return `Ticket #${record.ticketId} no longer marked as its group's release ticket`;
    case 'ticket-grouped':
      return `Ticket #${record.ticketId} in group ${record.fields.group}`;
    case 'ticket-track-proposal-set':
      return trackProposalTextOf(record.ticketId, record.fields);
    case 'ticket-epics-set':
      return `Ticket #${record.ticketId} belongs to ${epicsText(record.fields.epics)}`;
    case 'ticket-network-set':
      return record.fields.domains.length === 0
        ? `Ticket #${record.ticketId} needs no network`
        : `Ticket #${record.ticketId} network: ${record.fields.domains.join(', ')}`;
    case 'ticket-documents-opened':
      return `Ticket #${record.ticketId} opened its spec and plan`;
    case 'ticket-document-versioned':
      return `The ${record.fields.document} of #${record.ticketId} is at version ${record.fields.number}, written by the ${record.fields.author}`;
    case 'ticket-document-approved': {
      const onSpecText = record.fields.onSpecNumber === undefined ? '' : ` on spec version ${record.fields.onSpecNumber}`;
      return `The ${record.fields.document} of #${record.ticketId} approved at version ${record.fields.number} by the ${record.fields.by}${onSpecText}`;
    }
    case 'ticket-document-message-queued':
      return `Message ${record.fields.messageId} queued for the agent of the ${record.fields.document} of #${record.ticketId}`;
    case 'ticket-document-proposed':
      return `The agent of the ${record.fields.document} of #${record.ticketId} proposed ${record.fields.proposalId}`;
    case 'ticket-document-proposal-settled':
      return `Proposal ${record.fields.proposalId} on the ${record.fields.document} of #${record.ticketId} ${record.fields.state}`;
    case 'ticket-document-mode-set':
      return `The agent of the ${record.fields.document} of #${record.ticketId} now works ${record.fields.mode}`;
    case 'ticket-document-snapshot-touched':
      return `Job ${record.fields.jobId}, the agent of the ${record.fields.document} of #${record.ticketId}, changed its read-only snapshot `
        + `(${record.fields.checks.join(', ')}) and ended`;
    case 'hook-point-entered':
      return `Ticket #${record.ticketId} waits at the hook point ${HookPointPhraseUtil.hookPointTextOf(record.fields.hookPoint)}: `
        + `${HookPointPhraseUtil.entryTextOf(record.fields.entry)}`;
    case 'hook-point-left':
      return hookPointLeftTextOf(record.ticketId, record.fields);
    case 'hook-run-again-asked':
      return `User asked hook ${record.fields.hookId} of #${record.ticketId} to run again `
        + `${HookPointPhraseUtil.hookPointTextOf(record.fields.hookPoint)} (${record.fields.reason})`;
    case 'hook-moved-past':
      return `User moved #${record.ticketId} past hook ${record.fields.hookId} ${HookPointPhraseUtil.hookPointTextOf(record.fields.hookPoint)} (${record.fields.reason})`;
    case 'hook-red-accepted':
      return `User accepted the red of hook ${record.fields.hookId} of #${record.ticketId}, run ${record.fields.jobId}, `
        + `${HookPointPhraseUtil.hookPointTextOf(record.fields.hookPoint)} (${record.fields.reason})`;
    case 'approval-moved-past': {
      const commitText = record.fields.commit === undefined ? '' : ` at ${record.fields.commit}`;
      return `User moved #${record.ticketId} past ${record.fields.approval} by hand${commitText} (${record.fields.reason})`;
    }
    case 'artifact-handed-over': {
      const storedText = record.fields.stored.length === 0 ? 'no new version' : record.fields.stored.join(', ');
      return `Job ${record.fields.jobId} handed over the files of the ${record.fields.rowId} step of #${record.ticketId}: ${storedText}`;
    }
    case 'ticket-check-command-restamped':
      return record.fields.command === null
        ? `Ticket #${record.ticketId} restamped with no check command`
        : `Ticket #${record.ticketId} restamped with the check command ${record.fields.command}`;
    case 'epic-added':
      return `Epic ${record.epicKey} added: ${record.fields.title}`;
    case 'epic-edited':
      return `Epic ${record.epicKey} edited: ${record.fields.title}`;
    case 'epic-removed':
      return `Epic ${record.epicKey} removed`;
    case 'epic-track-marked':
      return `Epic ${record.epicKey} became ${TRACK_KIND_TEXT[record.fields.trackKind]} as #${record.fields.byTicketId} was made ready`;
    case 'track-kind-set':
      return record.fields.afterTicketId === undefined
        ? `Track ${record.epicKey} became ${TRACK_KIND_TEXT[record.fields.trackKind]}`
        : `Track ${record.epicKey} became ${TRACK_KIND_TEXT[record.fields.trackKind]} as #${record.fields.afterTicketId} landed on it`;
    case 'track-kind-pending-set':
      return `Track ${record.epicKey} becomes ${TRACK_KIND_TEXT[record.fields.trackKind]} once #${record.fields.afterTicketId} lands on it`;
    case 'track-kind-pending-cleared':
      return `Track ${record.epicKey} keeps its kind: the waiting switch went, as ${TRACK_KIND_PENDING_CAUSE_TEXT[record.fields.cause]}`;
    case 'track-merge-filed':
      return `Track ${record.epicKey} filed #${record.fields.ticketId} ${TRACK_MERGE_TEXT[record.fields.trackMerge]}`;
    case 'track-merged-to-main':
      return `Track ${record.epicKey} merged to main at ${record.fields.commit}, delivering ${TicketPhraseUtil.ticketReferencesText(record.fields.ticketIds)}`;
    case 'draft-opened':
      return `Draft ${record.draftId} opened by ${record.fields.owner}: ${record.fields.title}`;
    case 'draft-claimed':
      return record.fields.takenFrom === undefined
        ? `Draft ${record.draftId} claimed by ${record.fields.owner}`
        : `Draft ${record.draftId} taken over by ${record.fields.owner} from ${record.fields.takenFrom}`;
    case 'draft-released':
      return `Draft ${record.draftId} released by ${record.fields.owner}`;
    case 'draft-closed':
      return `Draft ${record.draftId} closed into ${TicketPhraseUtil.ticketReferencesText(record.fields.ticketIds)}`;
    case 'draft-abandoned':
      return `Draft ${record.draftId} abandoned: ${record.fields.reason}`;
    case 'draft-note-added':
      return `Draft ${record.draftId} noted ${record.fields.noteKind} ${record.fields.noteId}`;
    case 'draft-question-asked':
      return record.fields.underQuestionId === undefined
        ? `Draft ${record.draftId} asked ${record.fields.questionId}`
        : `Draft ${record.draftId} asked ${record.fields.questionId} under ${record.fields.underQuestionId}`;
    case 'draft-question-answered':
      return `Draft ${record.draftId} ${record.fields.questionId} answered: ${record.fields.answer}`;
    case 'draft-item-dropped':
      return `Draft ${record.draftId} dropped ${record.fields.itemId}`;
    case 'pipeline-setup-opened':
      return `Pipeline setup ${record.setupId} opened: ${record.fields.mode}${record.fields.replacesUnreadablePipeline ? ', replacing the unreadable pipeline' : ''}`;
    case 'pipeline-setup-billing-set':
      return `Pipeline setup ${record.setupId} billing set to ${record.fields.mode}`
        + `${record.fields.maxBudgetUsd === undefined ? '' : `, at most $${record.fields.maxBudgetUsd} a launch`}`;
    case 'pipeline-setup-agent-set':
      return `Pipeline setup ${record.setupId} agent set to ${record.fields.vendor}, ${agentProgramPhraseOf(record.fields.program)}`;
    case 'pipeline-setup-step-moved':
      return `Pipeline setup ${record.setupId} step ${record.fields.step} ${record.fields.state}, now at ${record.fields.currentStep}`
        + `${record.fields.needsRecheck.length === 0 ? '' : `; ${record.fields.needsRecheck.join(', ')} need a recheck`}`;
    case 'pipeline-setup-step-opened':
      return `Pipeline setup ${record.setupId} shows the ${record.fields.step} step`;
    case 'pipeline-step-ready-suggested':
      return `Pipeline setup ${record.setupId} agent suggests the ${record.fields.step} step is ready to continue`;
    case 'pipeline-setup-resumed':
      return `Pipeline setup ${record.setupId} resumed on ${record.fields.snapshotCommit}`
        + `${record.fields.changedPaths.length === 0 ? '' : `; changed on main: ${record.fields.changedPaths.join(', ')}`}`;
    case 'pipeline-snapshot-touched':
      return `Pipeline setup ${record.setupId} snapshot touched: ${record.fields.check} ${record.fields.reason}`;
    case 'pipeline-finding-recorded':
      return `Pipeline setup ${record.setupId} recorded finding ${record.fields.findingId} (${record.fields.topic})`;
    case 'pipeline-question-asked':
      return `Pipeline setup ${record.setupId} asked ${record.fields.questionId} at the ${record.fields.step} step`;
    case 'pipeline-question-answered':
      return `Pipeline setup ${record.setupId} ${record.fields.questionId} answered: ${record.fields.answer}`;
    case 'pipeline-constitution-set':
      return `Pipeline setup ${record.setupId} constitution revision ${record.fields.revision} by the ${record.fields.by}`;
    case 'pipeline-draft-edited':
      return `Pipeline setup ${record.setupId} draft revision ${record.fields.revision} by the ${record.fields.by}: `
        + record.fields.editIds.map((editId, index) => `${editId} ${record.fields.fields[index] ?? ''}`.trimEnd()).join(', ');
    case 'pipeline-draft-undone':
      return `Pipeline setup ${record.setupId} undid ${record.fields.editId} (${record.fields.field}), draft revision ${record.fields.revision}`;
    case 'pipeline-draft-discarded':
      return `Pipeline setup ${record.setupId} discarded the draft's changes, draft revision ${record.fields.revision}`;
    case 'pipeline-setup-discarded':
      return `Pipeline setup ${record.setupId} discarded`;
    case 'gate-profile-requested':
      return `Gate profile ${record.profileRunId} queued: ${record.fields.gateName} in the ${record.fields.phase} phase`
        + `${record.fields.setupId === null ? '' : `, from pipeline setup ${record.fields.setupId}`}`;
    case 'gate-profiled':
      return `Gate profile ${record.profileRunId} of ${record.fields.gateName} in the ${record.fields.phase} phase ended ${record.fields.state} `
        + `after ${record.fields.elapsedMilliseconds} ms`;
    case 'gate-profile-stopped':
      return `Gate profile ${record.profileRunId} of ${record.fields.gateName} in the ${record.fields.phase} phase stopped, with no result`;
    case 'pipeline-check-requested':
      return `Pipeline setup ${record.setupId} check of draft revision ${record.fields.revision} queued: ${record.fields.gateNames.join(', ')}`;
    case 'pipeline-apply-requested':
      return `Pipeline setup ${record.setupId} Apply of draft revision ${record.fields.revision} waits for the constitution commit`
        + `${record.fields.resumesBoard ? ', then resumes the board' : ''}`;
    case 'pipeline-apply-held':
      return `Pipeline setup ${record.setupId} Apply held: ${record.fields.reason}`
        + `${record.fields.blockingFiles.length === 0 ? '' : `, blocked by ${record.fields.blockingFiles.join(', ')}`}`;
    case 'pipeline-apply-refused':
      return `Pipeline setup ${record.setupId} Apply refused: ${record.fields.reason}${record.fields.gitFailure === null ? '' : ` (${record.fields.gitFailure})`}`;
    case 'pipeline-apply-cancelled':
      return `Pipeline setup ${record.setupId} Apply of draft revision ${record.fields.revision} cancelled while ${record.fields.state}`;
    case 'pipeline-applied':
      return pipelineAppliedTextOf(record.setupId, record.fields);
    case 'review-bar-started':
      return `Review row #${record.taskId} started: ${record.fields.name}`;
    case 'review-bar-closed':
      return `Closed the review row #${record.taskId}, delivered: ${record.fields.name}`;
    case 'review-recorded':
      return reviewRecordedTextOf(record.ticketId, record.fields);
    case 'chart-range-set':
      return `Chart range: ${chartRangeTextOf(record.fields.view)}`;
    case 'concurrency-limit-set':
      return `Concurrency limit set to ${record.fields.limit}`;
    case 'hephaestus-set':
      return `Hephaestus set to ${record.fields.state}`;
    case 'dispatcher-set':
      return `Dispatcher set to ${retiredDispatcherStateTextOf(record.fields.state, record.fields.runId)}`;
    case 'pipeline-prepare-step-set':
      return `Prepare step ${record.fields.name} set to ${record.fields.run}`;
    case 'pipeline-draft-changed':
      return `Pipeline draft revision ${record.fields.revision} by the ${record.fields.by === 'pipeline-agent' ? 'pipeline agent' : 'user'}, `
        + `${record.fields.changeCount} ${record.fields.changeCount === 1 ? 'change' : 'changes'}`;
    case 'pipeline-draft-dropped':
      return `Pipeline draft dropped with ${record.fields.changeCount} ${record.fields.changeCount === 1 ? 'change' : 'changes'}`;
    case 'pipeline-document-edit-held':
      return `Edit of ${record.fields.document} by job ${record.jobId} held for User`;
    case 'pipeline-document-edit-discarded':
      return `Edit of ${record.fields.document} by job ${record.jobId} discarded by User`;
    case 'pipeline-version-applied':
      return record.fields.application === 'rollback'
        ? `Pipeline version ${record.fields.versionNumber} applied, rolled back to version ${record.fields.rolledBackTo ?? ''}`.trimEnd()
          + (record.fields.changeCount === 0 ? '' : `; the draft's ${record.fields.changeCount} ${record.fields.changeCount === 1 ? 'change was' : 'changes were'} discarded`)
        : `Pipeline version ${record.fields.versionNumber} applied with ${record.fields.changeCount} ${record.fields.changeCount === 1 ? 'change' : 'changes'}`;
    case 'pipeline-gate-added':
      return `Gate ${record.fields.name} set to ${record.fields.run}`;
    case 'pipeline-gates-none':
      return 'No gates, on purpose';
    case 'pipeline-gate-removed':
      return `Gate ${record.fields.name} removed`;
    case 'pipeline-gates-ordered':
      return `Gates of the ${record.fields.phase} phase ordered: ${record.fields.names.join(', ')}`;
    case 'pipeline-approval-set':
      return `Approval ${record.fields.approval} set ${record.fields.state}`;
    case 'pipeline-assistant-set':
      return `Assistant set ${record.fields.state}`;
    case 'pipeline-agent-set':
      return `Agent set to ${record.fields.vendor}, ${agentProgramPhraseOf(record.fields.program)}`;
    case 'pipeline-tools-set':
      return record.fields.paths.length === 0 ? 'Tools follow the pipeline' : `Tools set to ${record.fields.paths.join(' ')}`;
    case 'pipeline-reach-set':
      return record.fields.paths.length === 0 ? 'Reach cleared' : `Reach set to ${record.fields.paths.join(' ')}`;
    case 'branch-namespace-set':
      return `Branch namespace set to ${record.fields.namespace}`;
    case 'check-command-set':
      return record.fields.command === null ? 'Check command cleared' : `Check command set to ${record.fields.command}`;
    case 'install-command-set':
      return `Install command set to ${record.fields.command}`;
    case 'checks-definition-files-set':
      return record.fields.patterns.length === 0
        ? 'Checks definition files cleared'
        : `Checks definition files set to ${record.fields.patterns.join(' ')}`;
    case 'gate-key-command-set':
      return record.fields.command === null ? 'Gate key command cleared' : `Gate key command set to ${record.fields.command}`;
    case 'gate-cache-paths-set':
      return record.fields.paths.length === 0 ? 'Gate cache paths cleared' : `Gate cache paths set to ${record.fields.paths.join(' ')}`;
    case 'gate-ran':
      return record.fields.cached ? `Gate on tree ${record.fields.tree} passed, from the cache` : `Gate on tree ${record.fields.tree} ${record.fields.outcome}`;
    case 'pipeline-step-ran':
      return pipelineStepRanTextOf(record.fields);
    case 'tracker-cleared':
      return 'Tracker cleared';
    case 'agent-stopped':
      return agentStoppedTextOf(record.fields);
    case 'flint-brain-ended':
      return flintBrainEndedTextOf(record.fields);
    case 'hephaestus-started':
      return `Hephaestus started on code ${record.fields.codeVersion}, install version ${record.fields.installVersion}`;
    case 'hephaestus-stopped':
      return record.fields.reason === 'handed-over' ? 'Hephaestus handed the board over to its successor' : 'Hephaestus stopped';
    case 'start-classified':
      return startClassifiedTextOf(record.fields);
    case 'restart-failed':
      return `Hephaestus restart to code ${record.fields.successorCodeVersion} failed at ${record.fields.step}: ${record.fields.error}; the old Hephaestus keeps driving`;
    case 'job-launched':
      return jobLaunchedTextOf(record.jobId, record.fields);
    case 'job-interrupted':
      return `Job ${record.jobId} interrupted (${record.fields.cause}) in child instance ${record.fields.childInstance}`;
    case 'job-resumed': {
      const instruction = record.fields.instructed === true ? ', as User asked' : '';
      return `Job ${record.jobId} resumed in child instance ${record.fields.childInstance} after ${record.fields.cause}${instruction}`;
    }
    case 'job-resume-instructed':
      return `User asked to resume job ${record.jobId}, interrupted in child instance ${record.fields.childInstance}`;
    case 'job-line-lost':
      return `Job ${record.jobId} lost its ${record.fields.line} line (${record.fields.cause}); it runs again once User resumes the job`;
    case 'usage-limit-hit':
      return `Job ${record.jobId} hit the ${record.fields.window} usage limit; nothing launches or resumes before ${record.fields.resetsAt}`;
    case 'job-ended':
      return jobEndedTextOf(record.jobId, record.fields);
    case 'job-stop-requested':
      return `User asked job ${record.jobId} to ${JOB_STOP_MODE_PHRASES[record.fields.mode]}`;
    case 'job-not-launched':
      return `Job ${record.jobId} not launched: ${record.fields.cause}${record.fields.programPath === null ? '' : ` (${record.fields.programPath})`}`;
    case 'job-launch-retried':
      return `Job ${record.jobId} launches again`;
    case 'job-messaged':
      return `Message for job ${record.jobId}: ${record.fields.text}`;
    case 'job-reopened': {
      const sender = record.fields.byHephaestus === true ? 'Hephaestus\'s' : 'User\'s';
      return `Job ${record.jobId} reopened in child instance ${record.fields.childInstance} for ${sender} message: ${record.fields.text}`;
    }
    case 'intake-titled':
      return `Intake of job ${record.jobId} titled: ${record.fields.title}`;
    case 'worktree-repaired':
      return `Worktree of #${record.ticketId} repaired: ${record.fields.step}${record.fields.patchPath === null ? '' : `, its changes saved to ${record.fields.patchPath}`}`;
    case 'decision-opened':
      return `Decision ${record.decisionId} opened: ${record.fields.kind}${ticketsSuffixOf(record.fields.ticketIds)}${jobSuffixOf(record.fields.jobId)}`;
    case 'decision-answered':
      return decisionAnsweredTextOf(record.decisionId, record.fields.answer);
    case 'decision-withdrawn':
      return `Decision ${record.decisionId} withdrawn: ${record.fields.reason}`;
    case 'incident-opened':
      return `Incident ${record.incidentId} opened: ${record.fields.kind}${ticketsSuffixOf(record.fields.ticketIds)}${jobSuffixOf(record.fields.jobId)}`;
    case 'incident-handled':
      return `Incident ${record.incidentId} handled by ${record.fields.move}`;
    case 'incident-defaulted':
      return `Incident ${record.incidentId} took its default, ${record.fields.move}, ${INCIDENT_DEFAULT_CAUSE_TEXT[record.fields.cause]}`;
    case 'incident-escalated':
      return `Incident ${record.incidentId} escalated to the user as decision ${record.fields.decisionId}`;
    case 'incident-noted':
      return `Note on incident ${record.incidentId}: ${record.fields.text}`;
    case 'incident-answered':
      return `Incident ${record.incidentId} answered: ${Object.values(record.fields.answer).join('; ')}`;
    case 'merge-started':
      return mergeStartedTextOf(record.jobId, record.fields);
    case 'merge-landed':
      return `Job ${record.jobId} ${record.fields.kind === 'landed' ? 'landed' : 'integrated'} ${record.fields.commit} on ${record.fields.target}`;
    case 'hatch-applied':
      return `Job ${record.jobId}'s relayed ${record.fields.commandKind} ${record.fields.requestId} answered ${record.fields.outcome}`;
  }
}

const JOB_STOP_MODE_PHRASES: Readonly<Record<JobStopMode, string>> = {
  'stop':      'stop',
  'wind-down': 'wind down',
  'fresh':     'make way for a fresh agent',
};

const INCIDENT_DEFAULT_CAUSE_TEXT: Readonly<Record<IncidentDefaultCause, string>> = {
  'turn-closed':   'when its delivery turn closed',
  'turn-budget':   'when its delivery turn reached its call budget',
  'no-assistant':  'while no Assistant could come up',
  'assistant-off': 'while the Assistant was off',
};

const FLINT_BRAIN_ENDING_PHRASES: Readonly<Record<FlintBrainEndedReason, string>> = {
  'time':        'stopped after its whole time',
  'stopped':     'was stopped',
  'usage-limit': 'stopped at the usage limit',
  'failed':      'failed',
};

const START_KIND_PHRASES: Readonly<Record<StartKind, string>> = {
  'first-start':        'for the first time',
  'handover':           'on a handover',
  'stopped-on-purpose': 'after a stop on purpose',
  'machine-went-down':  'after the machine went down',
  'crashed':            'after a crash',
};

const START_ORIGIN_PHRASES: Readonly<Record<StartOrigin, string>> = {
  user:      'User',
  successor: 'its predecessor',
};

function startClassifiedTextOf(start: LogRecordFieldsOf<'start-classified'>): string {
  const previous  = start.previousGeneration === undefined ? '' : ` (previous Hephaestus lock ${start.previousGeneration})`;
  const suspected = start.crashSuspected === true ? ', a crash suspected before it' : '';
  const crashLog  = start.crashLogNumber === undefined ? '' : `; crash log ${start.crashLogNumber} recorded`;
  return `Forge started by ${START_ORIGIN_PHRASES[start.startOrigin]} ${START_KIND_PHRASES[start.kind]}${previous}${suspected}${crashLog}`;
}

const PIPELINE_STEP_ENDING_PHRASES: Readonly<Record<PipelineStepEnding, string>> = {
  'passed':     'passed',
  'failed':     'failed',
  'cannot-run': 'could not run',
  'time-bound': 'was stopped at its time bound',
};

/** A step with no phase is a job's install step, which runs before any gate run. */
function pipelineStepRanTextOf(step: LogRecordFieldsOf<'pipeline-step-ran'>): string {
  const kindAndName = step.phase === undefined
    ? `Install step ${step.stepName}`
    : `${step.stepKind === 'prepare' ? 'Prepare step' : 'Gate'} ${step.stepName} in the ${step.phase} phase`;
  return `${kindAndName} ${PIPELINE_STEP_ENDING_PHRASES[step.ending]} after ${step.runMilliseconds} ms`;
}

/** Names no client: who started the run is the record's fact, not the sentence's. */
function flintBrainEndedTextOf(run: LogRecordFieldsOf<'flint-brain-ended'>): string {
  const calls = `${run.calls} model call${run.calls === 1 ? '' : 's'}`;
  return `Flint's brain ${FLINT_BRAIN_ENDING_PHRASES[run.endedReason]}, after ${calls} and ${TokenCountUtil.formatTokenCount(run.tokens)} tokens`;
}

function ticketsSuffixOf(ticketIds: readonly string[]): string {
  return ticketIds.length === 0 ? '' : ` for ${TicketPhraseUtil.ticketReferencesText(ticketIds)}`;
}

function jobSuffixOf(jobId: string | undefined): string {
  return jobId === undefined ? '' : ` (job ${jobId})`;
}

/** Answers are quoted as given, after the question they answer, in the order the decision asked them. */
function decisionAnsweredTextOf(decisionId: string, answer: Readonly<Record<string, string>>): string {
  const answers = Object.entries(answer).map(([question, text]) => `${JSON.stringify(question)}: ${JSON.stringify(text)}`);
  return `Decision ${decisionId} answered: ${answers.join('; ')}`;
}

function mergeStartedTextOf(jobId: string, started: LogRecordFieldsOf<'merge-started'>): string {
  const conflicts = started.predictedConflictFiles.length === 0 ? 'predicted clean' : `predicted to conflict in ${started.predictedConflictFiles.join(', ')}`;
  return `Job ${jobId} took the ${started.target} Airlock at ${started.target} ${started.targetTip}, branch ${started.branchTip}, ${conflicts}`;
}

/** How a review of the code started, as a phrase after "started". */
const CODE_REVIEW_START_WORDS: Readonly<Record<CodeReviewStart, string>> = {
  'up-to-date':         'on a branch up to date',
  'as-it-is':           'on the branch as it is',
  'brought-up-to-date': 'on the branch brought up to date',
  'bring-up-abandoned': 'on the branch as it was before its bring-up',
};

const BRING_UP_ABANDON_CAUSE_WORDS: Readonly<Record<BringUpAbandonCause, string>> = {
  'red-past-its-count':      'a gate stayed red past its count',
  'cannot-resolve':          'its agent could not resolve the merge',
  'review-as-it-was-before': 'User chose to review it as it was before',
  'stopped-by-user':         'User stopped it',
};

function codeBringUpAbandonedTextOf(ticketId: string, abandoned: LogRecordFieldsOf<'code-bring-up-abandoned'>): string {
  const dropped = abandoned.droppedPaths.length === 0 ? '' : `; dropped ${abandoned.droppedPaths.join(', ')}`;
  return `Ticket #${ticketId}: bring-up ${abandoned.jobId} abandoned, ${BRING_UP_ABANDON_CAUSE_WORDS[abandoned.because]}; the branch goes back from `
    + `${abandoned.leftAt} to ${abandoned.resetTo}, ${abandoned.commitsTakenOff} commits taken off and kept${dropped}`;
}

function codeAskedAgainTextOf(ticketId: string, asked: LogRecordFieldsOf<'code-asked-again'>): string {
  const why = asked.because === 'agent-change-at-the-merge'
    ? `an agent changed ${asked.changedLines === undefined ? 'lines git cannot count' : `${asked.changedLines} lines`} at the merge`
    : `the branch moved after the sign-off of ${asked.signedCommit}`;
  return `Ticket #${ticketId}: the code at ${asked.putBeforeUser} is asked again as review ${asked.review}, since ${why}`;
}

function jobLaunchedTextOf(jobId: string, launch: LogRecordFieldsOf<'job-launched'>): string {
  const role    = launch.role === null ? '' : ` (${launch.role})`;
  const tickets = launch.ticketIds.length === 0 ? '' : ` for ${TicketPhraseUtil.ticketReferencesText(launch.ticketIds)}`;
  const target  = launch.target === null ? '' : ` onto ${launch.target}`;
  const parent  = launch.parentJobId === null ? '' : ` under job ${launch.parentJobId}`;
  const request = launch.intakeText === undefined ? '' : ` for User's request: ${launch.intakeText}`;
  const hook    = launch.hookId === undefined ? '' : ` to run ${launch.hookId}`;
  return `Job ${jobId} launched: ${launch.kind}${role}${tickets}${target}${parent}${hook}, attempt ${launch.attempt}${request}`;
}

function jobEndedTextOf(jobId: string, ending: LogRecordFieldsOf<'job-ended'>): string {
  const cause  = ending.cause === undefined ? '' : ` (${ending.cause})`;
  const commit = ending.commit === undefined ? '' : ` at ${ending.commit}`;
  const denied = ending.deniedPermissions.length === 0 ? '' : `; denied ${ending.deniedPermissions.join(', ')}`;
  const findings = ending.findings === undefined || ending.findings.length === 0 ? '' : `; findings: ${ending.findings.join('; ')}`;
  return `Job ${jobId} ended ${ending.outcome}${cause}${commit}${denied}${findings}`;
}

function wordedEntryOf(record: LogRecord): WordedLogEntry {
  return { at: record.at, text: sentenceOf(record) };
}

function taskIdsConcernedBy(record: LogRecordContent): number[] {
  return 'taskId' in record ? [record.taskId] : [];
}

function ticketIdsConcernedBy(record: LogRecordContent): string[] {
  if (record.kind === 'ticket-dependencies-set') return [...new Set([record.ticketId, ...record.fields.dependsOn])];
  if (record.kind === 'ticket-introduced-by-set' && record.fields.introducedBy !== undefined) return [record.ticketId, record.fields.introducedBy];
  if (record.kind === 'draft-closed' || record.kind === 'job-launched' || record.kind === 'decision-opened' || record.kind === 'incident-opened') {
    return [...record.fields.ticketIds];
  }
  if (record.kind === 'track-merged-to-main') return [...record.fields.ticketIds];
  if (record.kind === 'track-merge-filed') return [record.fields.ticketId];
  if (record.kind === 'epic-track-marked') return [record.fields.byTicketId];
  if (record.kind === 'track-kind-pending-set') return [record.fields.afterTicketId];
  if (record.kind === 'track-kind-set' && record.fields.afterTicketId !== undefined) return [record.fields.afterTicketId];
  return 'ticketId' in record ? [record.ticketId] : [];
}

function identifiedEntryOf(record: LogRecord): IdentifiedLogEntry {
  if (record.kind === 'note') {
    return wordedEntryOf(record);
  }
  return {
    ...wordedEntryOf(record),
    taskIds:   taskIdsConcernedBy(record),
    ticketIds: ticketIdsConcernedBy(record),
  };
}

export const LogUtil = {
  identifiedEntryOf,
  sentenceOf,
  wordedEntryOf,
} as const;
