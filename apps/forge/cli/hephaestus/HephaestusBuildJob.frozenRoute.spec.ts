/**
 * A board with the plan off and no hook asks git, moves its ticket and logs as `FrozenOneTicketRoute.json` holds, in thirteen variants of
 * the route "one ticket"; a point starts when the ticket's status changes, and `leftOut` names what is not held. Taken once from the run's
 * base by running with `base` empty and copying the printed points in (the table's `retake`); never retaken after: amend instead.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join }                     from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { LOG_RECORD_SCHEMA, type LogFieldShape } from '../../src/domain/tracker-model/constants/LogRecordSchema.ts';
import type { DrivePass }                        from '../../src/services/hephaestus/DrivePass.ts';
import { ticketStateFilePathOf }                 from '../../src/services/tracker/TicketStore.ts';
import { requireWorkspace }                      from '../../src/services/tracker/Workspace.ts';
import {
  appliedFrozenRouteOf,
  type FrozenRoutePoint,
  type FrozenRouteRecord,
  type FrozenRouteTableFile,
  frozenRouteFailuresOf,
  gitCallTextOf,
  type ObservedRouteRecord
} from '../../src/testing/FrozenRouteTable.ts';
import { type GitCallLog, startGitCallLog }                      from '../../src/testing/GitCallLog.ts';
import { nativePlatformPorts }                                   from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                        from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                                from '../../src/testing/RecordedTalosStages.ts';
import { runScratchRoot }                                        from '../../src/testing/ScratchWorkspace.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }     from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive, type LoggedEntry, RED_TESTS_LINE } from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                       from '../testing/ReadyTicketFiling.ts';
import { storedLogTextOf }                                       from '../testing/StoredLogText.ts';
import { storedProgressOf }                                      from '../testing/StoredProgress.ts';

const FROZEN_ROUTE_TABLE_NAME = 'FrozenOneTicketRoute.json';
const FROZEN_ROUTE_TABLE_PATH = join(import.meta.dir, FROZEN_ROUTE_TABLE_NAME);
const TICKET_ID = '001';
const CHECKS_GATE = ['gate', 'add', 'checks', '--', 'true'];

/** The field shapes whose values are a closed set of names, which the table holds; free text, ids, counts and stamps it does not. */
const CLOSED_FIELD_SHAPES: ReadonlySet<LogFieldShape> = new Set<LogFieldShape>([
  'priority',
  'hephaestus-state',
  'dispatcher-state',
  'review-verdict',
  'job-kind',
  'job-role',
  'job-outcome',
  'interruption-cause',
  'hephaestus-stop-reason',
  'start-kind',
  'start-origin',
  'job-stop-mode',
  'decision-kind',
  'incident-kind',
  'incident-move',
  'incident-default-cause',
  'gate-outcome',
  'gate-phase',
  'landing-kind',
  'flag',
  'optional-flag',
  'pipeline-step-kind',
  'lost-line-kind',
  'optional-gate-phase',
  'pipeline-step-ending',
  'track-kind',
  'optional-track-kind',
  'track-merge-kind',
  'hook-point',
  'hook-point-entry',
  'hook-point-leaving',
  'code-review-start',
  'bring-up-abandon-cause',
  'code-asked-again-cause',
]);

/** The `text` fields whose values have a closed meaning, by `<kind>.<field>`. */
const CLOSED_TEXT_FIELDS: ReadonlySet<string> = new Set([
  'job-ended.cause',
  'job-launched.target',
  'merge-acceptance-set.state',
  'merge-landed.target',
  'merge-queued.target',
  'merge-started.target',
  'merge-updated.outcome',
  'merge-updated.target',
  'pipeline-approval-set.approval',
  'pipeline-approval-set.state',
  'ticket-filed.status',
  'ticket-held.reason',
]);

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({ recordedGit, world, assistant: 'off' });
const { buildCase, run } = drive;

beforeEach(async () => {
  await drive.reset();
  await run(['unpause']);
});

afterEach(() => {
  drive.removeCaseFolders();
});

