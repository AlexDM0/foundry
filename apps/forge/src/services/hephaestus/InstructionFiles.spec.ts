/**
 * Which document a launch reads as an agent's instructions, and the constitution it carries as data. What matters: each of the six steps reads
 * a copy from the main line's tip, else the default where git confirms none or the checkout shows none, refused where git cannot answer; the
 * fixed three read the program's text; every job role has a document; the defaults name their step's Delivers and no hand-over.
 */
import {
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

import { FIXED_AGENTS }                                                               from '../../domain/tracker-model/@types/AgentInstructions.ts';
import type { Job, JobRole }                                                          from '../../domain/tracker-model/@types/Job.ts';
import { COPYABLE_AGENT_STEPS, type CopyableAgentStep }                               from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineDraftRecord }                                                   from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineSetup }                                                         from '../../domain/tracker-model/@types/PipelineSetup.ts';
import { DEFAULT_DELIVERS_OF_STEP }                                                   from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { InstructionNamesUtil }                                                       from '../../domain/tracker-model/utils/InstructionNamesUtil.ts';
import { PipelineUtil }                                                               from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { resourceFilePathOf }                                                         from '../../shared/ResourceFilePath.ts';
import { BOARD_CONSTITUTION_PATH, boardCopyPathOf, INSTRUCTIONS_FILE_NAMES_OF_STEPS } from '../../shared/constants/BoardDocuments.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit }                     from '../../testing/RecordedGit.ts';
import type { RecordedGitStep }                                                       from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }                             from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                                                  from '../../testing/ToolGuard.ts';
import {
  CONSTITUTION_DEFAULT_PATH,
  INSTALLED_AGENTS_FOLDER,
  InstructionFiles,
  defaultInstructionsPathOf,
  fixedInstructionsPathOf
} from './InstructionFiles.ts';

const recordedGit = useRecordedGit();

const MAIN_LINE = 'main';

const MAIN_TIP = '1'.repeat(40);

const OTHER_CONSTITUTION_PATH = 'docs/CONSTITUTION.md';

/** The template each default is installed from. */
const TEMPLATE_OF_STEP: Readonly<Record<CopyableAgentStep, string>> = {
  'spec':      'SpecWriterInstructions.md',
  'ticket':    'TicketWriterInstructions.md',
  'plan':      'PlannerInstructions.md',
  'builder':   'BuilderInstructions.md',
  'reviewer':  'ReviewerInstructions.md',
  're-review': 'ReReviewerInstructions.md',
};

/** The Delivers of each step in the pipeline the specification proposes, its Agent steps table. */
const SPECIFIED_DELIVERS_OF_STEP: Readonly<Record<CopyableAgentStep, readonly string[]>> = {
  'spec':      ['spec.md'],
  'ticket':    ['ticket.md'],
  'plan':      ['plan.md', 'illustration-*.html', 'notes-*.md'],
  'builder':   [],
  'reviewer':  [],
  're-review': [],
};

/** Every job role, so a role added without a document fails here. */
const EVERY_JOB_ROLE: Readonly<Record<JobRole, true>> = {
  'builder':              true,
  'reviewer':             true,
  're-reviewer':          true,
  'conflict-re-reviewer': true,
  'assistant':            true,
  'product-owner':        true,
  'pipeline-agent':       true,
  'spec-agent':           true,
  'plan-agent':           true,
  'ticket-writer':        true,
  'editing-agent':        true,
  'hook-agent':           true,
};

let repositoryDirectory = '';

function jobOf(kind: string, role: Job['role']): Readonly<Job> {
  return {
    id: 'J7', kind, role, ticketIds: ['012'], attempt: 1
  } as unknown as Readonly<Job>;
}

function writeRepositoryFile(path: string, text: string): void {
  mkdirSync(dirname(join(repositoryDirectory, path)), { recursive: true });
  writeFileSync(join(repositoryDirectory, path), text);
}

/** Each installed default holds its own name, so a reading shows which file it took. */
function writeEveryDefault(): void {
  writeRepositoryFile(CONSTITUTION_DEFAULT_PATH, 'constitution default\n');
  for (const agentStep of COPYABLE_AGENT_STEPS) writeRepositoryFile(defaultInstructionsPathOf(agentStep), `${agentStep} default\n`);
}

function templateOf(agentStep: CopyableAgentStep): string {
  return readFileSync(resourceFilePathOf('templates', TEMPLATE_OF_STEP[agentStep]), 'utf8');
}

