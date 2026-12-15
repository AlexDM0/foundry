/**
 * The real-system specs of each boundary. `bun run record <boundary>` runs them while somebody builds or changes that boundary;
 * `bun run verify` runs none of them. A `boundary` ending in `/` is a folder.
 */
export interface BoundarySpecs {
  readonly boundary: string;
  readonly specs:    readonly string[];
}

export const INTEGRATION_SPEC_SUFFIX = '.integration.spec.ts';

const BUILD_JOB_SPEC = 'cli/hephaestus/HephaestusBuildJob.integration.spec.ts';
const HEPHAESTUS_API_SPEC = 'cli/hephaestus/HephaestusApi.integration.spec.ts';
const HEPHAESTUS_COMMAND_SPEC = 'cli/hephaestus/StartCommand.integration.spec.ts';
const CHILD_SPAWN_OPTIONS_SPEC = 'cli/hephaestus/ChildSpawnOptions.integration.spec.ts';
const CRASH_MATRIX_SPEC = 'src/services/hephaestus/CrashMatrix.integration.spec.ts';
const DRIVE_PASS_SPEC = 'cli/hephaestus/HephaestusDrivePass.integration.spec.ts';
const PIPELINE_RECORD_SPEC = 'cli/hephaestus/HephaestusDrivePass.pipelineRecord.integration.spec.ts';
const TICKET_ARTIFACTS_SPEC = 'cli/hephaestus/HephaestusDrivePass.ticketArtifacts.integration.spec.ts';
const HOOKS_SPEC = 'cli/hephaestus/HephaestusDrivePass.hooks.integration.spec.ts';
const APPROVALS_SPEC = 'cli/hephaestus/HephaestusDrivePass.approvals.integration.spec.ts';
const INSTRUCTIONS_AND_GATES_SPEC = 'cli/hephaestus/HephaestusDrivePass.instructionsAndGates.integration.spec.ts';
const CLOSING_SPEC = 'cli/hephaestus/HephaestusDrivePass.closing.integration.spec.ts';
const BOARD_SETUP_SPECS = [
  'cli/hephaestus/HephaestusDrivePass.boardSetup.integration.spec.ts',
  'cli/hephaestus/HephaestusDrivePass.boardSetupResumed.integration.spec.ts',
];
const GUARD_EMPTY_SEARCH_PATH_SPEC = 'cli/hooks/BashDomainsHook.emptySearchPath.integration.spec.ts';
const SUITE_SPLIT_SPEC = 'src/testing/CheckRecordingStamps.integration.spec.ts';
const SHARED_CASE_DEADLINE_SPEC = 'src/testing/SharedCaseDeadlinePreload.integration.spec.ts';
const TEST_RUN_LEAK_CHECK_SPEC = 'src/testing/TestRunLeakCheck.integration.spec.ts';
const FAKE_AGENT_SPEC = 'src/testing/FakeAgentAdapter.integration.spec.ts';
const LOCAL_ENDPOINT_SPECS = [
  'src/lib/owner-only-files/OwnerOnlyFiles.answers.integration.spec.ts',
  'src/lib/local-endpoint/LocalEndpoint.answers.integration.spec.ts',
  'src/lib/local-endpoint/LocalEndpoint.contract.integration.spec.ts',
];

