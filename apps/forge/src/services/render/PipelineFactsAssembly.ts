/**
 * The pipeline facts of the board state (`docs/reference/hephaestus-api.md`, "BoardState"): the stored pipeline, the open setup record, the
 * flow the Pipeline view draws with its occupants, the gate profiles, the pipeline history and the choices. It runs no git and reads no
 * file: the main line's texts arrive as a parameter, read by Hephaestus, since the render service cannot reach the hephaestus service.
 */
import type { GatePhase }            from '../../domain/tracker-model/@types/GatePhase.ts';
import type { GateProfilesReading }  from '../../domain/tracker-model/@types/GateProfile.ts';
import type { GateCacheReport, Job } from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }            from '../../domain/tracker-model/@types/LogRecord.ts';
import {
  PIPELINE_AGENT_ROLES,
  type BoardSettingsRecord,
  type InstructionEntry,
  type Pipeline,
  type PipelineAgentRole,
  type PipelineVersionRecord
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type {
  AppliedPipelineFacts,
  ApplyRefusalFacts,
  ApplyStateFacts,
  ConstitutionOutline,
  GateCacheMarkFacts,
  GateProfileRunFacts,
  PipelineApplication,
  PipelineChange,
  PipelineChoices,
  PipelineFlowFacts,
  PipelineFlowNode,
  PipelineFlowStage,
  PipelineOccupant,
  PipelineRecordFacts,
  PipelineSetupFacts,
  PipelineSetupSummary,
  PipelineStepRunTimeFacts,
  ResolvedInstructionEntry,
  UnreadablePipelineRecordFacts
} from '../../domain/tracker-model/@types/PipelineFacts.ts';
import type { StoredPipelineRecords, UnreadablePipelineRecordReading } from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type {
  BillingKeyReadingOf,
  MainConstitutionReading,
  PipelineSetup,
  PipelineSetupReading,
  ResearchFinding,
  SetupQuestion
} from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { AgentPair }                              from '../../domain/tracker-model/@types/Ticket.ts';
import type { Board }                                  from '../../domain/tracker-model/Board.ts';
import { AGENT_EFFORTS, AGENT_MODELS }                 from '../../domain/tracker-model/constants/AgentSettings.ts';
import { PipelineChangeUtil }                          from '../../domain/tracker-model/utils/PipelineChangeUtil.ts';
import { PipelineFromDefinitionUtil }                  from '../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import { PipelineUtil }                                from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { boardDocumentPathOf }                         from '../../shared/constants/BoardDocuments.ts';
import { PIPELINE_FLOW_NODE_IDS, pipelineFlowGraphOf } from './PipelineFlowGraph.ts';

/** How much of an instruction file the flow carries for its preview; the editor reads the rest itself. */
export const INSTRUCTION_PREVIEW_LIMIT_CHARACTERS = 4000;

/** How many pipeline records the live view's "Earlier" list gets, newest first. */
export const PIPELINE_HISTORY_RECORDS_SHOWN = 32;

/** The records that change the pipeline or say how its board runs; a setup's own steps, findings and questions stay out. */
const PIPELINE_HISTORY_KINDS: ReadonlySet<LogRecord['kind']> = new Set<LogRecord['kind']>([
  'pipeline-gate-added',
  'pipeline-gate-removed',
  'pipeline-gates-none',
  'pipeline-gates-ordered',
  'pipeline-prepare-step-set',
  'pipeline-approval-set',
  'pipeline-assistant-set',
  'pipeline-setup-opened',
  'pipeline-draft-discarded',
  'pipeline-setup-discarded',
  'pipeline-apply-requested',
  'pipeline-apply-held',
  'pipeline-apply-refused',
  'pipeline-apply-cancelled',
  'pipeline-applied',
  'hephaestus-set',
]);

/** What Hephaestus read on the main line for one state read; every git answer the facts carry comes through here. */
export interface MainLineTexts {
  /** A file's text on main, a data-folder file's from disk; null when it is not there or no main line is known. */
  textOf:               (path: string) => string | null;
  /** Main's constitution at the project path, `forge/constitution.md` when none is named; asked only when a draft is compared with it. */
  mainConstitution:     (constitutionPath?: string) => MainConstitutionReading;
  mainMovedByCommitsOf: (snapshotCommit: string | null) => number;
}

export interface PipelineFactsInput {
  board:                Board;
  /** The applied versions, the one draft and the board settings, as the store read them: the one source of the stored pipeline. */
  pipelineRecords:      StoredPipelineRecords;
  /** The applied version's stored text, or an older `pipeline.json`'s; null when it could not be read. */
  pipelineFileText:     string | null;
  pipelineSetupReading: PipelineSetupReading;
  gateProfilesReading:  GateProfilesReading;
  logRecords:           readonly LogRecord[];
  /** The branch the main checkout lands on; null leaves no ticket holding main. */
  mainLine:             string | null;
  mainLineTexts:        MainLineTexts;
  /** The repository path an instruction entry reads, as the launch resolves it. */
  instructionPathOf:    (pipeline: Readonly<Pipeline> | null, entry: Readonly<InstructionEntry>) => string;
  /** The model and effort a role runs on where the pipeline names none. */
  defaultSettingsOf:    (role: PipelineAgentRole) => AgentPair;
  /** Shown as an occupant's start only when the log lost the stamp of its start. */
  generatedAt:          Date;
  /** Whether the setup's billing has its API key in Hephaestus's environment; absent reads no key, so none holds Billing back. */
  billingKeyReadingOf?: BillingKeyReadingOf;
}

const NO_BILLING_KEY_READ: BillingKeyReadingOf = () => null;

export interface PipelineFacts {
  pipeline:              AppliedPipelineFacts;
  pipelineRecord:        PipelineRecordFacts;
  pipelineSetup:         PipelineSetupFacts | null;
  pipelineFlow:          PipelineFlowFacts | null;
  profileRuns:           GateProfileRunFacts[];
  gateCacheMarks:        GateCacheMarkFacts[];
  stepRunTimes:          PipelineStepRunTimeFacts[];
  pipelineHistory:       LogRecord[];
  pipelineChoices:       PipelineChoices;
  /** The pipeline agent's model and effort while no draft names them, which the setup steps show. */
  pipelineAgentDefaults: AgentPair;
}

const NODE_IDS = PIPELINE_FLOW_NODE_IDS;

const IN_FLIGHT_TICKET_STATUSES: ReadonlySet<string> = new Set(['in-progress', 'in-review', 'reviewed']);

/** The applied version with the board settings, or why there is none: unreadable settings were part of `pipeline.json`, so they count. */
type AppliedRecordReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; appliedVersion: PipelineVersionRecord; boardSettings: BoardSettingsRecord | null }
  | UnreadablePipelineRecordReading;