const MAIN_TIP_READ: RecordedGitStep = {
  gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_LINE}^{commit}`],
  answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
  filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: MAIN_TIP },
};

function blobArgumentsOf(path: string): string[] {
  return ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${path}`];
}

/** The main line's tip holds `path` with `text`, as `git show` prints it. */
function mainLineHolding(path: string, text: string): RecordedGitStep[] {
  return [
    MAIN_TIP_READ,
    { gitArguments: blobArgumentsOf(path), answeredAs: GIT_CALL_SHAPES.BLOB_OF_A_PATH, filledIn: { [RECORDED_PLACEHOLDERS.BLOB]: '2'.repeat(40) } },
    { gitArguments: ['show', `${MAIN_TIP}:${path}`], answeredAs: GIT_CALL_SHAPES.FILE_ON_BRANCH, filledIn: { [RECORDED_PLACEHOLDERS.TEXT]: text } },
  ];
}

/** Git confirms the main line's tip holds no such file. */
function mainLineWithout(path: string): RecordedGitStep[] {
  return [MAIN_TIP_READ, { gitArguments: blobArgumentsOf(path), answeredAs: GIT_CALL_SHAPES.BLOB_OF_A_MISSING_PATH }];
}

/** A main line that does not resolve while another branch is checked out: git cannot say what it holds. */
const UNREADABLE_MAIN_LINE: RecordedGitStep[] = [
  { ...MAIN_TIP_READ, answeredAs: GIT_CALL_SHAPES.RESOLVED_MISSING_REVISION },
  { gitArguments: ['symbolic-ref', '--quiet', '--short', 'HEAD'], answeredAs: GIT_CALL_SHAPES.CURRENT_BRANCH, filledIn: { [RECORDED_PLACEHOLDERS.BRANCH]: 'example-feature' } },
];

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('instruction-files');
  writeEveryDefault();
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describe('whose instructions a job reads', () => {
  test('every job role but the editing agent reads one document: a step\'s, a hook\'s own or a fixed agent\'s', () => {
    const agentKinds = (Object.keys(EVERY_JOB_ROLE) as JobRole[]).map((role) => [role, InstructionFiles.instructionsAgentOf(jobOf('review', role))?.kind ?? null]);

    expect(agentKinds.filter(([, kind]) => kind === null)).toEqual([['editing-agent', null]]);
  });

  test('the Ticket step\'s agent reads the ticket step\'s document, and the editing agent of a hook\'s file reads none', () => {
    expect(InstructionFiles.instructionsAgentOf(jobOf('document-agent', 'ticket-writer'))).toEqual({ kind: 'step', agentStep: 'ticket' });
    expect(InstructionFiles.instructionsAgentOf(jobOf('document-agent', 'editing-agent'))).toBeNull();
  });

  test('each job reads its step\'s document, a build and a review by their kind where no role is stored', () => {
    expect([
      jobOf('build', 'builder'),
      jobOf('build', null),
      jobOf('review', 'reviewer'),
      jobOf('review', 're-reviewer'),
      jobOf('review', null),
      jobOf('document-agent', 'spec-agent'),
      jobOf('document-agent', 'plan-agent'),
    ].map((job) => InstructionFiles.instructionsAgentOf(job))).toEqual([
      { kind: 'step', agentStep: 'builder' },
      { kind: 'step', agentStep: 'builder' },
      { kind: 'step', agentStep: 'reviewer' },
      { kind: 'step', agentStep: 're-review' },
      { kind: 'step', agentStep: 'reviewer' },
      { kind: 'step', agentStep: 'spec' },
      { kind: 'step', agentStep: 'plan' },
    ]);
  });

  test('an Airlock agent reads the document of the role it stands in for, a conflict re-review Re-review\'s, and a merge none', () => {
    expect([
      jobOf('merge-agent', 'builder'),
      jobOf('merge-agent', 'reviewer'),
      jobOf('merge-agent', 're-reviewer'),
      jobOf('merge-agent', 'conflict-re-reviewer'),
      jobOf('merge', null),
    ].map((job) => InstructionFiles.instructionsAgentOf(job))).toEqual([
      { kind: 'step', agentStep: 'builder' },
      { kind: 'step', agentStep: 'reviewer' },
      { kind: 'step', agentStep: 're-review' },
      { kind: 'step', agentStep: 're-review' },
      null,
    ]);
  });

  test('the product owner, the pipeline agent and the Assistant read forge\'s fixed text, and no file of theirs is installed', () => {
    expect([jobOf('product-owner', 'product-owner'), jobOf('pipeline-agent', 'pipeline-agent'), jobOf('assistant', 'assistant')]
      .map((job) => InstructionFiles.instructionsAgentOf(job))).toEqual(FIXED_AGENTS.map((agent) => ({ kind: 'fixed', agent })));
    expect(Object.values(INSTRUCTIONS_FILE_NAMES_OF_STEPS)).toEqual(['spec-writer', 'ticket-writer', 'planner', 'builder', 'reviewer', 're-reviewer']);
  });
});

