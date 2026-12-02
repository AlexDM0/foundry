/**
 * Which instruction files a launch reads, in which order, and which tracked paths the checks-definition check (`checksDefinitionUnchanged`) protects:
 * each role reads its own list, and one missing file refuses the whole reading. Tracked files are read from one commit of the main line; git answers
 * from the recorded answers of `src/testing/RecordedGit.ts`.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { Job }                                               from '../../domain/tracker-model/@types/Job.ts';
import { PIPELINE_AGENT_ROLES }                                   from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineAgentRole }                                 from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineSetup }                                     from '../../domain/tracker-model/@types/PipelineSetup.ts';
import { PipelineUtil }                                           from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { BOARD_CONSTITUTION_PATH }                                from '../../shared/constants/BoardDocuments.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }         from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                              from '../../testing/ToolGuard.ts';
import {
  CONSTITUTION_DEFAULT_PATH,
  InstructionFiles,
  builtInBriefPathOf,
  defaultInstructionPathOf
} from './InstructionFiles.ts';

const recordedGit = useRecordedGit();

const MAIN_LINE = 'main';

const OTHER_CONSTITUTION_PATH = 'docs/CONSTITUTION.md';

let repositoryDirectory = '';

function jobOf(kind: string, role: Job['role']): Readonly<Job> {
  return {
    id: 'J7', kind, role, ticketIds: ['012'], attempt: 1
  } as unknown as Readonly<Job>;
}

function writeDataFolderFile(path: string, text: string): void {
  mkdirSync(dirname(join(repositoryDirectory, path)), { recursive: true });
  writeFileSync(join(repositoryDirectory, path), text);
}

/** Each installed default holds its own name, so a reading shows which files it took and in which order. */
function writeEveryDefault(): void {
  writeDataFolderFile(CONSTITUTION_DEFAULT_PATH, 'constitution default\n');
  for (const role of PIPELINE_AGENT_ROLES) writeDataFolderFile(defaultInstructionPathOf(role), `${role} default\n`);
}

function pathsReadFor(trackedConstitutionPath: string | null, job: Readonly<Job>): string[] {
  const reading = InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, trackedConstitutionPath, job);
  if (reading.verdict !== 'read') throw new Error(`the reading was ${reading.verdict} of ${reading.path}`);
  return reading.files.map((file) => file.path);
}

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('instruction-files');
  writeEveryDefault();
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describe('the role whose list a job reads', () => {
  test('each job role reads its own list, a build and a review by their kind where no role is stored', () => {
    expect([
      InstructionFiles.instructionRoleOf(jobOf('build', 'builder')),
      InstructionFiles.instructionRoleOf(jobOf('build', null)),
      InstructionFiles.instructionRoleOf(jobOf('review', 'reviewer')),
      InstructionFiles.instructionRoleOf(jobOf('review', 're-reviewer')),
      InstructionFiles.instructionRoleOf(jobOf('review', null)),
      InstructionFiles.instructionRoleOf(jobOf('product-owner', 'product-owner')),
      InstructionFiles.instructionRoleOf(jobOf('pipeline-agent', 'pipeline-agent')),
      InstructionFiles.instructionRoleOf(jobOf('assistant', 'assistant')),
    ]).toEqual(['builder', 'builder', 'reviewer', 'reReviewer', 'reviewer', 'productOwner', 'pipelineAgent', 'assistant']);
  });

  test('an Airlock agent reads the list of the role it stands in for, and a job that runs no agent reads none', () => {
    expect([
      InstructionFiles.instructionRoleOf(jobOf('merge-agent', 'builder')),
      InstructionFiles.instructionRoleOf(jobOf('merge-agent', 'reviewer')),
      InstructionFiles.instructionRoleOf(jobOf('merge-agent', 're-reviewer')),
      InstructionFiles.instructionRoleOf(jobOf('merge-agent', 'conflict-re-reviewer')),
      InstructionFiles.instructionRoleOf(jobOf('merge', null)),
    ]).toEqual(['builder', 'reviewer', 'reReviewer', 'conflictReReviewer', null]);
  });
});

