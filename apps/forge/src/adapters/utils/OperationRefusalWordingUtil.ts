/**
 * Words an `OperationRefusal` for its channel: its own message, or its detail. A Board refusal carries only its reason code and facts, and
 * the install-version mismatch is worded as one paragraph, so a refusal is always one report.
 */
import type { JobMoveTarget }                                from '../../domain/tracker-model/@types/Job.ts';
import type { TaskStatus }                                   from '../../domain/tracker-model/@types/Task.ts';
import type { IncompleteTicket, ReadinessGap, TicketStatus } from '../../domain/tracker-model/@types/Ticket.ts';
import type { TrackKind }                                    from '../../domain/tracker-model/@types/Track.ts';
import type { BoardRefusalDetail, HookMoveOfUser }           from '../../domain/tracker-model/BoardRefusal.ts';
import { LEGAL_SOURCE_STATES_FOR_JOB_MOVE }                  from '../../domain/tracker-model/constants/JobMoveLegality.ts';
import { TICKET_STATUSES_WITH_EDITABLE_CONTENT }             from '../../domain/tracker-model/constants/Statuses.ts';
import { LEGAL_SOURCE_STATUSES_FOR_TICKET_STATUS }           from '../../domain/tracker-model/constants/TicketMoveLegality.ts';
import type { OptionNotesProblem }                           from '../../domain/tracker-model/utils/OptionConsequencesUtil.ts';
import { TicketMoveUtil }                                    from '../../domain/tracker-model/utils/TicketMoveUtil.ts';
import type { HoldJournalProblem }                           from '../../shared/@types/HoldJournalProblem.ts';
import type { RoleCommandRefusalReason }                     from '../../shared/@types/RoleCommandRefusalReason.ts';
import type { UnreadableTracker }                            from '../../shared/@types/UnreadableTracker.ts';
import { type BranchNamespaceRefusal, branchNamesOf }        from '../../shared/BranchNames.ts';
import type { OperationRefusal }                             from '../../shared/OperationRefusal.ts';
import type { OperationRefusalDetail }                       from '../../shared/OperationRefusal.ts';
import { BOARD_CONSTITUTION_PATH, boardDocumentPathOf }      from '../../shared/constants/BoardDocuments.ts';
import { PRODUCT_NAMES }                                     from '../../shared/constants/ProductNames.ts';
import { ROOT_OVERRIDE_VARIABLE }                            from '../../shared/constants/RootOverrideVariable.ts';
import { AgentProgramWordingUtil }                           from '../../shared/utils/AgentProgramWordingUtil.ts';
import { ConfinementRefusalWording }                         from '../ConfinementRefusalWording.ts';
import { ExecutableRefusalWording }                          from '../ExecutableRefusalWording.ts';
import { GitProblemWording }                                 from '../GitProblemWording.ts';
import { UnreadableRecordProblemWording }                    from '../UnreadableRecordProblemWording.ts';
import { OLDER_FORMAT_ADVICE }                               from '../constants/OlderFormatAdvice.ts';
import { HoldJournalProblemWording }                         from '../hold-journal/HoldJournalProblemWording.ts';
import { InstallManifestProblemWording }                     from '../install/InstallManifestProblemWording.ts';
import { LogFileProblemWording }                             from '../log/LogFileProblemWording.ts';
import { MachineConfigProblemWording }                       from '../machine-config/MachineConfigProblemWording.ts';
import { GateProfilesProblemWording }                        from '../pipeline/GateProfilesProblemWording.ts';
import { MainConstitutionProblemWording }                    from '../pipeline/MainConstitutionProblemWording.ts';
import { PipelineProblemWording }                            from '../pipeline/PipelineProblemWording.ts';
import { PipelineSetupProblemWording }                       from '../pipeline/PipelineSetupProblemWording.ts';
import { ProgressFileProblemWording }                        from '../progress/ProgressFileProblemWording.ts';
import { HookPointPhraseUtil }                               from './HookPointPhraseUtil.ts';
import { StatusWordingUtil }                                 from './StatusWordingUtil.ts';
import { TicketPhraseUtil }                                  from './TicketPhraseUtil.ts';

type InstallVersionMismatchDetail = Extract<OperationRefusalDetail, { kind: 'install-version-mismatch' }>;


type GitBelowFloorDetail = Extract<OperationRefusalDetail, { kind: 'git-below-floor' }>;

/**
 * Who reads the sentence: a person at the command line, or User through the API, in a client. User runs no command, so an
 * API sentence names what is wrong and, where an action exists, a neutral action, never a command line or a flag.
 */
type RefusalChannel = 'command-line' | 'api';

const TALOS_UNAVAILABLE_REASON_WORDING: Readonly<Record<Extract<OperationRefusalDetail, { kind: 'talos-unavailable' }>['reason'], string>> = {
  'endpoint-does-not-fit': 'cannot bind its endpoint on this platform; move the home folder to a shorter path',
  'start-refused':         'refused its start, as its log in the board\'s talos folder says',
  'not-serving':           'did not serve within its start wait',
};

const NOTHING_WAS_WRITTEN = 'Nothing was written.';

/** Why a move User made on a hook was not taken, by the move: each is taken only at the standings it fits. */
const HOOK_NOT_WAITING_TEXT_OF_MOVE: Readonly<Record<HookMoveOfUser, string>> = {
  'run-again':  'it was not run again: only a hook whose run ended with no yes runs again',
  'move-past':  'it was not moved past: a hook that runs, passed or said no is not moved past, and a no is accepted instead',
  'accept-red': 'its red was not accepted: only a hook whose no halts for User has a red to accept',
};

const HOOK_MOVE_DONE_TEXT_OF_MOVE: Readonly<Record<HookMoveOfUser, string>> = {
  'run-again':  'run again',
  'move-past':  'moved past',
  'accept-red': 'accepted on its red',
};

const EXAMPLE_TICKET_ID = '<id>';

const CHART_RANGE_BOUND_TEXT: Readonly<Record<'from' | 'to', string>> = { from: 'The start', to: 'The end' };

/** Why a held ticket's record cannot be used, as the end of a sentence. */
function heldRecordTextOf(verdict: 'absent' | 'damaged' | 'older-format' | 'unreachable'): string {
  switch (verdict) {
    case 'absent':       return 'is missing from its storage';
    case 'damaged':      return 'was changed outside the program';
    case 'older-format': return 'is of an older format';
    case 'unreachable':  return 'cannot be reached in its storage';
  }
}

function adviceFor(channel: RefusalChannel, commandLineAdvice: string, apiAdvice: string): string {
  return channel === 'command-line' ? commandLineAdvice : apiAdvice;
}

/** What puts a ticket past committed back into draft: its work stopped, the ticket reopened, then unreadied. */
function backIntoDraftPastCommittedAdviceOf(ticketId: string, channel: RefusalChannel): string {
  return adviceFor(
    channel,
    `An agent has picked it up: stop its work first (\`${PRODUCT_NAMES.PROGRAM} job stop <job>\`), `
      + `then reopen it (\`${PRODUCT_NAMES.PROGRAM} ticket reopen ${ticketId}\`) and put it back into draft.`,
    'An agent has picked it up: stop its work first, then reopen it and put it back into draft.'
  );
}

/** The sentences joined by a space, an empty one left out. */
function sentencesOf(...sentences: readonly string[]): string {
  return sentences.filter((sentence) => sentence !== '').join(' ');
}

/** `1 agent is`, `2 agents are`: the count, its noun and the verb agreeing with it. */
function countedText(count: number, singularNoun: string): string {
  return count === 1 ? `1 ${singularNoun} is` : `${count} ${singularNoun}s are`;
}

function legalSourcesText(targetStatus: TicketStatus): string {
  return LEGAL_SOURCE_STATUSES_FOR_TICKET_STATUS[targetStatus].join(' or ');
}

const READINESS_GAP_TEXT: Readonly<Record<ReadinessGap, string>> = {
  'acceptance-unnumbered': 'its `## Acceptance` holds no numbered item (acceptance-unnumbered)',
  'brief-missing':         'it has no `## Brief` with a non-blank line (brief-missing)',
  'report-missing':        'it has no `## Report` with a non-blank line (report-missing)',
  'wanted-missing':        'it has no `## Wanted` with a non-blank line (wanted-missing)',
  'spec-unapproved':       'its spec is not approved (spec-unapproved)',
  'plan-unapproved':       'its plan is not approved (plan-unapproved)',
  'plan-out-of-date':      'its plan was approved on an older spec (plan-out-of-date)',
};

function incompleteTicketText(incompleteTicket: IncompleteTicket): string {
  return `ticket #${incompleteTicket.ticketId} is incomplete: ${incompleteTicket.gaps.map((gap) => READINESS_GAP_TEXT[gap]).join(', and ')}`;
}

/** The statuses a ticket verb still reaches; Hephaestus makes every other lifecycle move, so those are named as `ticket status`. */
const OPTION_NOTES_PROBLEM_TEXT: Readonly<Record<OptionNotesProblem, string>> = {
  'not-an-object': 'is not a JSON object',
  'not-text':      'is not text, or it is blank',
  'not-a-list':    'is not a list with at least one item',
  'repeated':      'repeats the label of an earlier option',
  'unknown-key':   'is not a field of the notes: write question and options, each option with label, touches, tradeOff and acceptanceEffect',
};

const STATUSES_A_TICKET_VERB_REACHES: ReadonlySet<TaskStatus> = new Set(['committed', 're-review', 'abandoned']);

function ticketMoveArgumentsFor(ticketId: string, targetStatus: TaskStatus): string {
  return STATUSES_A_TICKET_VERB_REACHES.has(targetStatus) ? `${StatusWordingUtil.verbFor(targetStatus)} ${ticketId}` : `status ${ticketId} ${targetStatus}`;
}

/** The refusals a track's rules give; their API sentence is also what a client shows on a command it cannot press. */
const TRACK_REFUSAL_REASONS = [
  'ticket-on-two-tracks',
  'track-of-a-started-ticket',
  'not-a-track',
  'track-is-merging-to-main',
  'track-has-unsettled-tickets',
  'track-has-nothing-landed',
  'bring-main-in-already-open',
  'track-already-of-that-kind',
  'proto-track-without-a-pipeline',
  'switch-after-a-ticket-off-the-track',
  'switch-after-a-settled-ticket',
  'no-pending-track-kind-switch',
  'track-proposal-names-a-track',
  'track-proposal-of-a-former-track',
  'track-mark-over-open-tickets',
  'track-merge-ticket-line-fixed',
  'epic-is-a-track',
  'claim-after-a-ticket-off-its-track',
  'track-is-landing',
  'track-merge-ticket-closed',
  'track-ticket-awaits-its-merge',
  'track-merge-ticket-by-hand',
  'job-of-a-retired-kind',
] as const satisfies readonly BoardRefusalDetail['reason'][];

type TrackRefusalDetail = Extract<BoardRefusalDetail, { reason: (typeof TRACK_REFUSAL_REASONS)[number] }>;

const TRACK_KIND_NAME: Readonly<Record<TrackKind, string>> = { normal: 'normal track', proto: 'proto-track' };

function detailIsATrackRefusal(detail: BoardRefusalDetail): detail is TrackRefusalDetail {
  return (TRACK_REFUSAL_REASONS as readonly string[]).includes(detail.reason);
}

/** `#227 and #233`, `#227, #230 and #233`: the ids with "and" before the last. */
function ticketsJoinedText(ticketIds: readonly string[]): string {
  return wordsJoinedText(ticketIds.map((ticketId) => `#${ticketId}`));
}

