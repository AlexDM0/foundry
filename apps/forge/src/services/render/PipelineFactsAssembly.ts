/**
 * The pipeline facts of the board state (`docs/reference/hephaestus-api.md`, "BoardState"): the board settings, the pipeline's record, the
 * open setup record and the gates' runs. It runs no git and reads no file: the main line's texts arrive as a parameter, read by Hephaestus,
 * since the render service cannot reach the hephaestus service.
 */
import type { GatePhase }           from '../../domain/tracker-model/@types/GatePhase.ts';
import type { GateProfilesReading } from '../../domain/tracker-model/@types/GateProfile.ts';
import type { LogRecord }           from '../../domain/tracker-model/@types/LogRecord.ts';
import type {
  BoardDocument,
  BoardSettingsRecord,
  PipelineDefinition,
  PipelineDraftRecord
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine } from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type {
  ApplyRefusalFacts,
  ApplyStateFacts,
  ConstitutionOutline,
  GateProfileRunFacts,
  PipelineRecordFacts,
  PipelineSetupFacts,
  PipelineSetupSummary,
  PipelineStepRunTimeFacts,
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
import type { Board }             from '../../domain/tracker-model/Board.ts';
import { applyVersionNumberOf }   from '../../domain/tracker-model/TrackerChanges.ts';
import { PipelineDefinitionUtil } from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { boardDocumentPathOf }    from '../../shared/constants/BoardDocuments.ts';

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
  pipelineSetupReading: PipelineSetupReading;
  gateProfilesReading:  GateProfilesReading;
  logRecords:           readonly LogRecord[];
  /** The branch the main checkout lands on; null leaves no ticket holding main. */
  mainLine:             string | null;
  mainLineTexts:        MainLineTexts;
  /** Whether the setup's billing has its API key in Hephaestus's environment; absent reads no key, so none holds Billing back. */
  billingKeyReadingOf?: BillingKeyReadingOf;
}

const NO_BILLING_KEY_READ: BillingKeyReadingOf = () => null;

export interface PipelineFacts {
  /** The board settings as stored; `null` while none are stored or they cannot be read. */
  boardSettings:  BoardSettingsRecord | null;
  pipelineRecord: PipelineRecordFacts;
  pipelineSetup:  PipelineSetupFacts | null;
  profileRuns:    GateProfileRunFacts[];
  stepRunTimes:   PipelineStepRunTimeFacts[];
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

/** The gates a phase's gate step places, counted on the setup's draft; none while no setup's draft can be read. */
function placedGateCountOf(definition: Readonly<PipelineDefinition> | null, phase: GatePhase): number {
  return definition === null ? 0 : PipelineDefinitionUtil.gateStepOfPhase(definition, phase).placedGateIds.length;
}

function summaryOf(part: SummarisedPart, definition: Readonly<PipelineDefinition> | null): Omit<PipelineSetupSummary, 'userEditsKeptCount'> {
  const countOf = (phase: GatePhase): number => placedGateCountOf(definition, phase);
  return {
    stackItemCount:                part.findings.filter((finding) => finding.topic === 'stack').length,
    scriptCount:                   part.findings.filter((finding) => finding.script !== null).length,
    answeredResearchQuestionCount: part.questions.filter((question) => question.step === 'research' && question.answer !== null).length,
    prepareStepCount:              definition?.prepareSteps.length ?? 0,
    gateCountByPhase:              { build: countOf('build'), review: countOf('review'), merge: countOf('merge') },
  };
}

type ConstitutionFacts = Pick<PipelineSetupFacts, 'constitutionMarkdown' | 'constitutionOutline'>;

/** The setup draft's constitution, or main's where the draft does not change it. */
function constitutionFactsOf(input: PipelineFactsInput): ConstitutionFacts {
  const markdown = setupConstitutionTextOf(input);
  return { constitutionMarkdown: markdown, constitutionOutline: markdown === null ? null : constitutionOutlineOf(markdown) };
}

/** The text the setup's draft holds for `forge/constitution.md`, else main's; null with neither. */
function setupConstitutionTextOf(input: PipelineFactsInput): string | null {
  const held = input.board.pipelineSetupDraft()?.boardDocumentChanges.find((change) => change.document.kind === 'constitution') ?? null;
  if (held !== null) return held.change.kind === 'remove' ? null : held.change.markdown;
  const main = input.mainLineTexts.mainConstitution();
  return main.verdict === 'read' ? main.constitution.markdown : null;
}

function agentJobStateOf(input: PipelineFactsInput, agentJobId: string | null): PipelineSetupFacts['agentJobState'] {
  return input.board.jobs().find((job) => job.id === agentJobId)?.state ?? null;
}

/** Main's text of each board document the setup's draft changes but the constitution, as the Apply reads them, or the first git cannot read. */
function otherBoardDocumentsOf(input: PipelineFactsInput): BoardDocumentOnTheMainLine[] | BoardDocument {
  const documents = (input.board.pipelineSetupDraft()?.boardDocumentChanges ?? []).map(({ document }) => document).filter((document) => document.kind !== 'constitution');
  const read: BoardDocumentOnTheMainLine[] = [];
  for (const document of documents) {
    const reading = input.mainLineTexts.mainConstitution(boardDocumentPathOf(document));
    if (reading.verdict === 'unreadable') return document;
    read.push({ document, onMainLine: reading.verdict === 'read' ? { markdown: reading.constitution.markdown, blob: reading.constitution.blob } : null });
  }
  return read;
}

/**
 * The refusal an Apply of the draft would meet, judged by the Board's own stage 1 against main's text of every board document the draft
 * changes as this state read it, as the command reads them. A file git could not read refuses, as the command does.
 */
function applyRefusalOf(input: PipelineFactsInput, setup: Readonly<PipelineSetup>): ApplyRefusalFacts | null {
  const forgeConstitution = input.mainLineTexts.mainConstitution();
  if (forgeConstitution.verdict === 'unreadable') return { kind: 'main-constitution-unreadable', problem: forgeConstitution.problem };
  const otherBoardDocuments = otherBoardDocumentsOf(input);
  if (!Array.isArray(otherBoardDocuments)) return { kind: 'board-refusal', boardRefusal: { reason: 'board-document-unread-on-the-main-line', document: otherBoardDocuments } };
  const mainConstitution = forgeConstitution.verdict === 'read' ? forgeConstitution.constitution : null;
  const refusal = input.board.applyRefusalOf(setup.setupId, { mainConstitution, otherBoardDocuments });
  return refusal === null ? null : { kind: 'board-refusal', boardRefusal: refusal };
}

/** The number Apply would store the setup's draft under, read as the Apply reads the applied version; `null` while no setup's draft can be read. */
function applyVersionNumberOfDraft(input: PipelineFactsInput, setupDraft: Readonly<PipelineDraftRecord> | null): number | null {
  if (setupDraft === null) return null;
  const { versionsReading } = input.pipelineRecords;
  return applyVersionNumberOf(versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1) ?? null : null, setupDraft);
}