/** The ticket's status as its state in the board store holds it. */
function ticketStatus(): string | null {
  const statePath = ticketStateFilePathOf(requireWorkspace(buildCase.repositoryDirectory), TICKET_ID);
  if (!existsSync(statePath)) return null;
  const stored = JSON.parse(readFileSync(statePath, 'utf8')) as { status?: unknown };
  return typeof stored.status === 'string' ? stored.status : null;
}

function closedValuesOf(entry: LoggedEntry): Record<string, unknown> {
  const shapes: Readonly<Record<string, LogFieldShape>> = Object.hasOwn(LOG_RECORD_SCHEMA, entry.kind)
    ? LOG_RECORD_SCHEMA[entry.kind as keyof typeof LOG_RECORD_SCHEMA].fields : {};
  const closed = Object.entries(entry.fields).filter(([name]) => {
    const shape = Object.hasOwn(shapes, name) ? shapes[name] : undefined;
    return (shape !== undefined && CLOSED_FIELD_SHAPES.has(shape)) || CLOSED_TEXT_FIELDS.has(`${entry.kind}.${name}`);
  });
  return Object.fromEntries(closed);
}

function frozenRecordOf(entry: LoggedEntry): FrozenRouteRecord {
  return { kind: entry.kind, fieldNames: Object.keys(entry.fields), closedValues: closedValuesOf(entry) };
}

function observedRecordOf(entry: LoggedEntry): ObservedRouteRecord {
  return { kind: entry.kind, fields: entry.fields };
}

interface ObservedPoint {
  status:   string;
  gitCalls: Set<string>;
  entries:  LoggedEntry[];
}

/** Observes the ticket's status, the git calls and the records since the last observation; what happened since belongs to the point now. */
function createRouteCapture(gitCallLog: GitCallLog) {
  const points: ObservedPoint[] = [];
  const reviewVerdicts: unknown[] = [];
  let loggedLineCount = storedLogTextOf(buildCase.repositoryDirectory).split('\n').filter((line) => line !== '').length;
  let lastObservationChangedNothing = false;
  // What happens while the ticket's status cannot be read belongs to the next point whose status can.
  let callsWithoutStatus: string[] = [];
  let entriesWithoutStatus: LoggedEntry[] = [];

  function observe(): void {
    const status = ticketStatus();
    const takenCalls = gitCallLog.takeDistinctCallsSinceLastTake().map(gitCallTextOf);
    const loggedLines = storedLogTextOf(buildCase.repositoryDirectory).split('\n').filter((line) => line !== '');
    const takenEntries = loggedLines.slice(loggedLineCount).map((line) => JSON.parse(line) as LoggedEntry);
    loggedLineCount = loggedLines.length;
    for (const entry of takenEntries.filter((logged) => logged.kind === 'review-recorded')) reviewVerdicts.push(entry.fields['verdict']);
    const calls = [...callsWithoutStatus, ...takenCalls];
    const entries = [...entriesWithoutStatus, ...takenEntries];
    if (status === null) {
      callsWithoutStatus = calls;
      entriesWithoutStatus = entries;
      return;
    }
    callsWithoutStatus = [];
    entriesWithoutStatus = [];
    const current = points.at(-1);
    const startsAPoint = current === undefined || current.status !== status;
    const point = startsAPoint ? { status, gitCalls: new Set<string>(), entries: [] } : current;
    if (startsAPoint) points.push(point);
    const addedCalls = calls.filter((call) => !point.gitCalls.has(call));
    for (const call of addedCalls) point.gitCalls.add(call);
    point.entries.push(...entries);
    lastObservationChangedNothing = !startsAPoint && addedCalls.length === 0 && entries.length === 0;
  }

  async function observedRun(commandLineArguments: readonly string[]) {
    const context = await run(commandLineArguments);
    observe();
    return context;
  }

  /** Passes until `holds` and then one more pass that changes nothing, or until `stopsAt`, observing after each. */
  async function passUntilSettled(drivePass: DrivePass, holds: () => boolean, what: string, stopsAt: () => boolean = () => false): Promise<void> {
    lastObservationChangedNothing = false;
    await drive.passUntil(drivePass, () => stopsAt() || (holds() && lastObservationChangedNothing), what, observe);
  }

  function observedPoints() {
    return points.map(({ status, gitCalls, entries }) => ({ status, gitCalls: [...gitCalls].sort((a, b) => a.localeCompare(b)), records: entries.map(observedRecordOf) }));
  }

  /** The observed points as the table holds them, for a retake. */
  function observedPointsAsFrozen(): FrozenRoutePoint[] {
    return points.map(({ status, gitCalls, entries }) => ({ status, gitCalls: [...gitCalls].sort((a, b) => a.localeCompare(b)), records: entries.map(frozenRecordOf) }));
  }

  return {
    observe, observedRun, passUntilSettled, observedPoints, observedPointsAsFrozen, reviewVerdicts
  };
}