function wordsJoinedText(words: readonly string[]): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1] ?? ''}`;
}

/** The sentence the API serves; the command line adds what to run where a verb helps, and that nothing was written. */
function trackRefusalApiSentenceOf(detail: TrackRefusalDetail): string {
  switch (detail.reason) {
    case 'ticket-on-two-tracks':
      return `Ticket #${detail.ticketId} would be on two tracks, ${wordsJoinedText(detail.epicKeys)}; a ticket is on one track at most.`;
    case 'track-of-a-started-ticket':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}: its line is fixed once an agent picks it up.`;
    case 'not-a-track':                    return `Epic ${detail.epicKey} is not a track.`;
    case 'track-is-merging-to-main':
      return `Track ${detail.epicKey} is merging to main with #${detail.mergeTicketId}: nothing joins, reopens or lands on it until that ends.`;
    case 'track-has-unsettled-tickets':    return `Waits on ${ticketsJoinedText(detail.ticketIds)}.`;
    case 'track-has-nothing-landed':       return `No ticket has landed on track ${detail.epicKey} yet.`;
    case 'bring-main-in-already-open':     return `Track ${detail.epicKey} already brings main in with #${detail.ticketId}.`;
    case 'track-already-of-that-kind':     return `Track ${detail.epicKey} is a ${TRACK_KIND_NAME[detail.trackKind]} already.`;
    case 'proto-track-without-a-pipeline': return 'A proto-track runs the board\'s gates, and this board has no pipeline yet.';
    case 'switch-after-a-ticket-off-the-track': return `Ticket #${detail.ticketId} is not on track ${detail.epicKey}.`;
    case 'switch-after-a-settled-ticket':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}: it lands on the track no more.`;
    case 'no-pending-track-kind-switch':   return `Track ${detail.epicKey} has no switch waiting.`;
    case 'track-proposal-names-a-track':   return `${detail.epicKey} is a track already: put the ticket on it.`;
    case 'track-proposal-of-a-former-track':
      return `Epic ${detail.epicKey} was a track and merged to main; it cannot be a track again yet.`;
    case 'track-mark-over-open-tickets':
      return `Epic ${detail.epicKey} has started tickets (${TicketPhraseUtil.ticketReferencesText(detail.ticketIds)}): `
        + 'it becomes a track only while its tickets are drafts or wait for review.';
    case 'track-merge-ticket-line-fixed':  return `Ticket #${detail.ticketId} merges its track: its line cannot change.`;
    case 'epic-is-a-track':                return `Epic ${detail.epicKey} is a track: merge it to main before removing it.`;
    case 'claim-after-a-ticket-off-its-track':
      return `Ticket #${detail.ticketId} and #${detail.afterTicketId} are not on one track, so one agent cannot work them in a row.`;
    case 'track-is-landing':               return `Track ${detail.epicKey} is landing #${detail.ticketId} now; try again once it has landed.`;
    case 'track-merge-ticket-closed':
      return `Ticket #${detail.ticketId} merged its track and is ${StatusWordingUtil.statusTextFor(detail.status)}: `
        + 'press Merge to main or Bring main in again instead.';
    case 'track-ticket-awaits-its-merge':
      return `Ticket #${detail.ticketId} has landed on track ${detail.epicKey}: it is delivered when the track merges to main.`;
    case 'track-merge-ticket-by-hand':     return `Ticket #${detail.ticketId} merges its track: only its Airlock lands it.`;
    case 'job-of-a-retired-kind':          return `Job ${detail.jobId} was a ${detail.kind} job, a kind this ${PRODUCT_NAMES.PROGRAM} no longer runs.`;
  }
}

/** The command line's advice beside a track refusal, where a verb helps; empty where the sentence says all there is. */
function trackRefusalCommandLineAdviceOf(detail: TrackRefusalDetail): string {
  switch (detail.reason) {
    case 'not-a-track':
      return `Run \`${PRODUCT_NAMES.PROGRAM} track list\` to see the tracks.`;
    case 'track-has-unsettled-tickets':
      return `Track ${detail.epicKey} merges to main once each of them is reviewed, delivered or abandoned.`;
    case 'no-pending-track-kind-switch':
      return `\`${PRODUCT_NAMES.PROGRAM} track show ${detail.epicKey}\` shows the track.`;
    default:
      return '';
  }
}

function trackRefusalSentenceOf(detail: TrackRefusalDetail, channel: RefusalChannel): string {
  if (channel === 'api') return trackRefusalApiSentenceOf(detail);
  if (detail.reason === 'track-merge-ticket-closed') {
    return `Ticket #${detail.ticketId} merged its track and is ${StatusWordingUtil.statusTextFor(detail.status)}: run `
      + `\`${PRODUCT_NAMES.PROGRAM} track merge <key>\` or \`${PRODUCT_NAMES.PROGRAM} track bring-main-in <key>\` again instead. ${NOTHING_WAS_WRITTEN}`;
  }
  return sentencesOf(trackRefusalApiSentenceOf(detail), trackRefusalCommandLineAdviceOf(detail), NOTHING_WAS_WRITTEN);
}

/** How a sentence names a board document: the constitution, a step agent's copy of its instructions, or a hook's own. */
function boardDocumentNameOf(document: Extract<BoardRefusalDetail, { reason: 'board-document-unread-on-the-main-line' }>['document']): string {
  if (document.kind === 'constitution') return 'constitution';
  return document.kind === 'instructions-copy' ? `copy of the instructions of ${document.agentStep}` : `instructions of ${document.hookId}`;
}

/** The file stays as main holds it: the Apply would overwrite a file forge did not write, or write back one someone removed. */
function boardDocumentOnMainSentenceOf(detail: Extract<BoardRefusalDetail, { reason: 'board-document-on-main' }>): string {
  const path = boardDocumentPathOf(detail.document);
  const notApplied = `Pipeline setup ${detail.setupId} was not applied:`;
  if (detail.mainBlob === null) return `${notApplied} ${path} was removed from the main line since the setup read it. Restore it, or start the setup over. ${NOTHING_WAS_WRITTEN}`;
  const found = detail.baseBlob === null ? 'already exists on the main line' : 'changed on the main line since the setup read it';
  return `${notApplied} ${path} ${found}, and ${PRODUCT_NAMES.PROGRAM} did not write it. Move or remove it on the main line, then apply again. ${NOTHING_WAS_WRITTEN}`;
}

/** What holds back a setup step's Continue, as the clause after its colon. */
function continueHoldPhraseOf(hold: Extract<BoardRefusalDetail, { reason: 'setup-continue-held' }>['hold']): string {
  switch (hold.kind) {
    case 'agent-not-started':  return 'its pipeline agent has not started; resume the setup to start it';
    case 'agent-reading':      return 'the pipeline agent is still reading the repository';
    case 'agent-writing':      return 'the pipeline agent is still writing the constitution';
    case 'agent-proposing':    return 'the pipeline agent is still proposing the pipeline';
    case 'questions-open':     return `answer ${hold.count === 1 ? '1 question' : `${hold.count} questions`} of the step first`;
    case 'agent-stopped':      return 'the pipeline agent stopped before it finished the step; resume the setup to start it again';
    case 'no-agent-program':   return 'no program of the agent was found on this machine; choose the agent\'s program first';
    case 'billing-not-chosen': return 'choose how the agent bills first';
    case 'api-key-not-set':    return `the API key is not set: set ${hold.keyVariableName} where Hephaestus runs, or bill by subscription`;
    case 'cap-invalid':        return 'the cap per launch is not a positive number of dollars';
  }
}

