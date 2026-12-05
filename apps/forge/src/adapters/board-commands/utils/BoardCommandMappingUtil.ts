/**
 * The contract's board command, its ticket document command or its edit session command, mapped into forge's own `ControlCommand` of the
 * same kind, field by field, each readonly array copied into the model's form. One branch per kind, so a kind the contract adds fails the
 * typecheck until it is mapped here.
 */
import type { CommentAnchorDocument, DiagramAnchorDocument, LineRangeDocument } from 'forge-contracts/ArtifactSessionDocuments';
import type { PipelineAgentDocument, PipelineToolRequestDocument }              from 'forge-contracts/BoardAgentDocuments';
import type {
  BoardTicketLineChoiceDocument,
  ChartRangeRequest,
  DecisionAnswerFormDocument,
  PictureReferenceDocument
} from 'forge-contracts/BoardCommand';
import type {
  AgentStepSettingsDocument,
  InstructionEntryDocument,
  PipelineDraftEditDocument,
  PipelineGateDocument,
  PipelineStepsDraftEditDocument
} from 'forge-contracts/BoardPipelineDocuments';

import type { CommentAnchor, DiagramAnchor, LineRange } from '../../../domain/tracker-model/@types/ArtifactSession.ts';
import type { DecisionAnswerForm }                      from '../../../domain/tracker-model/@types/Decision.ts';
import type { PictureReference }                        from '../../../domain/tracker-model/@types/Job.ts';
import type {
  AgentStepSettings,
  InstructionEntry,
  PipelineAgent,
  PipelineGate,
  PipelineTool
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineDraftEdit, PipelineStepsDraftEdit }                   from '../../../domain/tracker-model/@types/PipelineSetup.ts';
import type { TicketLineChoice }                                            from '../../../domain/tracker-model/@types/Track.ts';
import type { ChartRangeRequest as ForgeChartRangeRequest, ControlCommand } from '../../../shared/@types/ControlCommand.ts';
import type { BoardContractCommand }                                        from './BoardCommandReadingUtil.ts';
import { DraftEditMappingUtil }                                             from './DraftEditMappingUtil.ts';

type BoardCommandOf<Kind extends BoardContractCommand['kind']> = Extract<BoardContractCommand, { kind: Kind }>;

type BoardCommandMappers = { readonly [Kind in BoardContractCommand['kind']]: (command: BoardCommandOf<Kind>) => ControlCommand };

function chartRangeOf(range: ChartRangeRequest): ForgeChartRangeRequest {
  return range.kind === 'automatic' ? { kind: 'automatic' } : {
    kind: 'window', from: range.from, to: range.to, tickMinutes: range.tickMinutes
  };
}

function answerOf(answer: DecisionAnswerFormDocument): DecisionAnswerForm {
  if (answer.form === 'text') return { form: 'text', text: answer.text };
  return { form: 'letters', choices: [...answer.choices], ...(answer.note === undefined ? {} : { note: answer.note }) };
}

function picturesOf(pictures: readonly PictureReferenceDocument[] | undefined): { pictures?: PictureReference[] } {
  return pictures === undefined ? {} : { pictures: pictures.map((picture) => ({ pictureId: picture.pictureId, name: picture.name })) };
}

function gateOf(gate: PipelineGateDocument): PipelineGate {
  return {
    name: gate.name,
    run:  gate.run,
    ...(gate.fix === undefined ? {} : { fix: gate.fix }),
    ...(gate.in === undefined ? {} : { in: gate.in }),
    ...(gate.definedBy === undefined ? {} : { definedBy: [...gate.definedBy] }),
    ...(gate.network === undefined ? {} : { network: [...gate.network] }),
    ...(gate.writes === undefined ? {} : { writes: [...gate.writes] }),
    ...(gate.forgeOnly === undefined ? {} : { forgeOnly: gate.forgeOnly }),
  };
}

function instructionEntryOf(entry: InstructionEntryDocument): InstructionEntry {
  switch (entry.kind) {
    case 'constitution':
      return { kind: 'constitution' };
    case 'default-brief':
      return { kind: 'default-brief', role: entry.role };
    case 'file':
      return { kind: 'file', path: entry.path };
  }
}

