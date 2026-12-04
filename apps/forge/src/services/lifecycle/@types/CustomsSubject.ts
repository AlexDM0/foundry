import type { LaunchSnapshot }  from '../../../adapters/@types/LaunchSnapshot.ts';
import type { LogRecord }       from '../../../domain/tracker-model/@types/LogRecord.ts';
import type { PipelineGate }    from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { RunEndShortfall } from '../../../domain/tracker-model/utils/ExpectedArtifactsUtil.ts';
import type { AgentAdapter }    from '../../../lib/agent-launch/AgentAdapter.ts';
import type { GitPathStyle }    from '../../../lib/git/GitPaths.ts';

import type { RefMovesAllowed } from './RefMoves.ts';

/**
 * `airlock-agent` is the ticket's last worker resumed into the Airlock for a conflict or a red merged tree; a conflict re-reviewer in the
 * Airlock is verified as a `reviewer`, and a fixer, a builder one attempt on, as a `builder`. A hook's agent is verified by where it ran:
 * `hook-agent-on-snapshot` on its read-only snapshot of the code handed over, `hook-agent` in a folder of its own with no code, and
 * `hook-agent-in-worktree` in the ticket's worktree, where it may commit on the ticket's branch.
 */
export type VerifiedRole =
  | 'builder' | 'reviewer' | 'airlock-agent' | 'pipeline-agent' | 'document-agent' | 'hook-agent' | 'hook-agent-on-snapshot' | 'hook-agent-in-worktree';

/** The roles that end with a report: the pipeline agent and a document agent are sessions, verified at each turn end with no report. */
export type ReportingRole = Exclude<VerifiedRole, 'pipeline-agent' | 'document-agent'>;

export interface MergeUnderVerification {
  branchTip:       string;
  targetTip:       string;
  conflictedFiles: readonly string[];
}

/**
 * Where the tracker's project lies in its repository, and what a branch may change besides it. With the prefix `''` the whole repository
 * is the project, and every check judges it as it always has.
 */
export interface ProjectScope {
  /** `ProjectLocation.projectPrefix`: the project's folder from the repository root, `/`-separated, `''` at the root. */
  projectPrefix: string;
  /** The pipeline's `reach`: the repository paths besides the project a branch may change, each leading with `/`. */
  reach:         readonly string[];
}

/** What the agent's adapter names: `agentConfigUntouched` protects its configuration, `noAiAttributionInRange` refuses its attribution. */
export type AgentNaming = Pick<AgentAdapter, 'configurationNames' | 'attributionPatterns'>;

export interface CustomsSubject {
  role:                   VerifiedRole;
  worktreePath:           string;
  /** The worktree's HEAD at launch, the branch tip with `MERGE_HEAD` at the target tip for an Airlock agent, the merged commit after it. */
  startCommit:            string;
  /** `aCommitSinceTheStart` measures from it when set: the start of the failed build attempts this one retries, already on its branch. */
  workStartCommit?:       string;
  /** The report as parsed from the session's structured output, unvalidated. */
  report:                 unknown;
  /** The ticket's body, and for a ticket with documents its spec and plan beside it: `checksDefinitionUnchanged` lets through a path it names. */
  ticketBody:             string;
  /** The numbers of the Acceptance items the ticket's record holds a granted waiver of; absent is none. */
  waivedAcceptanceItems?: readonly number[];
  /** `everyAcceptanceItemAccountedFor` reads the Acceptance here when set, the approved spec of a ticket with documents; else `ticketBody`. */
  acceptanceText?:        string;
  /** The merge `mergeIsResolved` judges, for an Airlock agent. */
  merge?:                 MergeUnderVerification;
  /**
   * A track-merge ticket's build: the main tip its line merge recorded. Its commits never count as the branch's own, and
   * `mainIsMergedIn` refuses a HEAD that does not hold it.
   */
  mergedLineTip?:         string;
  /** The gate catalogue, every gate whatever phases run it, whose `definedBy` `checksDefinitionUnchanged` reads; absent or empty, it passes. */
  gates?:                 readonly Readonly<PipelineGate>[];
  /**
   * The gates of the next gate step after the run, which the agent was told as its definition of done: `everyAgentGateClaimedOnHead`
   * reads the ones an agent runs; absent or empty, it passes.
   */
  nextGates?:             readonly Readonly<PipelineGate>[];
  /**
   * For `checksDefinitionUnchanged`: the tracked files, as repository paths, each role's resolved instruction list names
   * (`InstructionFiles.trackedInstructionPathsOf`). The board's constitution among them is refused by `boardDocumentsUntouched` first,
   * whatever the ticket names.
   */
  instructionFiles?:      readonly string[];
  /**
   * For `checksDefinitionUnchanged`: the line the branch lands on. When set, an instruction file counts as changed only where the branch
   * changed it itself; a change that reached the branch through a merge of this line, such as a constitution commit, is not the worker's edit.
   */
  target?:                string;
  /** For `filedFindingsWereFiledByThisJob`: the job being verified, and the log as stored plus this hold's records. */
  jobId?:                 string;
  logRecords?:            readonly LogRecord[];
  /** The launch snapshot `agentConfigUntouched` and `onlyOwnRefsMoved` read; without it the latter refuses, since nothing proves no ref moved. */
  launchSnapshot?:        LaunchSnapshot;
  refMovesAllowed?:       RefMovesAllowed;
  /** How a path compares with git's spelling, from the `DataFolders` port; the host's path module without case folding when absent. */
  pathStyle?:             GitPathStyle;
  /**
   * For `dataFolderUntouched`, `checksDefinitionUnchanged`, `agentConfigUntouched` and `changesStayInHomeAndReach`; absent for a tracker
   * at its repository's root. `worktreePath` is the worktree's root either way.
   */
  projectScope?:          ProjectScope;
  /**
   * For `expectedArtifactsDelivered`: what the run's step still expects at the run's end, judged by `ExpectedArtifactsUtil`; absent when
   * the step expects nothing.
   */
  artifactShortfall?:     RunEndShortfall;
  /** The agent's configuration, which `agentConfigUntouched` protects, and attribution, which `noAiAttributionInRange` refuses beside forge's. */
  agentNaming:            AgentNaming;
}

export type RangeSubject = Pick<CustomsSubject, 'worktreePath' | 'startCommit' | 'merge' | 'mergedLineTip'>;
