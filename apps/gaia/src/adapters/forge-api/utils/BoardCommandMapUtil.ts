/**
 * Maps Gaia's `BoardCommand` out to the forge's contract command of the same kind, through one table keyed by every kind Gaia sends: the
 * table's type maps each kind only onto the contract's command of that kind, so a kind the contract does not take fails to compile here.
 * Gaia's values reach the contract through a record per union, `Record<Gaia value, forge value>`.
 */
import type { CommentAnchorDocument, LineRangeDocument } from 'forge-contracts/ArtifactSessionDocuments';
import type {
  BoardTicketLineChoiceDocument,
  ChartRangeRequest,
  DecisionAnswerFormDocument,
  ForgeArtifactSessionCommand,
  ForgeBoardCommand,
  PictureReferenceDocument,
  TrackerClearScope
} from 'forge-contracts/BoardCommand';
import type { PipelineBillingDocument, PipelineSetupStep }               from 'forge-contracts/BoardPipelineDocuments';
import type { BoardTrackKindDocument, ProposalMode, TicketPriority }     from 'forge-contracts/BoardVocabulary';
import type { ForgeControlCommand, ForgeJobStopMode, ForgeResumeTarget } from 'forge-contracts/ForgeControlCommand';
import type { ForgePipelineRecordCommand }                               from 'forge-contracts/PipelineRecordDocuments';

import type {
  BoardAnswerForm,
  BoardChartRange,
  BoardCommand,
  BoardCommandKind,
  BoardPictureReference,
  BoardResumeTarget,
  BoardTicketLineChoice,
  BoardTrackerClearScope
} from '../../../shared/@types/board/BoardCommand.ts';
import type { BoardBilling }                       from '../../../shared/@types/board/BoardPipeline.ts';
import type { BoardTrackKind }                     from '../../../shared/@types/board/BoardTicket.ts';
import type * as Gaia                              from '../../../shared/@types/board/BoardVocabulary.ts';
import type { BoardCommentAnchor, BoardLineRange } from '../../../shared/@types/board/TicketArtifacts.ts';
import { BoardAgentMapUtil }                       from './BoardAgentMapUtil.ts';
import { PipelineRecordMapUtil }                   from './PipelineRecordMapUtil.ts';

export type ContractCommand = ForgeControlCommand | ForgeBoardCommand | ForgeArtifactSessionCommand | ForgePipelineRecordCommand;

type BoardCommandOf<Kind extends BoardCommandKind> = Extract<BoardCommand, { readonly kind: Kind }>;

type ContractCommandOf<Kind extends BoardCommandKind> = Extract<ContractCommand, { readonly kind: Kind }>;

const JOB_STOP_MODE = { 'stop': 'stop', 'wind-down': 'wind-down' } as const satisfies Record<Gaia.BoardJobStopMode, ForgeJobStopMode>;

const TICKET_PRIORITY = { low: 'low', normal: 'normal', high: 'high' } as const satisfies Record<Gaia.BoardTicketPriority, TicketPriority>;

const SETUP_STEP = {
  billing:      'billing',
  research:     'research',
  constitution: 'constitution',
  pipeline:     'pipeline',
  apply:        'apply',
} as const satisfies Record<Gaia.BoardSetupStep, PipelineSetupStep>;

const TRACKER_CLEAR_SCOPE = { 'tasks-and-log': 'tasks-and-log', 'everything': 'everything' } as const satisfies Record<BoardTrackerClearScope, TrackerClearScope>;

const TRACK_KIND = { normal: 'normal', proto: 'proto' } as const satisfies Record<BoardTrackKind, BoardTrackKindDocument>;

const PROPOSAL_MODE = { 'ask-first': 'ask-first', 'auto-apply': 'auto-apply' } as const satisfies Record<Gaia.BoardProposalMode, ProposalMode>;

const COMMENT_VIEW = { preview: 'preview', code: 'code' } as const satisfies Record<Gaia.BoardCommentView, CommentAnchorDocument['view']>;

/** A contract key that is absent rather than `null`: present only when Gaia's value is. */
function presentKeyOf<Key extends string, Value>(key: Key, value: Value | null): Partial<Record<Key, Value>> {
  return value === null ? {} : { [key]: value } as Record<Key, Value>;
}

function ticketLineChoiceOut(line: BoardTicketLineChoice): BoardTicketLineChoiceDocument {
  switch (line.kind) {
    case 'main-line':
      return { kind: 'main-line' };
    case 'track':
      return { kind: 'track', epicKey: line.epicKey };
    case 'new-track':
      return {
        kind: 'new-track', epicKey: line.epicKey, title: line.title, trackKind: TRACK_KIND[line.trackKind], ...presentKeyOf('reason', line.reason)
      };
  }
}

