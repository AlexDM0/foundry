/**
 * A script hook's run on recorded Talos lines: the frame carries the confined argv with the read copies' paths, the run's variables, its
 * bound, and its secrets only as names Talos copies, for a hook that reads no code; a hook that reads code runs in its snapshot with none.
 * Yes, no and could not run come from the recorded end, its output joins what it wrote to its standard error, and the run's own copies go
 * at its end.
 */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { FilesForRunReading }                                              from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type { ExecutableResolver }                                              from '../../lib/executable-resolver/ExecutableResolver.ts';
import { FAKE_CONFINER_ARGV, FAKE_UNAVAILABILITY, fakeGateConfinement }         from '../../testing/FakeGateConfinement.ts';
import { type FrameRecordingTalos, frameRecordingTalos }                        from '../../testing/FrameRecordingTalos.ts';
import { nativePlatformPorts }                                                  from '../../testing/NativePlatformPorts.ts';
import { createScratchDirectory, removeScratchDirectory }                       from '../../testing/ScratchWorkspace.ts';
import type { ScriptHookLaunchRequest }                                         from './@types/ScriptHookRun.ts';
import type { ProcessSandboxRequest }                                           from './LineSandbox.ts';
import { ScriptHookEnding }                                                     from './ScriptHookEnding.ts';
import { SCRIPT_HOOK_VARIABLES, type ScriptHookLaunchContext, ScriptHookLines } from './ScriptHookLines.ts';

const TICKET = '007';
const RUN = 'J12';
const MAIN_TIP = 'f'.repeat(40);
const ONE_MINUTE_MILLISECONDS = 60_000;
const NO_SHORTFALL = Object.freeze({ missing: [], tooLarge: [] });
const LINE_ENVIRONMENT = Object.freeze({ PATH: '/example/machine', HOME: '/example/home' });
const MACHINE_BUN = '/example/machine/bun';
const READ_AND_ENTER_ONLY_MODE = 0o555;
const OWNER_FULL_MODE = 0o755;

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

const READ_PLAN: FilesForRunReading = {
  files: [{
    fileName: 'plan.md', version: 'a'.repeat(64), content: bytesOf('the plan'), keptByForge: false
  }],
  unmatched: [],
  damaged:   [],
  heldBy:    null,
};

const MACHINE_RESOLVER: ExecutableResolver = {
  absolutePathOf: (name) => ({ verdict: 'found', path: `/example/machine/${name}` }),
  programAt:      (path) => ({ verdict: 'found', path }),
};

/** The post to #storefront: a machine program on a main-line script, reaching one domain with one secret, reading the plan. */
function postRequest(overrides: Partial<ScriptHookLaunchRequest> = {}): ScriptHookLaunchRequest {
  return {
    runIdentity:           RUN,
    ticketNumber:          TICKET,
    program:               'bun',
    arguments:             ['scripts/post-to-slack.ts'],
    timeBoundMilliseconds: ONE_MINUTE_MILLISECONDS,
    networkDomains:        ['hooks.slack.com'],
    secretNames:           ['SLACK_WEBHOOK_URL'],
    readNames:             ['plan.md'],
    readsConstitution:     false,
    codeSnapshot:          null,
    mainLineTip:           MAIN_TIP,
    ...overrides,
  };
}

let repositoryRoot = '';
let dataFolder = '';
let talos: FrameRecordingTalos;
let held = false;

function sandboxRequestIn(workingDirectory: string): ProcessSandboxRequest {
  return {
    worktree:             workingDirectory,
    worktreeAdminFolder:  null,
    homeDirectory:        '/example/home',
    temporaryDirectory:   null,
    cachePaths:           [],
    executableSearchPath: ['/example/machine'],
    cacheFolderStyle:     nativePlatformPorts().dataFolders,
    deniedWritableRoots:  [dataFolder],
    deniedReadableRoots:  [],
    network:              false,
  };
}

function contextWith(overrides: Partial<ScriptHookLaunchContext> = {}): ScriptHookLaunchContext {
  return {
    boardChildren:   talos.boardChildren,
    board:           { ticketIdsWithAnUnusableRecord: () => (held ? [TICKET] : []), jobs: () => [] },
    ticketArtifacts: { readFilesForRun: async () => await Promise.resolve(READ_PLAN) },
    mainLineReads:   {
      textAt:             (_mainTip, path) => (path === 'scripts/post-to-slack.ts' ? 'console.log("posted");\n' : null),
      mainConstitutionAt: () => ({ verdict: 'absent' }),
    },
    executableResolver: MACHINE_RESOLVER,
    gateConfinement:    fakeGateConfinement('confined'),
    repositoryRoot,
    trackerDataFolder:  dataFolder,
    lineEnvironment:    LINE_ENVIRONMENT,
    sandboxRequestOf:   sandboxRequestIn,
    ...overrides,
  };
}