type RouteCapture = ReturnType<typeof createRouteCapture>;

interface RouteVariant {
  /** How the board is configured before `ticket add`, outside the capture. */
  readonly setUp: () => Promise<void>;
  readonly drive: (capture: RouteCapture) => Promise<void>;
}

function jobIdsOfTheTicket(): string[] {
  return drive.loggedEntries('job-launched')
    .filter((entry) => (entry.fields['ticketIds'] as readonly string[] | undefined)?.includes(TICKET_ID) === true)
    .map((entry) => String(entry.jobId));
}

function ticketLanded(): boolean {
  const jobIds = jobIdsOfTheTicket();
  return drive.loggedEntries('job-ended').some((entry) => entry.fields['outcome'] === 'landed' && jobIds.includes(String(entry.jobId)));
}

function launchesOfTheTicket(kind: string): number {
  return drive.loggedEntries('job-launched')
    .filter((entry) => entry.fields['kind'] === kind && (entry.fields['ticketIds'] as readonly string[] | undefined)?.includes(TICKET_ID) === true).length;
}

/** With merge approval on: queued with a current green, no job on it, and not accepted yet. */
function ticketWaitsForUsersMerge(): boolean {
  const progress = storedProgressOf(buildCase.repositoryDirectory);
  const row = progress.tasks.find((task) => task.ticket === TICKET_ID);
  const jobOnTheTicket = (progress.jobs ?? []).some((job) => job.ticketIds.includes(TICKET_ID));
  return row?.mergeQueued === true && row.greenTree !== undefined && row.mergeAccepted !== true && !jobOnTheTicket;
}