function chartRangeOut(range: BoardChartRange): ChartRangeRequest {
  if (range.kind === 'automatic') return { kind: 'automatic' };
  return {
    kind: 'window', from: range.from, to: range.to, tickMinutes: range.tickMinutes
  };
}

function answerOut(answer: BoardAnswerForm): DecisionAnswerFormDocument {
  if (answer.form === 'text') return { form: 'text', text: answer.text };
  return { form: 'letters', choices: answer.choices, ...answer.note === undefined ? {} : { note: answer.note } };
}

function picturesOut(pictures: readonly BoardPictureReference[]): Partial<Record<'pictures', readonly PictureReferenceDocument[]>> {
  return pictures.length === 0 ? {} : { pictures: pictures.map((picture) => ({ pictureId: picture.pictureId, name: picture.name })) };
}

function resumeTargetOut(target: BoardResumeTarget): ForgeResumeTarget {
  if (target === 'all') return 'all';
  return 'jobId' in target ? { jobId: target.jobId } : { ticketReference: target.ticketReference };
}

function billingOut(billing: BoardBilling): PipelineBillingDocument {
  if (billing.mode === 'subscription') return { mode: 'subscription' };
  return { mode: 'api', ...presentKeyOf('maxBudgetUsd', billing.maximumBudgetDollars) };
}

function lineRangeOut(range: BoardLineRange): LineRangeDocument {
  return { from: range.from, to: range.to };
}

function commentAnchorOut(anchor: BoardCommentAnchor): CommentAnchorDocument {
  return {
    view:             COMMENT_VIEW[anchor.view],
    versionNumber:    anchor.versionNumber,
    lines:            lineRangeOut(anchor.lines),
    ...presentKeyOf('columns', anchor.columns === null ? null : { from: anchor.columns.from, to: anchor.columns.to }),
    sectionPath:      anchor.sectionPath,
    ...presentKeyOf('quote', anchor.quote),
    surroundingLines: lineRangeOut(anchor.surroundingLines),
    ...presentKeyOf('diagram', anchor.diagram === null ? null : {
      lines:       lineRangeOut(anchor.diagram.lines),
      diagramKind: anchor.diagram.diagramKind,
      nodeId:      anchor.diagram.nodeId,
      nodeLabel:   anchor.diagram.nodeLabel,
    }),
  };
}