describe('the constitution an instruction entry names', () => {
  test('a pipeline that names no constitution reads the one agents read on the board, and a draft that names one reads its own', () => {
    const constitution = { kind: 'constitution' } as const;
    expect(InstructionFiles.instructionPathOf(null, constitution, BOARD_CONSTITUTION_PATH)).toBe(BOARD_CONSTITUTION_PATH);
    expect(InstructionFiles.instructionPathOf(null, constitution, null)).toBe(CONSTITUTION_DEFAULT_PATH);
    expect(InstructionFiles.instructionPathOf({ ...PipelineUtil.minimalPipelineOf(), constitution: { path: 'docs/constitution.md' } }, constitution, BOARD_CONSTITUTION_PATH))
      .toBe('docs/constitution.md');
  });
});

describe('the files a reading takes', () => {
  test('each role reads its default list: the re-reviewers read the constitution, the reviewer\'s default, then their own', () => {
    expect(pathsReadFor(null, jobOf('review', 're-reviewer'))).toEqual([
      CONSTITUTION_DEFAULT_PATH, defaultInstructionPathOf('reviewer'), defaultInstructionPathOf('reReviewer'),
    ]);
    expect(pathsReadFor(null, jobOf('merge-agent', 'conflict-re-reviewer'))).toEqual([
      CONSTITUTION_DEFAULT_PATH, defaultInstructionPathOf('reviewer'), defaultInstructionPathOf('conflictReReviewer'),
    ]);
    expect(pathsReadFor(null, jobOf('build', 'builder'))).toEqual([CONSTITUTION_DEFAULT_PATH, defaultInstructionPathOf('builder')]);
    expect(pathsReadFor(null, jobOf('assistant', 'assistant'))).toEqual([defaultInstructionPathOf('assistant')]);
  });

  test('every role has a built-in brief that names its role', () => {
    const missing = PIPELINE_AGENT_ROLES.filter((role) => !existsSync(builtInBriefPathOf(role)));

    expect(missing).toEqual([]);
    expect(builtInBriefPathOf('conflictReReviewer').endsWith(join('resources', 'prompts', 'BuiltInBriefConflictReReviewer.md'))).toBe(true);
    const roleWordOfRole: Readonly<Record<PipelineAgentRole, string>> = {
      productOwner:       'product owner',
      specAgent:          'spec agent',
      planAgent:          'plan agent',
      builder:            'builder',
      reviewer:           'reviewer',
      reReviewer:         're-reviewer',
      conflictReReviewer: 'conflict re-reviewer',
      pipelineAgent:      'pipeline agent',
      assistant:          'Assistant',
    };
    const briefsNotNamingTheirRole = PIPELINE_AGENT_ROLES
      .filter((role) => !readFileSync(builtInBriefPathOf(role), 'utf8').startsWith(`You are the ${roleWordOfRole[role]} `));
    expect(briefsNotNamingTheirRole).toEqual([]);
  });

  test('one missing file refuses the whole reading, naming it, though the files around it exist', () => {
    rmSync(join(repositoryDirectory, defaultInstructionPathOf('builder')));

    expect(InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, null, jobOf('build', 'builder')))
      .toEqual({ verdict: 'instructions-missing', path: defaultInstructionPathOf('builder') });
  });
});

