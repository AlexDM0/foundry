/**
 * Reads the board without a lock into Hephaestus's `BoardState`, its `status --json --full` part built as `status` builds it.
 */
import type { HephaestusFacts, TrackBranchFactsByEpicKey, UsageFacts } from '../../../src/adapters/@types/BoardStateParts.ts';
import { UsageMarkerFile }                                             from '../../../src/adapters/usage-marker/UsageMarkerFile.ts';
import { UsageWindowsFile }                                            from '../../../src/adapters/usage-marker/UsageWindowsFile.ts';
import { LogUtil }                                                     from '../../../src/adapters/utils/LogUtil.ts';
import type { LogRecord }                                              from '../../../src/domain/tracker-model/@types/LogRecord.ts';
import type { BillingKeyReadingOf }                                    from '../../../src/domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                                  from '../../../src/domain/tracker-model/Board.ts';
import { GitProcess }                                                  from '../../../src/lib/git/GitProcess.ts';
import { commitCountAheadOf, predictMerges }                           from '../../../src/lib/git/MergeTree.ts';
import { AgentFactsReading }                                           from '../../../src/services/hephaestus/AgentFactsReading.ts';
import type { AgentProgramChecks }                                     from '../../../src/services/hephaestus/AgentProgramChecks.ts';
import type { BoardChildren }                                          from '../../../src/services/hephaestus/BoardChildren.ts';
import {
  BoardStateAssembly,
  type BoardState,
  type MergeForecasting,
  type MergeForecasts
} from '../../../src/services/hephaestus/BoardState.ts';
import { JobLiveFactsReader }               from '../../../src/services/hephaestus/JobLiveFactsReader.ts';
import { MainLineReads }                    from '../../../src/services/hephaestus/MainLineReads.ts';
import { UsageLimits }                      from '../../../src/services/hephaestus/UsageLimits.ts';
import { mergeTargetRuleOf }                from '../../../src/services/lifecycle/MergeTargets.ts';
import type { StoreReadFace }               from '../../../src/services/store/BoardStore.ts';
import { readingBoardOfContents }           from '../../../src/services/tracker/BoardOfContents.ts';
import type { Workspace }                   from '../../../src/services/tracker/Workspace.ts';
import { type BranchNames, branchNamesOf }  from '../../../src/shared/BranchNames.ts';
import type { CommandContext }              from '../../CommandContext.ts';
import { insideHephaestusControlContextOf } from '../../CommandControlContext.ts';
import { fullDocumentOf }                   from '../../StatusDocuments.ts';

export interface BoardStateSource {
  context:             CommandContext;
  workspace:           Workspace;
  boardReads:          StoreReadFace;
  boardChildren:       BoardChildren;
  notices:             () => readonly unknown[];
  /** Everything but `paused`, which the board's stored drain flag says. */
  hephaestus:          () => Omit<HephaestusFacts, 'paused'>;
  /** The running DrivePass's count; absent while none runs, when every job reads 0. */
  silentSweepsOf?:     (jobId: string) => number;
  /** The branch the main checkout lands on; without it the merge queue's targets go unpredicted and empty. */
  mainLine?:           string;
  /** Held across reads, so a publish over unmoved branches reuses the last forecasts; without it every read predicts afresh. */
  mergeForecastCache?: MergeForecastCache;
  /** Held across reads, so a read whose main tip has not moved runs no `git show`; without it every read asks git afresh. */
  mainLineReads?:      MainLineReads;
  /** Hephaestus's newest run of each agent program; without it the agent's program reads as not run. */
  agentProgramChecks?: AgentProgramChecks;
}

/** One target's last forecasts, kept while its tip and every candidate's tip stay where they were; a failed prediction is never kept. */
export interface MergeForecastCache {
  forecastsOf: (target: string, tipSet: string, forecast: () => MergeForecasts) => MergeForecasts;
}

export function createMergeForecastCache(): MergeForecastCache {
  const lastForecastsByTarget = new Map<string, { tipSet: string; forecasts: MergeForecasts }>();
  return {
    forecastsOf: (target, tipSet, forecast) => {
      const last = lastForecastsByTarget.get(target);
      if (last?.tipSet === tipSet) return last.forecasts;
      const forecasts = forecast();
      const anyPredictionFailed = Object.values(forecasts.againstTarget).some((entry) => entry.forecast === 'prediction-failed');
      if (anyPredictionFailed) lastForecastsByTarget.delete(target);
      else lastForecastsByTarget.set(target, { tipSet, forecasts });
      return forecasts;
    },
  };
}