const CONTRACT_COMMAND_OF_KIND: { readonly [Kind in BoardCommandKind]: (command: BoardCommandOf<Kind>) => ContractCommandOf<Kind> } = {
  'pipeline-edit':             (command) => ({ kind: command.kind, revision: command.revision, edits: command.edits.map(PipelineRecordMapUtil.draftEditOut) }),
  'pipeline-edit-check':       (command) => ({ kind: command.kind, revision: command.revision, edits: command.edits.map(PipelineRecordMapUtil.draftEditOut) }),
  'pipeline-update':           (command) => ({ kind: command.kind }),
  'pipeline-discard':          (command) => ({ kind: command.kind }),
  'pipeline-rollback':         (command) => ({ kind: command.kind, versionNumber: command.versionNumber, ...command.discardsDraft ? { discardsDraft: true } : {} }),
  'pipeline-dialog-leave':     (command) => ({ kind: command.kind, move: PipelineRecordMapUtil.leftDialogLeaveOut(command) }),
  'pipeline-dialog-drop':      (command) => ({ kind: command.kind, move: { kind: 'drop', dialog: PipelineRecordMapUtil.leftDialogOriginOut(command.dialog) } }),
  'hephaestus-pause':          (command) => ({ kind: command.kind }),
  'hephaestus-unpause':        (command) => ({ kind: command.kind }),
  'hephaestus-stop':           (command) => ({ kind: command.kind, now: command.now }),
  'hephaestus-restart':        (command) => ({ kind: command.kind, now: command.now }),
  'concurrency-set':           (command) => ({ kind: command.kind, limit: command.limit }),
  'machine-agent-program-set': (command) => ({ kind: command.kind, vendor: command.vendor, programPath: command.programPath }),
  'agent-look-again':          (command) => ({ kind: command.kind }),
  'interrupted-work-resume':   (command) => ({ kind: command.kind, target: resumeTargetOut(command.target) }),
  'chart-range-set':           (command) => ({ kind: command.kind, range: chartRangeOut(command.range) }),
  'code-approve':              (command) => ({
    kind: command.kind, ticketReference: command.ticketId, notes: command.notes, confirmed: [...command.confirmed]
  }),
  'code-bring-up':         (command) => ({ kind: command.kind, ticketReference: command.ticketId }),
  'code-bring-up-abandon': (command) => ({ kind: command.kind, ticketReference: command.ticketId, confirmed: [...command.confirmed] }),
  'code-review-as-it-is':  (command) => ({ kind: command.kind, ticketReference: command.ticketId }),
  'decision-answer':       (command) => ({ kind: command.kind, decisionId: command.decisionId, answer: answerOut(command.answer) }),
  'intake-close':          (command) => ({ kind: command.kind, ...presentKeyOf('jobId', command.jobId), proposedDraftSets: command.proposedDraftSets }),
  'intake-start':          (command) => ({ kind: command.kind, text: command.text, ...picturesOut(command.pictures) }),
  'job-fresh':             (command) => ({ kind: command.kind, jobId: command.jobId, ...presentKeyOf('incidentId', command.incidentId) }),
  'job-message':           (command) => ({
    kind:  command.kind,
    jobId: command.jobId,
    text:  command.text,
    ...picturesOut(command.pictures),
    ...presentKeyOf('incidentId', command.incidentId),
  }),
  'job-stop':       (command) => ({ kind: command.kind, jobId: command.jobId, mode: JOB_STOP_MODE[command.mode] }),
  'pipeline-apply': (command) => ({
    kind:          command.kind,
    setupId:       command.setupId,
    draftRevision: command.draftRevision,
    resumesBoard:  command.resumesBoard,
  }),
  'pipeline-apply-cancel':  (command) => ({ kind: command.kind, setupId: command.setupId }),
  'pipeline-assistant-set': (command) => ({ kind: command.kind, on: command.on }),
  'pipeline-setup-answer':  (command) => ({
    kind:       command.kind,
    setupId:    command.setupId,
    questionId: command.questionId,
    answer:     answerOut(command.answer),
  }),
  'pipeline-agent-set': (command) => ({
    kind:  command.kind,
    agent: BoardAgentMapUtil.pipelineAgentOut(command.agent),
    ...(command.billing === undefined ? {} : { billing: billingOut(command.billing) }),
  }),
  'pipeline-setup-agent':   (command) => ({ kind: command.kind, setupId: command.setupId, agent: BoardAgentMapUtil.pipelineAgentOut(command.agent) }),
  'pipeline-tools-set':     (command) => ({ kind: command.kind, tools: command.tools === null ? null : command.tools.map(BoardAgentMapUtil.toolRequestOut) }),
  'pipeline-setup-billing': (command) => ({ kind: command.kind, setupId: command.setupId, billing: billingOut(command.billing) }),
  'pipeline-setup-resume':  (command) => ({ kind: command.kind, setupId: command.setupId }),
  'pipeline-setup-start':   (command) => ({
    kind:                       command.kind,
    ...(command.agent === undefined ? {} : { agent: BoardAgentMapUtil.pipelineAgentOut(command.agent) }),
    replacesUnreadablePipeline: command.replacesUnreadablePipeline,
  }),
  'pipeline-document-agent-start':    (command) => ({ kind: command.kind, document: PipelineRecordMapUtil.artifactOut(command.artifact), writes: command.writes }),
  'pipeline-document-agent-message':  (command) => ({ kind: command.kind, text: command.text }),
  'pipeline-document-agent-writes':   (command) => ({ kind: command.kind, writes: command.writes }),
  'pipeline-document-agent-proposal': (command) => ({ kind: command.kind, move: command.move }),
  'pipeline-setup-start-over':        (command) => ({ kind: command.kind, setupId: command.setupId }),
  'pipeline-setup-step':              (command) => ({
    kind:    command.kind,
    setupId: command.setupId,
    step:    SETUP_STEP[command.step],
    move:    command.move,
  }),
  'ticket-approval-move-past': (command) => ({ kind: command.kind, ticketReference: command.ticketId, reason: command.reason }),
  'ticket-deliver-by-hand':    (command) => ({
    kind:            command.kind,
    ticketReference: command.ticketId,
    ...presentKeyOf('branch', command.branch),
    ...presentKeyOf('commit', command.commit),
  }),
  'ticket-hold':     (command) => ({ kind: command.kind, ticketReference: command.ticketId, reason: command.reason }),
  'ticket-sign-off': (command) => ({
    kind:            command.kind,
    ticketReference: command.ticketId,
    signOffs:        command.signOffs === null
      ? 'every-open-file'
      : command.signOffs.map((signOff) => ({ file: signOff.file, ...presentKeyOf('version', signOff.version) })),
  }),
  'ticket-hook-red-accept': (command) => ({
    kind: command.kind, ticketReference: command.ticketId, hookId: command.hookId, reason: command.reason
  }),
  'ticket-hook-run-again': (command) => ({
    kind: command.kind, ticketReference: command.ticketId, hookId: command.hookId, reason: command.reason
  }),
  'ticket-hook-move-past': (command) => ({
    kind: command.kind, ticketReference: command.ticketId, hookId: command.hookId, reason: command.reason
  }),
  'ticket-network': (command) => ({ kind: command.kind, ticketReference: command.ticketId, domains: command.domains }),
  'ticket-park':    (command) => ({
    kind:            command.kind,
    ticketReference: command.ticketId,
    reason:          command.reason,
    ...presentKeyOf('incidentId', command.incidentId),
  }),
  'ticket-priority':     (command) => ({ kind: command.kind, ticketReference: command.ticketId, priority: TICKET_PRIORITY[command.priority] }),
  'ticket-ready':        (command) => ({ kind: command.kind, ticketReferences: command.ticketIds }),
  'ticket-track-set':    (command) => ({ kind: command.kind, ticketReferences: command.ticketIds, line: ticketLineChoiceOut(command.line) }),
  'ticket-unhold':       (command) => ({ kind: command.kind, ticketReference: command.ticketId }),
  'track-bring-main-in': (command) => ({ kind: command.kind, epicKey: command.epicKey }),
  'track-kind-set':      (command) => ({
    kind:                 command.kind,
    epicKey:              command.epicKey,
    trackKind:            TRACK_KIND[command.trackKind],
    afterTicketReference: command.afterTicketId,
  }),
  'track-kind-switch-cancel': (command) => ({ kind: command.kind, epicKey: command.epicKey }),
  'track-merge-to-main':      (command) => ({ kind: command.kind, epicKey: command.epicKey }),
  'tracker-clear':            (command) => ({ kind: command.kind, scope: TRACKER_CLEAR_SCOPE[command.scope] }),
  'artifact-session-save':    (command) => ({
    kind:            command.kind,
    ticketReference: command.ticketId,
    fileName:        command.fileName,
    baseVersion:     command.baseVersion,
    markdown:        command.markdown,
  }),
  'artifact-session-comment': (command) => ({
    kind:            command.kind,
    ticketReference: command.ticketId,
    fileName:        command.fileName,
    anchor:          command.anchor === null ? null : commentAnchorOut(command.anchor),
    text:            command.text,
  }),
  'artifact-session-comment-withdraw': (command) => ({
    kind: command.kind, ticketReference: command.ticketId, fileName: command.fileName, messageId: command.messageId
  }),
  'artifact-session-proposal-apply': (command) => ({
    kind:            command.kind,
    ticketReference: command.ticketId,
    fileName:        command.fileName,
    proposalId:      command.proposalId,
    ...presentKeyOf('replacementLines', command.replacementLines),
  }),
  'artifact-session-proposal-discard': (command) => ({
    kind: command.kind, ticketReference: command.ticketId, fileName: command.fileName, proposalId: command.proposalId
  }),
  'artifact-session-mode-set': (command) => ({
    kind: command.kind, ticketReference: command.ticketId, fileName: command.fileName, mode: PROPOSAL_MODE[command.mode]
  }),
  'artifact-session-turn-stop': (command) => ({ kind: command.kind, ticketReference: command.ticketId, fileName: command.fileName }),
  'artifact-session-compact':   (command) => ({ kind: command.kind, ticketReference: command.ticketId, fileName: command.fileName }),
  'artifact-session-clear':     (command) => ({ kind: command.kind, ticketReference: command.ticketId, fileName: command.fileName }),
  'artifact-findings-send':     (command) => ({
    kind: command.kind, ticketReference: command.ticketId, fileName: command.fileName, text: command.text
  }),
};

function contractCommandOf(command: BoardCommand): ContractCommand {
  // The table's type pairs each kind with its own mapper; indexing it by a union kind loses that pairing, which the cast restores.
  const contractCommandOfThisKind = CONTRACT_COMMAND_OF_KIND[command.kind] as (command: BoardCommand) => ContractCommand;
  return contractCommandOfThisKind(command);
}

export const BoardCommandMapUtil = { contractCommandOf, kinds: Object.keys(CONTRACT_COMMAND_OF_KIND) as readonly BoardCommandKind[] } as const;