describe('the default a step reads while the main checkout shows no copy', () => {
  test.each([...COPYABLE_AGENT_STEPS])('%s reads forge\'s installed default, asking git nothing', async (agentStep) => {
    const reading = await recordedGit.playStage([], async () => InstructionFiles.instructionsReadingOf(repositoryDirectory, MAIN_LINE, { kind: 'step', agentStep }));

    expect(reading).toMatchObject({
      verdict: 'read', source: { kind: 'default', agentStep }, path: defaultInstructionsPathOf(agentStep), markdown: `${agentStep} default\n`
    });
  });

  test('the default a copy is made from is read whatever the board copied, asking git nothing', async () => {
    writeRepositoryFile(boardCopyPathOf('planner'), 'The board\'s planner.\n');
    const reading = await recordedGit.playStage([], async () => InstructionFiles.defaultInstructionsReadingOf(repositoryDirectory, 'plan'));

    expect(reading).toEqual({
      verdict:     'read',
      source:      { kind: 'default', agentStep: 'plan' },
      path:        defaultInstructionsPathOf('plan'),
      markdown:    'plan default\n',
      contentHash: InstructionFiles.contentHashOf('plan default\n'),
    });
  });

  test('the Ticket step\'s agent launches on forge\'s default ticket-writer.md, the constitution beside it as data', () => {
    expect(InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('document-agent', 'ticket-writer'))).toEqual({
      verdict:      'read',
      instructions: 'ticket default\n',
      constitution: 'constitution default\n',
      files:        [
        { path: defaultInstructionsPathOf('ticket'), contentHash: InstructionFiles.contentHashOf('ticket default\n') },
        { path: CONSTITUTION_DEFAULT_PATH, contentHash: InstructionFiles.contentHashOf('constitution default\n') },
      ],
    });
    expect(defaultInstructionsPathOf('ticket')).toBe(`${INSTALLED_AGENTS_FOLDER}/ticket-writer.md`);
  });

  test('the editing agent of a hook\'s file launches on no document and no constitution: forge\'s launch message is its brief', () => {
    expect(InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('document-agent', 'editing-agent'))).toEqual({
      verdict: 'read', instructions: '', constitution: null, files: []
    });
  });

  test('a missing default refuses the launch, naming the installed file', () => {
    rmSync(join(repositoryDirectory, defaultInstructionsPathOf('builder')));

    expect(InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('build', 'builder')))
      .toEqual({ verdict: 'instructions-missing', path: defaultInstructionsPathOf('builder') });
  });
});