function hatchOf(runIdentity: string): string {
  return join(repositoryRoot, '.forge-worktrees', 'hatch', runIdentity);
}

function childFolderOf(runIdentity: string): string {
  return join(dataFolder, 'jobs', runIdentity, 'script-hook');
}

beforeEach(() => {
  repositoryRoot = createScratchDirectory('script-hook-lines');
  dataFolder = join(repositoryRoot, '.forge');
  mkdirSync(dataFolder);
  talos = frameRecordingTalos(dataFolder, nativePlatformPorts());
  held = false;
});

afterEach(() => {
  removeScratchDirectory(repositoryRoot);
});

describe('the launch of a script hook\'s run', () => {
  test('carries the confined command with the read copies\' paths after it, the run\'s variables, its bound and its secrets by name only', async () => {
    const outcome = await ScriptHookLines.launch(contextWith(), postRequest());
    const deliveriesFolder = join(hatchOf(RUN), 'hand-over');
    const scriptCopy = join(hatchOf(RUN), 'main-line', 'scripts', 'post-to-slack.ts');
    const planCopy = join(dataFolder, 'tickets', 'read-copies', TICKET, `${RUN}-1`, 'plan.md');
    expect(outcome).toEqual({
      verdict: 'launched', instance: 1, damaged: [], unmatched: []
    });
    expect(talos.launchOf(childFolderOf(RUN), 1)).toMatchObject({
      kind:                  'line',
      label:                 `${RUN}/script-hook`,
      argv:                  [...FAKE_CONFINER_ARGV, MACHINE_BUN, scriptCopy, planCopy],
      workingDirectory:      deliveriesFolder,
      environment:           { ...LINE_ENVIRONMENT, [SCRIPT_HOOK_VARIABLES.runIdentity]: RUN, [SCRIPT_HOOK_VARIABLES.deliveriesFolder]: deliveriesFolder },
      environmentFromTalos:  { SLACK_WEBHOOK_URL: 'SLACK_WEBHOOK_URL' },
      timeBoundMilliseconds: ONE_MINUTE_MILLISECONDS,
      verbatimArguments:     false,
    });
    expect(existsSync(deliveriesFolder)).toBe(true);
  });

  test('no frame carries a secret\'s value: the launch names the machine\'s variable, which Talos copies at the spawn', async () => {
    await ScriptHookLines.launch(contextWith({ lineEnvironment: { ...LINE_ENVIRONMENT } }), postRequest());
    const frameText = JSON.stringify(talos.frames());
    expect(frameText).toContain('"environmentFromTalos":{"SLACK_WEBHOOK_URL":"SLACK_WEBHOOK_URL"}');
    expect(Object.keys(talos.launchOf(childFolderOf(RUN), 1)?.environment ?? {})).not.toContain('SLACK_WEBHOOK_URL');
  });

  test('the sandbox reaches the network only for a hook that names a domain, and writes only its folder for deliveries', async () => {
    const confinement = fakeGateConfinement('confined');
    await ScriptHookLines.launch(contextWith({ gateConfinement: confinement }), postRequest());
    await ScriptHookLines.launch(contextWith({ gateConfinement: confinement }), postRequest({ runIdentity: 'J13', networkDomains: [], secretNames: [] }));
    const deliveriesFolder = join(hatchOf(RUN), 'hand-over');
    expect(confinement.plans.map((plan) => plan.network)).toEqual([true, false]);
    expect(confinement.plans[0]).toMatchObject({
      worktree: deliveriesFolder, writableRoots: [], deniedWritableRoots: [dataFolder], confinementFilePath: join(childFolderOf(RUN), 'process-sandbox.sb')
    });
  });

  test('the folder for deliveries is no worktree, so no git folder its sandbox request names becomes writable', async () => {
    const confinement = fakeGateConfinement('confined');
    const sandboxRequestOf = (writableFolder: string): ProcessSandboxRequest => ({ ...sandboxRequestIn(writableFolder), worktreeAdminFolder: join(repositoryRoot, '.git') });
    await ScriptHookLines.launch(contextWith({ gateConfinement: confinement, sandboxRequestOf }), postRequest());
    expect(confinement.plans[0]?.worktreeAdminFolder).toBeNull();
  });

  test('a hook that reads code runs in the snapshot of the code, writes only its own folder, never the snapshot, and gets no secret', async () => {
    const snapshot = join(repositoryRoot, 'snapshot');
    const confinement = fakeGateConfinement('confined');
    const outcome = await ScriptHookLines.launch(contextWith({ gateConfinement: confinement }), postRequest({ codeSnapshot: snapshot, secretNames: [] }));
    const deliveriesFolder = join(hatchOf(RUN), 'hand-over');
    expect(outcome.verdict).toBe('launched');
    expect(talos.launchOf(childFolderOf(RUN), 1)).toMatchObject({ workingDirectory: snapshot, environmentFromTalos: {} });
    expect(confinement.plans[0]).toMatchObject({ worktree: deliveriesFolder, writableRoots: [] });
    expect(JSON.stringify(confinement.plans)).not.toContain(snapshot);
  });

  test('a hook that reads code and names a secret could not run, and nothing is launched or read', async () => {
    let readsMade = 0;
    const context = contextWith({
      ticketArtifacts: {
        readFilesForRun: async () => {
          readsMade += 1;
          return await Promise.resolve(READ_PLAN);
        },
      },
    });
    const outcome = await ScriptHookLines.launch(context, postRequest({ codeSnapshot: join(repositoryRoot, 'snapshot') }));
    expect(outcome).toEqual({ verdict: 'could-not-run', failure: { cause: 'secret-to-a-hook-that-reads-code' } });
    expect(talos.frames()).toEqual([]);
    expect(readsMade).toBe(0);
  });

  test('a secret that is no variable name, or would replace a variable the line sets, could not run', async () => {
    for (const secretName of ['PATH', 'path', SCRIPT_HOOK_VARIABLES.runIdentity, 'NOT-A-NAME', '1STARTS_WITH_A_DIGIT']) {
      const outcome = await ScriptHookLines.launch(contextWith(), postRequest({ secretNames: [secretName] }));
      expect(outcome).toEqual({ verdict: 'could-not-run', failure: { cause: 'secret-name-unusable', secretName } });
    }
    expect(talos.frames()).toEqual([]);
  });

  test('a program path the main line lacks could not run, and nothing is launched', async () => {
    const program = 'scripts/from-the-branch.sh';
    const outcome = await ScriptHookLines.launch(contextWith(), postRequest({ program }));
    expect(outcome).toEqual({ verdict: 'could-not-run', failure: { cause: 'program-not-on-the-main-line', program } });
    expect(talos.frames()).toEqual([]);
  });

  test('a held ticket starts no run', async () => {
    held = true;
    expect(await ScriptHookLines.launch(contextWith(), postRequest())).toEqual({ verdict: 'ticket-held' });
    expect(talos.frames()).toEqual([]);
  });

  test('a machine with no confinement could not run the hook, and the copies the launch made are gone', async () => {
    const outcome = await ScriptHookLines.launch(contextWith({ gateConfinement: fakeGateConfinement('unavailable') }), postRequest());
    expect(outcome).toEqual({ verdict: 'could-not-run', failure: { cause: 'confinement-unavailable', unavailability: FAKE_UNAVAILABILITY } });
    expect(existsSync(join(dataFolder, 'tickets', 'read-copies', TICKET, `${RUN}-1`))).toBe(false);
    expect(existsSync(join(hatchOf(RUN), 'main-line'))).toBe(false);
  });

  test('with no Talos the run stays due, and the next pass launches the same instance with fresh copies', async () => {
    talos.answers(false);
    expect(await ScriptHookLines.launch(contextWith(), postRequest())).toEqual({ verdict: 'talos-unavailable' });
    talos.answers(true);
    expect((await ScriptHookLines.launch(contextWith(), postRequest())).verdict).toBe('launched');
    expect(talos.launches().map((launch) => launch.instance)).toEqual([1]);
  });

  test('a run already launched is not launched again', async () => {
    await ScriptHookLines.launch(contextWith(), postRequest());
    expect(await ScriptHookLines.launch(contextWith(), postRequest())).toEqual({ verdict: 'already-launched' });
    talos.endChild(childFolderOf(RUN), 1, { exitCode: 1 });
    expect(await ScriptHookLines.launch(contextWith(), postRequest())).toEqual({ verdict: 'already-launched' });
    expect(talos.launches()).toHaveLength(1);
  });
});