function boardRefusalSentenceOf(detail: BoardRefusalDetail, channel: RefusalChannel): string {
  if (detailIsATrackRefusal(detail)) return trackRefusalSentenceOf(detail, channel);
  switch (detail.reason) {
    case 'unknown-task':
      return sentencesOf(`There is no task #${detail.taskId}.`, adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} status\` to see the rows this tracker holds.`, ''));
    case 'ticket-owned-row':
      return `Task #${detail.taskId} belongs to ticket #${detail.ticketId}, so moving it here would leave the row and the ticket disagreeing. `
        + adviceFor(
          channel,
          `Run \`${PRODUCT_NAMES.PROGRAM} ticket ${ticketMoveArgumentsFor(detail.ticketId, detail.targetStatus)}\` instead, which moves both, `
            + 'or pass --force to move only the row.',
          'Move the ticket instead, which moves both.'
        );
    case 'ticket-already-has-row':
      return sentencesOf(
        `Ticket #${detail.ticketId} already has task #${detail.taskId} ("${detail.taskName}").`,
        adviceFor(channel, 'Pass --force to move the ticket on to the new row, or leave --ticket off.', '')
      );
    case 'ticket-id-already-filed':
      return `Ticket #${detail.ticketId} is already on the board, so a second ticket cannot take its id. ${NOTHING_WAS_WRITTEN}`;
    case 'task-belongs-to-another-ticket':
      return sentencesOf(
        `Task #${detail.taskId} already belongs to ticket #${detail.owningTicketId}.`,
        adviceFor(channel, `Pass --force to move it to ticket #${detail.ticketId}.`, '')
      );
    case 'ticket-already-in-status':
      return `Ticket #${detail.ticketId} is already ${detail.status}, so nothing was changed and nothing was logged.`;
    case 'illegal-ticket-move':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `and a move to ${detail.targetStatus} takes a ticket that is ${legalSourcesText(detail.targetStatus)}.`
        + adviceFor(channel, ` Run \`${PRODUCT_NAMES.PROGRAM} ticket status ${detail.ticketId} ${detail.targetStatus}\` if you mean to set it directly.`, '');
    case 'move-to-draft':
      return sentencesOf(
        `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, and `
          + `${adviceFor(channel, `\`${PRODUCT_NAMES.PROGRAM} ticket status\``, 'a status change')} does not move a ticket into draft.`,
        detail.status === 'committed'
          ? adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} ticket unready ${detail.ticketId}\` to put it back into draft.`, 'Put it back into draft instead.')
          : `${adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} ticket hold ${detail.ticketId}\``, 'Hold it')} to keep it from being built for now.`
      );
    case 'unready-of-a-ticket-not-committed':
      return sentencesOf(
        `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, not committed, so it was not put back into draft.`,
        TICKET_STATUSES_WITH_EDITABLE_CONTENT.includes(detail.status)
          ? `Its content can be edited as it is. ${NOTHING_WAS_WRITTEN}`
          : backIntoDraftPastCommittedAdviceOf(detail.ticketId, channel)
      );
    case 'unready-of-a-ticket-with-a-job':
      return `Ticket #${detail.ticketId} is committed and job ${detail.jobId} is starting on it, so it stays committed. `
        + `Stop the job first${adviceFor(channel, ` (\`${PRODUCT_NAMES.PROGRAM} job stop ${detail.jobId}\`)`, '')}.`;
    case 'move-of-a-draft':
      return `Ticket #${detail.ticketId} is a draft ticket, so it was not moved: `
        + adviceFor(channel, `run \`${PRODUCT_NAMES.PROGRAM} ticket ready ${detail.ticketId}\` to ready it to build`, 'ready it to build')
        + ', which checks its Acceptance and Brief.';
    case 'move-to-ready-for-review':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, and no move takes a ticket to ready for review: `
        + `only the filer's close does${adviceFor(channel, `, with \`${PRODUCT_NAMES.PROGRAM} ticket submit\` or \`intake close\``, '')}. ${NOTHING_WAS_WRITTEN}`;
    case 'move-of-a-ticket-ready-for-review':
      return `Ticket #${detail.ticketId} is ready for review, so it was not moved: `
        + `User reviews it and ${adviceFor(channel, `runs \`${PRODUCT_NAMES.PROGRAM} ticket ready ${detail.ticketId}\` to ready it`, 'readies it')} to build.`;
    case 'ready-of-a-ticket-not-in-draft':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, not a draft ticket, `
        + `so nothing was readied: only a draft ticket is readied. ${NOTHING_WAS_WRITTEN}`;
    case 'incomplete-tickets':
      return `Nothing was readied: ${detail.incompleteTickets.map(incompleteTicketText).join('; ')}. `
        + `Number every Acceptance item as \`A1.\` at the start of a line and write a \`## Brief\`, then ready ${detail.incompleteTickets.length === 1 ? 'it' : 'them'} again.`;
    case 'abandon-without-reason':
      return adviceFor(
        channel,
        `Ticket #${detail.ticketId} was not moved: abandon needs --reason. `
          + `Say why the work was dropped, for example \`${PRODUCT_NAMES.PROGRAM} ticket abandon 3 --reason "superseded by #7"\`.`,
        `Ticket #${detail.ticketId} was not moved: abandon needs a reason. Say why the work was dropped.`
      );
    case 'tokens-without-a-row':
      return `Ticket #${detail.ticketId} has no row, so ${adviceFor(channel, '--tokens has', 'its tokens have')} nowhere to be recorded: `
        + `a low-priority ticket gets its row when it is started.${adviceFor(channel, ' Drop --tokens.', '')}`;
    case 'rereview-outside-review': {
      const firstReviewAdvice = channel === 'command-line' && TicketMoveUtil.ticketMoveIsLegal(detail.status, 'in-review')
        ? ` Run \`${PRODUCT_NAMES.PROGRAM} ticket status ${detail.ticketId} in-review\` to send it to its first reviewer.`
        : '';
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `and another review pass needs a ticket that is in-review.${firstReviewAdvice}`;
    }
    case 'review-record-without-a-review-bar':
      return `Ticket #${detail.ticketId} has no in-progress review bar, so there is no review pass to record and nothing was logged. `
        + `A review is recorded on its own bar${adviceFor(channel, `: \`${PRODUCT_NAMES.PROGRAM} task add "<name>" --review-of ${detail.ticketId} --start\` starts one`, '')}.`;
    case 'review-bar-without-a-round':
      return `Review bar #${detail.taskId} of ticket #${detail.ticketId} stores no round, so the pass cannot be recorded and nothing was logged. `
        + `Start the pass on a bar of its own${adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} task add "<name>" --review-of ${detail.ticketId} --start\``, '')}.`;
    case 'review-record-on-a-row-that-is-not-a-review-bar':
      return sentencesOf(
        `Row #${detail.taskId} is not an in-progress review bar, so the review of ticket #${detail.ticketId} cannot be recorded on it and nothing was logged.`,
        adviceFor(channel, 'Pass --bar the row your review runs on, the `agent-progress row:` line of your prompt.', '')
      );
    case 'review-record-on-a-bar-outside-the-bundle':
      return `Review bar #${detail.taskId} reviews ticket #${detail.reviewOf}, which was not claimed with ticket #${detail.ticketId}, `
        + `so the review cannot be recorded on it and nothing was logged.${adviceFor(channel, ' Pass --bar the review bar of the bundle holding the ticket.', '')}`;
    case 'unclaimable-status':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `and a claim takes a ticket that is ${legalSourcesText('in-progress')}. `
        + NOTHING_WAS_WRITTEN;
    case 'claim-waits-on-dependencies':
      return `Ticket #${detail.ticketId} is ${TicketPhraseUtil.waitingOnText(detail.unsettledTicketIds)}, `
        + `which must be reviewed or delivered before it is claimed. ${NOTHING_WAS_WRITTEN}`;
    case 'claim-of-a-held-ticket':
      return `Ticket #${detail.ticketId} is held, so it is not claimed. Nothing was written; `
        + `${adviceFor(channel, `\`${PRODUCT_NAMES.PROGRAM} ticket unhold ${detail.ticketId}\``, 'unholding it')} lets it be claimed.`;
    case 'claim-under-review':
      return `Ticket #${detail.ticketId} is under review: its review row #${detail.reviewBarTaskId} is in progress. ${NOTHING_WAS_WRITTEN}`;
    case 'claim-after-a-ticket-not-in-review':
      return `Ticket #${detail.ticketId} was not claimed after #${detail.afterTicketId}: #${detail.afterTicketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `and ${adviceFor(channel, '--after names', 'a claim after another ticket takes')} a predecessor that is in-review. ${NOTHING_WAS_WRITTEN}`;
    case 'claim-after-a-ticket-it-does-not-wait-on':
      return `Ticket #${detail.ticketId} was not claimed after #${detail.afterTicketId}: `
        + `it does not wait on #${detail.afterTicketId}. ${NOTHING_WAS_WRITTEN}`;
    case 'concurrency-limit-reached':
      return `${TicketPhraseUtil.namedTicketsText(detail.ticketIds)} ${detail.ticketIds.length === 1 ? 'was' : 'were'} not claimed: `
        + `${countedText(detail.agentsInFlight, 'agent')} in flight (${countedText(detail.inProgressRowCount, 'row')} in progress) `
        + `and the concurrency limit is ${detail.limit} ${detail.limit === 1 ? 'agent' : 'agents'}. Nothing was written; claim once an agent has finished.`;
    case 'unknown-dependency':
      return sentencesOf(
        `There is no ticket ${TicketPhraseUtil.ticketReferencesText(detail.missingTicketIds)}.`,
        adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} ticket list\` to see what this tracker holds.`, '')
      );
    case 'unknown-linked-ticket':
      return sentencesOf(
        `There is no ticket #${detail.missingTicketId}. ${NOTHING_WAS_WRITTEN}`,
        adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} ticket list\` to see what this tracker holds.`, '')
      );
    case 'introduced-by-on-a-non-bug':
      return `Ticket #${detail.ticketId} is a ${detail.type}, and only a bug names the ticket that introduced it. ${NOTHING_WAS_WRITTEN}`;
    case 'introduced-by-itself':
      return `Ticket #${detail.ticketId} cannot be introduced by itself. ${NOTHING_WAS_WRITTEN}`;
    case 'introduced-by-an-undelivered-ticket':
      return `Ticket #${detail.ticketId} cannot be introduced by #${detail.causeTicketId}: it is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `and only a delivered ticket's change lets a bug escape. ${NOTHING_WAS_WRITTEN}`;
    case 'malformed-epic-key':
      return `"${detail.epicKey}" is not a usable epic key: a key is lower-case letters and digits, in words joined by single hyphens, `
        + `such as \`checkout-redesign\`, and not a device name Windows reserves (con, prn, aux, nul, com1-9, lpt1-9). ${NOTHING_WAS_WRITTEN}`;
    case 'epic-already-exists':
      return `There is already an epic ${detail.epicKey}. Nothing was written; `
        + `${adviceFor(channel, `\`${PRODUCT_NAMES.PROGRAM} epic edit ${detail.epicKey}\` changes it`, 'edit that epic to change it')}.`;
    case 'unknown-epic':
      return `There is no epic ${detail.missingEpicKeys.join(', ')}. `
        + adviceFor(channel, `Nothing was written; run \`${PRODUCT_NAMES.PROGRAM} epic list\` to see what this tracker holds.`, NOTHING_WAS_WRITTEN);
    case 'epic-still-named':
      return `Epic ${detail.epicKey} was not removed: ${TicketPhraseUtil.ticketReferencesText(detail.ticketIds)} still `
        + `${detail.ticketIds.length === 1 ? 'names' : 'name'} it. Nothing was written; `
        + adviceFor(channel, `\`${PRODUCT_NAMES.PROGRAM} ticket epic <id> --remove ${detail.epicKey}\` takes it off a ticket.`, 'take it off each ticket first.');
    case 'unknown-draft':
      return sentencesOf(
        `There is no open draft ${detail.draftId}. ${NOTHING_WAS_WRITTEN}`,
        adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} draft list\` to see what this tracker holds.`, '')
      );
    case 'draft-claimed-by-another-owner':
      return `Draft ${detail.draftId} was not claimed: ${detail.owner} holds it. ${NOTHING_WAS_WRITTEN} `
        + adviceFor(
          channel,
          `Add --force to take it over, or wait for \`${PRODUCT_NAMES.PROGRAM} draft release ${detail.draftId}\`.`,
          'Take it over, or wait until it is released.'
        );
    case 'draft-closed-into-unknown-tickets':
      return `Draft ${detail.draftId} was not closed: there is no ticket ${detail.missingTicketReferences.join(', ')}. ${NOTHING_WAS_WRITTEN} `
        + 'File the tickets first, then close the draft into their ids.';
    case 'draft-has-open-questions':
      return `Draft ${detail.draftId} was not closed: ${detail.openQuestionIds.join(', ')} ${detail.openQuestionIds.length === 1 ? 'is' : 'are'} `
        + `still open. ${NOTHING_WAS_WRITTEN} `
        + adviceFor(
          channel,
          `Answer them with \`${PRODUCT_NAMES.PROGRAM} draft answer\`, or drop the moot ones with \`${PRODUCT_NAMES.PROGRAM} draft drop\`.`,
          'Answer them, or drop the moot ones.'
        );
    case 'unknown-draft-question':
      return sentencesOf(
        `Draft ${detail.draftId} has no question ${detail.questionId}. ${NOTHING_WAS_WRITTEN}`,
        adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} draft show ${detail.draftId}\` to see its questions.`, '')
      );
    case 'unknown-draft-item':
      return sentencesOf(
        `Draft ${detail.draftId} has no note or question ${detail.itemId}. ${NOTHING_WAS_WRITTEN}`,
        adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} draft show ${detail.draftId}\` to see what it holds.`, '')
      );
    case 'draft-question-option-count':
      return `A question takes ${detail.minimum} to ${detail.maximum} options, and ${detail.optionCount} ${detail.optionCount === 1 ? 'was' : 'were'} given. `
        + NOTHING_WAS_WRITTEN;
    case 'draft-question-without-recommendation':
      return `A question needs ${adviceFor(channel, '--recommended <letter>, ', '')}the option the agent recommends. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-draft-option-letters':
      return `There is no option ${detail.unknownLetters.join(', ')}: the options are ${detail.optionLetters.join(', ')}. ${NOTHING_WAS_WRITTEN}`;
    case 'several-letters-on-single-select-question':
      return `${detail.letters.join(', ')} names several options, and the question takes one: only a question asked `
        + `${adviceFor(channel, 'with --multiple takes several', 'to take several options does')}. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-gate':
      return `There is no gate ${detail.gateName}: ${detail.gateNames.length === 0 ? 'none is stored' : `the gates are ${detail.gateNames.join(', ')}`}. `
        + NOTHING_WAS_WRITTEN;
    case 'gate-without-phase':
      return `The gate ${detail.gateName} must run in at least one phase: build, review or merge. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-gate-phase':
      return `There is no phase ${detail.phase}: the phases are ${detail.phases.join(', ')}. ${NOTHING_WAS_WRITTEN}`;
    case 'phase-order-not-a-reorder':
      return `The ${detail.phase} phase was not reordered: `
        + `${detail.phaseGateNames.length === 0 ? 'it runs no gate' : `name each of ${detail.phaseGateNames.join(', ')} once, and no other gate`}. `
        + adviceFor(channel, `Nothing was written; \`${PRODUCT_NAMES.PROGRAM} gate add <name> --phases\` changes the phases a gate runs in.`, NOTHING_WAS_WRITTEN);
    case 'approval-without-pipeline':
      return `No gate pipeline is stored, so approval ${detail.approval} was not set: set the gates first`
        + adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} gate add\` or \`${PRODUCT_NAMES.PROGRAM} gate none\``, ', or state that there are none')
        + `. ${NOTHING_WAS_WRITTEN}`;
    case 'assistant-without-pipeline':
      return 'No gate pipeline is stored, so the Assistant was not switched: set the gates first'
        + adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} gate add\` or \`${PRODUCT_NAMES.PROGRAM} gate none\``, ', or state that there are none')
        + `. ${NOTHING_WAS_WRITTEN}`;
    case 'agent-without-pipeline':
      return `No gate pipeline is stored and no pipeline setup is open, so the agent was not set: start the pipeline setup first. ${NOTHING_WAS_WRITTEN}`;
    case 'tools-without-pipeline':
      return 'No gate pipeline is stored, so the tools were not set: set the gates first'
        + adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} gate add\` or \`${PRODUCT_NAMES.PROGRAM} gate none\``, ', or state that there are none')
        + `. ${NOTHING_WAS_WRITTEN}`;
    case 'reach-without-pipeline':
      return 'No gate pipeline is stored, so the reach was not set: set the gates first'
        + adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} gate add\` or \`${PRODUCT_NAMES.PROGRAM} gate none\``, ', or state that there are none')
        + `. ${NOTHING_WAS_WRITTEN}`;
    case 'gate-profiles-unreadable':
      return `The gate profile runs cannot be read: ${GateProfilesProblemWording.sentenceOf(detail.problem)}. ${NOTHING_WAS_WRITTEN} `
        + 'Repair or remove gate-profiles.json in the data folder.';
    case 'gate-profile-running':
      return `The gate ${detail.gateName} has profile ${detail.profileRunId} in the ${detail.phase} phase not ended yet: wait for it, or stop it. `
        + NOTHING_WAS_WRITTEN;
    case 'unknown-profile-run':
      return `There is no gate profile ${detail.profileRunId}. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-in-progress':
      return `Pipeline setup ${detail.setupId} is open, and only one setup is open at a time. ${NOTHING_WAS_WRITTEN} Resume it, or start it over.`;
    case 'no-setup-open':
      return `Pipeline setup ${detail.setupId} is not open. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-setup-unreadable':
      return `The pipeline setup record cannot be read: ${PipelineSetupProblemWording.sentenceOf(detail.problem)}. ${NOTHING_WAS_WRITTEN} `
        + 'Start the setup over, which removes the record, '
        + 'or repair pipeline-setup.json in the data folder.';
    case 'pipeline-apply-pending':
      return `Pipeline setup ${detail.setupId} waits for its Apply to land, so it cannot change now: cancel the Apply first. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-check-running':
      return `Pipeline setup ${detail.setupId} has a check not ended yet: wait for its result. ${NOTHING_WAS_WRITTEN}`;
    case 'no-gate-to-check':
      return `The draft of pipeline setup ${detail.setupId} changes or adds no gate, so there is nothing to check. ${NOTHING_WAS_WRITTEN}`;
    case 'no-apply-pending':
      return `Pipeline setup ${detail.setupId} has no Apply to cancel or settle. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-question-open':
      return `Pipeline setup ${detail.setupId} still asks ${detail.questionIds.join(', ')}: answer every question before the Apply. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-step-needs-recheck':
      return `Pipeline setup ${detail.setupId} needs a recheck of ${detail.steps.join(', ')}: continue each before the Apply. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-snapshot-touched':
      return `The pipeline agent of pipeline setup ${detail.setupId} changed its snapshot, so its findings cannot be trusted: resume the setup `
        + `to check the snapshot out again, then apply. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-moved':
      return `Version ${detail.appliedVersionNumber} of the pipeline was applied since pipeline setup ${detail.setupId} opened, so the Apply would `
        + `overwrite it. ${NOTHING_WAS_WRITTEN} Start the setup over, or change the pipeline in edit mode.`;
    case 'setup-continue-held':
      return `Pipeline setup ${detail.setupId} did not continue the ${detail.step} step: ${continueHoldPhraseOf(detail.hold)}. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-agent-already-beside-a-document':
      return `The pipeline agent of job ${detail.jobId} works beside the ${boardDocumentNameOf(detail.document)} already, and one works beside a `
        + `document at a time. ${NOTHING_WAS_WRITTEN} ${adviceFor(channel, `Stop it with \`${PRODUCT_NAMES.PROGRAM} job stop ${detail.jobId}\` first.`, 'Stop it first.')}`;
    case 'no-pipeline-agent-beside-a-document':
      return `No pipeline agent works beside a board document of the pipeline's draft. ${NOTHING_WAS_WRITTEN}`
        + adviceFor(channel, ` Start one with \`${PRODUCT_NAMES.PROGRAM} pipeline document-agent\`.`, '');
    case 'no-proposed-document-edit':
      return `The pipeline agent of job ${detail.jobId} holds no proposed edit. ${NOTHING_WAS_WRITTEN}`;
    case 'constitution-moved':
      return `The constitution ${BOARD_CONSTITUTION_PATH} on the main line changed since pipeline setup ${detail.setupId} opened (blob ${detail.mainBlob ?? 'none'}, not `
        + `${detail.baseBlob ?? 'none'}), so the Apply would overwrite that change. ${NOTHING_WAS_WRITTEN} Start the update again.`;
    case 'board-document-on-main':
      return boardDocumentOnMainSentenceOf(detail);
    case 'billing-cap-not-positive':
      return `A budget cap of ${detail.maxBudgetUsd} USD is not above 0: give a positive cap, or none. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-resume-before-billing':
      return `Pipeline setup ${detail.setupId} has no billing yet, so its pipeline agent was not resumed: `
        + `choose how the agent bills, then continue the billing step. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-billing-before-agent':
      return `Pipeline setup ${detail.setupId} has no agent yet, and the billing is one of the agent's ways to bill: choose the agent first. ${NOTHING_WAS_WRITTEN}`;
    case 'billing-not-offered':
      if (detail.setupId === null) {
        return `The agent ${detail.vendor} does not bill by ${detail.mode}, the pipeline's billing: `
          + adviceFor(channel, 'name one of the ways it bills with --billing.', 'choose one of the ways it bills with the agent.')
          + ` ${NOTHING_WAS_WRITTEN}`;
      }
      return `The agent of pipeline setup ${detail.setupId}, ${detail.vendor}, does not bill by ${detail.mode}: choose one of the ways it bills. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-step-not-current':
      return `Pipeline setup ${detail.setupId} is at the ${detail.currentStep} step, not ${detail.step}, so ${detail.step} was not continued. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-step-not-reached':
      return `Pipeline setup ${detail.setupId} has not reached the ${detail.step} step, so it cannot go back to it. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-step-not-continued':
      return `The ${detail.step} step of pipeline setup ${detail.setupId} ends with an Apply, not a Continue. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-setup-question':
      return `Pipeline setup ${detail.setupId} has no question ${detail.questionId}. ${NOTHING_WAS_WRITTEN}`;
    case 'empty-setup-answer':
      return `The answer to ${detail.questionId} of pipeline setup ${detail.setupId} names no option and holds no text. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-question-option-count':
      return `A setup question takes ${detail.minimum} to ${detail.maximum} options, and ${detail.optionCount} ${detail.optionCount === 1 ? 'was' : 'were'} given. `
        + NOTHING_WAS_WRITTEN;
    case 'setup-question-without-recommendation':
      return `A setup question needs the option the agent recommends. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-setup-option-letters':
      return `There is no option ${detail.unknownLetters.join(', ')}: the options are ${detail.optionLetters.join(', ')}. ${NOTHING_WAS_WRITTEN}`;
    case 'several-letters-on-single-select-setup-question':
      return `${detail.letters.join(', ')} names several options, and the setup question takes one. ${NOTHING_WAS_WRITTEN}`;
    case 'constitution-empty':
      return `The constitution has no text. ${NOTHING_WAS_WRITTEN}`;
    case 'constitution-too-long':
      return `The constitution holds ${detail.characterCount} characters, and it may hold at most ${detail.limit}. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-draft-stale':
      return `The draft pipeline of pipeline setup ${detail.setupId} is at revision ${detail.currentRevision}, not ${detail.revision}: `
        + `it changed since it was read. ${NOTHING_WAS_WRITTEN} Read it again, then edit.`;
    case 'draft-edit-field-not-of-its-step':
      return `The edit of step ${detail.stepKey} ${detail.field === 'model' || detail.field === 'effort' || detail.field === 'thresholdLines'
        || detail.field === 'reReviewAfterConflictThresholdLines' ? 'gives or leaves out' : 'names'} ${detail.field}, which that step does not take that way. `
        + NOTHING_WAS_WRITTEN;
    case 'unknown-gate-identifier':
      return `The draft holds no gate ${detail.gateId}: ${detail.gateIds.length === 0 ? 'it holds none' : `its gates are ${detail.gateIds.join(', ')}`}. `
        + NOTHING_WAS_WRITTEN;
    case 'unknown-prepare-step-identifier':
      return `The draft holds no prepare step ${detail.prepareStepId}: `
        + `${detail.prepareStepIds.length === 0 ? 'it holds none' : `its prepare steps are ${detail.prepareStepIds.join(', ')}`}. ${NOTHING_WAS_WRITTEN}`;
    case 'prepare-step-order-not-a-reorder':
      return 'The prepare steps were not reordered: '
        + `${detail.storedPrepareStepIds.length === 0 ? 'there is none' : `name each of ${detail.storedPrepareStepIds.join(', ')} once, and no other step`}. `
        + NOTHING_WAS_WRITTEN;
    case 'pipeline-draft-revision-stale':
      return `The pipeline's draft is at revision ${detail.currentRevision}, not ${detail.revision}: it changed since it was read. `
        + `${NOTHING_WAS_WRITTEN} Read it again, then edit.`;
    case 'no-pipeline-draft':
      return `The pipeline has no draft: nothing was edited since the last update. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-draft-unreadable':
      return `${detail.location} cannot be read as the pipeline's draft, so it is not edited. ${NOTHING_WAS_WRITTEN}`
        + adviceFor(channel, ` \`${PRODUCT_NAMES.PROGRAM} pipeline discard\` drops it.`, ' Discarding the changes drops it.');
    case 'pipeline-versions-unreadable':
      return `${detail.location} cannot be read as a pipeline version, so nothing is built on the versions. ${NOTHING_WAS_WRITTEN} A version is `
        + `written once, so a damaged one is set up again${adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} pipeline setup --replace-unreadable\``, '')}.`;
    case 'pipeline-draft-of-a-setup':
      return `The pipeline's draft is the setup's, which only its Apply applies. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-draft-open':
      return `The pipeline has a draft with ${detail.changeCount} ${detail.changeCount === 1 ? 'change' : 'changes'}, and a board has one draft: update the pipeline or `
        + `discard the changes first. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-draft-unchanged':
      return `The pipeline's draft changes nothing against the version it was made on. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-draft-base-stale':
      return `The pipeline's draft was made on ${detail.baseVersionNumber === null ? 'no version' : `version ${detail.baseVersionNumber}`}, and `
        + `${detail.appliedVersionNumber === null ? 'no version' : `version ${detail.appliedVersionNumber}`} is applied now. ${NOTHING_WAS_WRITTEN}`
        + adviceFor(channel, ` Discard it with \`${PRODUCT_NAMES.PROGRAM} pipeline discard\` and edit again.`, ' Discard the changes and edit again.');
    case 'pipeline-draft-refused':
      return `The pipeline's draft would not be a pipeline the board can run: ${PipelineProblemWording.sentenceOf(detail.problem)}. ${NOTHING_WAS_WRITTEN}`;
    case 'instructions-of-forge-default':
      return `The instructions of ${detail.agentStep} are ${PRODUCT_NAMES.PROGRAM}'s default, which is read only: copy them into the draft first. ${NOTHING_WAS_WRITTEN}`;
    case 'instructions-already-copied':
      return `The board holds a copy of the instructions of ${detail.agentStep} already: change that copy, or take it back to ${PRODUCT_NAMES.PROGRAM}'s default first. `
        + NOTHING_WAS_WRITTEN;
    case 'default-instructions-unread':
      return `${PRODUCT_NAMES.PROGRAM}'s installed default of the instructions of ${detail.agentStep} was not read, so a copy would have no text and no origin: `
        + `${adviceFor(channel, `run \`${PRODUCT_NAMES.PROGRAM} update\``, 'update the board')} to install it. ${NOTHING_WAS_WRITTEN}`;
    case 'board-document-of-no-agent-hook':
      return `${detail.hookId} is no agent hook of the pipeline's draft, so it has no instructions of its own to write. ${NOTHING_WAS_WRITTEN}`;
    case 'board-document-unread-on-the-main-line':
      return `The main line's text of the ${boardDocumentNameOf(detail.document)} was not read, so its change would have no base. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-update-waiting':
      return `The pipeline's update ${detail.state === 'held' ? 'is held while the main checkout stops its commit' : 'waits for the commit of its board documents'}: `
        + `the draft takes no change until it lands. ${NOTHING_WAS_WRITTEN}`
        + adviceFor(channel, ` \`${PRODUCT_NAMES.PROGRAM} pipeline discard\` drops the draft and its update.`, ' Discarding the changes drops the update.');
    case 'pipeline-draft-holds-board-documents':
      return `The pipeline's draft changes ${detail.documentCount} board ${detail.documentCount === 1 ? 'document' : 'documents'}, which reach the main line only `
        + `with "Update pipeline". ${NOTHING_WAS_WRITTEN}`
        + adviceFor(channel, ` Run \`${PRODUCT_NAMES.PROGRAM} pipeline update\` first.`, ' Update the pipeline first.');
    case 'no-pipeline-update-waiting':
      return `No update of the pipeline waits for the commit of its board documents. ${NOTHING_WAS_WRITTEN}`;
    case 'hook-identifier-not-reserved':
      return `${detail.hookId} is no hook id the draft reserved for a new hook, or a hook holds it already. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-pipeline-version':
      return `There is no pipeline version ${detail.versionNumber}: `
        + `${detail.versionNumbers.length === 0 ? 'none is applied' : `the versions are ${detail.versionNumbers.join(', ')}`}. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-board-document-version':
      return `${detail.commit} is no version of ${detail.path} on the main line: none of its commits changed that file. ${NOTHING_WAS_WRITTEN}`;
    case 'rollback-to-the-applied-version':
      return `Version ${detail.versionNumber} is the applied pipeline already. ${NOTHING_WAS_WRITTEN}`;
    case 'names-more-than-one-gate':
      return `${detail.gateIds.length} gates are named ${detail.name}: ${detail.gateIds.join(', ')}. ${NOTHING_WAS_WRITTEN}`
        + adviceFor(channel, ' Rename one first, or edit the draft by id with `' + PRODUCT_NAMES.PROGRAM + ' pipeline edit`.', ' Rename one first.');
    case 'names-more-than-one-prepare-step':
      return `${detail.prepareStepIds.length} prepare steps are named ${detail.name}: ${detail.prepareStepIds.join(', ')}. ${NOTHING_WAS_WRITTEN}`
        + adviceFor(channel, ' Edit the draft by id with `' + PRODUCT_NAMES.PROGRAM + ' pipeline edit`.', '');
    case 'dependency-loop':
      return `That would make tickets wait on each other in a circle: ${detail.loopTicketIds.map((ticketId) => `#${ticketId}`).join(' → ')}.`;
    case 'priority-unchanged':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, and its priority was not changed: `
        + `it is already ${detail.priority} priority. ${NOTHING_WAS_WRITTEN}`;
    case 'size-unchanged':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, and its size was not changed: `
        + `it is already ${detail.size}. ${NOTHING_WAS_WRITTEN}`;
    case 'lowering-a-ticket-that-is-not-committed':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, and its priority was not changed: `
        + 'only a draft or committed ticket can be lowered to low, '
        + `since a low ticket has no row until it is started. ${NOTHING_WAS_WRITTEN}`;
    case 'artifact-not-at-its-step':
      return `Ticket #${detail.ticketId}'s ${detail.fileName} was not changed: it is ${detail.standing === 'before-its-step' ? 'before' : 'past'} its step, `
        + `and a file changes only at the step that delivers it. ${NOTHING_WAS_WRITTEN}`;
    case 'artifact-not-markdown':
      return `Ticket #${detail.ticketId}'s ${detail.fileName} has no edit session: only a markdown file has one. ${NOTHING_WAS_WRITTEN}`;
    case 'artifact-version-moved':
      return `Ticket #${detail.ticketId}'s ${detail.fileName} was not changed: the change names ${detail.version === null ? 'no version' : `version ${detail.version}`}, `
        + `and the file is at ${detail.currentNumber === null ? 'no version' : `version ${detail.currentNumber}`}. Read it again and repeat the change. `
        + NOTHING_WAS_WRITTEN;
    case 'artifact-session-unknown-message':
      return `The session of #${detail.ticketId}'s ${detail.fileName} has no message ${detail.messageId}. ${NOTHING_WAS_WRITTEN}`;
    case 'artifact-session-message-not-queued':
      return `Message ${detail.messageId} on #${detail.ticketId}'s ${detail.fileName} is ${detail.state}, so it can no longer be withdrawn. ${NOTHING_WAS_WRITTEN}`;
    case 'artifact-session-unknown-proposal':
      return `The session of #${detail.ticketId}'s ${detail.fileName} has no proposal ${detail.proposalId}. ${NOTHING_WAS_WRITTEN}`;
    case 'artifact-session-proposal-not-open':
      return `Proposal ${detail.proposalId} on #${detail.ticketId}'s ${detail.fileName} is ${detail.state}, so it can no longer be applied or discarded. ${NOTHING_WAS_WRITTEN}`;
    case 'findings-without-their-agent':
      return `No findings were sent: ticket #${detail.ticketId}'s ${detail.fileName} is made by ${detail.madeBy}, and findings go only to the agent of a `
        + `ticket's document that makes it. ${NOTHING_WAS_WRITTEN}`;
    case 'artifact-delivered-by-another-row':
      return `Ticket #${detail.ticketId}'s ${detail.fileName} was not stored: the step ${detail.deliveringRowId} already delivered a file of that name, `
        + `and a name is delivered by one step only. ${NOTHING_WAS_WRITTEN}`;
    case 'ticket-record-unusable':
      return `Ticket #${detail.ticketId} is held, and nothing of it was changed: its record meta.json ${heldRecordTextOf(detail.verdict)}. `
        + `Undo the change in the ticket's folder, or bring its storage back. ${NOTHING_WAS_WRITTEN}`;
    case 'content-of-a-committed-ticket':
      return sentencesOf(
        `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, and its title and request were not edited: `
          + `a committed ticket's content is fixed${detail.status === 'committed' ? ', since an agent may pick it up at any moment' : ''}.`,
        NOTHING_WAS_WRITTEN,
        detail.status === 'committed'
          ? adviceFor(
            channel,
            `Run \`${PRODUCT_NAMES.PROGRAM} ticket unready ${detail.ticketId}\` to put it back into draft and edit it there.`,
            'Put it back into draft and edit it there.'
          )
          : backIntoDraftPastCommittedAdviceOf(detail.ticketId, channel)
      );
    case 'network-of-a-ticket-past-committed':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, and its network line was not changed: `
        + `it is set only while the ticket is draft or committed. ${NOTHING_WAS_WRITTEN}`;
    case 'network-domain-not-public':
      return `Ticket #${detail.ticketId}'s network line was not changed: ${detail.domains.join(', ')} `
        + `${detail.domains.length === 1 ? 'is not a public domain' : 'are not public domains'}, `
        + `and a loopback name, a .local name or a loopback or private IP address is never granted. ${NOTHING_WAS_WRITTEN}`;
    case 'network-unchanged':
      return `Ticket #${detail.ticketId}'s network line was not changed: it already reads `
        + `${detail.domains.length === 0 ? 'no domain' : detail.domains.join(', ')}. ${NOTHING_WAS_WRITTEN}`;
    case 'agents-of-a-settled-ticket':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `and its agents were not changed: no agent will work it again. ${NOTHING_WAS_WRITTEN}`;
    case 'agents-unchanged':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, and its agents were not changed: `
        + `they already run on ${TicketPhraseUtil.agentPairText(detail.agents)}. ${NOTHING_WAS_WRITTEN}`;
    case 'hold-of-a-settled-ticket':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `and no agent will work it again, so there is nothing to ${detail.action}. ${NOTHING_WAS_WRITTEN}`;
    case 'ticket-already-held':
      return `Ticket #${detail.ticketId} is already held. ${NOTHING_WAS_WRITTEN}`;
    case 'ticket-not-held':
      return `Ticket #${detail.ticketId} is not held. ${NOTHING_WAS_WRITTEN}`;
    case 'ticket-not-interrupted':
      return `Ticket #${detail.ticketId} has no interrupted job and no hold an interruption put on, so there is nothing of it to resume. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-job':
      return `There is no job ${detail.jobId}. ${NOTHING_WAS_WRITTEN}`;
    case 'job-finished':
      return `Job ${detail.jobId} is finished, and a finished job is never continued. ${NOTHING_WAS_WRITTEN}`;
    case 'job-not-interrupted':
      return `Job ${detail.jobId} is not interrupted, so there is nothing of it to resume. ${NOTHING_WAS_WRITTEN}`;
    case 'job-has-no-ticket':
      return `Job ${detail.jobId} works no ticket, so no fresh agent can take its work over. ${NOTHING_WAS_WRITTEN}`;
    case 'job-not-intake':
      return `Job ${detail.jobId} is a ${detail.kind} job, not a product-owner intake, so it has no intake to close or title. ${NOTHING_WAS_WRITTEN}`;
    case 'question-options-malformed':
      return `The option notes for job ${detail.jobId} are malformed: ${detail.field} ${OPTION_NOTES_PROBLEM_TEXT[detail.problem]}. ${NOTHING_WAS_WRITTEN}`;
    case 'intake-title-empty':
      return `The title for the intake of job ${detail.jobId} is blank: write a short title${adviceFor(channel, ' after --', '')}. ${NOTHING_WAS_WRITTEN}`;
    case 'intake-empty':
      return `The intake request is blank and carries no picture: write what the product owner should file. ${NOTHING_WAS_WRITTEN}`;
    case 'pictures-not-taken':
      return `Job ${detail.jobId} is a ${detail.kind} job, and only a product-owner intake takes pictures: send the message as text. ${NOTHING_WAS_WRITTEN}`;
    case 'job-move-illegal':
      return `Job ${detail.jobId} is ${detail.state}, so it cannot move to ${detail.targetState}: `
        + `only a job ${legalJobSourcesText(detail.targetState)} can. ${NOTHING_WAS_WRITTEN}`;
    case 'merge-queue-of-a-ticket-not-in-review':
      return `Ticket #${detail.ticketId} is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `so it was not queued to merge: only a ticket in review whose review passed is. ${NOTHING_WAS_WRITTEN}`;
    case 'merge-queue-without-a-current-green':
      return `Ticket #${detail.ticketId} was not queued to merge: Hephaestus's last green gate run was not on its HEAD tree `
        + `${detail.headTree ?? '(unreadable)'} under the current pipeline. ${NOTHING_WAS_WRITTEN}`;
    case 'code-approval-off':
      return `Ticket #${detail.ticketId} is not at Approve the code: merge approval is off, the ticket does not land on the main line, `
        + `or it is not queued to merge. ${NOTHING_WAS_WRITTEN}`;
    case 'code-review-not-started':
      return `The review of the code of #${detail.ticketId} has not started (${detail.stage}), so its code was not approved. ${NOTHING_WAS_WRITTEN}`;
    case 'code-approval-files-not-signed-off':
      return `The code of #${detail.ticketId} is signed off last: sign off ${detail.fileNames.join(', ')} first. ${NOTHING_WAS_WRITTEN}`;
    case 'code-bring-up-not-offered':
      return `Ticket #${detail.ticketId} stands at ${detail.stage} at Approve the code, where ${detail.move} is not offered. ${NOTHING_WAS_WRITTEN}`;
    case 'code-branch-unreadable':
      return `Git cannot read the commit of the branch of #${detail.ticketId}, so nothing of its approval moved. ${NOTHING_WAS_WRITTEN}`;
    case 'ticket-at-a-hook-point':
      return `Ticket #${detail.ticketId} waits at its hook point ${HookPointPhraseUtil.hookPointTextOf(detail.hookPoint)}, so `
        + `${HookPointPhraseUtil.guardedMoveTextOf(detail.move)}: it moves on once its hooks have passed. ${NOTHING_WAS_WRITTEN}`;
    case 'hook-not-waiting': {
      const place = detail.hookPoint === null ? 'waits at no hook point' : `does not wait on hook ${detail.hookId} ${HookPointPhraseUtil.hookPointTextOf(detail.hookPoint)}`;
      return `Ticket #${detail.ticketId} ${place}, so ${HOOK_NOT_WAITING_TEXT_OF_MOVE[detail.move]}. ${NOTHING_WAS_WRITTEN}`;
    }
    case 'hook-move-without-reason':
      return sentencesOf(
        `Hook ${detail.hookId} of #${detail.ticketId} was not ${HOOK_MOVE_DONE_TEXT_OF_MOVE[detail.move]}: the log keeps why, and no reason was given.`,
        adviceFor(channel, 'Pass --reason with why.', 'Send a reason with why.'),
        NOTHING_WAS_WRITTEN,
      );
    case 'approval-move-without-reason':
      return sentencesOf(
        `Ticket #${detail.ticketId} was not moved past ${detail.approval}: the log keeps who moved it and why, and no reason was given.`,
        adviceFor(channel, 'Pass --reason with why.', 'Send a reason with why.'),
        NOTHING_WAS_WRITTEN,
      );
    case 'approval-move-not-offered':
      return `Ticket #${detail.ticketId} waits at ${detail.approval}, which holds no version to move past. ${NOTHING_WAS_WRITTEN}`;
    case 'code-bring-up-running':
      return `The bring-up of #${detail.ticketId} still works on its branch, so the ticket was not moved past Approve the code. ${NOTHING_WAS_WRITTEN}`;
    case 'airlock-held':
      return `Job ${detail.jobId} holds the ${detail.target} Airlock, and a target merges one ticket at a time. ${NOTHING_WAS_WRITTEN}`;
    case 'merge-candidate-not-queued':
      return `Ticket #${detail.ticketId} is not queued to merge into ${detail.target}. ${NOTHING_WAS_WRITTEN}`;
    case 'higher-priority-queued':
      return `Ticket #${detail.ticketId} waits: ${TicketPhraseUtil.ticketReferencesText(detail.queuedTicketIds)} of a higher priority `
        + `queued to merge first. ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-decision':
      return `There is no decision ${detail.decisionId}. ${NOTHING_WAS_WRITTEN}`;
    case 'decision-already-answered':
      return `Decision ${detail.decisionId} is already settled, and the first answer wins. ${NOTHING_WAS_WRITTEN}`;
    case 'decision-answer-count':
      return `Decision ${detail.decisionId} asks ${detail.questionCount} ${detail.questionCount === 1 ? 'question' : 'questions'}, `
        + `so it takes one answer for each, not ${detail.answerCount}. ${NOTHING_WAS_WRITTEN}`;
    case 'decision-without-questions':
      return `A decision asks at least one question, and this one asks none. ${NOTHING_WAS_WRITTEN}`;
    case 'decision-questions-repeat':
      return `A decision's answers are kept by question, so no two of its questions may read "${detail.question}". ${NOTHING_WAS_WRITTEN}`;
    case 'decision-has-several-questions':
      return `Decision ${detail.decisionId} asks ${detail.questionCount} questions, so it takes one choice of letters for each; `
        + `free text is given in the UI. ${NOTHING_WAS_WRITTEN}`;
    case 'decision-option-unknown':
      return `Question ${detail.questionNumber} of decision ${detail.decisionId} has ${detail.optionCount} `
        + `${detail.optionCount === 1 ? 'option' : 'options'}, and "${detail.choice}" does not name them by letter. ${NOTHING_WAS_WRITTEN}`;
    case 'decision-single-choice':
      return `Question ${detail.questionNumber} of decision ${detail.decisionId} takes one option, not "${detail.choice}". ${NOTHING_WAS_WRITTEN}`;
    case 'unknown-incident':
      return `There is no incident ${detail.incidentId}. ${NOTHING_WAS_WRITTEN}`;
    case 'incident-closed':
      return `Incident ${detail.incidentId} is already closed. ${NOTHING_WAS_WRITTEN}`;
    case 'incident-not-a-question':
      return `Incident ${detail.incidentId} is a ${detail.kind}, which carries no agent's question to answer or escalate. ${NOTHING_WAS_WRITTEN}`;
    case 'job-awaits-user-answer':
      return `Job ${detail.jobId} waits on a question for the user; a chat turn would answer it. ${NOTHING_WAS_WRITTEN}`;
    case 'job-is-product-owner':
      return `Job ${detail.jobId} is the user's product-owner session; only the user chats with it. ${NOTHING_WAS_WRITTEN}`;
    case 'job-is-document-agent':
      return `Job ${detail.jobId} is the agent of the ${detail.document} of #${detail.ticketId}; it takes messages and stops through that `
        + `document only. ${NOTHING_WAS_WRITTEN}`;
    case 'job-is-file-agent':
      return `Job ${detail.jobId} is the agent of ${detail.fileName} of #${detail.ticketId}; it takes messages and stops through that file's `
        + `session only. ${NOTHING_WAS_WRITTEN}`;
    case 'worktree-in-use':
      return `Job ${detail.jobIds.join(', ')} still runs on the worktree of #${detail.ticketId}; stop it first. ${NOTHING_WAS_WRITTEN}`;
    case 'ticket-has-no-documents':
      return `Ticket #${detail.ticketId} has no spec or plan: only a ticket written as a spec, then a plan, has them. ${NOTHING_WAS_WRITTEN}`;
    case 'document-not-editable':
      return `The ${detail.document} of #${detail.ticketId} cannot be changed: the ticket is ${StatusWordingUtil.statusTextFor(detail.status)}, `
        + `or its review is off and its agent writes it. ${NOTHING_WAS_WRITTEN}`;
    case 'no-approval-waits':
      return `Ticket #${detail.ticketId} waits at no approval and at no hook done by User, so nothing of it is signed off. ${NOTHING_WAS_WRITTEN}`;
    case 'not-a-file-to-sign-off':
      return `${detail.file ?? 'The code'} is not asked for at ${detail.approval} of #${detail.ticketId}. ${NOTHING_WAS_WRITTEN}`;
    case 'sign-off-of-an-older-version':
      return `${detail.file ?? 'The code'} of #${detail.ticketId} is at ${detail.currentVersion} now, not at ${detail.version}: `
        + `read it again before you sign it off. ${NOTHING_WAS_WRITTEN}`;
    case 'document-version-moved':
      return `The ${detail.document} of #${detail.ticketId} is at ${documentVersionText(detail.headNumber)}, `
        + `${detail.version === null ? 'not empty' : `not ${documentVersionText(detail.version)}`}: read it again first. ${NOTHING_WAS_WRITTEN}`;
    case 'document-merge-conflict':
      return `The change to the ${detail.document} of #${detail.ticketId}, made on version ${detail.baseNumber}, overlaps a later change `
        + `in version ${detail.headNumber}: read it again and make the change there. ${NOTHING_WAS_WRITTEN}`;
    case 'document-too-long':
      return `The ${detail.document} of #${detail.ticketId} would hold ${detail.characterCount} characters, more than the `
        + `${detail.characterLimit} a document holds. ${NOTHING_WAS_WRITTEN}`;
    case 'document-unknown-message':
      return `The ${detail.document} of #${detail.ticketId} has no message ${detail.messageId}. ${NOTHING_WAS_WRITTEN}`;
    case 'document-message-not-queued':
      return `Message ${detail.messageId} on the ${detail.document} of #${detail.ticketId} is ${detail.state}, so it can no longer be `
        + `withdrawn. ${NOTHING_WAS_WRITTEN}`;
    case 'document-answer-not-withdrawn':
      return `Message ${detail.messageId} on the ${detail.document} of #${detail.ticketId} answers ${detail.decisionId}, so it cannot be `
        + `withdrawn. ${NOTHING_WAS_WRITTEN}`;
    case 'document-unknown-proposal':
      return `The ${detail.document} of #${detail.ticketId} has no proposal ${detail.proposalId}. ${NOTHING_WAS_WRITTEN}`;
    case 'document-proposal-not-open':
      return `Proposal ${detail.proposalId} on the ${detail.document} of #${detail.ticketId} is ${detail.state}, not open. ${NOTHING_WAS_WRITTEN}`;
    case 'document-review-is-off':
      return `The review of the ${detail.document} is off, so its agent approves it when it is ready. ${NOTHING_WAS_WRITTEN}`;
    case 'plan-before-approved-spec':
      return `The plan of #${detail.ticketId} waits until its spec is approved. ${NOTHING_WAS_WRITTEN}`;
    case 'spec-acceptance-unnumbered':
      return `The spec of #${detail.ticketId} holds no numbered item under \`## Acceptance\`, so it cannot be approved. ${NOTHING_WAS_WRITTEN}`;
    case 'document-has-open-questions':
      return `The ${detail.document} of #${detail.ticketId} waits on the answer to ${detail.decisionIds.join(', ')}, so it cannot be approved `
        + `yet: answer ${detail.decisionIds.length === 1 ? 'it' : 'them'} first. ${NOTHING_WAS_WRITTEN}`;
    case 'document-agent-not-live':
      return `Job ${detail.jobId} is not the live agent of the ${detail.document} of #${detail.ticketId}. ${NOTHING_WAS_WRITTEN}`;
    case 'document-snapshot-touched':
      return `The agent of the ${detail.document} of #${detail.ticketId} changed its read-only snapshot (${detail.checks.join(', ')}), `
        + `so job ${detail.jobId} ended and its moves of this turn were refused. ${NOTHING_WAS_WRITTEN}`;
    case 'file-agent-not-live':
      return `Job ${detail.jobId} is not the live agent of ${detail.fileName} of #${detail.ticketId}. ${NOTHING_WAS_WRITTEN}`;
    case 'file-snapshot-touched':
      return `The agent of ${detail.fileName} of #${detail.ticketId} changed its read-only snapshot (${detail.checks.join(', ')}), `
        + `so job ${detail.jobId} ended and its moves of this turn were refused. ${NOTHING_WAS_WRITTEN}`;
    case 'document-run-short-of-files':
      return `The agent of the ${detail.document} of #${detail.ticketId} called it ready without the files its step expects (${detail.fileNames.join(', ')}), `
        + `so job ${detail.jobId} ended as a failed run and its ready was refused.`;
  }
}

