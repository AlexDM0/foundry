/**
 * A tracker in a project folder below its repository's root reads its own instructions, never the root's: a board's copy and the
 * constitution are asked of git at the repository's root by their path through the project's folder, data-folder files are read from the
 * project's data folder, and a tracker at the root asks git exactly as before. Git answers from the recorded answers of `src/testing/RecordedGit.ts`.
 */
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join }                          from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { Job }                                               from '../../domain/tracker-model/@types/Job.ts';
import { BOARD_CONSTITUTION_PATH, boardCopyPathOf }               from '../../shared/constants/BoardDocuments.ts';
import { PRODUCT_NAMES }                                          from '../../shared/constants/ProductNames.ts';
import { createPlantedRepository }                                from '../../testing/RecordedAirlockGit.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { removeScratchDirectory }                                 from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                              from '../../testing/ToolGuard.ts';
import { TWO_TRACKER_PROJECTS }                                   from '../../testing/TwoTrackerFixture.ts';
import { TreePortability }                                        from '../lifecycle/TreePortability.ts';
import { InstructionFiles, type ProjectFile }                     from './InstructionFiles.ts';
import { MainLineReads }                                          from './MainLineReads.ts';

const recordedGit = useRecordedGit();

const MAIN_LINE = 'main';
const MAIN_TIP = '1'.repeat(40);
const BLOB = '2'.repeat(40);
const PROJECT_FOLDER = TWO_TRACKER_PROJECTS.FORGE.folder;
let repository = '';
let repositoryRoot = '';
let projectDirectory = '';

beforeEach(() => {
  repository = createPlantedRepository('instruction-files-project');
  repositoryRoot = realpathSync(repository);
  projectDirectory = join(repository, PROJECT_FOLDER);
  mkdirSync(join(projectDirectory, PRODUCT_NAMES.DATA_FOLDER), { recursive: true });
});

afterEach(() => {
  removeScratchDirectory(repository);
});

function builderJob(): Readonly<Job> {
  return {
    id: 'J7', kind: 'build', role: 'builder', ticketIds: ['012'], attempt: 1
  } as unknown as Readonly<Job>;
}

/** The tip of the main line, then the blob of `repositoryPath` on it, both asked at the repository's root. */
function blobAtTheMainTip(repositoryPath: string) {
  return [
    {
      directory:    repositoryRoot,
      gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_LINE}^{commit}`],
      answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
      filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: MAIN_TIP },
    },
    {
      directory:    repositoryRoot,
      gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${repositoryPath}`],
      answeredAs:   GIT_CALL_SHAPES.BLOB_OF_A_PATH,
      filledIn:     { [RECORDED_PLACEHOLDERS.BLOB]: BLOB },
    },
  ];
}

function shownAtTheRoot(revision: string, repositoryPath: string, text: string) {
  return {
    directory:    repositoryRoot,
    gitArguments: ['show', `${revision}:${repositoryPath}`],
    answeredAs:   GIT_CALL_SHAPES.FILE_ON_BRANCH,
    filledIn:     { [RECORDED_PLACEHOLDERS.TEXT]: text },
  };
}

describe('a project file as git names it', () => {
  test('lies through the project\'s folder from the repository\'s root', () => {
    expect(InstructionFiles.projectFileOf(projectDirectory, 'docs/example-brief.md'))
      .toEqual<ProjectFile>({ repositoryRoot, repositoryPath: `${PROJECT_FOLDER}/docs/example-brief.md` });
  });

  test('is the path itself in the tracker\'s own folder, as written, for a tracker at its repository\'s root', () => {
    expect(InstructionFiles.projectFileOf(repository, 'docs/example-brief.md'))
      .toEqual<ProjectFile>({ repositoryRoot: repository, repositoryPath: 'docs/example-brief.md' });
  });
});

describeWhenGitIsRecorded('a project tracker\'s readings', () => {
  test('read the project\'s copy of the builder\'s instructions and its constitution from the main line at the repository\'s root', async () => {
    const copyPath = boardCopyPathOf('builder');
    mkdirSync(dirname(join(projectDirectory, copyPath)), { recursive: true });
    writeFileSync(join(projectDirectory, copyPath), 'Checked-out copy, never read.\n');
    const reading = await recordedGit.playStage(
      [
        ...blobAtTheMainTip(`${PROJECT_FOLDER}/${copyPath}`),
        shownAtTheRoot(MAIN_TIP, `${PROJECT_FOLDER}/${copyPath}`, 'Example copy of the builder.'),
        ...blobAtTheMainTip(`${PROJECT_FOLDER}/${BOARD_CONSTITUTION_PATH}`),
        shownAtTheRoot(MAIN_TIP, `${PROJECT_FOLDER}/${BOARD_CONSTITUTION_PATH}`, 'Example forge rules.'),
      ],
      async () => InstructionFiles.launchReadingFor(projectDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH, builderJob()),
    );

    expect(reading.verdict === 'read' ? [reading.instructions, reading.constitution] : reading.verdict).toEqual(['Example copy of the builder.\n', 'Example forge rules.\n']);
    expect(reading.verdict === 'read' ? reading.files.map((file) => file.path) : []).toEqual([copyPath, BOARD_CONSTITUTION_PATH]);
  });

  test('read the project\'s constitution with its blob, named by its project path', async () => {
    const constitutionPath = `${PROJECT_FOLDER}/${BOARD_CONSTITUTION_PATH}`;
    const reading = await recordedGit.playStage([
      ...blobAtTheMainTip(constitutionPath),
      shownAtTheRoot(MAIN_TIP, constitutionPath, '# Example forge rules'),
    ], async () => InstructionFiles.mainConstitutionOf(projectDirectory, MAIN_LINE));

    expect(reading).toEqual({ verdict: 'read', constitution: { path: BOARD_CONSTITUTION_PATH, markdown: '# Example forge rules\n', blob: BLOB } });
  });

  test('of the main line, kept per tip, ask for the project\'s file', async () => {
    const reads = new MainLineReads(projectDirectory);
    const text = await recordedGit.playStage(
      [shownAtTheRoot(MAIN_TIP, `${PROJECT_FOLDER}/docs/example-brief.md`, 'Example brief.')],
      async () => reads.textAt(MAIN_TIP, 'docs/example-brief.md'),
    );

    expect(text).toBe('Example brief.\n');
  });

  test('of the tree name no finding outside the project, and ask git at the repository\'s root', async () => {
    const findings = await recordedGit.playStage(
      [{ directory: repositoryRoot, gitArguments: ['ls-tree', '-r', '-z', '--full-tree', MAIN_TIP], answeredAs: GIT_CALL_SHAPES.TREE_OF_AN_UNPORTABLE_COMMIT }],
      async () => TreePortability.treeFindingsAt(projectDirectory, MAIN_TIP),
    );

    expect(findings).toEqual([]);
  });
});
