/**
 * Tickets that reach Approve the code in a pass, or that the Airlock asks again after it, stand on a branch the pass did not read, so the
 * DrivePass runs the next pass itself, as nothing a later wake reads changed; each review starts, a third's too, and a board whose tickets
 * are all read settles. The order User approves them in is their merge order. Git answers are composed from the recorded shapes.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { TicketStateFile }                                          from '../../adapters/ticket-states/TicketStateFile.ts';
import type { Ticket }                                              from '../../domain/tracker-model/@types/Ticket.ts';
import type { Board }                                               from '../../domain/tracker-model/Board.ts';
import { scriptHookOf }                                             from '../../domain/tracker-model/testing/HookRunWorld.ts';
import { FIXTURE_LIMITS, FIXTURE_OBSERVATIONS }                     from '../../domain/tracker-model/testing/LifecycleFixtures.ts';
import { MergeQueueUtil }                                           from '../../domain/tracker-model/utils/MergeQueueUtil.ts';
import { ArtifactVersionUtil }                                      from '../../shared/utils/ArtifactVersionUtil.ts';
import { ticketFixture }                                            from '../../testing/BoardFixtures.ts';
import { createScratchDrivePass }                                   from '../../testing/DrivePassHarness.ts';
import { fakeAgentAdapter }                                         from '../../testing/FakeAgentAdapter.ts';
import { fakeGateConfinement }                                      from '../../testing/FakeGateConfinement.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                                  from '../../testing/LockTakers.ts';
import { nativePlatformPorts }                                      from '../../testing/NativePlatformPorts.ts';
import { definitionWithGates, exampleGateOf, switchedDefinitionOf } from '../../testing/PipelineRecordsOfDefinition.ts';
import {
  commitResolved,
  createPlantedRepository,
  emptyRangeCounted,
  plantedCommitOf,
  plantedTreeOf
} from '../../testing/RecordedAirlockGit.ts';
import {
  GIT_CALL_SHAPES,
  RECORDED_PLACEHOLDERS,
  type RecordedGitStage,
  useRecordedGit
} from '../../testing/RecordedGit.ts';
import { type RecordedTalosStages, useRecordedTalosStages }  from '../../testing/RecordedTalosStages.ts';
import { createScratchDirectory, removeScratchDirectory }    from '../../testing/ScratchWorkspace.ts';
import { writeAppliedPipeline, writeStoredFile }             from '../../testing/StoredPipelineRecords.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../testing/ToolGuard.ts';
import { writeEmptyTicketRecord, writeReadableTracker }      from '../../testing/TrackerFileFixtures.ts';
import { waitUntil }                                         from '../../testing/WaitUntil.ts';
import { localStoreLayoutOf }                                from '../tracker/LocalStoreLayout.ts';
import { writeTracker }                                      from '../tracker/TrackerPipeline.ts';
import { workspacePathsFor, type Workspace }                 from '../tracker/Workspace.ts';
import type { DrivePass }                                    from './DrivePass.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());

const MAIN_LINE = 'main';
const STAMP = '2026-12-11T10:00:00+01:00';
const MAIN_TIP = plantedCommitOf('main');
const { BRANCH, PATH } = RECORDED_PLACEHOLDERS;
const HOOK_ID = 'hook-1';
const TICKET_IDS = ['001', '002', '003'] as const;

const DEFINITION = switchedDefinitionOf({ reviewPhaseIsOn: false, codeApprover: 'you-approve-the-code' }, definitionWithGates(
  [exampleGateOf('gate-1', 'unit', 'echo Example unit passed')], { build: ['gate-1'], merge: ['gate-1'] },
  (definition) => {
    definition.hookPoints['after-the-build'] = [scriptHookOf(HOOK_ID, { whenItSaysNo: { kind: 'halts-for-you' } })];
  },
));

let ports: RecordedTalosStages['ports'];
let repository = '';
let workspace: Workspace;
let monitorFolder = '';
let drivePass: DrivePass | null = null;

function branchOf(ticketId: string): string {
  return `ticket-${ticketId}`;
}

/** What each pass asks git; a ticket's branch is at its planted commit unless the call names where it moved. */
function passReads(movedBranchCommitByTicketId: ReadonlyMap<string, string> = new Map()): RecordedGitStage {
  const branchCommitOf = (ticketId: string): string => movedBranchCommitByTicketId.get(ticketId) ?? plantedCommitOf(branchOf(ticketId));
  return [
    commitResolved(MAIN_LINE, MAIN_TIP),
    { gitArguments: ['show', `${MAIN_LINE}:CLAUDE.md`], answeredAs: GIT_CALL_SHAPES.FILE_NOT_ON_BRANCH, filledIn: { [BRANCH]: MAIN_LINE, [PATH]: 'CLAUDE.md' } },
    { gitArguments: ['config', '--bool', 'commit.gpgsign'], answeredAs: GIT_CALL_SHAPES.COMMIT_SIGNING_OFF },
    { gitArguments: ['update-ref', '--stdin'], answeredAs: GIT_CALL_SHAPES.KEPT_REFS_MADE },
    ...TICKET_IDS.flatMap((ticketId) => [
      commitResolved(`refs/heads/${branchOf(ticketId)}`, branchCommitOf(ticketId)),
      emptyRangeCounted(branchCommitOf(ticketId), `refs/heads/${MAIN_LINE}`),
    ]),
  ];
}