function appliedRecordReadingOf(records: StoredPipelineRecords): AppliedRecordReading {
  const { versionsReading, boardSettingsReading } = records;
  if (versionsReading.verdict === 'older' || versionsReading.verdict === 'malformed') return versionsReading;
  if (boardSettingsReading.verdict === 'older' || boardSettingsReading.verdict === 'malformed') return boardSettingsReading;
  const appliedVersion = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1) : undefined;
  if (appliedVersion === undefined) return { verdict: 'absent' };
  return { verdict: 'readable', appliedVersion, boardSettings: boardSettingsReading.verdict === 'readable' ? boardSettingsReading.boardSettings : null };
}

/** The applied version in the shape the flow view still draws, for the documents that compare with a draft. */
function storedPipelineOf(input: PipelineFactsInput): Pipeline | null {
  const reading = appliedRecordReadingOf(input.pipelineRecords);
  return reading.verdict === 'readable' ? PipelineFromDefinitionUtil.pipelineOf(reading.appliedVersion.definition, reading.boardSettings) : null;
}

/** The constitution commit belongs to the applied version only when an Apply wrote it; an Update or a rollback made none. */
function applicationOf(input: PipelineFactsInput, appliedVersion: Readonly<PipelineVersionRecord>): PipelineApplication {
  const newestApply = input.logRecords.findLast((record) => record.kind === 'pipeline-applied');
  const writtenByAnApply = appliedVersion.application === 'apply-pipeline' && newestApply?.kind === 'pipeline-applied';
  return {
    appliedRevision:    appliedVersion.versionNumber,
    appliedAt:          appliedVersion.appliedAt,
    appliedBy:          'user',
    constitutionCommit: writtenByAnApply ? newestApply.fields.constitutionCommit : null,
  };
}

