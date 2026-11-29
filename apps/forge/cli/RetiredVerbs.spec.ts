/**
 * The Workflow dispatcher, its hook verbs, the by-hand lifecycle verbs and `open` are retired, since Hephaestus makes those moves, and the
 * group verbs and flag are retired, since tracks replaced groups: each is refused at exit 1 as unknown, writing nothing, where it would have
 * had a ticket to act on. `ticket deliver --by-hand` still delivers.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';

import {
  afterAll,
  beforeAll,
  expect,
  test
}                                             from 'bun:test';
import { PRODUCT_NAMES }                          from '../src/shared/constants/ProductNames.ts';
import { useRecordedGit }                         from '../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                 from '../src/testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }              from '../src/testing/ToolGuard.ts';
import { runCommandLine }                         from './Main.ts';
import { createCapturedCommandContext }           from './testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository } from './testing/InitializedScratchRepository.ts';
import { fileReadyTicket }                        from './testing/ReadyTicketFiling.ts';

const FROZEN_NOW = new Date('2026-10-29T12:00:00Z');

const RETIRED_COMMAND_LINES: readonly (readonly string[])[] = [
  ['dispatcher'],
  ['dispatcher', 'running'],
  ['dispatcher', 'running', '--run', 'wf_example-run'],
  ['dispatcher', 'stopped'],
  ['dispatcher', 'finished'],
  ['release', '1', '--branch', 'ticket-001'],
  ['review', 'record', '1', '--worktree', '.', '--since', 'HEAD', '--findings-file', '-'],
  ['rework', '--since', 'HEAD'],
  ['open'],
  ['open', '--no-browser'],
];

const RETIRED_TICKET_LINES: readonly (readonly string[])[] = [
  ['ticket', 'claim', '1'],
  ['ticket', 'start', '1'],
  ['ticket', 'finish', '1'],
  ['ticket', 'approve', '1'],
  ['ticket', 'deliver', '1'],
  ['ticket', 'group', '1', 'example-shop'],
  ['ticket', 'release-of', '1'],
  ['ticket', 'release-of', '1', '--clear'],
];

const RETIRED_HOOK_EVENTS = ['subagent-stop', 'pre-tool-use', 'post-tool-use'];

let repositoryDirectory = '';

async function runHere(commandLineArguments: readonly string[]): Promise<{ exitCode: number; errorText: string }> {
  const context  = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
  const exitCode = await runCommandLine(commandLineArguments, context);
  return { exitCode, errorText: context.errorText() };
}

function storedTrackerText(): string {
  const dataFolder = join(repositoryDirectory, PRODUCT_NAMES.DATA_FOLDER);
  return ['progress.json', 'log.jsonl'].map((fileName) => readFileSync(join(dataFolder, fileName), 'utf8')).join('\n');
}

const recordedGit = useRecordedGit();

beforeAll(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('retired-verbs', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
  await fileReadyTicket(async (commandLineArguments) => {
    const context = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
    expect(await runCommandLine(commandLineArguments, context), context.errorText()).toBe(0);
    return context;
  }, ['ticket', 'add', '--type', 'ticket', 'Example checkout flow']);
});

afterAll(() => {
  if (repositoryDirectory !== '') removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('the retired verbs', () => {
  test('dispatcher, release, review record, rework and open are unknown commands, refused at exit 1 with nothing written', async () => {
    const before = storedTrackerText();
    for (const commandLine of RETIRED_COMMAND_LINES) {
      const { exitCode, errorText } = await runHere(commandLine);
      expect(exitCode, commandLine.join(' ')).toBe(1);
      expect(errorText, commandLine.join(' ')).toStartWith(`Unknown command: "${commandLine[0] ?? ''}".`);
    }
    expect(storedTrackerText()).toBe(before);
  });

  test('ticket claim, start, finish, approve, a bare deliver, group and release-of are not ticket subcommands, and the ticket stays committed', async () => {
    const before = storedTrackerText();
    for (const commandLine of RETIRED_TICKET_LINES) {
      const { exitCode, errorText } = await runHere(commandLine);
      expect(exitCode, commandLine.join(' ')).toBe(1);
      expect(errorText, commandLine.join(' ')).toContain(`is not a ${PRODUCT_NAMES.PROGRAM} ticket subcommand.`);
    }
    expect(storedTrackerText()).toBe(before);
  });

  test('ticket add --group, retired with groups, is an unknown flag and files nothing', async () => {
    const before = storedTrackerText();
    const { exitCode, errorText } = await runHere(['ticket', 'add', '--type', 'ticket', 'Example grouped cart', '--group', 'example-shop']);
    expect(exitCode).toBe(1);
    expect(errorText).toContain('--group');
    expect(storedTrackerText()).toBe(before);
  });

  test('the measurement hook events are refused at exit 1 as events the hook does not take', async () => {
    for (const event of RETIRED_HOOK_EVENTS) {
      const { exitCode, errorText } = await runHere(['hook', event]);
      expect(exitCode, event).toBe(1);
      expect(errorText, event).toContain(`${PRODUCT_NAMES.PROGRAM} hook takes one event and was given "${event}".`);
    }
  });

  test('ticket deliver --by-hand, the one record-only lifecycle verb kept, still delivers', async () => {
    expect((await runHere(['ticket', 'deliver', '1', '--by-hand'])).exitCode).toBe(0);
    expect(storedTrackerText()).toContain('"status": "delivered"');
  });
});
