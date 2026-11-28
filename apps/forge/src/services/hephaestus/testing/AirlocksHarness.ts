/**
 * The folders of a repository and one worktree per ticket branch, with no git in them, and a fixture Board whose holds run in place, around
 * `createAirlocks`: the spec's recorded git answers stand for the history, and the gate, the merge agent's reading and its child's
 * liveness are the spec's to set. Test-only.
 */
import { mkdirSync } from 'node:fs';
import { join }      from 'node:path';

import { ConstitutionCommitProblemWording }               from '../../../adapters/ConstitutionCommitProblemWording.ts';
import { MergeDecisionWording }                           from '../../../adapters/MergeDecisionWording.ts';
import type { KeptAirlockFacts }                          from '../../../adapters/airlock-facts/AirlockFactsIngestion.ts';
import type { MergedTreeGate }                            from '../../../adapters/gate-outcome/@types/MergedTreeGate.ts';
import { RepositoryLandings }                             from '../../../adapters/repository-landings/RepositoryLandings.ts';
import type { GatePhase }                                 from '../../../domain/tracker-model/@types/GatePhase.ts';
import type { GateRunCacheReports, GateRunStepRuns, Job } from '../../../domain/tracker-model/@types/Job.ts';
import type {
  EntityKey,
  Pipeline,
  PipelineAirlock,
  PipelineTrackGates
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { MainConstitutionReading }                      from '../../../domain/tracker-model/@types/PipelineSetup.ts';
import type { TicketPriority }                               from '../../../domain/tracker-model/@types/Ticket.ts';
import type { TrackMergeKind }                               from '../../../domain/tracker-model/@types/Track.ts';
import type { Board }                                        from '../../../domain/tracker-model/Board.ts';
import { PipelineUtil }                                      from '../../../domain/tracker-model/utils/PipelineUtil.ts';
import { branchNamesOf }                                     from '../../../shared/BranchNames.ts';
import { AIRLOCK_LIMITS, type AirlockLimits }                from '../../../shared/constants/AirlockLimits.ts';
import { PRODUCT_NAMES }                                     from '../../../shared/constants/ProductNames.ts';
import { boardFixture, ticketFixture }                       from '../../../testing/BoardFixtures.ts';
import { fakeAgentAdapter }                                  from '../../../testing/FakeAgentAdapter.ts';
import { queueOnCurrentGreen }                               from '../../../testing/GreenQueue.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                           from '../../../testing/LockTakers.ts';
import { createPlantedRepository }                           from '../../../testing/RecordedAirlockGit.ts';
import { removeScratchDirectory }                            from '../../../testing/ScratchWorkspace.ts';
import type { ProjectScope }                                 from '../../lifecycle/@types/CustomsSubject.ts';
import type { SharedRepositoryLanding }                      from '../../lifecycle/Landing.ts';
import type { Airlocks, DeclinedCleanup, MergeAgentReading } from '../@types/Airlocks.ts';
import { createAirlocks }                                    from '../Airlocks.ts';
import { TrackWorktrees }                                    from '../TrackWorktrees.ts';

export const HARNESS_AT = '2026-10-28T10:00:00+01:00';

/** The tracker a harness beside its siblings lands as. */
export const HARNESS_TRACKER_ID = 'tracker-example-forge';

/** Every Acceptance item accounted for, so a landing's ticket checks pass unless a spec says otherwise. */
export const ACCOUNTED_BODY = '## Acceptance\n\nA1. Example cart totals add up.\n\n## Review\n\n- A1 holds — Example probe.\n';

export interface HarnessTicket {
  id:          string;
  priority?:   TicketPriority;
  body?:       string;
  /** A track ticket's branch forks off `track-<track>`, whose worktree folder the harness makes; its epic is a normal track unless set. */
  track?:      string;
  trackMerge?: TrackMergeKind;
  dependsOn?:  string[];
  /**
   * `in-review` and queued unless set; a ticket landed on its track already is `reviewed`; a `committed` one is not built yet, and an
   * `in-progress` one is still in its build.
   */
  status?:     'committed' | 'in-progress' | 'in-review' | 'reviewed';
  /** The ticket's entity on a pipeline with entities, whose review green queues it. */
  entity?:     EntityKey;
}

export interface AirlocksHarness {
  repository:           string;
  board:                Board;
  slots:                Airlocks;
  /** The slot phase each hold left on the main line's merge job, in hold order. */
  phases:               string[];
  gatedTrees:           string[];
  /** The phase each gated tree was gated in, in the order of `gatedTrees`. */
  gatedPhases:          GatePhase[];
  /** The entities whose gates each gated tree was to run, in the order of `gatedTrees`; `undefined` where the Airlocks named none. */
  gatedEntities:        (readonly EntityKey[] | undefined)[];
  /** The proto-track whose set each gated tree was gated with, in the order of `gatedTrees`; `null` for the board's. */
  gatedProtoTrackKeys:  (string | null)[];
  /** The tree of each gate outcome the Airlocks settled and let go, in settle order. */
  settledGateTrees:     string[];
  /** The worktree of each stop of its merged-tree gates as an Airlock freed its slot, in order. */
  gateStopsInWorktrees: string[];
  stopped:              string[];
  /** The landing the tracker shares with its siblings, in the repository's `.git` folder; `null` for a tracker at the root. */
  sharedRepository:     SharedRepositoryLanding | null;
  /** Every removal git declined after a track's Merge to main, as Hephaestus was told. */
  declinedCleanups:     DeclinedCleanup[];
  /** The facts each merge job's Airlock incident left for the agent it launches, by merge job id. */
  keptAirlockFacts:     Map<string, KeptAirlockFacts>;
  settings:    {
    gateOutcome:             MergedTreeGate['outcome'];
    /** The red gate or the failed step a gate that does not pass names: `tests` unless set. */
    gateStep:                string;
    /** The entity a gate that does not pass names; absent unless set. */
    gateEntity?:             EntityKey;
    /** What the gates reported of their cache; absent unless set, as when no gate reported. */
    gateCacheReports?:       GateRunCacheReports;
    /** The step lines the gate run ran; absent unless set, as when no line ran. */
    gateStepRuns?:           GateRunStepRuns;
    reading:                 MergeAgentReading;
    /** The lines a resolution changed, as git counts them; `null` when git cannot tell. */
    resolutionLines:         number | null;
    childIsLive:             boolean;
    refDeniesHold:           boolean;
    /** Runs before each gate returns, after it read its stamp: a spec moves the main line or edits the pipeline here. */
    beforeGate:              () => void;
    /** The gate's run in this worktree is still in flight beside the pass, so its ask answers `running`; in none unless set. */
    gateIsRunningIn:         (worktreePath: string) => boolean;
    /** Main's `CONSTITUTION.md` as git would answer for the main line's tip; absent unless set. */
    mainConstitution:        MainConstitutionReading;
    /** Main's file at another constitution path, an entity's; read from `mainConstitution` unless set. */
    mainConstitutionAtPath?: (constitutionPath: string) => MainConstitutionReading;
    /** The repository sets `commit.gpgsign`; false unless set. */
    signsCommits:            boolean;
    /** The board is paused: no ticket's slot opens; false unless set. */
    dispatchIsStopped:       boolean;
    /** The Airlocks serve after a start that leaves work waiting: the first sweep that reads it true holds the orphans; false unless set. */
    startHoldsOrphans:       boolean;
    /** Each merge job's kept facts cannot be read, as a malformed file reads; false unless set. */
    airlockFactsUnreadable:  boolean;
  };
  worktreeOf:   (ticketId: string) => string;
  tipOf:        (branch: string) => string;
  /** The tree of the ticket's branch HEAD, as the Airlocks read it. */
  branchTreeOf: (ticketId: string) => string;
  mergeJob:     () => Readonly<Job> | undefined;
  mergeAgent:   () => Readonly<Job> | undefined;
  remove:       () => void;
}

/** The ids a harness planted with no git stands at; a spec's recorded answers fill them in. */
export const RECORDED_AIRLOCK_IDS = {
  MAIN_TIP:    '1'.repeat(40),
  TICKET_TIP:  '3'.repeat(40),
  TRACK_TIP:   '5'.repeat(40),
  MERGED_TIP:  '7'.repeat(40),
  TICKET_TREE: 'a'.repeat(40),
  MERGED_TREE: 'b'.repeat(40),
} as const;

/** The branch a planted ticket, the main line or a track stands at. */
function plantedTipOf(branch: string): string {
  if (branch.startsWith('track-')) return RECORDED_AIRLOCK_IDS.TRACK_TIP;
  return branch === 'main' ? RECORDED_AIRLOCK_IDS.MAIN_TIP : RECORDED_AIRLOCK_IDS.TICKET_TIP;
}

/** Where a harness ticket lands: its track's branch, but the main line for a merge-to-main ticket and a ticket on no track. */
function landingTargetOf(ticket: HarnessTicket): string {
  return ticket.track === undefined || ticket.trackMerge === 'merge-to-main' ? 'main' : `track-${ticket.track}`;
}

/**
 * The harness on folders with no git: every ticket's branch stands at `RECORDED_AIRLOCK_IDS.TICKET_TIP`, the main line at `MAIN_TIP` and a
 * track branch at `TRACK_TIP`, and the spec answers each git call the Airlocks ask from recorded answers. `besideSiblings` puts the tracker
 * in a project folder sharing landings with its siblings, and `projectScope` holds a conflict resolution to that folder and its reach.
 */
export function createRecordedAirlocksHarness(
  tickets: readonly HarnessTicket[],
  limits: Partial<AirlockLimits> = {},
  hasReviewPhase = true,
  airlock: PipelineAirlock | null = null,
  besideSiblings = false,
  projectScope: ProjectScope | null = null,
  entities: Pipeline['entities'] | null = null,
  protoTracks: Readonly<Record<string, PipelineTrackGates>> = {},
): AirlocksHarness {
  const repository = createPlantedRepository('airlocks');
  const sharedRepository: SharedRepositoryLanding | null = besideSiblings ? {
    trackerId: HARNESS_TRACKER_ID,
    files:     RepositoryLandings.landingFilesOf(join(repository, '.git'), PRODUCT_NAMES.PROGRAM),
    now:       () => new Date(HARNESS_AT),
    lockTaker: LIVE_HOLDERS_LOCK_TAKER,
  } : null;
  const worktreesRoot = `${repository}-worktrees`;
  for (const ticket of tickets) {
    mkdirSync(join(worktreesRoot, `ticket-${ticket.id}`), { recursive: true });
    if (ticket.track !== undefined) mkdirSync(TrackWorktrees.trackWorktreeOf(worktreesRoot, `track-${ticket.track}`), { recursive: true });
  }
  const trackKeys = [...new Set([...tickets.flatMap((ticket) => (ticket.track === undefined ? [] : [ticket.track])), ...Object.keys(protoTracks)])];
  const branchTreeOf = (_ticketId: string): string => RECORDED_AIRLOCK_IDS.TICKET_TREE;
  const worktreeOf = (ticketId: string): string => join(worktreesRoot, `ticket-${ticketId}`);
  const { board } = boardFixture({
    pipeline: {
      version: 5,
      prepare: [],
      gates:   [],
      phases:  { build: [], review: [], merge: [] },
      ...hasReviewPhase ? { review: { name: 'Review' } } : {},
      ...airlock === null ? {} : { airlock },
      ...projectScope === null ? {} : { reach: [...projectScope.reach] },
      ...entities === null ? {} : { entities },
      ...Object.keys(protoTracks).length === 0 ? {} : { tracks: { ...protoTracks } },
    },
    epics: trackKeys.map((key, index) => ({
      frontmatter: {
        key, title: `Example track ${key}`, slot: index + 1, track: { kind: Object.hasOwn(protoTracks, key) ? 'proto' : 'normal' }, extra: [],
      },
      body: '',
    })),
    tickets: tickets.map((ticket) => ({
      ...ticketFixture({
        id:     ticket.id,
        status: ticket.status ?? 'in-review',
        ...(ticket.priority === undefined ? {} : { priority: ticket.priority }),
        ...(ticket.track === undefined ? {} : { epics: [ticket.track] }),
        ...(ticket.trackMerge === undefined ? {} : { trackMerge: ticket.trackMerge }),
        ...(ticket.dependsOn === undefined ? {} : { dependsOn: ticket.dependsOn }),
        ...(ticket.entity === undefined ? {} : { entity: ticket.entity }),
      }),
      body: ticket.body ?? ACCOUNTED_BODY,
    })),
  });
  for (const ticket of tickets.filter((each) => each.status === undefined)) {
    const pipeline = board.pipeline();
    if (pipeline?.entities !== undefined) {
      const reviewStamp = PipelineUtil.entitiesGateRunStampOf(pipeline, 'review', ticket.entity === undefined ? [] : [ticket.entity]);
      board.recordPipelineJudgedBy(ticket.id, branchTreeOf(ticket.id), reviewStamp, HARNESS_AT);
      board.queueTicketForMerge(ticket.id, 'main', branchTreeOf(ticket.id), HARNESS_AT);
    } else queueOnCurrentGreen(board, ticket.id, landingTargetOf(ticket), HARNESS_AT, branchTreeOf(ticket.id));
  }

  const phases: string[] = [];
  const gatedTrees: string[] = [];
  const gatedPhases: GatePhase[] = [];
  const gatedEntities: (readonly EntityKey[] | undefined)[] = [];
  const gatedProtoTrackKeys: (string | null)[] = [];
  const settledGateTrees: string[] = [];
  const gateStopsInWorktrees: string[] = [];
  const stopped: string[] = [];
  const declinedCleanups: DeclinedCleanup[] = [];
  const keptAirlockFacts = new Map<string, KeptAirlockFacts>();
  const settings: AirlocksHarness['settings'] = {
    gateOutcome:            'passed',
    gateStep:               'tests',
    reading:                { calls: 0, report: undefined },
    resolutionLines:        0,
    childIsLive:            false,
    refDeniesHold:          true,
    beforeGate:             () => undefined,
    gateIsRunningIn:        () => false,
    mainConstitution:       { verdict: 'absent' },
    signsCommits:           false,
    dispatchIsStopped:      false,
    startHoldsOrphans:      false,
    airlockFactsUnreadable: false,
  };
  const mergeJob = (): Readonly<Job> | undefined => board.airlockHolderOf('main');
  const slots = createAirlocks({
    repositoryRoot:          repository,
    mainLine:                'main',
    branchNames:             branchNamesOf(null),
    worktreesRoot,
    worktreeOf,
    limits:                  { ...AIRLOCK_LIMITS, ...limits },
    agentNaming:             fakeAgentAdapter(),
    mergeDecisionSentenceOf: MergeDecisionWording.sentenceOf,
    applyRefusalSentenceOf:  ConstitutionCommitProblemWording.sentenceOf,
    get refDeniesHold() {
      return settings.refDeniesHold;
    },
    get startHoldsOrphans() {
      return settings.startHoldsOrphans;
    },
    hold: (mutate) => {
      const result = mutate({ board, at: HARNESS_AT });
      const phase = mergeJob()?.airlock?.phase;
      if (phase !== undefined && phases.at(-1) !== phase) phases.push(phase);
      return Promise.resolve(result);
    },
    mergedTreeGateOf: (worktreePath, treeId, phase, entityKeys, _ownerJobId, protoTrackKey) => {
      gatedTrees.push(treeId);
      gatedPhases.push(phase);
      gatedEntities.push(entityKeys);
      gatedProtoTrackKeys.push(protoTrackKey);
      if (settings.gateIsRunningIn(worktreePath)) return 'running';
      const pipeline = board.pipeline();
      const stamp = pipeline === null ? null : pipeline.entities === undefined
        ? PipelineUtil.gateRunStampOf(PipelineUtil.trackPipelineOf(pipeline, protoTrackKey), phase)
        : PipelineUtil.entitiesGateRunStampOf(pipeline, phase, entityKeys ?? []);
      settings.beforeGate();
      return {
        outcome: settings.gateOutcome,
        step:    settings.gateOutcome === 'passed' ? null : settings.gateStep,
        ...(settings.gateOutcome === 'passed' || settings.gateEntity === undefined ? {} : { entity: settings.gateEntity }),
        output:  'Example gate output\nexpected 2, received 3',
        stamp,
        ...(settings.gateCacheReports === undefined ? {} : { cacheReports: settings.gateCacheReports }),
        ...(settings.gateStepRuns === undefined ? {} : { stepRuns: settings.gateStepRuns }),
      };
    },
    mergedTreeGateSettled: (_worktreePath, treeId) => settledGateTrees.push(treeId),
    stopMergedTreeGatesIn: (worktreePath) => {
      gateStopsInWorktrees.push(worktreePath);
      return Promise.resolve();
    },
    mergeAgentReadingOf: () => settings.reading,
    resolutionLinesOf:   () => settings.resolutionLines,
    childIsLive:         () => settings.childIsLive,
    stopMergeAgent:      (job) => {
      stopped.push(job.id);
      return Promise.resolve();
    },
    decisionWordingOf: () => ({
      questions: [{
        question: 'Example?', header: 'Example', multiSelect: false, options: []
      }],
      context: ''
    }),
    keepAirlockFacts:   (mergeJob, facts) => keptAirlockFacts.set(mergeJob.id, facts),
    keptAirlockFactsOf: (mergeJob) => {
      const facts = keptAirlockFacts.get(mergeJob.id);
      if (settings.airlockFactsUnreadable) {
        const problem = { code: 'version-differs', field: 'version', expectedVersion: 1 } as const;
        return { verdict: 'unreadable', unreadableFile: { jobId: mergeJob.id, file: `jobs/${mergeJob.id}/airlock-facts.json`, problem } };
      }
      return facts === undefined ? { verdict: 'absent' } : { verdict: 'kept', facts };
    },
    jobFolderOf:            (job) => join(repository, '.example-tracker', 'jobs', job.id),
    jobFolderOfId:          (jobId) => join(repository, '.example-tracker', 'jobs', jobId),
    redHandoffResumes:      2,
    dispatchIsStopped:      () => settings.dispatchIsStopped,
    reportDeclinedCleanup:  (declined) => declinedCleanups.push(declined),
    mainConstitutionOf:     (constitutionPath) => settings.mainConstitutionAtPath?.(constitutionPath) ?? settings.mainConstitution,
    repositorySignsCommits: () => settings.signsCommits,
    ...(sharedRepository === null ? {} : { sharedRepository }),
    ...(projectScope === null ? {} : { projectPrefix: projectScope.projectPrefix }),
  });
  return {
    repository,
    board,
    slots,
    sharedRepository,
    phases,
    gatedTrees,
    gatedPhases,
    gatedEntities,
    gatedProtoTrackKeys,
    settledGateTrees,
    gateStopsInWorktrees,
    stopped,
    declinedCleanups,
    keptAirlockFacts,
    settings,
    worktreeOf,
    tipOf:      plantedTipOf,
    branchTreeOf,
    mergeJob,
    mergeAgent: () => board.jobs().find((job) => job.kind === 'merge-agent'),
    remove:     () => {
      removeScratchDirectory(`${repository}-worktrees`);
      removeScratchDirectory(repository);
    },
  };
}

export function finishMergeAgent(harness: AirlocksHarness, report: Record<string, unknown>): void {
  const agent = harness.mergeAgent();
  if (agent === undefined) throw new Error('No merge agent is live.');
  // A fixer interrupted on its red merged tree is resumed first, as the lifecycle's `resume-job` step does.
  if (agent.state === 'launching' || agent.state === 'interrupted') harness.board.moveJob(agent.id, 'running', HARNESS_AT);
  harness.board.moveJob(agent.id, 'in-customs', HARNESS_AT);
  harness.settings.reading = { calls: 3, report };
}
