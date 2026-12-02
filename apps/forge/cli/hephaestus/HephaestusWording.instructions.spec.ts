/**
 * What a session is told from its instruction files, read at launch as the main line holds them: list order, a content hash per file, and a
 * refused launch for a missing file. A git call with no recorded answer fails the case.
 */
import { createHash }               from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join }            from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';


import type { Job }                                                              from '../../src/domain/tracker-model/@types/Job.ts';
import type { JobLaunchFacts }                                                   from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import { CONSTITUTION_DEFAULT_PATH, InstructionFiles, defaultInstructionPathOf } from '../../src/services/hephaestus/InstructionFiles.ts';
import { BOARD_CONSTITUTION_PATH }                                               from '../../src/shared/constants/BoardDocuments.ts';
import { fakeAgentAdapter }                                                      from '../../src/testing/FakeAgentAdapter.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit }                from '../../src/testing/RecordedGit.ts';
import type { RecordedGitStep }                                                  from '../../src/testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }                        from '../../src/testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                                             from '../../src/testing/ToolGuard.ts';
import { HephaestusWording }                                                     from './HephaestusWording.ts';

const PROMPT_FILLS = fakeAgentAdapter().promptFills;

const recordedGit = useRecordedGit();

const BUILD_JOB = {
  id: 'J4', kind: 'build', role: 'builder', ticketIds: ['012'], attempt: 1
} as unknown as Readonly<Job>;

const BUILDER_DEFAULT = 'Build ticket #{{ticketId}} as job {{jobId}}: {{ticketTitle}}.\n';

const TRACKED_CONSTITUTION = BOARD_CONSTITUTION_PATH;

const MAIN_LINE = 'master';

const MAIN_LINE_TEXTS: Readonly<Record<string, string>> = { [BOARD_CONSTITUTION_PATH]: 'Main line rule: name things fully.\n' };

let repositoryDirectory = '';

/** The main line's version of `path`, as `git show` prints a file byte for byte. */
function shownOnTheMainLine(path: string): RecordedGitStep {
  return {
    gitArguments: ['show', `${MAIN_LINE}:${path}`],
    answeredAs:   GIT_CALL_SHAPES.FILE_ON_BRANCH,
    filledIn:     { [RECORDED_PLACEHOLDERS.TEXT]: (MAIN_LINE_TEXTS[path] ?? '').trimEnd() },
  };
}

function missingOnTheMainLine(path: string): RecordedGitStep {
  return {
    gitArguments: ['show', `${MAIN_LINE}:${path}`],
    answeredAs:   GIT_CALL_SHAPES.FILE_NOT_ON_BRANCH,
    filledIn:     { [RECORDED_PLACEHOLDERS.BRANCH]: MAIN_LINE, [RECORDED_PLACEHOLDERS.PATH]: path },
  };
}

/** The tracked files `PIPELINE` names for a builder, in the order a launch reads them. */
const PIPELINE_SHOWS = [shownOnTheMainLine(TRACKED_CONSTITUTION)];

function contentHashOf(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function writeDataFolderFile(path: string, text: string): void {
  mkdirSync(dirname(join(repositoryDirectory, path)), { recursive: true });
  writeFileSync(join(repositoryDirectory, path), text);
}

function factsWith(instructions: string): JobLaunchFacts {
  return {
    tickets: [{
      id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
    }],
    checksLine:             null,
    gates:                  null,
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions,
    confinement:            'confined',
  };
}

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('instruction-files');
  writeDataFolderFile(defaultInstructionPathOf('builder'), BUILDER_DEFAULT);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('the instruction files a launch reads', () => {
  test('a builder\'s first message holds the tracked constitution, then its default brief, as the main line holds them', async () => {
    const reading = await recordedGit.playStage(PIPELINE_SHOWS, async () => InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, TRACKED_CONSTITUTION, BUILD_JOB));
    if (reading.verdict !== 'read') throw new Error(`the reading was ${reading.verdict}`);
    const { firstMessage } = HephaestusWording.launchTextOf(BUILD_JOB, factsWith(reading.text), PROMPT_FILLS);
    const positions = ['Main line rule: name things fully.', 'Build ticket #012 as job J4: Example basket total.'].map((part) => firstMessage.indexOf(part));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  test('each file read leaves its path and the content hash of the version it was given', async () => {
    const reading = await recordedGit.playStage(PIPELINE_SHOWS, async () => InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, TRACKED_CONSTITUTION, BUILD_JOB));

    expect(reading.verdict === 'read' ? reading.files : []).toEqual([
      { path: TRACKED_CONSTITUTION, contentHash: contentHashOf('Main line rule: name things fully.\n') },
      { path: defaultInstructionPathOf('builder'), contentHash: contentHashOf(BUILDER_DEFAULT) },
    ]);
  });

  test('a board constitution the main line does not hold yet is read as the installed default in its place', async () => {
    writeDataFolderFile(CONSTITUTION_DEFAULT_PATH, 'Installed rule: keep it small.\n');
    const reading = await recordedGit.playStage(
      [missingOnTheMainLine(TRACKED_CONSTITUTION)],
      async () => InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, TRACKED_CONSTITUTION, BUILD_JOB),
    );

    expect(reading.verdict === 'read' ? reading.files.map((file) => file.path) : reading).toEqual([CONSTITUTION_DEFAULT_PATH, defaultInstructionPathOf('builder')]);
  });

  test('a board constitution the main line does not hold, with no installed default, refuses the launch naming the default', async () => {
    const reading = await recordedGit.playStage(
      [missingOnTheMainLine(TRACKED_CONSTITUTION)],
      async () => InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, TRACKED_CONSTITUTION, BUILD_JOB),
    );

    expect(reading).toEqual({ verdict: 'instructions-missing', path: CONSTITUTION_DEFAULT_PATH });
  });

  test('with no constitution tracked a missing installed default refuses too, asking git nothing', async () => {
    const constitutionDefault = `${dirname(defaultInstructionPathOf('builder'))}/constitution.md`;
    const reading = await recordedGit.playStage([], async () => InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, null, BUILD_JOB));

    expect(reading).toEqual({ verdict: 'instructions-missing', path: constitutionDefault });
  });
});

describeWhenGitIsRecorded('a git call with no recorded answer', () => {
  test('fails the launch and is kept for the case to fail on: the stage lacks the show the launch asks for', async () => {
    const unansweredShow = `git show ${MAIN_LINE}:${TRACKED_CONSTITUTION} in ${repositoryDirectory} has no recorded answer: the stage expected no call`;
    const reading = recordedGit.playStage([], async () => InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, TRACKED_CONSTITUTION, BUILD_JOB));

    await expect(reading).rejects.toThrow(unansweredShow);
    expect(recordedGit.takeUnansweredCalls()).toEqual([unansweredShow]);
  });
});