function startedDrivePass(): DrivePass {
  return createScratchDrivePass({
    platformPorts:   { ...ports, gateConfinement: fakeGateConfinement('unconfined-by-design') },
    processStarts:   world.processStarts,
    workspace,
    now:             () => new Date(Date.parse(STAMP)),
    formatStamp:     () => STAMP,
    talosConnection: () => world.connectionFor(workspace.trackerDirectory),
    agentAdapter:    fakeAgentAdapter([]),
    monitorFolder,
    mainLine:        MAIN_LINE,
    log:             () => undefined,
  });
}

function builtTicketOf(ticketId: string): Ticket {
  return ticketFixture({
    id: ticketId, title: `Example ticket ${ticketId}`, status: 'in-progress', branch: branchOf(ticketId), pipelineVersion: 1, started: STAMP,
  });
}

/** The code the ticket's build left: its branch's planted commit and tree, landing on the main line. */
function handedOverOf(ticketId: string): { commit: string; tree: string; target: string } {
  return { commit: plantedCommitOf(branchOf(ticketId)), tree: plantedTreeOf(branchOf(ticketId)), target: MAIN_LINE };
}

/** The ticket's build ended and its smoke test said no: it waits at the hook point after the build for User's accept. */
function haltAtTheSmokeTest(board: Board, ticketId: string, at: string): void {
  board.enterHookPoint(ticketId, { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverOf(ticketId) }, at);
  board.followPlaybook({ ...FIXTURE_LIMITS, now: at }, FIXTURE_OBSERVATIONS, () => ({ questions: [], context: '' }));
  const run = board.jobs().find((job) => job.hookId === HOOK_ID && job.ticketIds.includes(ticketId));
  if (run === undefined) throw new Error(`no run of ${HOOK_ID} launched for ${ticketId}`);
  board.endJob(run.id, { outcome: 'said-no', findings: ['Example smoke test: the receipt page did not load.'] }, at);
}

function acceptTheRed(board: Board, ticketId: string, at: string): void {
  board.acceptHookRed(ticketId, HOOK_ID, 'Example: the receipt page loads on staging.', at);
}

/** User approves the code at the branch's commit, with notes. */
function approveTheCode(board: Board, ticketId: string, at: string): void {
  const content = new TextEncoder().encode(`Example notes of ticket ${ticketId}.\n`);
  const notes = { version: ArtifactVersionUtil.versionOf(content), byteCount: content.byteLength, content };
  board.approveTheCode(ticketId, { ...handedOverOf(ticketId), notes }, at);
}

async function onTheBoard(mutate: (board: Board, at: string) => void): Promise<void> {
  await writeTracker({
    lockTaker: LIVE_HOLDERS_LOCK_TAKER,
    workspace,
    at:        STAMP,
    now:       () => new Date(Date.parse(STAMP)),
    mutate:    (change) => mutate(change.board, change.at),
  });
}

function ticketIdsLoggedAs(kind: string): string[] {
  return readFileSync(localStoreLayoutOf(workspace).logRecordPath, 'utf8').trimEnd().split('\n')
    .map((line) => JSON.parse(line) as { kind: string; ticketId?: string })
    .filter((record) => record.kind === kind)
    .map((record) => record.ticketId ?? '');
}

async function passOnce(current: DrivePass, forced: boolean): Promise<void> {
  current.wake(forced);
  await current.idle();
}