export const BOUNDARY_SPECS: readonly BoundarySpecs[] = [
  {
    boundary: 'src/lib/git/GitProcess.ts',
    specs:    [
      'src/lib/git/BranchDiffs.integration.spec.ts',
      'src/lib/git/BranchIntegration.integration.spec.ts',
      'src/lib/git/BranchMerge.integration.spec.ts',
      'src/lib/git/CodeApprovalGitReadings.integration.spec.ts',
      'src/lib/git/CommitAuthorship.integration.spec.ts',
      'src/lib/git/GitIgnore.integration.spec.ts',
      'src/lib/git/GitProcess.integration.spec.ts',
      'src/lib/git/GitWorktrees.integration.spec.ts',
      'src/lib/git/InitialCommit.integration.spec.ts',
      'src/lib/git/KeptCommitRefs.integration.spec.ts',
      'src/lib/git/LineEndingPolicy.integration.spec.ts',
      'src/lib/git/MergeTree.integration.spec.ts',
      'src/lib/git/RecordedGitAnswers.integration.spec.ts',
      'src/lib/git/RecordedGitScenarios.integration.spec.ts',
      'src/lib/git/RefSnapshot.integration.spec.ts',
      'src/lib/git/RepositoryRoot.integration.spec.ts',
      'src/lib/git/TrackedFileWalk.integration.spec.ts',
      'src/lib/git/TwoTrackerFixture.integration.spec.ts',
      'src/lib/git/Worktrees.integration.spec.ts',
    ],
  },
  {
    boundary: 'src/lib/process-identity/',
    specs:    [
      CHILD_SPAWN_OPTIONS_SPEC,
      CRASH_MATRIX_SPEC,
      'src/lib/process-identity/ProcessIdentity.integration.spec.ts',
      'src/lib/process-identity/ProcessSupervision.contract.integration.spec.ts',
      'src/services/hephaestus/GateRunSlots.integration.spec.ts',
      'src/services/hephaestus/Regrouping.integration.spec.ts',
      'src/services/store/LocalFilesBoardStore.integration.spec.ts',
      'src/services/tracker/GenerationLock.integration.spec.ts',
      'src/services/tracker/TrackerLock.integration.spec.ts',
    ],
  },
  {
    boundary: 'src/services/lifecycle/GateRun.ts',
    specs:    [
      CHILD_SPAWN_OPTIONS_SPEC,
      BUILD_JOB_SPEC,
      'src/services/lifecycle/GateLineRun.integration.spec.ts',
      'src/services/lifecycle/GateRun.integration.spec.ts',
      'src/services/lifecycle/ProposalTwiceRun.integration.spec.ts',
      'src/services/hephaestus/GateProfiling.integration.spec.ts',
      'src/services/hephaestus/GateRunSlots.integration.spec.ts',
      'src/testing/RecordedGateLines.gateRun.integration.spec.ts',
    ],
  },
  {
    boundary: 'src/lib/gate-confinement/',
    specs:    [
      BUILD_JOB_SPEC,
      'src/lib/gate-confinement/GateConfinement.contract.integration.spec.ts',
      'src/services/hephaestus/LineSandbox.integration.spec.ts',
      'src/services/hephaestus/WorkerProfiles.airlock.integration.spec.ts',
      'src/testing/RecordedGateLines.confinement.integration.spec.ts',
    ],
  },
  { boundary: 'src/lib/local-endpoint/LocalEndpointFor.ts', specs: LOCAL_ENDPOINT_SPECS },
  { boundary: 'src/lib/local-endpoint/PosixSocketEndpoint.ts', specs: LOCAL_ENDPOINT_SPECS },
  { boundary: 'src/lib/local-endpoint/UnsupportedLocalEndpoint.ts', specs: LOCAL_ENDPOINT_SPECS },
  { boundary: 'src/lib/local-endpoint/WindowsPipeEndpoint.ts', specs: LOCAL_ENDPOINT_SPECS },
  { boundary: 'talos/SynchronousCallsThread.ts', specs: ['talos/SynchronousCallsThread.integration.spec.ts'] },
  {
    boundary: 'talos/Talos.ts',
    specs:    [
      CHILD_SPAWN_OPTIONS_SPEC,
      DRIVE_PASS_SPEC,
      PIPELINE_RECORD_SPEC,
      TICKET_ARTIFACTS_SPEC,
      HOOKS_SPEC,
      APPROVALS_SPEC,
      INSTRUCTIONS_AND_GATES_SPEC,
      ...BOARD_SETUP_SPECS,
      CLOSING_SPEC,
      'talos/SynchronousCallsThread.integration.spec.ts',
      'talos/Talos.agents.integration.spec.ts',
      'talos/Talos.cleanQuit.integration.spec.ts',
      'talos/Talos.handshake.integration.spec.ts',
      'talos/Talos.lease.integration.spec.ts',
      'talos/Talos.lines.integration.spec.ts',
      'talos/Talos.stages.integration.spec.ts',
    ],
  },
  { boundary: 'src/lib/owner-only-files/', specs: LOCAL_ENDPOINT_SPECS },
  { boundary: 'src/services/hephaestus/TalosStart.ts', specs: [CHILD_SPAWN_OPTIONS_SPEC, 'src/services/hephaestus/TalosStart.integration.spec.ts'] },
  { boundary: 'src/services/hephaestus/LeaseRenewal.ts', specs: ['src/services/hephaestus/LeaseRenewal.integration.spec.ts'] },
  { boundary: 'src/services/hephaestus/InstallChangeWatch.ts', specs: [CHILD_SPAWN_OPTIONS_SPEC, 'src/testing/RecordedCommand.versionCheck.integration.spec.ts'] },
  { boundary: 'src/services/hephaestus/GpgDirectories.ts', specs: ['src/services/hephaestus/GpgDirectories.integration.spec.ts'] },
  { boundary: 'src/services/hephaestus/HephaestusServer.ts', specs: [HEPHAESTUS_API_SPEC, 'src/services/hephaestus/HephaestusServer.integration.spec.ts'] },
  { boundary: 'cli/hephaestus/routes/', specs: [HEPHAESTUS_API_SPEC] },
  { boundary: '.platform-probes/', specs: ['architecture/PlatformProbes.integration.spec.ts'] },
  { boundary: 'cli/ApplyCommandOfVerb.ts', specs: ['cli/RegisterWrittenTracker.integration.spec.ts'] },
  { boundary: 'cli/hephaestus/HephaestusForeground.ts', specs: [CHILD_SPAWN_OPTIONS_SPEC, HEPHAESTUS_API_SPEC, HEPHAESTUS_COMMAND_SPEC] },
  { boundary: 'cli/HephaestusRemote.ts', specs: [CHILD_SPAWN_OPTIONS_SPEC, HEPHAESTUS_COMMAND_SPEC] },
  { boundary: 'forge.ts', specs: ['cli/BinarySmoke.integration.spec.ts'] },
  {
    boundary: 'cli/testing/CliProcess.ts',
    specs:    [
      HEPHAESTUS_API_SPEC,
      HEPHAESTUS_COMMAND_SPEC,
      'cli/BinarySmoke.integration.spec.ts',
      'cli/GitVersionFloor.integration.spec.ts',
      'cli/HoldJournalCrash.integration.spec.ts',
      'cli/InitRootOverride.integration.spec.ts',
      'cli/Main.integration.spec.ts',
      'cli/MonitorRegistryIsolation.integration.spec.ts',
      'cli/ProductNameIsolation.integration.spec.ts',
      'cli/RegisterWrittenTracker.integration.spec.ts',
      'cli/testing/CliProcess.integration.spec.ts',
      GUARD_EMPTY_SEARCH_PATH_SPEC,
    ],
  },
  { boundary: 'src/services/hephaestus/GuardCommand.ts', specs: [GUARD_EMPTY_SEARCH_PATH_SPEC] },
  { boundary: 'src/lib/claude-code/ClaudeCodeAdapter.ts', specs: [GUARD_EMPTY_SEARCH_PATH_SPEC] },
  { boundary: 'cli/CommandTable.ts', specs: ['cli/Main.integration.spec.ts'] },
  { boundary: 'eslint.config.js', specs: ['architecture/LintRules.integration.spec.ts'] },
  { boundary: 'setup.sh', specs: ['cli/SetupScript.integration.spec.ts'] },
  { boundary: 'setup.ts', specs: ['cli/SetupScript.integration.spec.ts', 'cli/Launcher.integration.spec.ts'] },
  { boundary: 'cli/setup/', specs: ['cli/SetupScript.integration.spec.ts', 'cli/Launcher.integration.spec.ts', 'cli/setup/Setup.commands.integration.spec.ts'] },
  { boundary: 'launcher.ts', specs: ['cli/Launcher.integration.spec.ts'] },
  { boundary: 'src/shared/ToolRuntimeUtil.ts', specs: ['cli/Launcher.integration.spec.ts', 'src/services/hephaestus/TalosStart.integration.spec.ts'] },
  {
    boundary: 'src/lib/executable-resolver/',
    specs:    ['src/lib/executable-resolver/ExecutableResolver.planted.integration.spec.ts', 'src/testing/RecordedGateLines.executableLookup.integration.spec.ts'],
  },
  { boundary: 'src/lib/program-check/', specs: ['src/lib/program-check/ProgramCheck.integration.spec.ts'] },
  { boundary: 'src/lib/shell-line/', specs: ['src/lib/shell-line/ShellLine.contract.integration.spec.ts', 'src/testing/RecordedGateLines.shellLine.integration.spec.ts'] },
  { boundary: 'src/lib/quiet-watch/QuietWatch.ts', specs: ['src/lib/quiet-watch/QuietWatch.integration.spec.ts'] },
  {
    boundary: 'src/shared/Environment.ts',
    specs:    ['src/shared/Environment.integration.spec.ts', 'src/shared/VersionsAnswerOverride.integration.spec.ts', 'src/services/tracker/Workspace.integration.spec.ts']
  },
  { boundary: 'src/testing/FakeAgentAdapter.ts', specs: [FAKE_AGENT_SPEC] },
  { boundary: 'src/testing/fake-agent/', specs: [FAKE_AGENT_SPEC] },
  { boundary: 'package.json', specs: [SUITE_SPLIT_SPEC] },
  { boundary: 'bunfig.toml', specs: [SHARED_CASE_DEADLINE_SPEC, SUITE_SPLIT_SPEC] },
  { boundary: 'src/testing/SharedCaseDeadlinePreload.ts', specs: [SHARED_CASE_DEADLINE_SPEC] },
  { boundary: 'src/testing/BoundarySpecs.ts', specs: [SUITE_SPLIT_SPEC] },
  { boundary: 'src/testing/BoundaryRecordings.ts', specs: [SUITE_SPLIT_SPEC] },
  { boundary: 'src/testing/CheckRecordingStamps.ts', specs: [SUITE_SPLIT_SPEC] },
  { boundary: 'src/testing/InstalledSystemVersion.ts', specs: [SUITE_SPLIT_SPEC] },
  { boundary: 'src/testing/RecordBoundary.ts', specs: [SUITE_SPLIT_SPEC] },
  { boundary: 'src/testing/RecordedAnswers.ts', specs: [SUITE_SPLIT_SPEC] },
  { boundary: 'src/testing/RecordingStamps.ts', specs: [SUITE_SPLIT_SPEC] },
  { boundary: 'src/testing/ToolGuard.ts', specs: ['src/testing/ToolGuard.integration.spec.ts'] },
  { boundary: 'src/testing/TrackerIsolation.ts', specs: ['src/testing/TrackerIsolation.integration.spec.ts'] },
  { boundary: 'src/testing/TestRunLeakCheck.ts', specs: [TEST_RUN_LEAK_CHECK_SPEC] },
  { boundary: 'src/testing/TestRunReport.ts', specs: [TEST_RUN_LEAK_CHECK_SPEC, 'src/testing/ToolGuard.integration.spec.ts'] },
  { boundary: 'src/testing/ProcessesInFolder.ts', specs: [TEST_RUN_LEAK_CHECK_SPEC, 'src/testing/ProcessesInFolder.integration.spec.ts'] },
];