function appliedPipelineOf(input: PipelineFactsInput): AppliedPipelineFacts {
  const reading  = appliedRecordReadingOf(input.pipelineRecords);
  const fileText = input.pipelineFileText ?? '';
  switch (reading.verdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'older':
      return { readingVerdict: 'older', fileText };
    case 'malformed':
      return { readingVerdict: 'malformed', problem: reading.problem, fileText };
    case 'readable': {
      const pipeline = PipelineFromDefinitionUtil.pipelineOf(reading.appliedVersion.definition, reading.boardSettings);
      return {
        readingVerdict: 'readable',
        pipeline,
        contentHash:    PipelineUtil.contentHashOf(pipeline),
        fileText,
        application:    applicationOf(input, reading.appliedVersion),
      };
    }
  }
}

function unreadableRecordFactsOf(reading: UnreadablePipelineRecordReading): UnreadablePipelineRecordFacts {
  return reading.verdict === 'older' ? { verdict: 'older' } : { verdict: 'malformed', problem: reading.problem };
}

function pipelineRecordOf(input: PipelineFactsInput): PipelineRecordFacts {
  const { versionsReading, draftReading } = input.pipelineRecords;
  const appliedVersion = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1) : undefined;
  return {
    appliedVersion: versionsReading.verdict === 'older' || versionsReading.verdict === 'malformed'
      ? unreadableRecordFactsOf(versionsReading)
      : appliedVersion === undefined ? { verdict: 'absent' } : { verdict: 'readable', version: appliedVersion },
    draft: draftReading.verdict === 'older' || draftReading.verdict === 'malformed'
      ? unreadableRecordFactsOf(draftReading)
      : draftReading.verdict === 'absent' ? { verdict: 'absent' } : {
        verdict: 'readable',
        summary: {
          purpose:           draftReading.draft.purpose,
          baseVersionNumber: draftReading.draft.baseVersionNumber,
          revision:          draftReading.draft.revision,
          changeCount:       draftReading.draft.changes.length,
          differs:           input.board.pipelineDraftDiffers(draftReading.draft),
        },
      },
  };
}

function markdownLinesOf(markdown: string): string[] {
  return markdown.split(/\r?\n/u);
}

/** "4 sections · 9 rules": the `##` lines and the top-level `-` items. */
function constitutionOutlineOf(markdown: string): ConstitutionOutline {
  const lines = markdownLinesOf(markdown);
  return {
    sectionCount: lines.filter((line) => line.startsWith('## ')).length,
    ruleCount:    lines.filter((line) => line.startsWith('- ')).length,
  };
}

function rolesReadingOf(pipeline: Readonly<Pipeline> | null, entry: Readonly<InstructionEntry>): PipelineAgentRole[] {
  const sameEntry = (other: Readonly<InstructionEntry>): boolean => JSON.stringify(other) === JSON.stringify(entry);
  return PIPELINE_AGENT_ROLES.filter((role) => PipelineUtil.resolvedInstructionsOf(pipeline, role).some(sameEntry));
}

function resolvedEntriesOf(input: PipelineFactsInput, pipeline: Readonly<Pipeline>, role: PipelineAgentRole): ResolvedInstructionEntry[] {
  return PipelineUtil.resolvedInstructionsOf(pipeline, role).map((entry) => {
    const path = input.instructionPathOf(pipeline, entry);
    const text = input.mainLineTexts.textOf(path);
    return {
      entry,
      fileName:    path.split('/').at(-1) ?? path,
      readByRoles: rolesReadingOf(pipeline, entry),
      text:        text === null ? null : text.slice(0, INSTRUCTION_PREVIEW_LIMIT_CHARACTERS),
      textIsCut:   text !== null && text.length > INSTRUCTION_PREVIEW_LIMIT_CHARACTERS,
    };
  });
}