describeWhenGitIsRecorded('a board\'s copy, read from the main line', () => {
  test.each([...COPYABLE_AGENT_STEPS])('%s reads the copy the main line\'s tip holds, never the checkout\'s text', async (agentStep) => {
    const copyPath = boardCopyPathOf(INSTRUCTIONS_FILE_NAMES_OF_STEPS[agentStep]);
    writeRepositoryFile(copyPath, 'The checkout\'s text, never read.\n');
    const reading = await recordedGit.playStage(
      mainLineHolding(copyPath, `The board's ${agentStep}.`),
      async () => InstructionFiles.instructionsReadingOf(repositoryDirectory, MAIN_LINE, { kind: 'step', agentStep }),
    );

    expect(reading).toMatchObject({
      verdict: 'read', source: { kind: 'board-copy', agentStep }, path: copyPath, markdown: `The board's ${agentStep}.\n`
    });
  });

  test('a copy the main checkout does not show is read from the main line once a version committed the board\'s documents', async () => {
    const copyPath = boardCopyPathOf(INSTRUCTIONS_FILE_NAMES_OF_STEPS.builder);
    const reading = await recordedGit.playStage(
      mainLineHolding(copyPath, 'The board\'s builder.'),
      async () => InstructionFiles.instructionsReadingOf(repositoryDirectory, MAIN_LINE, { kind: 'step', agentStep: 'builder' }, true),
    );

    expect(reading).toMatchObject({ verdict: 'read', source: { kind: 'board-copy', agentStep: 'builder' }, markdown: 'The board\'s builder.\n' });
  });

  test.each([...COPYABLE_AGENT_STEPS])('%s reads the default again where git confirms the main line holds no copy', async (agentStep) => {
    const copyPath = boardCopyPathOf(INSTRUCTIONS_FILE_NAMES_OF_STEPS[agentStep]);
    writeRepositoryFile(copyPath, 'A copy on a branch only.\n');
    const reading = await recordedGit.playStage(
      mainLineWithout(copyPath),
      async () => InstructionFiles.instructionsReadingOf(repositoryDirectory, MAIN_LINE, { kind: 'step', agentStep }),
    );

    expect(reading).toMatchObject({ verdict: 'read', source: { kind: 'default', agentStep }, markdown: `${agentStep} default\n` });
  });

  test.each([...COPYABLE_AGENT_STEPS])('%s is refused, naming the copy, where git cannot read the main line', async (agentStep) => {
    const copyPath = boardCopyPathOf(INSTRUCTIONS_FILE_NAMES_OF_STEPS[agentStep]);
    writeRepositoryFile(copyPath, 'A copy.\n');
    const reading = await recordedGit.playStage(
      UNREADABLE_MAIN_LINE,
      async () => InstructionFiles.instructionsReadingOf(repositoryDirectory, MAIN_LINE, { kind: 'step', agentStep }),
    );

    expect(reading).toEqual({ verdict: 'main-line-unreadable', path: copyPath });
  });

  test('the Ticket step\'s agent launches on the main line\'s copy of ticket-writer.md', async () => {
    const copyPath = boardCopyPathOf('ticket-writer');
    writeRepositoryFile(copyPath, 'A copy.\n');
    const reading = await recordedGit.playStage(
      mainLineHolding(copyPath, 'Write the ticket with care.'),
      async () => InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('document-agent', 'ticket-writer')),
    );

    expect(reading).toMatchObject({ verdict: 'read', instructions: 'Write the ticket with care.\n', constitution: 'constitution default\n' });
  });

  test('a launch records the copy\'s path and the full SHA-256 of the text it was given', async () => {
    const copyPath = boardCopyPathOf('builder');
    writeRepositoryFile(copyPath, 'A copy.\n');
    const reading = await recordedGit.playStage(
      mainLineHolding(copyPath, 'Build with care.'),
      async () => InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('build', 'builder')),
    );

    expect(reading.verdict === 'read' ? reading.files : reading).toEqual([
      { path: copyPath, contentHash: InstructionFiles.contentHashOf('Build with care.\n') },
      { path: CONSTITUTION_DEFAULT_PATH, contentHash: InstructionFiles.contentHashOf('constitution default\n') },
    ]);
    expect(InstructionFiles.contentHashOf('Build with care.\n')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('the fixed agents', () => {
  test.each([...FIXED_AGENTS])('%s reads the program\'s own text, and the launch records no file for it', (agent) => {
    const job = jobOf(agent, agent);
    const reading = InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, job);

    expect(reading).toMatchObject({ verdict: 'read', instructions: readFileSync(fixedInstructionsPathOf(agent), 'utf8') });
    expect(reading.verdict === 'read' ? reading.files.map((file) => file.path) : reading).toEqual(agent === 'pipeline-agent' ? [CONSTITUTION_DEFAULT_PATH] : []);
  });

  test.each([...FIXED_AGENTS])('%s reads the program\'s text whatever a setup\'s draft holds', (agent) => {
    const draftInstructions = { instructions: [{ kind: 'file', path: 'docs/example.md' }] };
    const draftAgents = { productOwner: draftInstructions, pipelineAgent: draftInstructions, assistant: draftInstructions };
    const setup = { agentJobId: 'J7', constitution: { markdown: '# Draft' }, draft: { agents: draftAgents } };
    const reading = InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf(agent, agent), { setup: setup as unknown as Readonly<PipelineSetup> });

    expect(reading).toMatchObject({ verdict: 'read', instructions: readFileSync(fixedInstructionsPathOf(agent), 'utf8') });
  });
});

describe('the constitution a launch carries as data', () => {
  test('goes to every step\'s agent whose Context names it, as forge proposes, and the pipeline agent, and to none of the product owner and the Assistant', () => {
    const constitutionOf = (job: Readonly<Job>) => {
      const reading = InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, job);
      return reading.verdict === 'read' ? reading.constitution : reading.verdict;
    };

    expect([
      jobOf('build', 'builder'),
      jobOf('review', 'reviewer'),
      jobOf('review', 're-reviewer'),
      jobOf('merge-agent', 'conflict-re-reviewer'),
      jobOf('document-agent', 'spec-agent'),
      jobOf('document-agent', 'plan-agent'),
      jobOf('pipeline-agent', 'pipeline-agent'),
    ].map(constitutionOf)).toEqual(Array.from({ length: 7 }, () => 'constitution default\n'));
    expect([jobOf('product-owner', 'product-owner'), jobOf('assistant', 'assistant')].map(constitutionOf)).toEqual([null, null]);
  });

  test('goes to no step\'s agent whose Context does not name it, a reviewer with the constitution taken out among them, and the launch records no file for it', () => {
    const reading = InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('review', 'reviewer'), { stepContextNamesTheConstitution: false });

    expect(reading).toMatchObject({ verdict: 'read', instructions: 'reviewer default\n', constitution: null });
    expect(reading.verdict === 'read' ? reading.files.map((file) => file.path) : reading).not.toContain(CONSTITUTION_DEFAULT_PATH);
  });

  test('goes to the pipeline agent whatever a step\'s Context names', () => {
    const reading = InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('pipeline-agent', 'pipeline-agent'), { stepContextNamesTheConstitution: false });

    expect(reading).toMatchObject({ verdict: 'read', constitution: 'constitution default\n' });
  });

  test('is never part of the instructions', () => {
    const reading = InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('build', 'builder'));

    expect(reading).toMatchObject({ verdict: 'read', instructions: 'builder default\n', constitution: 'constitution default\n' });
  });

  test('a missing installed default refuses the launch, naming it', () => {
    rmSync(join(repositoryDirectory, CONSTITUTION_DEFAULT_PATH));

    expect(InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, jobOf('build', 'builder')))
      .toEqual({ verdict: 'instructions-missing', path: CONSTITUTION_DEFAULT_PATH });
  });
});