const UNREADABLE_RECORD_TEXT: Readonly<Record<Extract<OperationRefusalDetail, { kind: 'unreadable-file-in-the-way' }>['record'], string>> = {
  'epic':             'an epic',
  'draft':            'a draft',
  'artifact-session': 'a ticket\'s edit session record',
};

/** `version 4`, or `no version` for a document that has none. */
function documentVersionText(versionNumber: number | null): string {
  return versionNumber === null ? 'no version' : `version ${versionNumber}`;
}

function legalJobSourcesText(targetState: JobMoveTarget): string {
  const sourceStates = LEGAL_SOURCE_STATES_FOR_JOB_MOVE[targetState];
  return sourceStates.length === 0 ? 'being launched' : sourceStates.join(' or ');
}

function installVersionMismatchSentenceOf(detail: InstallVersionMismatchDetail, channel: RefusalChannel): string {
  const {
    rootDirectory,
    manifestFilePath,
    installVersion,
    mismatch,
  } = detail;
  const updateAction = adviceFor(channel, `run \`${PRODUCT_NAMES.PROGRAM} update\` in ${rootDirectory}`, 'update the board');
  const runUpdateSentence = adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} update\` in ${rootDirectory}.`, 'Update the board.');
  switch (mismatch.reason) {
    case 'older':
      return `The files ${PRODUCT_NAMES.PROGRAM} installed in ${rootDirectory} are install version ${mismatch.installedVersion}, from an older ${PRODUCT_NAMES.PROGRAM}, `
        + `and this one needs install version ${installVersion}, so nothing was done. ${runUpdateSentence}`;
    case 'newer':
      return `The files ${PRODUCT_NAMES.PROGRAM} installed in ${rootDirectory} are install version ${mismatch.installedVersion}, from a newer ${PRODUCT_NAMES.PROGRAM} `
        + `than this one (install version ${installVersion}), so nothing was done. Update ${PRODUCT_NAMES.PROGRAM} itself, `
        + `then ${updateAction}.`;
    case 'unversioned':
      return `The files ${PRODUCT_NAMES.PROGRAM} installed in ${rootDirectory} carry no install version (${manifestFilePath} is missing), so they are from `
        + `an ${PRODUCT_NAMES.PROGRAM} older than this one, which needs install version ${installVersion}; nothing was done. ${runUpdateSentence}`;
    case 'unreadable':
      return `${manifestFilePath} gives no install version: ${InstallManifestProblemWording.sentenceOf(mismatch.manifestProblem)}. `
        + `So the install version of the files ${PRODUCT_NAMES.PROGRAM} installed in ${rootDirectory} is unknown and nothing was done. ${runUpdateSentence}`;
    case 'manifest-is-a-directory':
      return `${manifestFilePath} is a directory where ${PRODUCT_NAMES.PROGRAM} keeps its install version file, so nothing was done. `
        + `Remove that directory, then ${updateAction}.`;
  }
}