function ticketIdHoldingMainOf(input: PipelineFactsInput): string | null {
  const { mainLine } = input;
  if (mainLine === null) return null;
  const holder = input.board.jobs().find((job) => job.airlock?.target === mainLine && job.kind !== 'constitution-commit');
  return holder?.ticketIds[0] ?? null;
}

/** The blocking files live only in the newest `pipeline-apply-held` record of the setup, so a held request reads them from there. */
function applyStateOf(input: PipelineFactsInput, setup: Readonly<PipelineSetup>): ApplyStateFacts | null {
  const request = setup.applyRequest;
  if (request === null) return null;
  const held = input.logRecords.findLast((record) => record.kind === 'pipeline-apply-held' && record.setupId === setup.setupId);
  return {
    ...request,
    blockingFiles:       request.state === 'held' && held?.kind === 'pipeline-apply-held' ? [...held.fields.blockingFiles] : [],
    ticketIdHoldingMain: ticketIdHoldingMainOf(input),
  };
}

/** The parts of a record that the summary counts. */
interface SummarisedPart {
  findings:  readonly ResearchFinding[];
  questions: readonly SetupQuestion[];
}

function summaryOf(part: SummarisedPart, pipeline: Readonly<Pipeline> | null): Omit<PipelineSetupSummary, 'userEditsKeptCount'> {
  return {
    stackItemCount:                part.findings.filter((finding) => finding.topic === 'stack').length,
    scriptCount:                   part.findings.filter((finding) => finding.script !== null).length,
    answeredResearchQuestionCount: part.questions.filter((question) => question.step === 'research' && question.answer !== null).length,
    prepareStepCount:              pipeline?.prepare.length ?? 0,
    gateCountByPhase:              { build: pipeline?.phases.build.length ?? 0, review: pipeline?.phases.review.length ?? 0, merge: pipeline?.phases.merge.length ?? 0 },
  };
}

type ConstitutionFacts = Pick<PipelineSetupFacts, 'constitutionMarkdown' | 'constitutionOutline' | 'annotations'>;

/** The setup draft's constitution, or main's where the draft does not change it; a constitution has no sources. */
function constitutionFactsOf(input: PipelineFactsInput): ConstitutionFacts {
  const markdown = setupConstitutionTextOf(input);
  return { constitutionMarkdown: markdown, constitutionOutline: markdown === null ? null : constitutionOutlineOf(markdown), annotations: [] };
}

/** The text the setup's draft holds for `forge/constitution.md`, else main's; null with neither. */
function setupConstitutionTextOf(input: PipelineFactsInput): string | null {
  const held = input.board.pipelineSetupDraft()?.boardDocumentChanges.find((change) => change.document.kind === 'constitution') ?? null;
  if (held !== null) return held.change.kind === 'remove' ? null : held.change.markdown;
  const main = input.mainLineTexts.mainConstitution();
  return main.verdict === 'read' ? main.constitution.markdown : null;
}

/** The setup's draft in the shape the flow view draws, beside the board settings; null while no setup's draft can be read. */
function setupDraftPipelineOf(input: PipelineFactsInput): Pipeline | null {
  const draft = input.board.pipelineSetupDraft();
  return draft === null ? null : PipelineFromDefinitionUtil.pipelineOf(draft.definition, input.board.boardSettings());
}

function agentJobStateOf(input: PipelineFactsInput, agentJobId: string | null): PipelineSetupFacts['agentJobState'] {
  return input.board.jobs().find((job) => job.id === agentJobId)?.state ?? null;
}

/**
 * The refusal an Apply of the draft would meet, judged by the Board's own stage 1 against main's `forge/constitution.md` as this state read it,
 * as the command reads it. A file git could not read refuses, as the command does.
 */
