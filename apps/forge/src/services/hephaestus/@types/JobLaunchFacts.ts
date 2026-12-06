import type { RedHandoffFacts }       from '../../../adapters/red-handoff/RedHandoffIngestion.ts';
import type { DecisionAnswer }        from '../../../domain/tracker-model/@types/Decision.ts';
import type { HookPointName }         from '../../../domain/tracker-model/@types/HookPoint.ts';
import type { DeliversEntry }         from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { ReviewFinding }         from '../../../domain/tracker-model/@types/ReviewRecord.ts';
import type { NextGateStep }          from '../../../domain/tracker-model/utils/NextGateStepUtil.ts';
import type { DocumentReading }       from '../../../domain/tracker-model/utils/TicketDocumentReadingUtil.ts';
import type { AgentConfinement }      from '../../../lib/agent-launch/AgentLaunchRequest.ts';
import type { AgentHookFacts }        from '../AgentHookSessions.ts';
import type { AirlockAgentPhase }     from '../AirlockFactsFile.ts';
import type { AssistantFacts }        from '../AssistantBoot.ts';
import type { DocumentAgentFacts }    from '../DocumentAgentSessions.ts';
import type { IntakeFacts }           from '../IntakeSessions.ts';
import type { PipelineAgentFacts }    from '../PipelineAgentSessions.ts';
import type { RunContextFacts }       from '../RunContextFiles.ts';
import type { TargetCatchUpHandover } from './BuildJobObservation.ts';

/** What a session is told at launch; worded by the command line, since services hold no words. */
export interface JobLaunchText {
  firstMessage:  string;
  roleBrief:     string;
  /**
   * The labelled data a fresh session's first message carries beside its task, the constitution among it, which a resume carries again once
   * it changed; absent or empty for a session given none.
   */
  labelledData?: string;
}

/** What the launch text is filled from: the job's tickets as stored, and the gates its work is gated by next. */
export interface JobLaunchFacts {
  /** `documents`: the ticket's spec and plan as the job's role reads them, absent for a ticket without documents. */
  tickets:                readonly { id: string; title: string; body: string; branch: string; documents?: readonly DocumentReading[] }[];
  /**
   * The next gate step after the run, the agent's definition of done, each gate's folder from where the session starts; `null` for a job
   * whose agent changes no code, or while no pipeline is applied.
   */
  nextGateStep:           NextGateStep | null;
  /** The tracker's project folder from the worktree's root where the session starts; absent when the session starts in the project's folder. */
  projectFolder?:         string;
  /**
   * The board's merge approval applies to the job's landing target, the main line only: a reviewer then merges its target into the branch
   * as its review's last step. Absent reads as off.
   */
  mergeApprovalIsOn?:     boolean;
  /** The job's work was last held by a session ended `replaced`, whose uncommitted changes are in the worktree it inherits. */
  earlierSessionReplaced: boolean;
  /** The red handoff a fresh session takes over from the session it replaces, which could not be resumed; `null` otherwise. */
  redHandoff?:            RedHandoffFacts | null;
  /** A track-merge ticket's build whose line merge conflicted: the builder merges the main tip itself first; absent for every other job. */
  lineMergeConflict?:     LineMergeConflictFacts | null;
  /** What a reviewer whose review did not hold is resumed with to fix its own findings, in place of its brief; `null` for every other job. */
  reviewFindings?:        ReviewFindingsFacts | null;
  /** What a builder is resumed with when its branch could not be brought up to the target before its review; `null` for every other job. */
  targetCatchUp?:         TargetCatchUpFacts | null;
  /** The review that did not hold, by a reviewer without the code, which a builder is resumed with to fix; absent or `null` for every other job. */
  returnedReview?:        ReviewFindingsFacts | null;
  /** The commit a reviewer without the code reviews, which its report names; absent for every other job. */
  reviewWithoutTheCode?:  ReviewWithoutTheCodeFacts;
  /** The hook whose no returned the work to a builder or reviewer, resumed in its session; absent or `null` for every other launch. */
  returnedWork?:          ReturnedWorkFacts | null;
  /** What a bring-up's agent merges, and where; absent for every other job. */
  bringUp?:               BringUpFacts;
  /** User's answers to the questions of the job's step that outlived the job that asked them, read from the log; absent with none. */
  outlivedAnswers?:       readonly DecisionAnswer[];
  /** A product owner's request, and what a fresh one takes over from the session it replaces; `null` for every other job. */
  intake:                 IntakeFacts | null;
  /** What a merge-gate fixer or a resolution reviewer is told of its Airlock; `null` for every other job. */
  airlock:                AirlockFacts | null;
  /** What a fresh Assistant boots with: the incidents of its first message, the newest incident records and the board; `null` otherwise. */
  assistant:              AssistantFacts | null;
  /** A pipeline agent's record, the stored pipeline and the gate history `advise` reads; `null` for every other job. */
  pipelineAgent?:         PipelineAgentFacts | null;
  /** A spec or plan agent's ticket, request and documents; absent or `null` for every other job. */
  documentAgent?:         DocumentAgentFacts | null;
  /** A hook agent's hook, its code and its constitution; absent or `null` for every other job. */
  agentHook?:             AgentHookFacts | null;
  /**
   * The agent's instructions document, its role brief, as read: a board's copy, forge's default, a hook's own or a fixed agent's text, unfilled;
   * empty for a job no document speaks for.
   */
  instructions:           string;
  /** The board's constitution its first message carries as data; absent or `null` for an agent that gets none. */
  constitution?:          string | null;
  /** What the session runs under on this platform, the one fact its settings and its prompt's confinement claims both come from. */
  confinement:            AgentConfinement;
  /** A builder's or reviewer's job folder and its step's Delivers, which its first message names; absent for every other job. */
  handOver?:              HandOverFacts;
  /** The ticket's files the run reads beyond its text, spec and plan, read at its launch; absent for a run that reads none. */
  runContext?:            RunContextFacts;
}

