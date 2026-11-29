/**
 * `track` as the command surface sees it: Merge to main is refused, nothing written, while a track ticket is unsettled; Bring main in files
 * its ticket and prints its id; a switch after a ticket waits and `cancel-switch` drops it; `track show` of a plain epic and a usage missing
 * a key or kind are refused. Merge to main and Bring main in read the main line, the one git call, played from the recording.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
}                                             from 'bun:test';
import { PRODUCT_NAMES }                          from '../../src/shared/constants/ProductNames.ts';
import { currentBranchRead }                      from '../../src/testing/RecordedAirlockGit.ts';
import { useRecordedGit }                         from '../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                 from '../../src/testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }              from '../../src/testing/ToolGuard.ts';
import { createCapturedCommandContext }           from '../testing/CapturedCommandContext.ts';
import { runCommandLineWithHephaestusMoves }      from '../testing/HephaestusTicketMoves.ts';
import { createInitializedRecordedGitRepository } from '../testing/InitializedScratchRepository.ts';

const FROZEN_NOW = new Date('2026-11-28T09:15:00Z');
const TRACK = 'checkout-redesign';

const READY_BODY = '## Acceptance\n\nA1. The basket keeps its items.\n\n## Brief\n\nWork belongs in: the basket page.\n';

let repositoryDirectory = '';

async function runWithExitCode(commandLineArguments: readonly string[], expectedExitCode: number): Promise<ReturnType<typeof createCapturedCommandContext>> {
  const context  = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
  const exitCode = await runCommandLineWithHephaestusMoves(commandLineArguments, context);
  expect(exitCode, `\`${PRODUCT_NAMES.PROGRAM} ${commandLineArguments.join(' ')}\`: ${context.errorText()}`).toBe(expectedExitCode);
  return context;
}

async function run(commandLineArguments: readonly string[]): Promise<ReturnType<typeof createCapturedCommandContext>> {
  return await runWithExitCode(commandLineArguments, 0);
}

function storedTrackerText(): string {
  const dataFolder = join(repositoryDirectory, PRODUCT_NAMES.DATA_FOLDER);
  return ['progress.json', 'log.jsonl'].map((fileName) => readFileSync(join(dataFolder, fileName), 'utf8')).join('\n');
}

const recordedGit = useRecordedGit();

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('track-command', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
  await run(['ticket', 'add', 'Example basket', '--type', 'ticket', '--new-track', TRACK, '--track-title', 'Example checkout redesign', '--body', READY_BODY]);
  await run(['ticket', 'ready', '1']);
  await run(['epic', 'add', 'example-labels', 'Example labels']);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('a track\'s commands', () => {
  test('Merge to main of a track whose ticket is not settled is refused at exit 1, naming the ticket, with nothing written', async () => {
    const before  = storedTrackerText();
    const refusal = await runWithExitCode(['track', 'merge', TRACK], 1);
    expect(refusal.errorText()).toContain('#001');
    expect(storedTrackerText()).toBe(before);
  });

  test('Bring main in files a committed ticket on the track and prints its id', async () => {
    const filed = await recordedGit.playStage([currentBranchRead('main')], () => run(['track', 'bring-main-in', TRACK, '--json']));
    const { ticketId } = JSON.parse(filed.outputText()) as { ticketId: string };
    expect(ticketId).toBe('002');
    const shown = JSON.parse((await run(['ticket', 'show', ticketId, '--json'])).outputText()) as Record<string, unknown>;
    expect(shown).toMatchObject({ status: 'committed', trackMerge: 'bring-main-in', epics: [TRACK] });
    expect(shown['title']).toBe(`Bring main into track-${TRACK}`);
  });

  test('a kind switch after a ticket waits on the track, and cancel-switch drops it', async () => {
    await run(['gate', 'none']);
    await run(['track', 'kind', TRACK, 'proto', '--after', '1']);
    const waiting = JSON.parse((await run(['track', 'show', TRACK, '--json'])).outputText()) as Record<string, unknown>;
    expect(waiting['pendingKindSwitch']).toEqual({ kind: 'proto', afterTicketId: '001' });

    await run(['track', 'cancel-switch', TRACK]);
    const cleared = JSON.parse((await run(['track', 'show', TRACK, '--json'])).outputText()) as Record<string, unknown>;
    expect(cleared['pendingKindSwitch']).toBeNull();
    await runWithExitCode(['track', 'cancel-switch', TRACK], 1);
  });

  test('track show of a plain epic is refused at exit 1, and track list names only the tracks', async () => {
    await runWithExitCode(['track', 'show', 'example-labels'], 1);
    const listed = JSON.parse((await run(['track', 'list', '--json'])).outputText()) as { tracks: Array<{ key: string }> };
    expect(listed.tracks.map((track) => track.key)).toEqual([TRACK]);
    expect((await run(['track', 'list'])).outputText()).toContain(`${TRACK}  Example checkout redesign  normal track  track-${TRACK}`);
  });

  test.each([
    ['merge with no key', ['track', 'merge'], 'track merge needs a track key.'],
    ['kind with no kind', ['track', 'kind', TRACK], 'track kind needs a track key and a kind.'],
    ['kind with a word that is no kind', ['track', 'kind', TRACK, 'fast'], '"fast" is not a track kind.'],
    ['an unknown subcommand', ['track', 'release'], `"release" is not a ${PRODUCT_NAMES.PROGRAM} track subcommand.`],
    ['no subcommand', ['track'], `${PRODUCT_NAMES.PROGRAM} track needs a subcommand.`],
  ] as const)('track %s is refused by its usage at exit 1, writing nothing', async (_case, commandLineArguments, wording) => {
    const before  = storedTrackerText();
    const refusal = await runWithExitCode(commandLineArguments, 1);
    expect(refusal.errorText()).toContain(wording);
    expect(storedTrackerText()).toBe(before);
  });
});