function applyRefusalOf(input: PipelineFactsInput, setup: Readonly<PipelineSetup>): ApplyRefusalFacts | null {
  const forgeConstitution = input.mainLineTexts.mainConstitution();
  if (forgeConstitution.verdict === 'unreadable') return { kind: 'main-constitution-unreadable', problem: forgeConstitution.problem };
  const refusal = input.board.applyRefusalOf(setup.setupId, { mainConstitution: forgeConstitution.verdict === 'read' ? forgeConstitution.constitution : null });
  return refusal === null ? null : { kind: 'board-refusal', boardRefusal: refusal };
}

function setupFactsOf(input: PipelineFactsInput, setup: Readonly<PipelineSetup>): PipelineSetupFacts {
  const draft = setupDraftPipelineOf(input);
  const setupDraft = input.board.pipelineSetupDraft();
  const billingKeyReadingOf = input.billingKeyReadingOf ?? NO_BILLING_KEY_READ;
  const readPipeline = draft ?? storedPipelineOf(input);
  const draftChanges = input.board.pipelineSetupDraft()?.changes ?? [];
  return {
    record:        setup,
    draftRevision: input.board.pipelineSetupDraft()?.revision ?? 0,
    draftPipeline: draft,
    summary:       {
      ...summaryOf(setup, draft),
      userEditsKeptCount: draftChanges.filter((change) => change.by === 'user').length,
    },
    openQuestionCount:  setup.questions.filter((question) => question.answer === null).length,
    agentJobState:      agentJobStateOf(input, setup.agentJobId),
    mainMovedByCommits: input.mainLineTexts.mainMovedByCommitsOf(setup.snapshotCommit),
    ...constitutionFactsOf(input),
    readByRoles:        rolesReadingOf(readPipeline, { kind: 'constitution' }),
    applyState:         applyStateOf(input, setup),
    applyRefusal:       applyRefusalOf(input, setup),
    continueHold:       input.board.setupContinueHoldOf(setup, setup.currentStep, billingKeyReadingOf),
    billingKey:         setup.agent === null || setup.billing === null ? null : billingKeyReadingOf(setup.agent, setup.billing),
    committedPaths:     setupDraft?.boardDocumentChanges.map((change) => boardDocumentPathOf(change.document)) ?? [],
    storageAdapterId:   setupDraft?.definition.ticketArtifactStorage.adapterId ?? null,
  };
}

/** A constitution the setup's draft changes is a change; the draft's own changes carry no Undo, so no edit is named. */
function changeListOf(input: PipelineFactsInput, draft: Readonly<Pipeline>): PipelineChange[] {
  const base = storedPipelineOf(input) ?? PipelineUtil.minimalPipelineOf();
  const constitutionChanged = input.board.pipelineSetupDraft()?.boardDocumentChanges.some((change) => change.document.kind === 'constitution') ?? false;
  return PipelineChangeUtil.changesBetween(base, draft, constitutionChanged).map((change) => ({ field: change.field, changeKind: change.change, editId: null }));
}

/** A question on a `node` subject marks that node, named by id or kind; one on a `gate` subject marks each gates node holding that gate. */
function questionIdsOf(node: Readonly<PipelineFlowNode>, questions: readonly SetupQuestion[]): string[] {
  return questions.flatMap((question) => {
    const { subject } = question;
    if (subject === null) return [];
    const marksNode = subject.kind === 'node'
      ? subject.reference === node.nodeId || subject.reference === node.nodeKind
      : subject.kind === 'gate' && node.phase !== null && node.gateChips.some((chip) => chip.gateName === subject.reference);
    return marksNode ? [question.questionId] : [];
  });
}

interface OccupantContext {
  readonly input:           PipelineFactsInput;
  readonly drawnNodeIds:    ReadonlySet<string>;
  readonly launchedAtByJob: ReadonlyMap<string, string>;
  readonly mergeApprovalOn: boolean;
}

function firstDrawnOf(context: OccupantContext, nodeIds: readonly string[]): string | null {
  return nodeIds.find((nodeId) => context.drawnNodeIds.has(nodeId)) ?? null;
}