function setupFactsOf(input: PipelineFactsInput, setup: Readonly<PipelineSetup>): PipelineSetupFacts {
  const setupDraft = input.board.pipelineSetupDraft();
  const billingKeyReadingOf = input.billingKeyReadingOf ?? NO_BILLING_KEY_READ;
  const draftChanges = setupDraft?.changes ?? [];
  return {
    record:        setup,
    draftRevision: setupDraft?.revision ?? 0,
    summary:       {
      ...summaryOf(setup, setupDraft?.definition ?? null),
      userEditsKeptCount: draftChanges.filter((change) => change.by === 'user').length,
    },
    openQuestionCount:  setup.questions.filter((question) => question.answer === null).length,
    agentJobState:      agentJobStateOf(input, setup.agentJobId),
    mainMovedByCommits: input.mainLineTexts.mainMovedByCommitsOf(setup.snapshotCommit),
    ...constitutionFactsOf(input),
    applyState:         applyStateOf(input, setup),
    applyRefusal:       applyRefusalOf(input, setup),
    continueHold:       input.board.setupContinueHoldOf(setup, setup.currentStep, billingKeyReadingOf),
    billingKey:         setup.agent === null || setup.billing === null ? null : billingKeyReadingOf(setup.agent, setup.billing),
    committedPaths:     setupDraft?.boardDocumentChanges.map((change) => boardDocumentPathOf(change.document)) ?? [],
    storageAdapterId:   setupDraft?.definition.ticketArtifactStorage.adapterId ?? null,
    applyVersionNumber: applyVersionNumberOfDraft(input, setupDraft),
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

export function pipelineFactsOf(input: PipelineFactsInput): PipelineFacts {
  const setup = input.pipelineSetupReading.verdict === 'readable' ? input.pipelineSetupReading.setup : null;
  const profileRuns = profileRunsOf(input.gateProfilesReading);
  return {
    boardSettings:  input.pipelineRecords.boardSettingsReading.verdict === 'readable' ? input.pipelineRecords.boardSettingsReading.boardSettings : null,
    pipelineRecord: pipelineRecordOf(input),
    pipelineSetup:  setup === null ? null : setupFactsOf(input, setup),
    profileRuns,
    stepRunTimes:   stepRunTimesOf(input.logRecords),
  };
}