/** The by-hand `task add` is never relayed or posted, so both channels carry the command line's sentence. */
function taskTicketMissingText(detail: Extract<OperationRefusalDetail, { kind: 'task-ticket-missing' }>): string {
  const listAdvice = `Run \`${PRODUCT_NAMES.PROGRAM} ticket list\` to see the tickets this tracker holds.`;
  if (detail.option === 'ticket') return `There is no ticket ${detail.reference}. ${listAdvice}`;
  return `--review-of names ticket ${detail.reference}, and there is none. ${listAdvice}`;
}

function namespaceRefusalText(refusal: BranchNamespaceRefusal, wantedNamespace: string): string {
  switch (refusal.reason) {
    case 'branch-blocks-namespace':
      return `The branch ${refusal.branch} leaves git no room for branches named ${branchNamesOf(wantedNamespace).ticketBranchOf(EXAMPLE_TICKET_ID)}; `
        + 'rename it, or choose another name.';
    case 'namespace-has-branches':
      return `The namespace ${wantedNamespace} already holds the branches ${refusal.branches.join(', ')}, so it is another board's; choose another name.`;
    case 'board-has-branches':
      return `The board's branches ${refusal.branches.join(', ')} are under its current names; land or remove them first.`;
  }
}

function noTrackerAtOverrideText(overrideDirectory: string, channel: RefusalChannel): string {
  return sentencesOf(
    `No ${PRODUCT_NAMES.PROGRAM} tracker was found in ${overrideDirectory}, which ${ROOT_OVERRIDE_VARIABLE} names.`,
    adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} init\` there, or unset ${ROOT_OVERRIDE_VARIABLE} to search upwards from the current directory instead.`, '')
  );
}