/** Each document agent stands on its own step; the editing agent of a hook's file has none, so its ticket stands where it waits. */
function documentAgentNodesOf(job: Readonly<Job>): string[] {
  switch (job.role) {
    case 'spec-agent':    return [NODE_IDS.specWriting];
    case 'plan-agent':    return [NODE_IDS.planWriting];
    case 'ticket-writer': return [NODE_IDS.ticketCreation];
    default:              return [];
  }
}

/**
 * The nodes a job's tickets may stand on, most specific first. A review job still preparing catches up with main before its reviewer
 * starts, so it sits on the merge before review (`docs/glossary.md`, "merge before review"). An Airlock job stands where its phase is, and
 * a bring-up at User's code review, which it brings up to date.
 */
function candidateNodesOf(job: Readonly<Job>): string[] {
  switch (job.kind) {
    case 'build':
      if (job.state === 'gating') return [NODE_IDS.buildGates, NODE_IDS.builder];
      return [NODE_IDS.builder];
    case 'review':
      if (job.state === 'preparing') return [NODE_IDS.mergeBeforeReview, NODE_IDS.review];
      if (job.state === 'gating') return [NODE_IDS.reviewGates, NODE_IDS.review];
      return job.role === 're-reviewer' ? [NODE_IDS.reReview, NODE_IDS.review] : [NODE_IDS.review];
    case 'merge':
      switch (job.airlock?.phase) {
        case 're-reviewing':
          return [NODE_IDS.reReviewInAirlock, NODE_IDS.mergeInAirlock];
        case 'gating':
          return [NODE_IDS.mergeGates, NODE_IDS.mergeInAirlock];
        case 'landing':
          return [NODE_IDS.fastForwardMain];
        default:
          return [NODE_IDS.mergeInAirlock];
      }
    case 'document-agent':
      return documentAgentNodesOf(job);
    case 'bring-up':
      return [NODE_IDS.humanCodeReview];
    default:
      return [];
  }
}

function jobOccupantsOf(context: OccupantContext): PipelineOccupant[] {
  const since = (jobId: string): string => context.launchedAtByJob.get(jobId) ?? context.input.generatedAt.toISOString();
  return context.input.board.jobs().flatMap((job) => {
    const nodeId = firstDrawnOf(context, candidateNodesOf(job));
    if (nodeId === null) return [];
    return job.ticketIds.map((ticketId): PipelineOccupant => ({
      occupantKind: 'ticket', occupantId: ticketId, nodeId, jobId: job.id, since: since(job.id),
    }));
  });
}

/** A product owner's work on ticket creation: the filing drafts being written, and the drafts it filed while it runs. */
function ticketCreationOccupantsOf(context: OccupantContext): PipelineOccupant[] {
  const { board } = context.input;
  if (!context.drawnNodeIds.has(NODE_IDS.ticketCreation)) return [];
  const productOwnerJobIds = new Set(board.jobs().filter((job) => job.kind === 'product-owner').map((job) => job.id));
  const draftOccupants = board.drafts().flatMap((draft): PipelineOccupant[] => (draft.claim === null ? [] : [{
    occupantKind: 'draft',
    occupantId:   draft.id,
    nodeId:       NODE_IDS.ticketCreation,
    jobId:        productOwnerJobIds.has(draft.claim.owner) ? draft.claim.owner : null,
    since:        draft.claim.claimedAt,
  }]));
  const filedOccupants = board.tickets().flatMap(({ frontmatter }): PipelineOccupant[] => {
    const filedBy = frontmatter.filedByJob;
    if (frontmatter.status !== 'draft' || filedBy === undefined || !productOwnerJobIds.has(filedBy)) return [];
    return [{
      occupantKind: 'ticket',
      occupantId:   frontmatter.id,
      nodeId:       NODE_IDS.ticketCreation,
      jobId:        filedBy,
      since:        context.launchedAtByJob.get(filedBy) ?? context.input.generatedAt.toISOString(),
    }];
  });
  return [...draftOccupants, ...filedOccupants];
}