/** Where a worker writes the files it hands over, and the file names its step delivers: none by default. */
export interface HandOverFacts {
  artifactFolder: string;
  delivers:       readonly DeliversEntry[];
}

/** What the builder of a track-merge ticket is told when Hephaestus's merge of the main line into its branch conflicted. */
export interface LineMergeConflictFacts {
  mainLine:        string;
  mainTip:         string;
  trackBranch:     string;
  conflictedFiles: readonly string[];
}

/** The review that did not hold, from its record: the items that do not hold and its findings, and which resume of the fixer's cycle this is. */
export interface ReviewFindingsFacts {
  round:           number;
  itemsNotHolding: readonly string[];
  findings:        readonly ReviewFinding[];
  resume:          number;
  resumesAllowed:  number;
}

/** A blocking hook's no that returned the work: the hook, where the ticket waited, and its findings, none for a script's exit status. */
export interface ReturnedWorkFacts {
  hookName:  string;
  hookPoint: HookPointName;
  findings:  readonly string[];
}

/** Why a builder is resumed after its build: the conflict or the red gate of bringing its branch up to the target, and which resume this is. */
export interface TargetCatchUpFacts {
  /** `null` for a builder resumed with no catch-up kept: the ticket was moved back by hand. */
  handover:       TargetCatchUpHandover | null;
  resume:         number;
  resumesAllowed: number;
}

/** A reviewer without the code is told no worktree: only the commit the builder handed over, which its report names. */
export interface ReviewWithoutTheCodeFacts {
  headCommit: string;
}

/** The main line's tip a bring-up's agent merges into the ticket's branch, in the ticket's worktree. */
export interface BringUpFacts {
  mainLineCommit: string;
  branch:         string;
  worktree:       string;
}

/** What an Airlock agent is sent in for: the conflict of the merge-in, the re-review of its resolution, or the red gate on the merged tree. */
export interface AirlockFacts {
  worktree:        string;
  branchTip:       string;
  targetTip:       string;
  phase:           AirlockAgentPhase;
  conflictedFiles: readonly string[];
  /** The newest red gate on the merged tree; `null` before one. */
  redHandoff:      RedHandoffFacts | null;
  /** `false` for a fresh agent in place of a ticket agent whose session could not be resumed. */
  resumesSession:  boolean;
}