/** Not `OLDER_FORMAT_ADVICE`: no release converts a pipeline, so running `update` with an earlier one would not help. */
function olderPipelineText(filePath: string, channel: RefusalChannel): string {
  return `${filePath} was written by an earlier ${PRODUCT_NAMES.PROGRAM}, in a pipeline format this one does not read, and no release `
    + 'converts it, so the board holds new work as if no pipeline were set and nothing was written. Set the pipeline up '
    + `again${adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} pipeline setup\``, '')}.`;
}

function gitBelowFloorText({ foundVersion, floorVersion }: GitBelowFloorDetail, channel: RefusalChannel): string {
  const tryAgain = adviceFor(channel, 'run the command again', 'try again');
  return foundVersion === null
    ? `${PRODUCT_NAMES.PROGRAM} needs git ${floorVersion} or newer, and no git on the PATH answered `
      + `${adviceFor(channel, '`git version`', 'with its version')}. Install git ${floorVersion} or newer and ${tryAgain}.`
    : `${PRODUCT_NAMES.PROGRAM} needs git ${floorVersion} or newer, for ${adviceFor(channel, '`git merge-tree --write-tree`', 'its merge of trees')}; `
      + `the git on the PATH is ${foundVersion}. Upgrade git and ${tryAgain}.`;
}

function noTrackerFoundText(searchedFrom: string, channel: RefusalChannel): string {
  return sentencesOf(
    `No ${PRODUCT_NAMES.PROGRAM} tracker was found in ${searchedFrom} or any directory above it.`,
    adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} init\` in the repository you want tracked.`, '')
  );
}