/** A ticket queued for a merge that no job holds waits for User's Merge, or for the merge train. */
function queuedOccupantsOf(context: OccupantContext): PipelineOccupant[] {
  const { board, logRecords } = context.input;
  const ticketIdsOfJobs = new Set(board.jobs().flatMap((job) => job.ticketIds));
  const waitingNodeId = firstDrawnOf(context, context.mergeApprovalOn
    ? [NODE_IDS.humanCodeReview, NODE_IDS.readyForAirlock]
    : [NODE_IDS.readyForAirlock, NODE_IDS.humanCodeReview]);
  if (waitingNodeId === null) return [];
  return board.tickets().flatMap(({ frontmatter }): PipelineOccupant[] => {
    const ticketId = frontmatter.id;
    if (ticketIdsOfJobs.has(ticketId) || !board.ticketIsMergeQueued(ticketId)) return [];
    const queuedAt = logRecords.findLast((record) => record.kind === 'merge-queued' && record.ticketId === ticketId)?.at;
    return [{
      occupantKind: 'ticket', occupantId: ticketId, nodeId: waitingNodeId, jobId: null, since: queuedAt ?? context.input.generatedAt.toISOString(),
    }];
  });
}

/** The newest launch stamp of each job: only shown, never read to decide. */
function launchedAtByJobOf(logRecords: readonly LogRecord[]): ReadonlyMap<string, string> {
  return new Map(logRecords.flatMap((record) => (record.kind === 'job-launched' ? [[record.jobId, record.at] as const] : [])));
}

function occupantsOf(input: PipelineFactsInput, nodes: readonly PipelineFlowNode[], pipeline: Readonly<Pipeline>): PipelineOccupant[] {
  const context: OccupantContext = {
    input,
    drawnNodeIds:    new Set(nodes.map((node) => node.nodeId)),
    launchedAtByJob: launchedAtByJobOf(input.logRecords),
    mergeApprovalOn: PipelineChangeUtil.approvalIsOn(pipeline, 'merge'),
  };
  return [...ticketCreationOccupantsOf(context), ...jobOccupantsOf(context), ...queuedOccupantsOf(context)];
}

/** A setup's draft is a proposal, and with no record the stored pipeline is live. */
function flowStageOf(setup: Readonly<PipelineSetup> | null): PipelineFlowStage {
  return setup === null ? 'live' : 'proposal';
}

function pipelineFlowOf(input: PipelineFactsInput, setup: Readonly<PipelineSetup> | null): PipelineFlowFacts | null {
  const stored = storedPipelineOf(input);
  const stage  = flowStageOf(setup);
  const drawn  = setup === null ? stored : setupDraftPipelineOf(input);
  if (drawn === null) return null;
  const graph = pipelineFlowGraphOf({
    pipeline:             drawn,
    appliedPipeline:      stored,
    stage,
    defaultSettingsOf:    input.defaultSettingsOf,
    instructionEntriesOf: (role) => resolvedEntriesOf(input, drawn, role),
  });
  const nodes = graph.nodes.map((node) => ({ ...node, questionIds: questionIdsOf(node, setup?.questions ?? []) }));
  return {
    ...graph,
    nodes,
    occupants:         stage === 'live' ? occupantsOf(input, nodes, drawn) : [],
    changeList:        setup === null ? [] : changeListOf(input, drawn),
    ticketIdsInFlight: input.board.tickets().map(({ frontmatter }) => frontmatter).filter((frontmatter) => IN_FLIGHT_TICKET_STATUSES.has(frontmatter.status))
      .map((frontmatter) => frontmatter.id),
    toolbarStage: stage,
  };
}

function profileRunsOf(reading: GateProfilesReading): GateProfileRunFacts[] {
  if (reading.verdict !== 'readable') return [];
  return reading.profiles.runs.map((run) => ({
    profileRunId:        run.profileRunId,
    gateId:              run.gateId,
    gateName:            run.gate.name,
    phase:               run.phase,
    state:               run.state,
    elapsedMilliseconds: run.elapsedMilliseconds,
    cacheReport:         run.cacheReport ?? null,
  }));
}

