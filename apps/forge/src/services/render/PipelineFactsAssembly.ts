/**
 * The pipeline facts of the board state (`docs/reference/hephaestus-api.md`, "BoardState"): the stored pipeline, the pipeline's record, the
 * open setup record and the gates' runs. It runs no git and reads no file: the main line's texts arrive as a parameter, read by Hephaestus,
 * since the render service cannot reach the hephaestus service.
 */
import type { GatePhase }           from '../../domain/tracker-model/@types/GatePhase.ts';
import type { GateProfilesReading } from '../../domain/tracker-model/@types/GateProfile.ts';
import type { GateCacheReport }     from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }           from '../../domain/tracker-model/@types/LogRecord.ts';
import type {
  BoardSettingsRecord,
  PipelineAgentRole,
  PipelineDefinition,
  PipelineVersionRecord
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type {
  AppliedPipelineFacts,
  ApplyRefusalFacts,
  ApplyStateFacts,
  ConstitutionOutline,
  GateCacheMarkFacts,
  GateProfileRunFacts,
  PipelineApplication,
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
import type { AgentPair }             from '../../domain/tracker-model/@types/Ticket.ts';
import type { Board }                 from '../../domain/tracker-model/Board.ts';
import { PipelineDefinitionUtil }     from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil } from '../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import { PipelineUtil }               from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { boardDocumentPathOf }        from '../../shared/constants/BoardDocuments.ts';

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
  /** The model and effort a role runs on where the pipeline names none. */
  defaultSettingsOf:    (role: PipelineAgentRole) => AgentPair;
  /** Whether the setup's billing has its API key in Hephaestus's environment; absent reads no key, so none holds Billing back. */
  billingKeyReadingOf?: BillingKeyReadingOf;
}

const NO_BILLING_KEY_READ: BillingKeyReadingOf = () => null;

export interface PipelineFacts {
  pipeline:              AppliedPipelineFacts;
  pipelineRecord:        PipelineRecordFacts;
  pipelineSetup:         PipelineSetupFacts | null;
  profileRuns:           GateProfileRunFacts[];
  gateCacheMarks:        GateCacheMarkFacts[];
  stepRunTimes:          PipelineStepRunTimeFacts[];
  /** The pipeline agent's model and effort while no draft names them, which the setup steps show. */
  pipelineAgentDefaults: AgentPair;
}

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

export function pipelineFactsOf(input: PipelineFactsInput): PipelineFacts {
  const setup = input.pipelineSetupReading.verdict === 'readable' ? input.pipelineSetupReading.setup : null;
  const profileRuns = profileRunsOf(input.gateProfilesReading);
  return {
    pipeline:              appliedPipelineOf(input),
    pipelineRecord:        pipelineRecordOf(input),
    pipelineSetup:         setup === null ? null : setupFactsOf(input, setup),
    profileRuns,
    gateCacheMarks:        gateCacheMarksOf(input.logRecords, profileRuns),
    stepRunTimes:          stepRunTimesOf(input.logRecords),
    pipelineAgentDefaults: input.defaultSettingsOf('pipelineAgent'),
  };
}