function trackerLockHeldText(lockDirectoryPath: string): string {
  return `Another ${PRODUCT_NAMES.PROGRAM} command is holding ${lockDirectoryPath} and did not release it. If nothing else is running, remove that path and try again.`;
}

function lockTakenOverText(lockDirectoryPath: string, channel: RefusalChannel): string {
  return `Another command read this ${PRODUCT_NAMES.PROGRAM} command's process as gone and took ${lockDirectoryPath} over, so this one stopped writing. `
    + `The next command finishes whatever this one had committed to write; ${adviceFor(channel, 'run this one again', 'try again')} to make its change.`;
}

function malformedHoldJournalText(journalFilePath: string, problem: HoldJournalProblem): string {
  return `${journalFilePath} holds an unfinished write that cannot be read (${HoldJournalProblemWording.sentenceOf(problem)}), so nothing was done. `
    + 'Repair that file, or remove it to leave that write unfinished, and try again.';
}

function holdJournalUnremovableText(journalFilePath: string, systemError: string): string {
  return `The write finished, but ${journalFilePath} could not be removed (${systemError}), so a later command would replay it. `
    + 'Close whatever holds that file and try again; the next command finishes it.';
}

/** Why a ticket file of the format before the tickets' states refuses its whole board. */
export const OLDER_TICKET_STORE_TEXT = `it is a ticket of an older format, kept as a file of its own; ${OLDER_FORMAT_ADVICE}`;

/** The reading carries only the file and what is wrong; the log's text names no path of its own, because its problem's sentence starts with it. */
function unreadableTrackerText(reading: UnreadableTracker): string {
  if (reading.verdict === 'absent') return `${reading.filePath} cannot be read: it is not there`;
  if (reading.unreadableFile === 'log-file') return `The log cannot be read: ${LogFileProblemWording.sentenceOf(reading.problem)}`;
  if (reading.unreadableFile === 'older-ticket-store') return `${reading.filePath} cannot be read: ${OLDER_TICKET_STORE_TEXT}`;
  return `${reading.filePath} cannot be read: ${ProgressFileProblemWording.sentenceOf(reading.problem)}`;
}

function refusalSentenceOf(refusal: OperationRefusal, channel: RefusalChannel): string {
  const { detail } = refusal;
  if (detail === null) return refusal.message;
  switch (detail.kind) {
    case 'board-refusal':
      return boardRefusalSentenceOf(detail.boardRefusal, channel);
    case 'unreadable-tracker':
      return unreadableTrackerText(detail.reading);
    case 'no-tracker-at-override':
      return noTrackerAtOverrideText(detail.overrideDirectory, channel);
    case 'no-tracker-found':
      return noTrackerFoundText(detail.searchedFrom, channel);
    case 'tracker-lock-held':
      return trackerLockHeldText(detail.lockDirectoryPath);
    case 'lock-taken-over':
      return lockTakenOverText(detail.lockDirectoryPath, channel);
    case 'malformed-hold-journal':
      return malformedHoldJournalText(detail.journalFilePath, detail.problem);
    case 'hold-journal-unremovable':
      return holdJournalUnremovableText(detail.journalFilePath, detail.systemError);
    case 'install-version-mismatch':
      return installVersionMismatchSentenceOf(detail, channel);
    case 'no-readable-ticket':
      return sentencesOf(
        `There is no readable ticket ${detail.reference}.`,
        adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} ticket list\` to see what this tracker holds; a file that will not parse is reported there as malformed.`, '')
      );
    case 'malformed-ticket-file':
      return `Ticket file ignored: ${detail.filePath}${detail.line > 0 ? ` (line ${detail.line})` : ''}: `
        + UnreadableRecordProblemWording.ticketSentenceOf(detail.problem);
    case 'unreadable-file-in-the-way':
      return `${detail.filePath} already exists but cannot be read as ${UNREADABLE_RECORD_TEXT[detail.record]}, so it is not overwritten. `
        + 'Nothing was written; repair or delete it first.';
    case 'malformed-pipeline':
      return `${detail.filePath} cannot be read as a pipeline (${PipelineProblemWording.sentenceOf(detail.problem)}), so it is not overwritten. Nothing was written; `
        + `a version is written once, so a damaged one is set up again${adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} pipeline setup --replace-unreadable\``, '')}, `
        + 'which replaces every version.';
    case 'older-pipeline':
      return olderPipelineText(detail.filePath, channel);
    case 'role-command-refused':
      return `Hephaestus refused the relayed ${detail.commandKind}: ${ROLE_COMMAND_REFUSAL_TEXT[detail.reason]} (${detail.reason}). ${NOTHING_WAS_WRITTEN}`;
    case 'verb-not-relayable':
      return `\`${PRODUCT_NAMES.PROGRAM} ${detail.verb}\` cannot run under job ${detail.jobId}: it is neither read-only nor a command Hephaestus `
        + `applies through the Hatch. ${NOTHING_WAS_WRITTEN}`;
    case 'malformed-hatch-reply':
      return `Hephaestus's reply ${detail.replyFilePath} cannot be read, so whether the request was applied is unknown.`;
    case 'hephaestus-already-running':
      return `A Hephaestus already serves this board at ${detail.url} (${detail.hephaestusLockFilePath}). `
        + `Stop it first${adviceFor(channel, ` with \`${PRODUCT_NAMES.PROGRAM} stop\``, '')}.`;
    case 'hephaestus-down':
      return `No Hephaestus serves this board (${detail.hephaestusDirectory} holds no live Hephaestus lock). `
        + `${adviceFor(channel, `Run \`${PRODUCT_NAMES.PROGRAM} start\``, 'Start the board')} again to start one.`;
    case 'hephaestus-contended':
      return `Another Hephaestus started in ${detail.hephaestusDirectory} at the same moment and holds the newer Hephaestus lock, so this one stopped without serving.`;
    case 'gate-confinement-unavailable':
      return `Gates and install lines cannot run confined here, so Hephaestus did not start: ${ConfinementRefusalWording.unavailabilitySentenceOf(detail.unavailability)}.`;
    case 'malformed-hephaestus-poll-interval':
      return `${detail.variable} must be a positive whole number of milliseconds, not ${JSON.stringify(detail.value)}. Unset it or correct it.`;
    case 'malformed-versions-answer':
      return `${detail.variable} must be two versions, the current and the minimum supported, such as "1.3/1.0", not ${JSON.stringify(detail.value)}. `
        + 'Unset it or correct it.';
    case 'git-below-floor':
      return gitBelowFloorText(detail, channel);
    case 'hephaestus-lock-taken':
      return `A newer Hephaestus took this board over from the Hephaestus lock ${detail.hephaestusLockFilePath}, so this Hephaestus stopped without acting.`;
    case 'hephaestus-lock-not-created-whole':
      return `The Hephaestus lock ${detail.hephaestusLockFilePath} cannot be created whole (${detail.systemError}), so Hephaestus did not start. Its claim needs a `
        + 'hard link: move the data folder to a filesystem that allows one.';
    case 'hephaestus-port-in-use':
      return detail.firstPort === detail.lastPort
        ? `Port ${detail.firstPort} on 127.0.0.1 is in use, so Hephaestus did not start.${adviceFor(channel, ' Pass another --port, or 0 for any free one.', '')}`
        : `Every port from ${detail.firstPort} to ${detail.lastPort} on 127.0.0.1 is in use, so Hephaestus did not start.`
          + adviceFor(channel, ' Pass a free one with --port.', '');
    case 'hephaestus-identity-unreadable':
      return detail.identitySources.length === 0
        ? `The start and boot of process ${detail.processId} cannot be read on this platform, so it cannot hold a Hephaestus lock.`
        : `The start and boot of process ${detail.processId} cannot be read from ${detail.identitySources.join(' and ')}, so it cannot hold a Hephaestus lock.`;
    case 'hephaestus-did-not-start':
      return `The detached Hephaestus exited${detail.exitCode === null ? '' : ` with code ${detail.exitCode}`} before it answered. `
        + `Its log is ${detail.logFilePath}${adviceFor(channel, `; run \`${PRODUCT_NAMES.PROGRAM} start --foreground\` to see why`, ', which may name the cause')}.`;
    case 'hephaestus-still-live':
      return `Hephaestus at ${detail.url} (process ${detail.processId}) is still live after being asked to stop; its Hephaestus lock was left as it is.`;
    case 'restart-failed':
      return `The restart to code ${detail.successorCodeVersion} failed at ${detail.step}: ${detail.error}. `
        + (detail.url === null
          ? 'The old Hephaestus had let go, so no Hephaestus is on the board; '
          : detail.step === 'serve'
            ? `The old Hephaestus still holds the board at ${detail.url}; `
            : `The old Hephaestus keeps driving at ${detail.url} and shows this as a warning; `)
        + `see ${adviceFor(channel, `\`${PRODUCT_NAMES.PROGRAM} status\` and `, '')}the Hephaestus log.`;
    case 'hephaestus-control-is-runtime-only':
      return `${detail.commandKind} is sent to the live Hephaestus, never applied to the board. ${NOTHING_WAS_WRITTEN}`;
    case 'effect-readings-gone':
      return `${detail.commandKind} is refused: effect readings are gone, and nothing reads what a version names in the main line. ${NOTHING_WAS_WRITTEN}`;
    case 'intake-close-without-job':
      return `Name the product-owner job whose intake to close, as J4. ${NOTHING_WAS_WRITTEN}`;
    case 'intake-title-without-job':
      return `Name the product-owner job whose intake to title, as J4. ${NOTHING_WAS_WRITTEN}`;
    case 'question-options-without-job':
      return `Name the job whose question the option notes are for, as J4. ${NOTHING_WAS_WRITTEN}`;
    case 'hand-over-without-job':
      return `Only a session under a job hands its job folder over, through its Hatch. ${NOTHING_WAS_WRITTEN}`;
    case 'malformed-setup-command':
      return `The ${detail.commandKind} command's ${detail.field} is missing or is not of its shape. ${NOTHING_WAS_WRITTEN}`;
    case 'pipeline-draft-invalid':
      return `The edit would leave pipeline setup ${detail.setupId}'s draft a pipeline that cannot be stored: `
        + `${detail.problem === null ? 'older' : PipelineProblemWording.sentenceOf(detail.problem)}. ${NOTHING_WAS_WRITTEN}`;
    case 'main-constitution-unreadable':
      return `The constitution ${BOARD_CONSTITUTION_PATH} on the main line could not be read: ${MainConstitutionProblemWording.sentenceOf(detail.problem)}. ${NOTHING_WAS_WRITTEN}`;
    case 'agent-program-does-not-run':
      return `The program was not kept: ${AgentProgramWordingUtil.programClauseOf(detail.cause, detail.agentName, detail.programPath, detail.outputLine)}. `
        + NOTHING_WAS_WRITTEN;
    case 'tool-refused':
      return `The tool ${detail.name} was not kept: ${ExecutableRefusalWording.sentenceOf(detail.refusal)}. ${NOTHING_WAS_WRITTEN}`;
    case 'tool-not-found':
      return `No program ${detail.name} is in ${detail.searchedFolders.length === 0 ? 'any place installers use' : detail.searchedFolders.join(', ')}: `
        + `name the tool with its path. ${NOTHING_WAS_WRITTEN}`;
    case 'machine-config-unwritable':
      return `This machine's config ${detail.filePath} was not written over: ${MachineConfigProblemWording.sentenceOf(detail.problem)}. ${NOTHING_WAS_WRITTEN}`;
    case 'picture-unknown':
      return `No picture ${detail.pictureId} is stored on this board: upload it again before you send it. ${NOTHING_WAS_WRITTEN}`;
    case 'too-many-pictures':
      return `The message carries ${detail.pictureCount} pictures, and one message carries at most ${detail.limit}. ${NOTHING_WAS_WRITTEN}`;
    case 'hephaestus-not-answering':
      return `Hephaestus at ${detail.url} is live, but its API did not answer, so nothing was started beside it. Stop it and start it again.`;
    case 'machine-agent-limit-above-cpus':
      return `A machine agent limit of ${detail.limit} is above the ${detail.ceiling} CPUs this machine has, so nothing was written.`;
    case 'machine-agent-limit-not-whole':
      return `A machine agent limit of ${detail.limit} is not a whole number of at least 1, so nothing was written.`;
    case 'concurrency-limit-out-of-range':
      return `A concurrency limit of ${detail.limit} is not a whole number of agents from 1 to ${detail.ceiling}, so nothing was written.`;
    case 'machine-limits-newer-version':
      return `${detail.filePath} holds version ${detail.version}, newer than this program knows, so it was not written over.`;
    case 'picture-too-large':
      return `The picture is ${detail.bytes} bytes, and a picture is at most ${detail.sizeLimitBytes} bytes, so it was not stored.`;
    case 'picture-type-unsupported':
      return `By its first bytes the picture is none of ${detail.mediaTypes.join(', ')}, so it was not stored.`;
    case 'path-not-owner-only':
      return detail.cause === 'no-adapter'
        ? `no owner-only files exist for the platform ${detail.platformName}`
        : `the ACL of ${detail.path} is not proved owner-only`;
    case 'hephaestus-owns-the-lifecycle':
      return `A Hephaestus drives this board at ${detail.url} (${detail.hephaestusLockFilePath}), so only it delivers tickets. `
        + 'Ask Hephaestus to record the ticket as delivered by hand'
        + `${adviceFor(channel, `, or stop Hephaestus with \`${PRODUCT_NAMES.PROGRAM} stop\` first`, '')}. ${NOTHING_WAS_WRITTEN}`;
    case 'talos-protocol-differs':
      return `Talos, started from the program on disk, speaks protocol version ${detail.answeredProtocolVersion}, and this Hephaestus speaks `
        + `${detail.requiredProtocolVersion}, so Hephaestus did not start. Update the program checkout, then start Hephaestus again.`;
    case 'talos-unavailable':
      return `Talos ${detail.startNumber} ${TALOS_UNAVAILABLE_REASON_WORDING[detail.reason]}, so Hephaestus did not start and no agent runs.`;
    case 'forge-crashed':
      return `The ${PRODUCT_NAMES.PROGRAM} crashed (${detail.component}) and stays off; `
        + `its crash log ${detail.crashLogPath === null ? 'could not be written' : `is ${detail.crashLogPath}`}.`;
    case 'forge-off-after-crash':
      return `The ${PRODUCT_NAMES.PROGRAM} is off after a crash `
        + `${detail.crashedGeneration === null ? 'of a Hephaestus lock nothing names' : `of Hephaestus lock ${detail.crashedGeneration}`}`
        + `${detail.suspected ? ', suspected before the machine restarted' : ''}; `
        + adviceFor(
          channel,
          `read why with \`${PRODUCT_NAMES.PROGRAM} crash-log\`, and start it yourself with \`${PRODUCT_NAMES.PROGRAM} start\`.`,
          'read why in its crash log, and start it yourself.',
        );
    case 'no-crash-log':
      if (detail.number === null) return 'This board has no crash log: no crash was logged since its crash logs were last removed.';
      return `This board has no crash log ${detail.number}; `
        + adviceFor(channel, `\`${PRODUCT_NAMES.PROGRAM} crash-log\` with no number prints the newest.`, 'ask for none to read the newest.');
    case 'command-replaced':
      return `${detail.commandKind} is gone: ${detail.replacedBy} does its work now. ${NOTHING_WAS_WRITTEN}`;
    case 'setup-mode-retired':
      return `${detail.commandKind} is retired: change an applied pipeline in edit mode, `
        + `${adviceFor(channel, `with \`${PRODUCT_NAMES.PROGRAM} pipeline edit\``, 'in its Pipeline tab')}, and a setup through its one draft. ${NOTHING_WAS_WRITTEN}`;
    case 'code-approval-needs-a-confirm': {
      const facts = [
        ...(detail.uncommittedPaths.length === 0 ? [] : [`${detail.uncommittedPaths.length} uncommitted paths in ${detail.worktree} are not part of what is signed off`]),
        ...(detail.reviewStart === null ? [] : [`${detail.commit} does not descend from ${detail.reviewStart}, where the review started`]),
      ];
      return `The code of #${detail.ticketId} was not approved: ${facts.join('; ')}. `
        + `${adviceFor(channel, 'Confirm each with --confirm uncommitted-changes and --confirm not-descending.', 'Confirm each fact and send it again.')} ${NOTHING_WAS_WRITTEN}`;
    }
    case 'code-bring-up-with-uncommitted-changes':
      return `The worktree of #${detail.ticketId} holds uncommitted changes (${detail.paths.join(', ')}), so it was not brought up to date: `
        + `commit or drop them first. ${NOTHING_WAS_WRITTEN}`;
    case 'code-bring-up-abandon-needs-a-confirm':
      return `The worktree of #${detail.ticketId} holds uncommitted changes (${detail.paths.join(', ')}), which going back drops: `
        + `${adviceFor(channel, 'confirm with --confirm drops-uncommitted-changes.', 'confirm and send it again.')} ${NOTHING_WAS_WRITTEN}`;
    case 'no-open-incident':
      return `${detail.subject} has no open incident that allows ${detail.move}; it is legal only as an incident's move. ${NOTHING_WAS_WRITTEN}`;
    case 'several-open-incidents':
      return `${detail.subject} has several open incidents that allow ${detail.move} (${detail.incidentIds.join(', ')}); `
        + `name one${adviceFor(channel, ' with --incident', '')}. ${NOTHING_WAS_WRITTEN}`;
    case 'worktree-has-uncommitted-work':
      return `The worktree ${detail.worktreePath} of #${detail.ticketId} holds uncommitted work that could not be saved to a patch, so it `
        + `was not recreated. ${NOTHING_WAS_WRITTEN}`;
    case 'worktree-repair-failed':
      return `Git refused the ${detail.step} repair of the worktree of #${detail.ticketId}: ${GitProblemWording.sentenceOf(detail.problem)} ${NOTHING_WAS_WRITTEN}`;
    case 'document-agent-not-live':
      return boardRefusalSentenceOf({
        reason: 'document-agent-not-live', ticketId: detail.ticketId, document: detail.document, jobId: detail.jobId
      }, channel);
    case 'file-agent-not-live':
      return boardRefusalSentenceOf({
        reason: 'file-agent-not-live', ticketId: detail.ticketId, fileName: detail.fileName, jobId: detail.jobId
      }, channel);
    case 'ticket-has-live-job':
      return `Ticket #${detail.ticketId} has job ${detail.jobId} live (${detail.state}), so it cannot be recorded delivered by hand. ${NOTHING_WAS_WRITTEN}`;
    case 'commit-does-not-resolve':
      return `The repository holds no commit ${detail.commit}, so it cannot go in the record of #${detail.ticketId}. Name a commit the repository holds. ${NOTHING_WAS_WRITTEN}`;
    case 'chart-range-bound-unreadable':
      return `${adviceFor(channel, `--${detail.bound}`, CHART_RANGE_BOUND_TEXT[detail.bound])} "${detail.written}" could not be read as a time, so it is not a range bound. `
        + 'Write an ISO 8601 timestamp, `start`, `now`, or a signed offset from now such as `-2h` or `+30m`.';
    case 'chart-range-backwards':
      return `${adviceFor(channel, '--from', CHART_RANGE_BOUND_TEXT.from)} "${detail.from}" is not before ${adviceFor(channel, '--to', 'the end')} "${detail.to}", `
        + 'so the axis would have no width. Swap them, or widen the window.';
    case 'chart-range-tick-unreadable':
      return `A tick of ${detail.tickMinutes} minutes is not a whole number of minutes above zero. ${NOTHING_WAS_WRITTEN}`;
    case 'tracker-has-live-jobs':
      return `Job(s) ${detail.jobIds.join(', ')} are live, so the board cannot be cleared under them. Stop them first. ${NOTHING_WAS_WRITTEN}`;
    case 'malformed-hatch-request':
      return `The relayed request ${detail.requestId} is not a request Hephaestus reads. ${NOTHING_WAS_WRITTEN}`;
    case 'hatch-identity-mismatch':
      return `The relayed request ${detail.requestId} names a job or role of its own; a request takes job ${detail.jobId}'s from its folder. `
        + NOTHING_WAS_WRITTEN;
    case 'task-ticket-missing':
      return taskTicketMissingText(detail);
    case 'namespace-board-has-jobs':
      return `The board has ${detail.jobCount} job(s) on it, which run under its current branch names; let them end first. ${NOTHING_WAS_WRITTEN}`;
    case 'namespace-branch-list-failed':
      return `git did not list the branches (${GitProblemWording.sentenceOf(detail.problem)}). ${NOTHING_WAS_WRITTEN}`;
    case 'namespace-not-free':
      return `${namespaceRefusalText(detail.refusal, detail.wantedNamespace)} ${NOTHING_WAS_WRITTEN}`;
    case 'merge-job-holds-no-slot':
      return `Merge job ${detail.jobId} holds no slot.`;
    case 'crash-log-number-not-free':
      return `No crash log number was free after ${detail.attempts} attempts in ${detail.crashLogDirectory}.`;
    case 'ticket-artifacts-not-written':
      return `Ticket #${detail.ticketId}'s files were not written (${detail.outcome}${detail.fileName === null ? '' : `, ${detail.fileName}`}`
        + `${detail.reason === null ? '' : `: ${detail.reason}`}), so nothing of the change was kept.`;
    case 'relayed-command-sent-setup-message':
      return `A relayed command reached the setup message ${detail.messageKind}, which only User's own commands send.`;
    case 'relayed-command-read-main-constitution':
      return 'A relayed command reached the reading of main\'s constitution, which only User\'s own commands read.';
    case 'relayed-command-judged-billing':
      return `A relayed command reached the billing of ${detail.vendor}, which only User's own commands set.`;
  }
}