describe('a pipeline agent', () => {
  const PIPELINE_AGENT_JOB = jobOf('pipeline-agent', 'pipeline-agent');

  /** Only the fields the reading looks at: which session the record holds, and its draft. */
  function setupServing(agentJobId: string | null, constitution: string | null): Readonly<PipelineSetup> {
    return { agentJobId, constitution: constitution === null ? null : { markdown: constitution } } as unknown as Readonly<PipelineSetup>;
  }

  function readingOf(setup: Readonly<PipelineSetup> | null): ReturnType<typeof InstructionFiles.readingFor> {
    return InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, null, PIPELINE_AGENT_JOB, setup);
  }

  test('reads the constitution, then its own default, where no setup record serves it', () => {
    expect(readingOf(null)).toMatchObject({ verdict: 'read', text: 'constitution default\n\npipelineAgent default\n' });
    expect(readingOf(setupServing('J99', 'Another session\'s draft.'))).toMatchObject({ text: 'constitution default\n\npipelineAgent default\n' });
  });

  test('served by the open record, reads the record\'s draft constitution in place of any file, and records no file for it', () => {
    const reading = readingOf(setupServing(PIPELINE_AGENT_JOB.id, '# Draft constitution'));

    expect(reading).toMatchObject({ verdict: 'read', text: '# Draft constitution\n\npipelineAgent default\n' });
    expect(reading.verdict === 'read' ? reading.files.map((file) => file.path) : []).toEqual([defaultInstructionPathOf('pipelineAgent')]);
  });

  test('served by the open record with no draft yet, reads no constitution at all, not the installed default', () => {
    expect(readingOf(setupServing(PIPELINE_AGENT_JOB.id, null))).toMatchObject({ verdict: 'read', text: 'pipelineAgent default\n' });
  });

  test('any other role reads its constitution file whatever the record holds', () => {
    const reading = InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, null, jobOf('build', 'builder'), setupServing('J7', 'Draft.'));

    expect(reading).toMatchObject({ verdict: 'read', text: 'constitution default\n\nbuilder default\n' });
  });
});

describeWhenGitIsRecorded('a constitution entry', () => {
  const MAIN_TIP = '1'.repeat(40);
  const mainLineHolding = (text: string) => [
    {
      gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_LINE}^{commit}`],
      answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
      filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: MAIN_TIP },
    },
    {
      gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${BOARD_CONSTITUTION_PATH}`],
      answeredAs:   GIT_CALL_SHAPES.BLOB_OF_A_PATH,
      filledIn:     { [RECORDED_PLACEHOLDERS.BLOB]: '2'.repeat(40) },
    },
    { gitArguments: ['show', `${MAIN_TIP}:${BOARD_CONSTITUTION_PATH}`], answeredAs: GIT_CALL_SHAPES.FILE_ON_BRANCH, filledIn: { [RECORDED_PLACEHOLDERS.TEXT]: text } },
  ];

  test('resolves to the tracked constitution, read from the main line, and to the installed default while none is tracked', async () => {
    const paths = await recordedGit.playStage(mainLineHolding('Example constitution.'), async () => pathsReadFor(BOARD_CONSTITUTION_PATH, jobOf('build', 'builder')));

    expect(paths).toEqual([BOARD_CONSTITUTION_PATH, defaultInstructionPathOf('builder')]);
    expect(pathsReadFor(null, jobOf('build', 'builder'))).toEqual([CONSTITUTION_DEFAULT_PATH, defaultInstructionPathOf('builder')]);
  });

  test('reads a constitution a pull or a merge brought to the main line at the next launch, as the main line has it', async () => {
    const readingOf = async (text: string) => recordedGit.playStage(
      mainLineHolding(text),
      async () => InstructionFiles.readingFor(repositoryDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH, jobOf('build', 'builder')),
    );
    const beforeThePull = await readingOf('Rule before the pull.');
    const afterThePull = await readingOf('Rule a pull brought.');

    expect([beforeThePull, afterThePull].map((reading) => (reading.verdict === 'read' ? reading.text.split('\n')[0] : reading.verdict)))
      .toEqual(['Rule before the pull.', 'Rule a pull brought.']);
  });
});