/** The candidates in order with the commits the target and their branches point at; `null` when any of them does not resolve. */
function tipSetOf(repositoryRoot: string, target: string, ticketIds: readonly string[], branchOf: (ticketId: string) => string): string | null {
  const tipRun = GitProcess.run(repositoryRoot, ['rev-parse', '--end-of-options', target, ...ticketIds.map(branchOf)]);
  return GitProcess.succeeded(tipRun) ? `${ticketIds.join(' ')}\n${tipRun.standardOutput}` : null;
}

/**
 * The Airlocks' own target rule and git's predictions, read in the main checkout as the slots read them. With a cache, a target
 * whose tip set has not moved since the last read runs no merge-tree; a tip set that does not resolve is never cached.
 */
export function mergeForecastingIn(
  repositoryRoot: string,
  mainLine: string,
  branchNames: BranchNames,
  cache: MergeForecastCache | null,
  predict: typeof predictMerges = predictMerges,
): MergeForecasting {
  const { ticketBranchOf } = branchNames;
  const forecastsOf = (target: string, ticketIds: readonly string[]): MergeForecasts => {
    const predictions = predict(repositoryRoot, ticketIds.map((ticketId) => ({ target, branch: ticketBranchOf(ticketId) })));
    const againstTarget = Object.fromEntries(ticketIds.map((ticketId, index) => {
      const prediction = predictions[index] ?? { verdict: 'prediction-failed', reason: '' };
      const conflictedFiles = prediction.verdict === 'clean' ? [] : prediction.verdict === 'conflicting' ? prediction.conflictedFiles : null;
      return [ticketId, { forecast: prediction.verdict, conflictedFiles }];
    }));
    const cleanTicketIds = ticketIds.filter((ticketId) => againstTarget[ticketId]?.forecast === 'clean');
    const pairs = ticketIds.flatMap((ticketId) => cleanTicketIds
      .filter((cleanTicketId) => cleanTicketId !== ticketId && !(cleanTicketIds.includes(ticketId) && cleanTicketId < ticketId))
      .map((cleanTicketId) => [ticketId, cleanTicketId] as const));
    const pairPredictions = predict(repositoryRoot, pairs.map(([first, second]) => ({ target: ticketBranchOf(second), branch: ticketBranchOf(first) })));
    return { againstTarget, pairwiseConflicts: pairs.filter((_pair, index) => pairPredictions[index]?.verdict !== 'clean') };
  };
  return {
    targetOf:     mergeTargetRuleOf(mainLine, branchNames.trackBranchPrefix),
    branchTreeOf: (ticketId) => {
      const treeRun = GitProcess.run(repositoryRoot, ['rev-parse', '--verify', '--quiet', `refs/heads/${ticketBranchOf(ticketId)}^{tree}`]);
      return GitProcess.succeeded(treeRun) ? treeRun.standardOutput.trim() : null;
    },
    branchCommitOf: (ticketId) => GitProcess.resolvedCommitOf(repositoryRoot, `refs/heads/${ticketBranchOf(ticketId)}`),
    forecastsOf:    (target, ticketIds) => {
      const tipSet = cache === null ? null : tipSetOf(repositoryRoot, target, ticketIds, ticketBranchOf);
      if (cache === null || tipSet === null) return forecastsOf(target, ticketIds);
      return cache.forecastsOf(target, tipSet, () => forecastsOf(target, ticketIds));
    },
  };
}

/**
 * Each track's branch with how far it and the main line stand apart, counted in the main checkout. Git is asked only for a board with
 * tracks and a known main line; a branch not made yet, or a count git cannot give, reads `null`.
 */
function trackBranchFactsOf(repositoryRoot: string, mainLine: string | null, board: Board): TrackBranchFactsByEpicKey {
  const branchNames = branchNamesOf(board.branchNamespace());
  return Object.fromEntries(board.trackEpics().map((epic) => {
    const branch    = branchNames.trackBranchOf(epic.frontmatter.key);
    const branchRef = `refs/heads/${branch}`;
    const counts    = mainLine === null ? null : {
      aheadOfMain: commitCountAheadOf(repositoryRoot, mainLine, branchRef),
      behindMain:  commitCountAheadOf(repositoryRoot, branchRef, mainLine),
    };
    return [epic.frontmatter.key, { branch, aheadOfMain: counts?.aheadOfMain ?? null, behindMain: counts?.behindMain ?? null }];
  }));
}

function usageOf(context: CommandContext, apiBilling: boolean): UsageFacts {
  const monitorFolder = context.platformPorts.dataFolders.monitorFolderOf(context.homeDirectory);
  return UsageLimits.usageFactsOf(UsageMarkerFile.read(monitorFolder), UsageWindowsFile.read(monitorFolder), apiBilling);
}