const ROLE_COMMAND_REFUSAL_TEXT: Readonly<Record<RoleCommandRefusalReason, string>> = {
  'hatch-identity-mismatch':      'a request may not name a job, a role or an admission; the Hatch folder says who sent it',
  'command-not-allowed-for-role': 'this job\'s role may not run it',
  'worker-filing-flag':           'a worker files only a low finding, with --priority low and the flags a finding takes, and no track or dependency',
  'worker-filing-limit':          'this job has already filed as many findings as one job may',
  'not-own-draft':                'it changes only a draft ticket this job filed',
  'incident-move-not-allowed':    'it is legal only as a move the named delivered incident allows',
  'incident-target-mismatch':     'the named incident is about another job or ticket',
  'job-serves-no-setup':          'this job is the agent of no open pipeline setup record',
  'tools-set-by-user-only':       'only User sets the tools agents run; the programs the pipeline runs are found without a list',
};

/** What a relayed verb prints once Hephaestus answered it, or once it gave up waiting; a refusal is worded by `messageOf`. */
function hatchAnsweredMessageOf(requestId: string, outcome: 'done' | 'nothing-to-do', ticketIds: readonly string[]): string {
  const ticketsText = ticketIds.length === 0 ? '' : ` (${ticketIds.map((ticketId) => `#${ticketId}`).join(', ')})`;
  return outcome === 'done'
    ? `done ${requestId}${ticketsText}: Hephaestus applied the request.`
    : `nothing-to-do ${requestId}${ticketsText}: Hephaestus found the change already made.`;
}

function hatchQueuedMessageOf(requestId: string): string {
  return `queued ${requestId}`;
}

/** `repair` is the agent adapter's sentence for the refusal, or `null` when it has none. */
function agentProgramRefusalTextOf(jobId: string, reason: string, repair: string | null): string {
  return `job ${jobId} is not launched: ${reason}${repair === null ? '' : `; ${repair}`}`;
}

function boardRefusalMessageOf(detail: BoardRefusalDetail): string {
  return boardRefusalSentenceOf(detail, 'command-line');
}

function installVersionMismatchMessageOf(detail: InstallVersionMismatchDetail): string {
  return installVersionMismatchSentenceOf(detail, 'command-line');
}

/** The sentence the command line prints. */
function messageOf(refusal: OperationRefusal): string {
  return refusalSentenceOf(refusal, 'command-line');
}

/** The sentence an API answer carries for a client to show as it is: the same facts, and no command line or flag. */
function apiMessageOf(refusal: OperationRefusal): string {
  return refusalSentenceOf(refusal, 'api');
}

export const OperationRefusalWordingUtil = {
  agentProgramRefusalTextOf,
  apiMessageOf,
  boardRefusalMessageOf,
  installVersionMismatchMessageOf,
  messageOf,
  hatchAnsweredMessageOf,
  hatchQueuedMessageOf,
} as const;