export function boundaryIsTouched(boundary: string, changedPath: string): boolean {
  return boundary.endsWith('/') ? changedPath.startsWith(boundary) : changedPath === boundary;
}

/** `Module.ts` and any `Module.<aspect>.integration.spec.ts` beside it, so the spec of a module runs with a change to that module. */
function specIsOfChangedModule(integrationSpecPath: string, changedPath: string): boolean {
  if (!changedPath.endsWith('.ts') || changedPath.endsWith('.spec.ts')) return false;
  return integrationSpecPath.startsWith(changedPath.slice(0, -'ts'.length));
}

/** The real-system specs that prove the changed paths, sorted: those their boundaries list, each changed one, and those of each changed module. */
export function integrationSpecsTouchedBy(changedPaths: readonly string[], integrationSpecPaths: readonly string[]): string[] {
  const listed = BOUNDARY_SPECS
    .filter(({ boundary }) => changedPaths.some((changedPath) => boundaryIsTouched(boundary, changedPath)))
    .flatMap(({ specs }) => specs);
  const besideTheChange = integrationSpecPaths
    .filter((specPath) => changedPaths.some((changedPath) => changedPath === specPath || specIsOfChangedModule(specPath, changedPath)));
  const existing = new Set(integrationSpecPaths);
  return [...new Set([...listed, ...besideTheChange])].filter((specPath) => existing.has(specPath)).sort();
}