beforeEach(async () => {
  ({ ports } = world);
  repository    = createPlantedRepository('code-approval-arrivals');
  workspace     = workspacePathsFor(repository);
  monitorFolder = createScratchDirectory('code-approval-arrivals-monitor');
  writeReadableTracker(workspace);
  writeAppliedPipeline(workspace, DEFINITION);
  for (const ticketId of TICKET_IDS) {
    writeStoredFile(join(localStoreLayoutOf(workspace).ticketStateRecordsFolder, `${ticketId}.json`), TicketStateFile.contentsOf(builtTicketOf(ticketId)));
    writeEmptyTicketRecord(workspace, ticketId);
  }
  await onTheBoard((board, at) => {
    board.setHephaestusState('running', at);
    for (const ticketId of TICKET_IDS) haltAtTheSmokeTest(board, ticketId, at);
  });
});

afterEach(async () => {
  await drivePass?.stop();
  drivePass = null;
  removeScratchDirectory(monitorFolder);
  removeScratchDirectory(repository);
});

/** Wakes that are not forced until one runs no pass: the board has settled. */
async function settled(current: DrivePass): Promise<number> {
  await waitUntil(async () => {
    const { passes } = current.state();
    await passOnce(current, false);
    return current.state().passes === passes;
  }, () => 'the passes settling');
  return current.state().passes;
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'tickets that reach Approve the code in a pass', () => {
  test('two whose reds User accepts in one hold are queued in that pass and both start their review with no other wake', async () => {
    recordedGit.answerFrom(passReads());
    const current = startedDrivePass();
    drivePass = current;
    await passOnce(current, true);
    await onTheBoard((board, at) => {
      acceptTheRed(board, '001', at);
      acceptTheRed(board, '002', at);
    });
    await passOnce(current, true);
    expect(ticketIdsLoggedAs('merge-queued')).toEqual(['001', '002']);
    expect(ticketIdsLoggedAs('code-review-started')).toEqual(['001', '002']);
  });

  test('once every ticket at Approve the code is read, a wake that is not forced runs no pass', async () => {
    recordedGit.answerFrom(passReads());
    const current = startedDrivePass();
    drivePass = current;
    await passOnce(current, true);
    await onTheBoard((board, at) => acceptTheRed(board, '001', at));
    await passOnce(current, true);
    const passes = await settled(current);
    await passOnce(current, false);
    expect(current.state().passes).toBe(passes);
    expect(ticketIdsLoggedAs('code-review-started')).toEqual(['001']);
  });

  test('a third that arrives while two are in review starts its own, and the order User approves them in is the order they merge in', async () => {
    recordedGit.answerFrom(passReads());
    const current = startedDrivePass();
    drivePass = current;
    await passOnce(current, true);
    await onTheBoard((board, at) => {
      acceptTheRed(board, '001', at);
      acceptTheRed(board, '002', at);
    });
    await passOnce(current, true);
    await onTheBoard((board, at) => acceptTheRed(board, '003', at));
    await passOnce(current, true);
    expect(ticketIdsLoggedAs('code-review-started')).toEqual(['001', '002', '003']);

    let candidateIds: string[] = [];
    await onTheBoard((board, at) => {
      for (const ticketId of ['003', '001', '002']) approveTheCode(board, ticketId, at);
      const candidates = board.mergeCandidatesOf(MAIN_LINE, () => MAIN_LINE, (ticketId) => plantedTreeOf(branchOf(ticketId)), (ticketId) => plantedCommitOf(branchOf(ticketId)));
      candidateIds = MergeQueueUtil.pressOrderOf(candidates.map((candidate) => ({ ...candidate, queuedLogPosition: candidate.readiness })))
        .map((candidate) => candidate.ticketId);
    });
    expect(candidateIds).toEqual(['003', '001', '002']);
  });

  test('a ticket whose branch moved after User approved it is asked again at the Airlock, and its review starts again with no other wake', async () => {
    recordedGit.answerFrom(passReads());
    const current = startedDrivePass();
    drivePass = current;
    await passOnce(current, true);
    await onTheBoard((board, at) => acceptTheRed(board, '001', at));
    await passOnce(current, true);
    await onTheBoard((board, at) => approveTheCode(board, '001', at));
    recordedGit.answerFrom(passReads(new Map([['001', plantedCommitOf('ticket-001-after-the-approval')]])));
    await passOnce(current, true);
    expect(ticketIdsLoggedAs('code-asked-again')).toEqual(['001']);
    expect(ticketIdsLoggedAs('code-review-started')).toEqual(['001', '001']);
  });
});