/** The state, and the Board and the log records it was read from, which the monitor snapshot reads beside it. */
export interface BoardStateRead {
  state:            BoardState;
  project:          string;
  readyTicketIds:   string[];
  board:            Board;
  logRecords:       readonly LogRecord[];
  /** What git tells of each track's branch, which the board document maps beside the Board's facts of the track. */
  trackBranchFacts: TrackBranchFactsByEpicKey;
}

/** The billing's key read as the commands read it inside Hephaestus, by the agent adapter's variable, so the hold served is the one a press meets. */
function billingKeyReadingInsideHephaestusOf(context: CommandContext): { billingKeyReadingOf?: BillingKeyReadingOf } {
  const { billingKeyReadingOf } = insideHephaestusControlContextOf(context.agentAdapter);
  return billingKeyReadingOf === undefined ? {} : { billingKeyReadingOf };
}

export function readBoardState(source: BoardStateSource): BoardStateRead {
  const { context, workspace, boardReads } = source;
  const boardContents = boardReads.requireBoard();
  const {
    progress, pipelineRecords, pipelineSetupReading, gateProfilesReading, storedLog, listing, epicListing, draftListing
  } = boardContents;
  const board = readingBoardOfContents(boardContents, boardReads.ticketRecordsAsLastWritten());
  board.holdDocumentTexts(boardReads.documentTextsAsLastWritten());
  const boardSettingsAreReadable = pipelineRecords.boardSettingsReading.verdict === 'readable' || pipelineRecords.boardSettingsReading.verdict === 'absent';
  const pipelineIsApplied = board.appliedPipelineVersion() !== null && boardSettingsAreReadable;
  const confinementInForce = { confinement: context.platformPorts.gateConfinement.availability().verdict, confinementSource: 'hephaestus' } as const;
  const liveFactsSource = {
    boardChildren: source.boardChildren, trackerDirectory: workspace.trackerDirectory, adapter: context.agentAdapter, board
  };
  const assembledState = BoardStateAssembly.boardStateOf({
    statusDocument: fullDocumentOf(progress, storedLog.records.map(LogUtil.wordedEntryOf), board, false, confinementInForce, pipelineIsApplied),
    board,
    progress,
    tickets:        listing.tickets,
    epics:          epicListing.epics,
    drafts:         draftListing.drafts,
    logRecords:     storedLog.records,
    generatedAt:    context.now(),
    liveFactsOf:    (job) => ({
      ...JobLiveFactsReader.liveFactsOf(liveFactsSource, job, {
        homeDirectory: context.homeDirectory,
        sessionId:     context.agentAdapter.sessionIdOf(progress.trackerId, job.id),
      }),
      silentSweeps: source.silentSweepsOf?.(job.id) ?? 0,
    }),
    notices:          source.notices(),
    hephaestus:       { ...source.hephaestus(), paused: board.hephaestusState() === 'paused' },
    usage:            usageOf(context, board.boardSettings()?.billing?.mode === 'api'),
    mergeForecasting: source.mainLine === undefined ? null : mergeForecastingIn(
      workspace.rootDirectory,
      source.mainLine,
      branchNamesOf(board.branchNamespace()),
      source.mergeForecastCache ?? null,
    ),
    agentTakesPictures: context.agentAdapter.capabilities.pictures,
    agent:              AgentFactsReading.agentFactsOf({
      board,
      adapter:       context.agentAdapter,
      platformPorts: context.platformPorts,
      homeDirectory: context.homeDirectory,
      monitorFolder: context.platformPorts.dataFolders.monitorFolderOf(context.homeDirectory),
      rootDirectory: workspace.rootDirectory,
      ...(source.agentProgramChecks === undefined ? {} : { checkOf: (programPath: string) => source.agentProgramChecks?.checkOf(programPath) ?? null }),
    }),
    pipelineSources: {
      pipelineRecords,
      pipelineFileText: boardReads.storedPipelineText(),
      pipelineSetupReading,
      gateProfilesReading,
      mainLine:         source.mainLine ?? null,
      mainLineTexts:    BoardStateAssembly.mainLineTextsOf(source.mainLineReads ?? new MainLineReads(workspace.rootDirectory), workspace.rootDirectory, source.mainLine ?? null),
      ...billingKeyReadingInsideHephaestusOf(context),
    },
  });
  return {
    state:            assembledState,
    project:          progress.project,
    readyTicketIds:   board.readyTicketEntries().map((ready) => ready.id),
    board,
    logRecords:       storedLog.records,
    trackBranchFacts: trackBranchFactsOf(workspace.rootDirectory, source.mainLine ?? null, board),
  };
}