describeWhenGitIsRecorded('the board\'s constitution as data', () => {
  test('is the tracked constitution as the main line holds it, and the installed default where git confirms none', async () => {
    const tracked = await recordedGit.playStage(
      mainLineHolding(BOARD_CONSTITUTION_PATH, 'Main line rule.'),
      async () => InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH, jobOf('build', 'builder')),
    );
    const confirmedNone = await recordedGit.playStage(
      mainLineWithout(BOARD_CONSTITUTION_PATH),
      async () => InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH, jobOf('build', 'builder')),
    );

    expect([tracked, confirmedNone].map((reading) => (reading.verdict === 'read' ? reading.constitution : reading.verdict)))
      .toEqual(['Main line rule.\n', 'constitution default\n']);
  });

  test('a main line git cannot read refuses the launch naming the board\'s constitution, never reading the default in its place', async () => {
    const reading = await recordedGit.playStage(
      UNREADABLE_MAIN_LINE,
      async () => InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH, jobOf('build', 'builder')),
    );

    expect(reading).toEqual({ verdict: 'instructions-missing', path: BOARD_CONSTITUTION_PATH });
  });
});

describe('a pipeline agent\'s constitution', () => {
  const PIPELINE_AGENT_JOB = jobOf('pipeline-agent', 'pipeline-agent');

  /** Only the fields the reading looks at: which session the record holds, and the constitution its draft writes. */
  function setupServing(agentJobId: string | null, constitution: string | null): { setup: Readonly<PipelineSetup>; setupDraft: Readonly<PipelineDraftRecord> } {
    const written = { document: { kind: 'constitution' }, change: { kind: 'write', markdown: constitution }, mainBlobWhenStarted: null };
    const boardDocumentChanges = constitution === null ? [] : [written];
    return { setup: { agentJobId } as unknown as Readonly<PipelineSetup>, setupDraft: { boardDocumentChanges } as unknown as Readonly<PipelineDraftRecord> };
  }

  function constitutionOf(job: Readonly<Job>, serving: ReturnType<typeof setupServing> | null): string | null {
    const reading = InstructionFiles.launchReadingFor(repositoryDirectory, MAIN_LINE, null, job, serving ?? { setup: null });
    if (reading.verdict !== 'read') throw new Error(`the reading was ${reading.verdict} of ${reading.path}`);
    return reading.constitution;
  }

  test('is the installed default where no setup record serves it', () => {
    expect(constitutionOf(PIPELINE_AGENT_JOB, null)).toBe('constitution default\n');
    expect(constitutionOf(PIPELINE_AGENT_JOB, setupServing('J99', 'Another session\'s draft.'))).toBe('constitution default\n');
  });

  test('served by the open record, is the record\'s draft, and none while nothing is drafted', () => {
    expect(constitutionOf(PIPELINE_AGENT_JOB, setupServing(PIPELINE_AGENT_JOB.id, '# Draft constitution'))).toBe('# Draft constitution');
    expect(constitutionOf(PIPELINE_AGENT_JOB, setupServing(PIPELINE_AGENT_JOB.id, null))).toBeNull();
  });

  test('any other agent reads its constitution file whatever the record holds', () => {
    expect(constitutionOf(jobOf('build', 'builder'), setupServing('J7', 'Draft.'))).toBe('constitution default\n');
  });
});