describe('a script hook\'s run between passes and at its end', () => {
  test('is unlaunched, then running, then ended with its verdict from the recorded exit', async () => {
    const context = contextWith();
    expect(ScriptHookLines.lineStateOf(context, RUN)).toEqual({ state: 'unlaunched' });
    await ScriptHookLines.launch(context, postRequest());
    expect(ScriptHookLines.lineStateOf(context, RUN)).toEqual({ state: 'running' });
    talos.endChild(childFolderOf(RUN), 1, { exitCode: 0 });
    const state = ScriptHookLines.lineStateOf(context, RUN);
    expect(state.state === 'ended' ? ScriptHookEnding.verdictOf(state.end, NO_SHORTFALL) : state).toEqual({ verdict: 'yes' });
  });

  test('a recorded exit status other than 0 is no, and a recorded time bound could not run', async () => {
    const context = contextWith();
    await ScriptHookLines.launch(context, postRequest());
    await ScriptHookLines.launch(context, postRequest({ runIdentity: 'J13' }));
    talos.endChild(childFolderOf(RUN), 1, { exitCode: 4 });
    talos.endChild(childFolderOf('J13'), 1, { reason: 'time-bound', exitCode: null, runMilliseconds: ONE_MINUTE_MILLISECONDS });
    const verdicts = [RUN, 'J13'].map((runIdentity) => {
      const state = ScriptHookLines.lineStateOf(context, runIdentity);
      return state.state === 'ended' ? ScriptHookEnding.verdictOf(state.end, NO_SHORTFALL) : state;
    });
    expect(verdicts).toEqual([
      { verdict: 'no', exitCode: 4 },
      { verdict: 'could-not-run', failure: { cause: 'time-bound', runMilliseconds: ONE_MINUTE_MILLISECONDS } },
    ]);
  });

  test('an ended run\'s output carries what the script wrote to its standard error, which Talos keeps apart from its events', async () => {
    const context = contextWith();
    await ScriptHookLines.launch(context, postRequest());
    writeFileSync(join(childFolderOf(RUN), 'child-1.log'), 'Example post refused: the channel is archived.\n');
    talos.endChild(childFolderOf(RUN), 1, { exitCode: 1 });
    expect(ScriptHookLines.lineStateOf(context, RUN)).toMatchObject({ state: 'ended', output: 'Example post refused: the channel is archived.\n' });
  });

  test('a line a clean quit paused is due again, and runs as its next instance under the same identity', async () => {
    const context = contextWith();
    await ScriptHookLines.launch(context, postRequest());
    talos.endChild(childFolderOf(RUN), 1, { reason: 'paused', exitCode: null });
    expect(ScriptHookLines.lineStateOf(context, RUN)).toEqual({ state: 'due-again' });
    expect(await ScriptHookLines.launch(context, postRequest())).toMatchObject({ verdict: 'launched', instance: 2 });
    expect(talos.launchOf(childFolderOf(RUN), 2)?.environment[SCRIPT_HOOK_VARIABLES.runIdentity]).toBe(RUN);
    expect(existsSync(join(dataFolder, 'tickets', 'read-copies', TICKET, `${RUN}-1`))).toBe(false);
  });

  test('a paused instance\'s part of its deliveries is gone before the next instance runs, so it never passes for that instance\'s', async () => {
    const context = contextWith();
    await ScriptHookLines.launch(context, postRequest());
    const deliveriesFolder = join(hatchOf(RUN), 'hand-over');
    writeFileSync(join(deliveriesFolder, 'post-receipt.md'), 'half');
    talos.endChild(childFolderOf(RUN), 1, { reason: 'paused', exitCode: null });
    expect(await ScriptHookLines.launch(context, postRequest())).toMatchObject({ verdict: 'launched', instance: 2 });
    expect(existsSync(deliveriesFolder)).toBe(true);
    expect(existsSync(join(deliveriesFolder, 'post-receipt.md'))).toBe(false);
  });

  test('a main-line copy that cannot be removed is left for later, and the end answers rather than throws', async () => {
    const context = contextWith();
    await ScriptHookLines.launch(context, postRequest());
    const unremovableParent = join(hatchOf(RUN), 'main-line', 'scripts');
    chmodSync(unremovableParent, READ_AND_ENTER_ONLY_MODE);
    try {
      expect(() => ScriptHookLines.removeRunFiles(context, postRequest())).not.toThrow();
      expect(existsSync(join(dataFolder, 'tickets', 'read-copies', TICKET, `${RUN}-1`))).toBe(false);
    } finally {
      chmodSync(unremovableParent, OWNER_FULL_MODE);
    }
  });

  test('the end removes the run\'s read copies and main-line copies and keeps what it delivered', async () => {
    const context = contextWith();
    await ScriptHookLines.launch(context, postRequest());
    const deliveriesFolder = join(hatchOf(RUN), 'hand-over');
    writeFileSync(join(deliveriesFolder, 'post-receipt.md'), 'posted');
    ScriptHookLines.removeRunFiles(context, postRequest());
    expect(existsSync(join(dataFolder, 'tickets', 'read-copies', TICKET, `${RUN}-1`))).toBe(false);
    expect(existsSync(join(hatchOf(RUN), 'main-line'))).toBe(false);
    expect(existsSync(join(deliveriesFolder, 'post-receipt.md'))).toBe(true);
  });
});