function documentReadingRulesOf(documents: NonNullable<AgentStepSettingsDocument['documents']>): NonNullable<AgentStepSettings['documents']> {
  return {
    ...(documents.spec === undefined ? {} : { spec: documents.spec }),
    ...(documents.plan === undefined ? {} : { plan: documents.plan }),
  };
}

function agentSettingsOf(settings: AgentStepSettingsDocument | null): AgentStepSettings | null {
  if (settings === null) return null;
  return {
    ...(settings.model === undefined ? {} : { model: settings.model }),
    ...(settings.effort === undefined ? {} : { effort: settings.effort }),
    ...(settings.instructions === undefined ? {} : { instructions: settings.instructions.map(instructionEntryOf) }),
    ...(settings.documents === undefined ? {} : { documents: documentReadingRulesOf(settings.documents) }),
  };
}

function stepsEditOf(edit: PipelineStepsDraftEditDocument): PipelineStepsDraftEdit {
  switch (edit.target) {
    case 'gate':
      return { target: 'gate', name: edit.name, value: edit.value === null ? null : gateOf(edit.value) };
    case 'phase-order':
      return { target: 'phase-order', phase: edit.phase, names: [...edit.names] };
    case 'prepare':
      return { target: 'prepare', name: edit.name, value: edit.value === null ? null : { ...edit.value } };
    case 'prepare-order':
      return { target: 'prepare-order', names: [...edit.names] };
    case 'review':
      return { target: 'review', value: edit.value === null ? null : { ...edit.value, ...(edit.value.reReview === undefined ? {} : { reReview: { ...edit.value.reReview } }) } };
    case 'constitution':
      return { target: 'constitution', value: edit.value === null ? null : { path: edit.value.path } };
  }
}

/** A new track's proposal names its kind `trackKind` on the wire, where the model's proposal calls it `kind`. */
function lineChoiceOf(line: BoardTicketLineChoiceDocument): TicketLineChoice {
  switch (line.kind) {
    case 'main-line':
      return { kind: 'main-line' };
    case 'track':
      return { kind: 'track', epicKey: line.epicKey };
    case 'new-track':
      return {
        kind:     'new-track',
        proposal: {
          epicKey: line.epicKey, title: line.title, kind: line.trackKind, ...optionalOf('reason', line.reason)
        },
      };
  }
}

/** The contract's typed draft edit as the model's, target for target. */
function draftEditOf(edit: PipelineDraftEditDocument): PipelineDraftEdit {
  switch (edit.target) {
    case 'role':
      return { target: 'role', role: edit.role, value: agentSettingsOf(edit.value) };
    case 'airlock':
      return { target: 'airlock', value: edit.value === null ? null : { ...(edit.value.reReview === undefined ? {} : { reReview: { ...edit.value.reReview } }) } };
    case 'tools':
      return { target: 'tools', value: toolsOf(edit.value) };
    case 'approval':
      return { target: 'approval', approval: edit.approval, value: edit.value };
    case 'ticket-writing':
      return { target: 'ticket-writing', value: edit.value };
    default:
      return stepsEditOf(edit);
  }
}

function lineRangeOf(range: LineRangeDocument): LineRange {
  return { from: range.from, to: range.to };
}

function diagramAnchorOf(diagram: DiagramAnchorDocument): DiagramAnchor {
  return {
    lines: lineRangeOf(diagram.lines), diagramKind: diagram.diagramKind, nodeId: diagram.nodeId, nodeLabel: diagram.nodeLabel
  };
}

function commentAnchorOf(anchor: CommentAnchorDocument | null): CommentAnchor | null {
  if (anchor === null) return null;
  return {
    view:             anchor.view,
    versionNumber:    anchor.versionNumber,
    lines:            lineRangeOf(anchor.lines),
    ...(anchor.columns === undefined ? {} : { columns: lineRangeOf(anchor.columns) }),
    sectionPath:      [...anchor.sectionPath],
    ...(anchor.quote === undefined ? {} : { quote: anchor.quote }),
    surroundingLines: lineRangeOf(anchor.surroundingLines),
    ...(anchor.diagram === undefined ? {} : { diagram: diagramAnchorOf(anchor.diagram) }),
  };
}