describeWhenGitIsRecorded('main\'s board constitution', () => {
  const MAIN_TIP = '1'.repeat(40);
  const BLOB = '2'.repeat(40);
  const tipRead = {
    gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_LINE}^{commit}`],
    answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
    filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: MAIN_TIP },
  };
  const blobArguments = ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${BOARD_CONSTITUTION_PATH}`];

  test('is its text and its blob id, both read from the main line\'s tip', async () => {
    const reading = await recordedGit.playStage([
      tipRead,
      { gitArguments: blobArguments, answeredAs: GIT_CALL_SHAPES.BLOB_OF_A_PATH, filledIn: { [RECORDED_PLACEHOLDERS.BLOB]: BLOB } },
      {
        gitArguments: ['show', `${MAIN_TIP}:${BOARD_CONSTITUTION_PATH}`],
        answeredAs:   GIT_CALL_SHAPES.FILE_ON_BRANCH,
        filledIn:     { [RECORDED_PLACEHOLDERS.TEXT]: '# Example Agency' },
      },
    ], async () => InstructionFiles.mainConstitutionOf(repositoryDirectory, MAIN_LINE));

    expect(reading).toEqual({ verdict: 'read', constitution: { path: BOARD_CONSTITUTION_PATH, markdown: '# Example Agency\n', blob: BLOB } });
  });

  test('at another path is read by that path and named by it', async () => {
    const reading = await recordedGit.playStage([
      tipRead,
      {
        gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${OTHER_CONSTITUTION_PATH}`],
        answeredAs:   GIT_CALL_SHAPES.BLOB_OF_A_PATH,
        filledIn:     { [RECORDED_PLACEHOLDERS.BLOB]: BLOB },
      },
      {
        gitArguments: ['show', `${MAIN_TIP}:${OTHER_CONSTITUTION_PATH}`],
        answeredAs:   GIT_CALL_SHAPES.FILE_ON_BRANCH,
        filledIn:     { [RECORDED_PLACEHOLDERS.TEXT]: '# Gaia' },
      },
    ], async () => InstructionFiles.mainConstitutionOf(repositoryDirectory, MAIN_LINE, OTHER_CONSTITUTION_PATH));

    expect(reading).toEqual({ verdict: 'read', constitution: { path: OTHER_CONSTITUTION_PATH, markdown: '# Gaia\n', blob: BLOB } });
  });

  test('is absent when the tip holds no such file, and unreadable when the main line does not resolve and is not checked out', async () => {
    const readMain = async () => InstructionFiles.mainConstitutionOf(repositoryDirectory, MAIN_LINE);
    const absent = await recordedGit.playStage([tipRead, { gitArguments: blobArguments, answeredAs: GIT_CALL_SHAPES.BLOB_OF_A_MISSING_PATH }], readMain);
    const otherBranchRead = {
      gitArguments: ['symbolic-ref', '--quiet', '--short', 'HEAD'],
      answeredAs:   GIT_CALL_SHAPES.CURRENT_BRANCH,
      filledIn:     { [RECORDED_PLACEHOLDERS.BRANCH]: 'example-feature' },
    };
    const missingTipRead = { ...tipRead, answeredAs: GIT_CALL_SHAPES.RESOLVED_MISSING_REVISION };
    const unresolved = await recordedGit.playStage([missingTipRead, otherBranchRead], readMain);

    expect(absent).toEqual({ verdict: 'absent' });
    expect(unresolved.verdict).toBe('unreadable');
  });

  test('is absent when the main line is checked out with no commit yet, and unreadable when another unborn branch is checked out', async () => {
    const readMain = async () => InstructionFiles.mainConstitutionOf(repositoryDirectory, MAIN_LINE);
    const unbornTipRead = { gitArguments: tipRead.gitArguments, answeredAs: GIT_CALL_SHAPES.UNBORN_BRANCH_COMMIT_UNRESOLVED };
    const headArguments = ['symbolic-ref', '--quiet', '--short', 'HEAD'];
    const headRead = (branch: string) => ({ gitArguments: headArguments, answeredAs: GIT_CALL_SHAPES.CURRENT_UNBORN_BRANCH, filledIn: { [RECORDED_PLACEHOLDERS.BRANCH]: branch } });
    const unborn = await recordedGit.playStage([unbornTipRead, headRead(MAIN_LINE)], readMain);
    const otherBranch = await recordedGit.playStage([unbornTipRead, headRead('example-feature')], readMain);

    expect(unborn).toEqual({ verdict: 'absent' });
    expect(otherBranch.verdict).toBe('unreadable');
  });
});

describe('the tracked files Customs V11 protects', () => {
  test('the tracked constitution once, and no data-folder file of the default lists', () => {
    expect(InstructionFiles.trackedInstructionPathsOf(BOARD_CONSTITUTION_PATH)).toEqual([BOARD_CONSTITUTION_PATH]);
    expect(InstructionFiles.trackedInstructionPathsOf(null)).toEqual([]);
  });

});