/** A gate of one phase, with what its newest run reported; null while that reported nothing. */
interface NewestCacheReport {
  gateName:    string;
  phase:       GatePhase;
  cacheReport: GateCacheReport | null;
}

/**
 * Walks the log in order: a job's gate run sets the report of each gate it ran in its phase, and a profile run that ended sets the report
 * the profile file keeps for its gate and phase, so the run that ended last stands. A profile run the log does not name stands until a
 * job's run of its gate does.
 */
function gateCacheMarksOf(logRecords: readonly LogRecord[], profileRuns: readonly GateProfileRunFacts[]): GateCacheMarkFacts[] {
  const keyOf = (gateName: string, phase: GatePhase): string => JSON.stringify([gateName, phase]);
  const profileReportOf = (gateName: string, phase: GatePhase): GateCacheReport | null => profileRuns
    .find((run) => keyOf(run.gateName, run.phase) === keyOf(gateName, phase))?.cacheReport ?? null;
  const newestByGate = new Map<string, NewestCacheReport>(profileRuns.map((run) => [
    keyOf(run.gateName, run.phase), { gateName: run.gateName, phase: run.phase, cacheReport: run.cacheReport },
  ]));
  for (const record of logRecords) {
    if (record.kind === 'gate-profiled') {
      const { gateName, phase } = record.fields;
      newestByGate.set(keyOf(gateName, phase), { gateName, phase, cacheReport: profileReportOf(gateName, phase) });
    }
    if (record.kind !== 'gate-ran' || record.fields.cacheReports === undefined) continue;
    const { phase, gates } = record.fields.cacheReports;
    for (const gate of gates) newestByGate.set(keyOf(gate.gateName, phase), { gateName: gate.gateName, phase, cacheReport: gate.cacheReport });
  }
  return [...newestByGate.values()].flatMap(({ gateName, phase, cacheReport }) => (cacheReport === null ? [] : [{ gateName, phase, cacheReport }]));
}

/** The newest run of each step line in the log, by step kind, step name and phase, in the order each was first recorded. */
function stepRunTimesOf(logRecords: readonly LogRecord[]): PipelineStepRunTimeFacts[] {
  const newestByStep = new Map<string, PipelineStepRunTimeFacts>();
  for (const record of logRecords) {
    if (record.kind !== 'pipeline-step-ran') continue;
    const {
      stepKind, stepName, phase, runMilliseconds, ending
    } = record.fields;
    newestByStep.set(JSON.stringify([stepKind, stepName, phase ?? null]), {
      stepKind, stepName, ...(phase === undefined ? {} : { phase }), runMilliseconds, ending, at: record.at
    });
  }
  return [...newestByStep.values()];
}

function pipelineHistoryOf(logRecords: readonly LogRecord[]): LogRecord[] {
  return logRecords.filter((record) => PIPELINE_HISTORY_KINDS.has(record.kind)).slice(-PIPELINE_HISTORY_RECORDS_SHOWN).reverse();
}

export function pipelineFactsOf(input: PipelineFactsInput): PipelineFacts {
  const setup = input.pipelineSetupReading.verdict === 'readable' ? input.pipelineSetupReading.setup : null;
  const profileRuns = profileRunsOf(input.gateProfilesReading);
  return {
    pipeline:              appliedPipelineOf(input),
    pipelineRecord:        pipelineRecordOf(input),
    pipelineSetup:         setup === null ? null : setupFactsOf(input, setup),
    pipelineFlow:          pipelineFlowOf(input, setup),
    profileRuns,
    gateCacheMarks:        gateCacheMarksOf(input.logRecords, profileRuns),
    stepRunTimes:          stepRunTimesOf(input.logRecords),
    pipelineHistory:       pipelineHistoryOf(input.logRecords),
    pipelineChoices:       { models: [...AGENT_MODELS], efforts: [...AGENT_EFFORTS] },
    pipelineAgentDefaults: input.defaultSettingsOf('pipelineAgent'),
  };
}