async function fileTheTicket(capture: RouteCapture): Promise<void> {
  await fileReadyTicket(capture.observedRun, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
}

async function landTheTicket(capture: RouteCapture): Promise<DrivePass> {
  await fileTheTicket(capture);
  const drivePass = await drive.drivePassPlaying(drive.buildingSession());
  await capture.passUntilSettled(drivePass, ticketLanded, 'the landing');
  return drivePass;
}

async function landTheTicketAcceptingItsMerge(capture: RouteCapture): Promise<void> {
  await fileTheTicket(capture);
  const drivePass = await drive.drivePassPlaying(drive.buildingSession());
  await capture.passUntilSettled(drivePass, ticketWaitsForUsersMerge, 'the wait for User\'s merge');
  await capture.observedRun(['merge', 'accept', TICKET_ID]);
  await capture.passUntilSettled(drivePass, ticketLanded, 'the landing');
}

async function setUpReview(): Promise<void> {
  await run(CHECKS_GATE);
  await drive.setReviewPhase('Security pass', { model: 'sonnet', effort: 'high' });
  buildCase.sessionStepsOfReportTitle = { 'reviewer report': drive.reviewerHoldingEveryClaim() };
}

async function setUpMergeApproval(): Promise<void> {
  await run(CHECKS_GATE);
  await run(['gate', 'approval', 'merge', 'on']);
}

async function updateTheWaitingTicketOnto(capture: RouteCapture, movedMainStage: 'main moved' | 'branch conflicting with main'): Promise<DrivePass> {
  await fileTheTicket(capture);
  const drivePass = await drive.drivePassPlaying(drive.buildingSession());
  await capture.passUntilSettled(drivePass, ticketWaitsForUsersMerge, 'the wait for User\'s merge');
  recordedGit.enterFlowStage(movedMainStage, buildCase.repositoryDirectory);
  await capture.observedRun(['merge', 'update', TICKET_ID]);
  return drivePass;
}

const ROUTE_VARIANTS: Readonly<Record<string, RouteVariant>> = {
  'one ticket': {
    setUp: async () => {
      await run(CHECKS_GATE);
    },
    drive: async (capture) => {
      await landTheTicket(capture);
    },
  },
  'one ticket, review': {
    setUp: setUpReview,
    drive: async (capture) => {
      await landTheTicket(capture);
    },
  },
  'one ticket, merge approval': {
    setUp: setUpMergeApproval,
    drive: landTheTicketAcceptingItsMerge,
  },
  'one ticket, review and merge approval': {
    setUp: async () => {
      await setUpReview();
      await run(['gate', 'approval', 'merge', 'on']);
    },
    drive: landTheTicketAcceptingItsMerge,
  },
  'no gate': {
    setUp: async () => {
      await run(['gate', 'none']);
    },
    drive: async (capture) => {
      await landTheTicket(capture);
    },
  },
  'a red build gate': {
    setUp: async () => {
      await run(['gate', 'add', 'tests', '--', RED_TESTS_LINE]);
    },
    drive: async (capture) => {
      await fileTheTicket(capture);
      const drivePass = await drive.drivePassPlaying(drive.buildingSession());
      const builderRelaunched = (): boolean => launchesOfTheTicket('build') > 1;
      await capture.passUntilSettled(drivePass, () => drive.buildJobEnding() !== undefined, 'the returned work\'s launch or a settled pass', builderRelaunched);
    },
  },
  'a conflict with the moved main line': {
    setUp: async () => {
      await run(CHECKS_GATE);
      // The resolved merge is gated before it lands; its spawn options are a pure answer, so the native one stands in for the recorded table.
      const { spawnOptionsFor } = nativePlatformPorts().processSupervision;
      buildCase.ports = { ...buildCase.ports, processSupervision: { ...buildCase.ports.processSupervision, spawnOptionsFor } };
    },
    drive: async (capture) => {
      buildCase.afterEachHoldPhase = (board) => {
        if (!board.logRecordsSoFar().some((record) => record.kind === 'merge-queued')) return;
        buildCase.afterEachHoldPhase = () => undefined;
        recordedGit.enterFlowStage('branch conflicting with main', buildCase.repositoryDirectory);
      };
      buildCase.sessionStepsOfReportTitle = { 'airlock agent report': drive.airlockAgentResolvingTheConflict() };
      await landTheTicket(capture);
    },
  },
  'ticket reopen': {
    setUp: async () => {
      await run(CHECKS_GATE);
    },
    drive: async (capture) => {
      const drivePass = await landTheTicket(capture);
      await capture.observedRun(['ticket', 'reopen', TICKET_ID]);
      await capture.passUntilSettled(drivePass, () => true, 'the reopened ticket\'s build launch, or a settled pass', () => launchesOfTheTicket('build') > 1);
    },
  },
  'ticket unready': {
    setUp: async () => {
      await run(CHECKS_GATE);
    },
    drive: async (capture) => {
      await fileTheTicket(capture);
      await capture.observedRun(['ticket', 'unready', TICKET_ID]);
      const drivePass = await drive.drivePassPlaying(drive.buildingSession());
      await capture.passUntilSettled(drivePass, () => true, 'a pass after the unready');
    },
  },
  'ticket abandon': {
    setUp: async () => {
      await run(CHECKS_GATE);
    },
    drive: async (capture) => {
      await fileTheTicket(capture);
      await capture.observedRun(['ticket', 'abandon', TICKET_ID, '--reason', 'Example Agency dropped the example']);
      const drivePass = await drive.drivePassPlaying(drive.buildingSession());
      await capture.passUntilSettled(drivePass, () => true, 'a pass after the abandon');
    },
  },
  'a pause': {
    setUp: async () => {
      await run(CHECKS_GATE);
    },
    drive: async (capture) => {
      await fileTheTicket(capture);
      const drivePass = await drive.drivePassPlaying(drive.buildingSession());
      await capture.passUntilSettled(drivePass, () => false, 'the build launch', () => launchesOfTheTicket('build') > 0);
      await capture.observedRun(['pause']);
      await capture.passUntilSettled(drivePass, () => true, 'a pass while paused');
      await capture.observedRun(['unpause']);
      await capture.passUntilSettled(drivePass, ticketLanded, 'the landing');
    },
  },
  'merge update': {
    setUp: setUpMergeApproval,
    drive: async (capture) => {
      const drivePass = await updateTheWaitingTicketOnto(capture, 'main moved');
      await capture.passUntilSettled(drivePass, ticketWaitsForUsersMerge, 'the wait for User\'s merge after the update');
      await capture.observedRun(['merge', 'accept', TICKET_ID]);
      await capture.passUntilSettled(drivePass, ticketLanded, 'the landing');
    },
  },
  'merge update, conflicted': {
    setUp: setUpMergeApproval,
    drive: async (capture) => {
      const drivePass = await updateTheWaitingTicketOnto(capture, 'branch conflicting with main');
      const agentLaunchesBefore = launchesOfTheTicket('build') + launchesOfTheTicket('review');
      const agentTookItBack = (): boolean => launchesOfTheTicket('build') + launchesOfTheTicket('review') > agentLaunchesBefore;
      await capture.passUntilSettled(drivePass, () => true, 'the agent taking the ticket back, or a settled pass', agentTookItBack);
    },
  },
};

const ROUTE_VARIANT_NAMES = Object.keys(ROUTE_VARIANTS);

function frozenRouteTable(): FrozenRouteTableFile {
  return JSON.parse(readFileSync(FROZEN_ROUTE_TABLE_PATH, 'utf8')) as FrozenRouteTableFile;
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the frozen route of one ticket', () => {
  test('the base is the one taken, and every amendment still applies to it', () => {
    const applied = appliedFrozenRouteOf(frozenRouteTable(), FROZEN_ROUTE_TABLE_NAME);
    expect(applied.failures).toEqual([]);
    expect(Object.keys(applied.variants).sort()).toEqual([...ROUTE_VARIANT_NAMES].sort());
  });

  test.each(ROUTE_VARIANT_NAMES)('%s asks git, moves the ticket and logs as the frozen table holds', async (variantName) => {
    const variant = ROUTE_VARIANTS[variantName];
    if (variant === undefined) throw new Error(`no variant ${variantName}`);
    await variant.setUp();
    const gitCallLog = startGitCallLog({ [buildCase.repositoryDirectory]: '<repository>', [buildCase.monitorFolder]: '<monitor>', [runScratchRoot()]: '<scratch root>' });
    const capture = createRouteCapture(gitCallLog);
    try {
      await variant.drive(capture);
    } finally {
      gitCallLog.stop();
    }

    const notReleased = capture.reviewVerdicts.filter((verdict) => verdict !== 'released');
    const verdictFailures = notReleased.map((verdict) => `${variantName}: the review recorded "${String(verdict)}", not "released": the table leaves out the move a `
      + 'review that does not hold makes, so no variant may reach it');
    const observedPoints = capture.observedPoints();
    const { variants } = appliedFrozenRouteOf(frozenRouteTable(), FROZEN_ROUTE_TABLE_NAME);
    const frozenPoints = Object.hasOwn(variants, variantName) ? variants[variantName] ?? [] : [];
    const failures = [...verdictFailures, ...frozenRouteFailuresOf(variantName, frozenPoints, observedPoints)];
    const retakeHelp = `\nObserved points of ${variantName}:\n${JSON.stringify({ [variantName]: capture.observedPointsAsFrozen() }, null, 2)}`;
    expect(failures.join('\n') + (failures.length === 0 ? '' : retakeHelp)).toBe('');
  });
});
