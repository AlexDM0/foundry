/**
 * An agent's instructions, one document read whole at each launch: a board's copy on the main line, else forge's installed default, or the
 * program's own text for the three fixed agents; and the constitution its first message carries as data. A tracked file is read from the main
 * line, never from a ticket's branch, a worktree or a draft. Paths here are the project's, mapped to the repository's only where git is asked.
 */
import { createHash }               from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  FIXED_AGENTS,
  type FixedAgent,
  type InstructionsAgent,
  type InstructionsSource
} from '../../domain/tracker-model/@types/AgentInstructions.ts';
import type { Job, JobRole } from '../../domain/tracker-model/@types/Job.ts';
import type {
  CopyableAgentStep,
  InstructionEntry,
  Pipeline,
  PipelineAgentRole,
  PipelineDraftRecord
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { MainConstitutionReading, PipelineSetup }                                from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                                                 from '../../domain/tracker-model/Board.ts';
import { readCurrentBranch }                                                          from '../../lib/git/BranchIntegration.ts';
import { GitProcess }                                                                 from '../../lib/git/GitProcess.ts';
import { resourceFilePathOf }                                                         from '../../shared/ResourceFilePath.ts';
import { BOARD_CONSTITUTION_PATH, boardCopyPathOf, INSTRUCTIONS_FILE_NAMES_OF_STEPS } from '../../shared/constants/BoardDocuments.ts';
import { PRODUCT_NAMES }                                                              from '../../shared/constants/ProductNames.ts';
import { PathNestingUtil }                                                            from '../../shared/utils/PathNestingUtil.ts';
import { ProjectPathsUtil }                                                           from '../../shared/utils/ProjectPathsUtil.ts';
import { projectLocationOf }                                                          from '../tracker/ProjectLocation.ts';
import { AssistantBoot }                                                              from './AssistantBoot.ts';

/** Forge's six defaults, installed and replaced at each update; no board writes them. */
export const INSTALLED_AGENTS_FOLDER = `${PRODUCT_NAMES.DATA_FOLDER}/agents`;

/** The constitution an agent gets where git confirms the main line holds no `forge/constitution.md`. */
export const CONSTITUTION_DEFAULT_PATH = `${PRODUCT_NAMES.DATA_FOLDER}/default-constitution.md`;

/** An agent whose document forge reads at launch: a hook's own is read by its run, which knows the hook. */
type ReadAgent = Exclude<InstructionsAgent, { kind: 'hook' }>;

/** Where the program keeps each fixed agent's text, read at every launch and never installed. */
const FIXED_INSTRUCTIONS_RESOURCES: Readonly<Record<FixedAgent, readonly [folder: string, fileName: string]>> = Object.freeze({
  'product-owner':  ['prompts', 'ProductOwnerPrompt.md'],
  'pipeline-agent': ['templates', 'PipelineAgentBrief.md'],
  'assistant':      ['templates', 'AssistantBrief.md'],
});

/**
 * A conflict re-review reads Re-review's document; it has no document of its own. The editing agent of a hook's file is no step's and no
 * hook's: forge's launch message is its whole brief.
 */
const INSTRUCTIONS_AGENT_OF_JOB_ROLE: Readonly<Record<JobRole, InstructionsAgent | null>> = Object.freeze({
  'builder':              { kind: 'step', agentStep: 'builder' },
  'reviewer':             { kind: 'step', agentStep: 'reviewer' },
  're-reviewer':          { kind: 'step', agentStep: 're-review' },
  'conflict-re-reviewer': { kind: 'step', agentStep: 're-review' },
  'spec-agent':           { kind: 'step', agentStep: 'spec' },
  'plan-agent':           { kind: 'step', agentStep: 'plan' },
  'ticket-writer':        { kind: 'step', agentStep: 'ticket' },
  'editing-agent':        null,
  'product-owner':        { kind: 'fixed', agent: 'product-owner' },
  'pipeline-agent':       { kind: 'fixed', agent: 'pipeline-agent' },
  'assistant':            { kind: 'fixed', agent: 'assistant' },
  'hook-agent':           { kind: 'hook' },
});

/** The old record's roles, whose instruction entries the old pipeline facts still show, by the document each now reads. */
const INSTRUCTIONS_AGENT_OF_PIPELINE_ROLE: Readonly<Record<PipelineAgentRole, ReadAgent>> = Object.freeze({
  productOwner:       { kind: 'fixed', agent: 'product-owner' },
  specAgent:          { kind: 'step', agentStep: 'spec' },
  planAgent:          { kind: 'step', agentStep: 'plan' },
  builder:            { kind: 'step', agentStep: 'builder' },
  reviewer:           { kind: 'step', agentStep: 'reviewer' },
  reReviewer:         { kind: 'step', agentStep: 're-review' },
  conflictReReviewer: { kind: 'step', agentStep: 're-review' },
  pipelineAgent:      { kind: 'fixed', agent: 'pipeline-agent' },
  assistant:          { kind: 'fixed', agent: 'assistant' },
});

export interface InstructionFileRead {
  path:        string;
  contentHash: string;
}

/** A project's file as git names it: the repository's root, where git runs, and the file's path from that root. */
export interface ProjectFile {
  repositoryRoot: string;
  repositoryPath: string;
}

/** An agent's instructions document as read, or why the launch is refused, naming the file. */
export type InstructionsReading =
  | { verdict: 'read'; source: InstructionsSource; path: string; markdown: string; contentHash: string }
  | { verdict: 'instructions-missing'; path: string }
  | { verdict: 'main-line-unreadable'; path: string };

type InstructionsRefusal = Exclude<InstructionsReading, { verdict: 'read' }>;

/** What a launch reads: the role brief, the constitution its first message carries as data, and each board or installed file it read. */
export type LaunchInstructionsReading =
  | { verdict: 'read'; instructions: string; constitution: string | null; files: readonly InstructionFileRead[] }
  | InstructionsRefusal;

export function defaultInstructionsPathOf(agentStep: CopyableAgentStep): string {
  return `${INSTALLED_AGENTS_FOLDER}/${INSTRUCTIONS_FILE_NAMES_OF_STEPS[agentStep]}.md`;
}

export function boardCopyPathOfStep(agentStep: CopyableAgentStep): string {
  return boardCopyPathOf(INSTRUCTIONS_FILE_NAMES_OF_STEPS[agentStep]);
}

export function fixedInstructionsPathOf(agent: FixedAgent): string {
  return resourceFilePathOf(...FIXED_INSTRUCTIONS_RESOURCES[agent]);
}

/** Whose instructions a job's agent reads; `null` for a job no agent document speaks for. An Airlock agent reads its role's. */
function instructionsAgentOf(job: Readonly<Pick<Job, 'kind' | 'role'>>): InstructionsAgent | null {
  if (AssistantBoot.isAssistantJob(job)) return INSTRUCTIONS_AGENT_OF_JOB_ROLE.assistant;
  if (job.kind === 'build') return INSTRUCTIONS_AGENT_OF_JOB_ROLE.builder;
  if (job.role !== null) return INSTRUCTIONS_AGENT_OF_JOB_ROLE[job.role];
  return job.kind === 'review' ? INSTRUCTIONS_AGENT_OF_JOB_ROLE.reviewer : null;
}

/**
 * A step's agent gets the constitution where its step's Context names it, and the pipeline agent always; the product owner, the Assistant
 * and a hook's agent, whose run reads its own Context, get none here.
 */
function getsTheConstitution(agent: InstructionsAgent, stepContextNamesTheConstitution: boolean): boolean {
  if (agent.kind === 'step') return stepContextNamesTheConstitution;
  return agent.kind === 'fixed' && agent.agent === 'pipeline-agent';
}

/** The board's constitution, which agents read from the main line once the board has one; else none, and the installed default is read. */
function trackedConstitutionPathOf(board: Pick<Board, 'constitutionIsTracked'>): string | null {
  return board.constitutionIsTracked() ? BOARD_CONSTITUTION_PATH : null;
}

/** The path an old record's entry names, by the document its role reads now; a draft's own constitution where the setup's draft names one. */
function instructionPathOf(pipeline: Readonly<Pipeline> | null, entry: Readonly<InstructionEntry>, trackedConstitutionPath: string | null): string {
  if (entry.kind === 'constitution') return pipeline?.constitution?.path ?? trackedConstitutionPath ?? CONSTITUTION_DEFAULT_PATH;
  if (entry.kind === 'file') return entry.path;
  const agent = INSTRUCTIONS_AGENT_OF_PIPELINE_ROLE[entry.role];
  return agent.kind === 'step' ? defaultInstructionsPathOf(agent.agentStep) : fixedInstructionsPathOf(agent.agent);
}

function projectFileOf(projectDirectory: string, projectPath: string): ProjectFile {
  const location = projectLocationOf(projectDirectory);
  return { repositoryRoot: location.repositoryRoot, repositoryPath: ProjectPathsUtil.toRepositoryPath(location.projectPrefix, projectPath) };
}

function isDataFolderPath(path: string): boolean {
  return path.startsWith(`${PRODUCT_NAMES.DATA_FOLDER}/`);
}

type InstructionFileText = { verdict: 'read'; text: string } | { verdict: 'missing' } | { verdict: 'unreadable' };

/**
 * A path leaving the repository on any host, a backslash included, is read as missing, never followed; a fixed agent's program text, which an
 * old record's entry names, is read from the program. `mainRevision` is the main line's name or a commit of it. A git that could not be
 * started is `unreadable`, never `missing`, so a caller keeps no answer of it.
 */
function fileTextReadingOf(projectDirectory: string, mainRevision: string, path: string): InstructionFileText {
  const fixedAgent = FIXED_AGENTS.find((agent) => fixedInstructionsPathOf(agent) === path);
  if (fixedAgent !== undefined) {
    const fixedReading = fixedInstructionsReadingOf(fixedAgent);
    return fixedReading.verdict === 'read' ? { verdict: 'read', text: fixedReading.markdown } : { verdict: 'missing' };
  }
  if (!PathNestingUtil.relativeWirePathStaysInside(path)) return { verdict: 'missing' };
  if (isDataFolderPath(path)) {
    try {
      return { verdict: 'read', text: readFileSync(join(projectDirectory, path), 'utf8') };
    } catch {
      return { verdict: 'missing' };
    }
  }
  const file = projectFileOf(projectDirectory, path);
  const shown = GitProcess.run(file.repositoryRoot, ['show', `${mainRevision}:${file.repositoryPath}`]);
  if (shown === null) return { verdict: 'unreadable' };
  return GitProcess.succeeded(shown) ? { verdict: 'read', text: shown.standardOutput } : { verdict: 'missing' };
}

function fileTextOf(projectDirectory: string, mainRevision: string, path: string): string | null {
  const reading = fileTextReadingOf(projectDirectory, mainRevision, path);
  return reading.verdict === 'read' ? reading.text : null;
}

/** The full SHA-256 of the text's bytes; the screens show its first four hex digits. */
function contentHashOf(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function installedFileReadingOf(projectDirectory: string, source: InstructionsSource, path: string): InstructionsReading {
  try {
    const markdown = readFileSync(join(projectDirectory, path), 'utf8');
    return {
      verdict: 'read', source, path, markdown, contentHash: contentHashOf(markdown)
    };
  } catch {
    return { verdict: 'instructions-missing', path };
  }
}

/** Forge's installed default of a step, whatever the board copied: the text and hash a copy is made from and compared with. */
function defaultInstructionsReadingOf(projectDirectory: string, agentStep: CopyableAgentStep): InstructionsReading {
  return installedFileReadingOf(projectDirectory, { kind: 'default', agentStep }, defaultInstructionsPathOf(agentStep));
}

/**
 * A step's copy where the main line's tip holds one, else forge's default; git is asked only where the main checkout shows a copy or a
 * version committed the board's documents, as the constitution is asked only where the board may have one. A main line git cannot read
 * refuses, never falling back to the default.
 */
function stepInstructionsReadingOf(projectDirectory: string, mainLine: string, agentStep: CopyableAgentStep, boardDocumentsWereCommitted: boolean): InstructionsReading {
  const copyPath = boardCopyPathOfStep(agentStep);
  if (boardDocumentsWereCommitted || existsSync(join(projectDirectory, copyPath))) {
    const onMain = mainConstitutionOf(projectDirectory, mainLine, copyPath);
    if (onMain.verdict === 'unreadable') return { verdict: 'main-line-unreadable', path: copyPath };
    if (onMain.verdict === 'read') {
      const { markdown } = onMain.constitution;
      return {
        verdict: 'read', source: { kind: 'board-copy', agentStep }, path: copyPath, markdown, contentHash: contentHashOf(markdown)
      };
    }
  }
  return defaultInstructionsReadingOf(projectDirectory, agentStep);
}

/** Part of the program, never of the board, whatever a draft or a version holds; the program missing it refuses like a missing file. */
function fixedInstructionsReadingOf(agent: FixedAgent): InstructionsReading {
  const path = fixedInstructionsPathOf(agent);
  try {
    const markdown = readFileSync(path, 'utf8');
    return {
      verdict: 'read', source: { kind: 'fixed', agent }, path, markdown, contentHash: contentHashOf(markdown)
    };
  } catch {
    return { verdict: 'instructions-missing', path };
  }
}

/** The one document that is the agent's instructions; `boardDocumentsWereCommitted`: a version of the pipeline committed the board's documents. */
function instructionsReadingOf(projectDirectory: string, mainLine: string, agent: ReadAgent, boardDocumentsWereCommitted = false): InstructionsReading {
  if (agent.kind === 'fixed') return fixedInstructionsReadingOf(agent.agent);
  return stepInstructionsReadingOf(projectDirectory, mainLine, agent.agentStep, boardDocumentsWereCommitted);
}

/** What a launch knows of the board beside the job: the setup record a pipeline agent serves, and what the step's Context and the versions say. */
export interface LaunchReadingOptions {
  setup?:                           Readonly<PipelineSetup> | null;
  /** The setup's draft, whose constitution the setup's pipeline agent reads. */
  setupDraft?:                      Readonly<PipelineDraftRecord> | null;
  /** A step's Context names the constitution; the pipeline forge proposes does for every step. */
  stepContextNamesTheConstitution?: boolean;
  /** A version committed the board's documents, so a copy may stand on the main line before the main checkout shows it. */
  boardDocumentsWereCommitted?:     boolean;
}

/** A setup record's draft constitution, which a pipeline agent the record serves reads in place of any file; `null`: none drafted yet. */
interface DraftConstitution {
  markdown: string | null;
}

/** The setup draft's constitution when the job is the setup's pipeline agent; `null` when the open record serves no such job. */
function draftConstitutionOf(setup: Readonly<PipelineSetup> | null, setupDraft: Readonly<PipelineDraftRecord> | null, job: Readonly<Job>): DraftConstitution | null {
  const agent = instructionsAgentOf(job);
  if (setup === null || setup.agentJobId !== job.id || agent?.kind !== 'fixed' || agent.agent !== 'pipeline-agent') return null;
  const held = setupDraft?.boardDocumentChanges.find((change) => change.document.kind === 'constitution') ?? null;
  return { markdown: held === null || held.change.kind === 'remove' ? null : held.change.markdown };
}

type ConstitutionReading = { verdict: 'read'; markdown: string; file: InstructionFileRead | null } | { verdict: 'none' } | InstructionsRefusal;

/**
 * The board's constitution as the main line holds it once the board may have one; the installed default only where git confirms the main line
 * holds none, so a main line git cannot read refuses the launch, naming the board's file.
 */
function boardConstitutionReadingOf(projectDirectory: string, mainLine: string, trackedConstitutionPath: string | null): ConstitutionReading {
  if (trackedConstitutionPath !== null) {
    const onMain = mainConstitutionOf(projectDirectory, mainLine, trackedConstitutionPath);
    if (onMain.verdict === 'unreadable') return { verdict: 'instructions-missing', path: trackedConstitutionPath };
    if (onMain.verdict === 'read') {
      const { markdown } = onMain.constitution;
      return { verdict: 'read', markdown, file: { path: trackedConstitutionPath, contentHash: contentHashOf(markdown) } };
    }
  }
  const installed = fileTextReadingOf(projectDirectory, mainLine, CONSTITUTION_DEFAULT_PATH);
  if (installed.verdict !== 'read') return { verdict: 'instructions-missing', path: CONSTITUTION_DEFAULT_PATH };
  return { verdict: 'read', markdown: installed.text, file: { path: CONSTITUTION_DEFAULT_PATH, contentHash: contentHashOf(installed.text) } };
}

/** The pipeline agent the open setup record serves gets the record's draft, never a file, and none while nothing is drafted. */
function constitutionReadingOf(
  projectDirectory: string, mainLine: string, trackedConstitutionPath: string | null, job: Readonly<Job>, options: LaunchReadingOptions,
): ConstitutionReading {
  const draft = draftConstitutionOf(options.setup ?? null, options.setupDraft ?? null, job);
  if (draft === null) return boardConstitutionReadingOf(projectDirectory, mainLine, trackedConstitutionPath);
  return draft.markdown === null ? { verdict: 'none' } : { verdict: 'read', markdown: draft.markdown, file: null };
}

/**
 * Read whole at each launch and resume, so a changed copy, default or constitution reaches the next one. The instructions are the role brief;
 * the constitution goes as data to a step's agent whose Context names it, which the pipeline forge proposes does for every step, and to the
 * pipeline agent. A job no document speaks for, and a hook's agent, whose run reads its own, read nothing here.
 */
function launchReadingFor(
  projectDirectory: string,
  mainLine: string,
  trackedConstitutionPath: string | null,
  job: Readonly<Job>,
  options: LaunchReadingOptions = {},
): LaunchInstructionsReading {
  const { stepContextNamesTheConstitution = true, boardDocumentsWereCommitted = false } = options;
  const agent = instructionsAgentOf(job);
  if (agent === null || agent.kind === 'hook') return {
    verdict: 'read', instructions: '', constitution: null, files: []
  };
  const instructions = instructionsReadingOf(projectDirectory, mainLine, agent, boardDocumentsWereCommitted);
  if (instructions.verdict !== 'read') return instructions;
  const instructionsFiles = instructions.source.kind === 'fixed' ? [] : [{ path: instructions.path, contentHash: instructions.contentHash }];
  if (!getsTheConstitution(agent, stepContextNamesTheConstitution)) return {
    verdict: 'read', instructions: instructions.markdown, constitution: null, files: instructionsFiles
  };
  const constitution = constitutionReadingOf(projectDirectory, mainLine, trackedConstitutionPath, job, options);
  if (constitution.verdict === 'instructions-missing' || constitution.verdict === 'main-line-unreadable') return constitution;
  if (constitution.verdict === 'none') return {
    verdict: 'read', instructions: instructions.markdown, constitution: null, files: instructionsFiles
  };
  const constitutionFiles = constitution.file === null ? [] : [constitution.file];
  return {
    verdict: 'read', instructions: instructions.markdown, constitution: constitution.markdown, files: [...instructionsFiles, ...constitutionFiles]
  };
}

/**
 * A board document on main, `forge/constitution.md` unless another path is given, its text and its blob id read from one commit of the main
 * line, so the two always belong together. A main line checked out with no commit yet holds no file, so it is absent; any other main line
 * that does not resolve, or a git that cannot answer, is unreadable, never absent.
 */
function mainConstitutionOf(projectDirectory: string, mainLine: string, constitutionPath = BOARD_CONSTITUTION_PATH): MainConstitutionReading {
  const { repositoryRoot } = projectLocationOf(projectDirectory);
  const mainTip = GitProcess.resolvedCommitOf(repositoryRoot, mainLine);
  if (mainTip !== null) return mainConstitutionAt(projectDirectory, mainTip, constitutionPath);
  const currentBranch = readCurrentBranch(repositoryRoot);
  if (currentBranch.verdict === 'on-branch' && currentBranch.branch === mainLine) return { verdict: 'absent' };
  return { verdict: 'unreadable', problem: { code: 'main-line-unresolved', mainLine } };
}

/** A board document at one resolved commit of the main line, the board's `forge/constitution.md` unless given, named by its project path. */
function mainConstitutionAt(projectDirectory: string, mainTip: string, constitutionPath = BOARD_CONSTITUTION_PATH): MainConstitutionReading {
  const constitution = projectFileOf(projectDirectory, constitutionPath);
  const blobArguments = ['rev-parse', '--verify', '--quiet', '--end-of-options', `${mainTip}:${constitution.repositoryPath}`];
  const blobRun = GitProcess.run(constitution.repositoryRoot, blobArguments);
  if (blobRun === null) return { verdict: 'unreadable', problem: GitProcess.failureOf(blobRun, blobArguments) };
  if (!GitProcess.succeeded(blobRun)) return { verdict: 'absent' };
  const showArguments = ['show', `${mainTip}:${constitution.repositoryPath}`];
  const shown = GitProcess.run(constitution.repositoryRoot, showArguments);
  if (!GitProcess.succeeded(shown)) return { verdict: 'unreadable', problem: GitProcess.failureOf(shown, showArguments) };
  return { verdict: 'read', constitution: { path: constitutionPath, markdown: shown.standardOutput, blob: blobRun.standardOutput.trim() } };
}

export const InstructionFiles = Object.freeze({
  launchReadingFor,
  instructionsReadingOf,
  defaultInstructionsReadingOf,
  instructionsAgentOf,
  getsTheConstitution,
  contentHashOf,
  instructionPathOf,
  projectFileOf,
  isDataFolderPath,
  fileTextOf,
  fileTextReadingOf,
  mainConstitutionOf,
  mainConstitutionAt,
  trackedConstitutionPathOf,
});