/** A tool still named alone was not found before the command was mapped: its empty path is refused where the tools are checked. */
function toolsOf(tools: readonly PipelineToolRequestDocument[] | null): PipelineTool[] | null {
  return tools === null ? null : tools.map((tool) => ({ name: tool.name, path: tool.path ?? '' }));
}

function agentOf(agent: PipelineAgentDocument): PipelineAgent {
  return { vendor: agent.vendor, program: 'pinned' in agent.program ? { pinned: agent.program.pinned } : { follows: 'machine' } };
}

function optionalOf<Key extends string, Value>(key: Key, value: Value | undefined): { [Field in Key]?: Value } {
  return value === undefined ? {} : { [key]: value } as { [Field in Key]?: Value };
}

const MAPPER_OF_KIND: BoardCommandMappers = {
  'agent-look-again': () => ({ kind: 'agent-look-again' }),
  'chart-range-set':  (command) => ({ kind: 'chart-range-set', range: chartRangeOf(command.range) }),
  'code-approve':     (command) => ({
    kind: 'code-approve', ticketReference: command.ticketReference, notes: command.notes, confirmed: [...command.confirmed]
  }),
  'code-bring-up':         (command) => ({ kind: 'code-bring-up', ticketReference: command.ticketReference }),
  'code-bring-up-abandon': (command) => ({ kind: 'code-bring-up-abandon', ticketReference: command.ticketReference, confirmed: [...command.confirmed] }),
  'code-review-as-it-is':  (command) => ({ kind: 'code-review-as-it-is', ticketReference: command.ticketReference }),
  'decision-answer':       (command) => ({ kind: 'decision-answer', decisionId: command.decisionId, answer: answerOf(command.answer) }),
  'gate-profile-start':    (command) => ({
    kind:     'gate-profile-start',
    setupId:  command.setupId,
    gateName: command.gateName,
    phase:    command.phase,
  }),
  'gate-profile-stop': (command) => ({ kind: 'gate-profile-stop', profileRunId: command.profileRunId }),
  'intake-close':      (command) => ({
    kind:              'intake-close',
    ...optionalOf('jobId', command.jobId),
    proposedDraftSets: command.proposedDraftSets.map((draftSet) => [...draftSet]),
  }),
  'intake-start': (command) => ({ kind: 'intake-start', text: command.text, ...picturesOf(command.pictures) }),
  'job-fresh':    (command) => ({ kind: 'job-fresh', jobId: command.jobId, ...optionalOf('incidentId', command.incidentId) }),
  'job-message':  (command) => ({
    kind: 'job-message', jobId: command.jobId, text: command.text, ...picturesOf(command.pictures), ...optionalOf('incidentId', command.incidentId)
  }),
  'job-stop':              (command) => ({ kind: 'job-stop', jobId: command.jobId, mode: command.mode }),
  'pipeline-agent-advise': () => ({ kind: 'pipeline-agent-advise' }),
  'pipeline-agent-set':    (command) => ({
    kind:  'pipeline-agent-set',
    agent: agentOf(command.agent),
    ...optionalOf('billing', command.billing === undefined ? undefined : { ...command.billing }),
  }),
  'pipeline-apply': (command) => ({
    kind: 'pipeline-apply', setupId: command.setupId, draftRevision: command.draftRevision, resumesBoard: command.resumesBoard
  }),
  'pipeline-apply-cancel':      (command) => ({ kind: 'pipeline-apply-cancel', setupId: command.setupId }),
  'pipeline-assistant-set':     (command) => ({ kind: 'pipeline-assistant-set', on: command.on }),
  'pipeline-check':             (command) => ({ kind: 'pipeline-check', setupId: command.setupId }),
  'pipeline-constitution-edit': (command) => ({
    kind:     'pipeline-constitution-edit',
    setupId:  command.setupId,
    revision: command.revision,
    ...optionalOf('markdown', command.markdown),
    ...optionalOf('draftedFrom', command.draftedFrom === undefined ? undefined : { ...command.draftedFrom }),
  }),
  'pipeline-draft-discard': (command) => ({ kind: 'pipeline-draft-discard', setupId: command.setupId }),
  'pipeline-draft-edit':    (command) => ({
    kind:          'pipeline-draft-edit',
    setupId:       command.setupId,
    draftRevision: command.draftRevision,
    edits:         command.edits.map(draftEditOf),
  }),
  'pipeline-draft-undo':   (command) => ({ kind: 'pipeline-draft-undo', setupId: command.setupId, editId: command.editId }),
  'pipeline-setup-answer': (command) => ({
    kind: 'pipeline-setup-answer', setupId: command.setupId, questionId: command.questionId, answer: answerOf(command.answer)
  }),
  'pipeline-setup-agent':   (command) => ({ kind: 'pipeline-setup-agent', setupId: command.setupId, agent: agentOf(command.agent) }),
  'pipeline-setup-billing': (command) => ({ kind: 'pipeline-setup-billing', setupId: command.setupId, billing: { ...command.billing } }),
  'pipeline-setup-resume':  (command) => ({ kind: 'pipeline-setup-resume', setupId: command.setupId }),
  'pipeline-setup-start':   (command) => ({
    kind:                       'pipeline-setup-start',
    agent:                      agentOf(command.agent),
    replacesUnreadablePipeline: command.replacesUnreadablePipeline,
    ...optionalOf('billing', command.billing === undefined ? undefined : { ...command.billing }),
  }),
  'pipeline-setup-start-over': (command) => ({ kind: 'pipeline-setup-start-over', setupId: command.setupId }),
  'pipeline-setup-step':       (command) => ({
    kind: 'pipeline-setup-step', setupId: command.setupId, step: command.step, move: command.move
  }),
  'pipeline-tools-set':        (command) => ({ kind: 'pipeline-tools-set', tools: toolsOf(command.tools) }),
  'pipeline-update-start':     () => ({ kind: 'pipeline-update-start' }),
  'pipeline-edit':             (command) => ({ kind: 'pipeline-edit', revision: command.revision, edits: DraftEditMappingUtil.draftEditsOf(command.edits) }),
  'pipeline-edit-check':       (command) => ({ kind: 'pipeline-edit-check', revision: command.revision, edits: DraftEditMappingUtil.draftEditsOf(command.edits) }),
  'pipeline-update':           () => ({ kind: 'pipeline-update' }),
  'pipeline-discard':          () => ({ kind: 'pipeline-discard' }),
  'pipeline-rollback':         (command) => ({ kind: 'pipeline-rollback', versionNumber: command.versionNumber, ...optionalOf('discardsDraft', command.discardsDraft) }),
  'pipeline-dialog-leave':     (command) => ({ kind: 'pipeline-dialog-leave', move: DraftEditMappingUtil.leftDialogLeaveOf(command.move) }),
  'pipeline-dialog-drop':      (command) => ({ kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: DraftEditMappingUtil.leftDialogOriginOf(command.move.dialog) } }),
  'ticket-approval-move-past': (command) => ({ kind: 'ticket-approval-move-past', ticketReference: command.ticketReference, reason: command.reason }),
  'ticket-deliver-by-hand':    (command) => ({
    kind: 'ticket-deliver-by-hand', ticketReference: command.ticketReference, ...optionalOf('branch', command.branch), ...optionalOf('commit', command.commit)
  }),
  'ticket-hold':           (command) => ({ kind: 'ticket-hold', ticketReference: command.ticketReference, reason: command.reason }),
  'ticket-hook-move-past': (command) => ({
    kind: 'ticket-hook-move-past', ticketReference: command.ticketReference, hookId: command.hookId, reason: command.reason
  }),
  'ticket-hook-red-accept': (command) => ({
    kind: 'ticket-hook-red-accept', ticketReference: command.ticketReference, hookId: command.hookId, reason: command.reason
  }),
  'ticket-hook-run-again': (command) => ({
    kind: 'ticket-hook-run-again', ticketReference: command.ticketReference, hookId: command.hookId, reason: command.reason
  }),
  'ticket-network': (command) => ({ kind: 'ticket-network', ticketReference: command.ticketReference, domains: [...command.domains] }),
  'ticket-park':    (command) => ({
    kind: 'ticket-park', ticketReference: command.ticketReference, reason: command.reason, ...optionalOf('incidentId', command.incidentId)
  }),
  'ticket-priority': (command) => ({ kind: 'ticket-priority', ticketReference: command.ticketReference, priority: command.priority }),
  'ticket-ready':    (command) => ({ kind: 'ticket-ready', ticketReferences: [...command.ticketReferences] }),
  'ticket-sign-off': (command) => ({
    kind:            'ticket-sign-off',
    ticketReference: command.ticketReference,
    signOffs:        command.signOffs === 'every-open-file'
      ? 'every-open-file'
      : command.signOffs.map((signOff) => ({ file: signOff.file, ...optionalOf('version', signOff.version) })),
  }),
  'ticket-unhold':       (command) => ({ kind: 'ticket-unhold', ticketReference: command.ticketReference }),
  'ticket-track-set':    (command) => ({ kind: 'ticket-track-set', ticketReferences: [...command.ticketReferences], line: lineChoiceOf(command.line) }),
  'track-bring-main-in': (command) => ({ kind: 'track-bring-main-in', epicKey: command.epicKey }),
  'track-kind-set':      (command) => ({
    kind: 'track-kind-set', epicKey: command.epicKey, trackKind: command.trackKind, afterTicketReference: command.afterTicketReference
  }),
  'track-kind-switch-cancel': (command) => ({ kind: 'track-kind-switch-cancel', epicKey: command.epicKey }),
  'track-merge-to-main':      (command) => ({ kind: 'track-merge-to-main', epicKey: command.epicKey }),
  'tracker-clear':            (command) => ({ kind: 'tracker-clear', scope: command.scope }),
  'ticket-document-approve':  (command) => ({
    kind: 'ticket-document-approve', ticketReference: command.ticketReference, document: command.document, version: command.version
  }),
  'artifact-session-save': (command) => ({
    kind: 'artifact-session-save', ticketReference: command.ticketReference, fileName: command.fileName, baseVersion: command.baseVersion, markdown: command.markdown
  }),
  'artifact-session-comment': (command) => ({
    kind: 'artifact-session-comment', ticketReference: command.ticketReference, fileName: command.fileName, anchor: commentAnchorOf(command.anchor), text: command.text
  }),
  'artifact-session-comment-withdraw': (command) => ({
    kind: 'artifact-session-comment-withdraw', ticketReference: command.ticketReference, fileName: command.fileName, messageId: command.messageId
  }),
  'artifact-session-proposal-apply': (command) => ({
    kind:            'artifact-session-proposal-apply',
    ticketReference: command.ticketReference,
    fileName:        command.fileName,
    proposalId:      command.proposalId,
    ...optionalOf('replacementLines', command.replacementLines?.map((lines) => [...lines])),
  }),
  'artifact-session-proposal-discard': (command) => ({
    kind: 'artifact-session-proposal-discard', ticketReference: command.ticketReference, fileName: command.fileName, proposalId: command.proposalId
  }),
  'artifact-session-mode-set': (command) => ({
    kind: 'artifact-session-mode-set', ticketReference: command.ticketReference, fileName: command.fileName, mode: command.mode
  }),
  'artifact-session-turn-stop': (command) => ({ kind: 'artifact-session-turn-stop', ticketReference: command.ticketReference, fileName: command.fileName }),
  'artifact-session-compact':   (command) => ({ kind: 'artifact-session-compact', ticketReference: command.ticketReference, fileName: command.fileName }),
  'artifact-session-clear':     (command) => ({ kind: 'artifact-session-clear', ticketReference: command.ticketReference, fileName: command.fileName }),
  'artifact-findings-send':     (command) => ({
    kind: 'artifact-findings-send', ticketReference: command.ticketReference, fileName: command.fileName, text: command.text
  }),
};

function mapperOf<Kind extends BoardContractCommand['kind']>(kind: Kind): (command: BoardCommandOf<Kind>) => ControlCommand {
  return MAPPER_OF_KIND[kind];
}

function controlCommandOf(command: BoardContractCommand): ControlCommand {
  return mapperOf(command.kind)(command);
}

export const BoardCommandMappingUtil = Object.freeze({
  controlCommandOf,
  draftEditOf,
  /** The mapper of each board kind, keyed by kind, so a spec can hold that every kind a client sends is ingested. */
  mapperOfKind: MAPPER_OF_KIND,
});