describe('forge\'s six defaults', () => {
  test.each([...COPYABLE_AGENT_STEPS])('%s names under "What you deliver" exactly the Delivers the specification proposes for its step', (agentStep) => {
    expect(InstructionNamesUtil.deliveredNamesOf(templateOf(agentStep))).toEqual([...SPECIFIED_DELIVERS_OF_STEP[agentStep]]);
    expect(InstructionNamesUtil.namesItsDeliveries(templateOf(agentStep))).toBe(SPECIFIED_DELIVERS_OF_STEP[agentStep].length > 0);
  });

  test('agree with the Delivers of the pipeline forge proposes for every step', () => {
    const disagreeing = COPYABLE_AGENT_STEPS.filter((agentStep) => {
      const proposed = DEFAULT_DELIVERS_OF_STEP[agentStep].map((entry) => entry.fileName);
      return JSON.stringify(proposed) !== JSON.stringify(InstructionNamesUtil.deliveredNamesOf(templateOf(agentStep)));
    });

    expect(disagreeing).toEqual([]);
  });

  test.each([...COPYABLE_AGENT_STEPS])('%s names no hand-over, no review file, no budget of calls and no placeholder of a job', (agentStep) => {
    const text = templateOf(agentStep);

    expect(text).not.toMatch(/hand-over|handover|review\.md|\bcalls\b|\{\{/i);
  });
});

describe('the path an old record\'s entry names', () => {
  test('a pipeline that names no constitution reads the one agents read on the board, and a draft that names one reads its own', () => {
    const constitution = { kind: 'constitution' } as const;
    expect(InstructionFiles.instructionPathOf(null, constitution, BOARD_CONSTITUTION_PATH)).toBe(BOARD_CONSTITUTION_PATH);
    expect(InstructionFiles.instructionPathOf(null, constitution, null)).toBe(CONSTITUTION_DEFAULT_PATH);
    expect(InstructionFiles.instructionPathOf({ ...PipelineUtil.minimalPipelineOf(), constitution: { path: 'docs/constitution.md' } }, constitution, BOARD_CONSTITUTION_PATH))
      .toBe('docs/constitution.md');
  });

  test('a role\'s default brief is the document the role reads now', () => {
    expect(InstructionFiles.instructionPathOf(null, { kind: 'default-brief', role: 'conflictReReviewer' }, null)).toBe(defaultInstructionsPathOf('re-review'));
    expect(InstructionFiles.instructionPathOf(null, { kind: 'default-brief', role: 'assistant' }, null)).toBe(fixedInstructionsPathOf('assistant'));
  });

  test.each([
    ['productOwner', 'product-owner'],
    ['pipelineAgent', 'pipeline-agent'],
    ['assistant', 'assistant'],
  ] as const)('the default brief of %s shows the program\'s text, asking git nothing', async (role, agent) => {
    const path = InstructionFiles.instructionPathOf(null, { kind: 'default-brief', role }, null);
    const text = await recordedGit.playStage([], async () => InstructionFiles.fileTextOf(repositoryDirectory, MAIN_TIP, path));

    expect(text).toBe(readFileSync(fixedInstructionsPathOf(agent), 'utf8'));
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
