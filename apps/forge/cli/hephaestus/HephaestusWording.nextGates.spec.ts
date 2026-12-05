/**
 * Every launch that may change the code names, in its first message and in the message that resumes it, exactly the gates of the next gate
 * step after its run, in that step's order: Build gates, Review gates and Airlock merge each place other gates, so a gate of another step
 * shows. The step is read from the record as the launch reads it, never from the message's own list.
 */
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join }                                 from 'node:path';
import { describe, expect, test }               from 'bun:test';

import type { RedHandoffFacts }                           from '../../src/adapters/red-handoff/RedHandoffIngestion.ts';
import type { HookPointName }                             from '../../src/domain/tracker-model/@types/HookPoint.ts';
import type { Job }                                       from '../../src/domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline, GateDefinition, Hook }     from '../../src/domain/tracker-model/@types/Pipeline.ts';
import { agentHookOf }                                    from '../../src/domain/tracker-model/testing/HookRunWorld.ts';
import { PipelineDefinitionUtil }                         from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { AirlockFacts, JobLaunchFacts }              from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import { jobFolderIn }                                    from '../../src/services/hephaestus/HephaestusFiles.ts';
import { JobNextGateSteps, type NextGateStepBoard }       from '../../src/services/hephaestus/JobNextGateSteps.ts';
import { JobResumption }                                  from '../../src/services/hephaestus/JobResumption.ts';
import { RedHandoff }                                     from '../../src/services/hephaestus/RedHandoff.ts';
import { SessionLabelledData }                            from '../../src/services/hephaestus/SessionLabelledData.ts';
import type { SessionPlace }                              from '../../src/services/hephaestus/SessionPlace.ts';
import { resourceFilePathOf }                             from '../../src/shared/ResourceFilePath.ts';
import { fakeAgentAdapter }                               from '../../src/testing/FakeAgentAdapter.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../src/testing/ScratchWorkspace.ts';
import { HephaestusWording }                              from './HephaestusWording.ts';

const PROMPT_FILLS = fakeAgentAdapter().promptFills;

const BUILD_GATES = ['unit-tests', 'lint'];
const REVIEW_GATES = ['lint', 'end-to-end', 'unit-tests'];
const MERGE_GATES = ['types', 'end-to-end'];

function gateOf(gateId: GateDefinition['gateId'], name: string): GateDefinition {
  return {
    gateId,
    name,
    folder:                null,
    command:               `bun run ${name}`,
    fixCommand:            null,
    network:               { kind: 'does-not-reach' },
    writesOutsideWorktree: [],
    definedBy:             [],
    forgeOnly:             false,
  };
}

function appliedPipelineOf(reviewPhaseIsOn: boolean): AppliedPipeline {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.reviewPhase.enabled = reviewPhaseIsOn;
  definition.gates = [gateOf('gate-1', 'unit-tests'), gateOf('gate-2', 'lint'), gateOf('gate-3', 'end-to-end'), gateOf('gate-4', 'types')];
  definition.buildPhase.buildGates.placedGateIds = ['gate-1', 'gate-2'];
  definition.reviewPhase.reviewGates.placedGateIds = ['gate-2', 'gate-3', 'gate-1'];
  definition.mergePhase.airlockMerge.placedGateIds = ['gate-4', 'gate-3'];
  return { definition, boardSettings: { formatVersion: 1 } };
}

type StubBoard = NextGateStepBoard & { logRecordsSoFar: () => [] };

/** The hook of a hook job's run and the hook point its ticket waits at; none unless a spec sets them. */
interface StubWait {
  hook:      Hook | null;
  hookPoint: HookPointName | null;
}

function boardOf(jobs: readonly Readonly<Job>[], reviewRuns = true, wait: StubWait = { hook: null, hookPoint: null }): StubBoard {
  const applied = appliedPipelineOf(reviewRuns);
  return {
    appliedPipeline:   () => applied,
    jobs:              () => [...jobs],
    reviewIsSetFor:    () => reviewRuns,
    logRecordsSoFar:   () => [],
    hookOfRun:         () => wait.hook,
    hookPointOfTicket: () => (wait.hookPoint === null ? null : {
      hookPoint: wait.hookPoint, entry: 'built', pipelineVersion: 1, enteredAt: '', handedOver: null
    }),
    ticketPipelineViewOfJob: () => applied.definition,
  } as unknown as StubBoard;
}

function jobOf(fields: Partial<Job>): Readonly<Job> {
  return {
    id: 'J4', kind: 'build', role: 'builder', ticketIds: ['012'], attempt: 1, parentJobId: null, target: 'main', state: 'running', childInstance: 1, ...fields,
  } as unknown as Readonly<Job>;
}

/** The gates a message names as the agent's to run, in the order it names them. */
function namedGatesOf(message: string): string[] {
  return [...message.matchAll(/^\d+\. `([^`]+)`: `/gm)].map((match) => match[1] ?? '');
}

const TICKET = {
  id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
};

function factsOf(board: StubBoard, job: Readonly<Job>, fields: Partial<JobLaunchFacts>, fixesAMerge = false): JobLaunchFacts {
  return {
    tickets:                [TICKET],
    nextGateStep:           JobNextGateSteps.nextGateStepOfJob(board, job, fixesAMerge),
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions:           '',
    confinement:            'confined',
    ...fields,
  };
}

function firstMessageOf(job: Readonly<Job>, facts: JobLaunchFacts): string {
  return HephaestusWording.launchTextOf(job, facts, PROMPT_FILLS).firstMessage;
}

/** A session that starts in the project's folder, which reads every gate's folder as stored. */
const ROOT_PLACE: SessionPlace = {
  checkout: '/example-agency/storefront', workingDirectory: '/example-agency/storefront', holdsRepository: true, projectFolderFromStart: ''
};

const RESUME_MESSAGES = {
  resumeMessage:       'Example resume message',
  redHandoffMessageOf: () => 'Example red handoff message',
  nextGatesLinesOf:    HephaestusWording.nextGatesLinesOf,
};

function resumeLineOf(board: StubBoard, job: Readonly<Job>): string {
  const line = JobResumption.resumeLineOf('/example-agency/tracker', board, { ...job, childInstance: 2, interruption: 'talos-lost' }, RESUME_MESSAGES, () => ROOT_PLACE);
  if (typeof line !== 'string') throw new Error('the resume line could not be read');
  return line;
}

/** The line of a session resumed to fix its red handoff, read from the handoff's facts in a scratch tracker. */
function redHandoffResumeLineOf(board: StubBoard, job: Readonly<Job>, kind: RedHandoffFacts['kind']): string {
  const trackerDirectory = createScratchDirectory('next-gates-red-resume');
  try {
    const jobFolder = jobFolderIn(trackerDirectory, job.id);
    mkdirSync(jobFolder, { recursive: true });
    RedHandoff.writeRedHandoff(jobFolder, {
      kind,
      name:                kind === 'merge-conflict' ? 'main' : 'unit-tests',
      command:             kind === 'merge-conflict' ? null : 'bun run unit-tests',
      fixCommand:          null,
      commit:              'example-commit',
      exitCode:            kind === 'merge-conflict' ? null : 1,
      gateFailureNotePath: RedHandoff.gateFailureNotePathOf(jobFolder),
      fullLogPath:         null,
      resume:              1,
      resumesAllowed:      2,
      callBudget:          30,
      interruptedInstance: 1,
      ...kind === 'merge-conflict' ? { mergedTip: 'example-main-tip' } : {},
    }, 'expected 2, received 3');
    const line = JobResumption.resumeLineOf(trackerDirectory, board, { ...job, childInstance: 2, interruption: 'handoff-red' }, RESUME_MESSAGES, () => ROOT_PLACE);
    if (typeof line !== 'string') throw new Error('the red handoff could not be read');
    return line;
  } finally {
    removeScratchDirectory(trackerDirectory);
  }
}

const BUILD_PROMPT = readFileSync(resourceFilePathOf('prompts', 'BuildPrompt.md'), 'utf8');
const REVIEW_PROMPT = readFileSync(resourceFilePathOf('prompts', 'ReviewPrompt.md'), 'utf8');

describe('the builder', () => {
  const builder = jobOf({});
  const board = boardOf([builder]);

  test('is told Build gates in its first message, and again when it is resumed', () => {
    expect(namedGatesOf(firstMessageOf(builder, factsOf(board, builder, { instructions: BUILD_PROMPT })))).toEqual(BUILD_GATES);
    expect(namedGatesOf(resumeLineOf(board, builder))).toEqual(BUILD_GATES);
  });

  test('is told Build gates in each round of work returned to it before the review', () => {
    const returned = factsOf(board, builder, { targetCatchUp: { handover: null, resume: 1, resumesAllowed: 2 } });
    expect(namedGatesOf(firstMessageOf(builder, returned))).toEqual(BUILD_GATES);
  });

  test('that fixes the merge of the main line is told Build gates, once, though its instruction files name no gates', () => {
    const lineMergeConflict = {
      mainLine: 'main', mainTip: '4f2a9c1', trackBranch: 'track-checkout', conflictedFiles: ['src/Basket.ts']
    };
    const message = firstMessageOf(builder, factsOf(board, builder, { lineMergeConflict, instructions: '## The ticket\n\n{{ticketBody}}' }, true));
    expect(JobNextGateSteps.codeChangingRunOf(board, builder, true)).toBe('builder-fixes-the-merge');
    expect(namedGatesOf(message)).toEqual(BUILD_GATES);
  });

  test('resumed to fix a red gate, or a merge of the target that conflicted, is told Build gates after the handoff', () => {
    for (const kind of ['gate', 'merge-conflict'] as const) {
      const line = redHandoffResumeLineOf(board, builder, kind);
      expect(line.startsWith('Example red handoff message')).toBe(true);
      expect(namedGatesOf(line)).toEqual(BUILD_GATES);
    }
  });
});

describe('the reviewer', () => {
  const reviewer = jobOf({ id: 'J5', kind: 'review', role: 'reviewer' });
  const board = boardOf([reviewer]);

  test('is told Review gates in its first message, and again when it is resumed', () => {
    expect(namedGatesOf(firstMessageOf(reviewer, factsOf(board, reviewer, { instructions: REVIEW_PROMPT })))).toEqual(REVIEW_GATES);
    expect(namedGatesOf(resumeLineOf(board, reviewer))).toEqual(REVIEW_GATES);
  });

  test('that fixes its own findings is told Review gates, never a gate of Airlock merge', () => {
    const reviewFindings = {
      round: 1, itemsNotHolding: ['A1'], findings: [], resume: 1, resumesAllowed: 2
    };
    expect(namedGatesOf(firstMessageOf(reviewer, factsOf(board, reviewer, { reviewFindings })))).toEqual(REVIEW_GATES);
  });

  test('given work a gate returned after the review is told Review gates when resumed with the red handoff', () => {
    expect(namedGatesOf(redHandoffResumeLineOf(board, reviewer, 'gate'))).toEqual(REVIEW_GATES);
  });

  test('on a ticket that runs no review is told that Review gates is off, and no gate', () => {
    const offBoard = boardOf([reviewer], false);
    const message = firstMessageOf(reviewer, factsOf(offBoard, reviewer, { instructions: REVIEW_PROMPT }));
    expect(namedGatesOf(message)).toEqual([]);
    expect(message).toContain('Review gates is off, so no gate runs next on your commits.');
  });
});

describe('an agent at the merge', () => {
  const mergeJob = jobOf({
    id: 'J8', kind: 'merge', role: null, state: 'merging'
  });
  const airlock: AirlockFacts = {
    worktree:        '/example-agency/storefront/.example-worktrees/airlock',
    branchTip:       '1111111111111111111111111111111111111111',
    targetTip:       '2222222222222222222222222222222222222222',
    phase:           'resolving',
    conflictedFiles: ['basket.ts'],
    redHandoff:      null,
    resumesSession:  true,
  };

  test('that resolves a conflict is told the merge\'s gates when resumed into the Airlock, and as a fresh agent in its place', () => {
    const fixer = jobOf({
      id: 'J9', kind: 'merge-agent', role: 'builder', parentJobId: 'J8'
    });
    const board = boardOf([mergeJob, fixer]);
    expect(namedGatesOf(firstMessageOf(fixer, factsOf(board, fixer, { airlock })))).toEqual(MERGE_GATES);
    expect(namedGatesOf(firstMessageOf(fixer, factsOf(board, fixer, { airlock: { ...airlock, resumesSession: false }, instructions: BUILD_PROMPT })))).toEqual(MERGE_GATES);
    expect(namedGatesOf(resumeLineOf(board, fixer))).toEqual(MERGE_GATES);
  });

  test('that re-reviews the resolution is told the merge\'s gates', () => {
    const reReviewer = jobOf({
      id: 'J9', kind: 'merge-agent', role: 'conflict-re-reviewer', parentJobId: 'J8'
    });
    const board = boardOf([mergeJob, reReviewer]);
    expect(namedGatesOf(firstMessageOf(reReviewer, factsOf(board, reReviewer, { airlock: { ...airlock, phase: 're-reviewing' } })))).toEqual(MERGE_GATES);
    expect(namedGatesOf(resumeLineOf(board, reReviewer))).toEqual(MERGE_GATES);
  });
});

describe('the bring-up', () => {
  const bringUp = jobOf({ id: 'J7', kind: 'bring-up', role: 'reviewer' });
  const bringUpFacts = { mainLineCommit: '4f2a9c1', branch: 'ticket-012', worktree: '/example-agency/storefront/.example-worktrees/ticket-012' };

  test('is told Review gates where the ticket runs a review, in its first message and when resumed, with what it merges', () => {
    const board = boardOf([bringUp]);
    const message = firstMessageOf(bringUp, factsOf(board, bringUp, { bringUp: bringUpFacts }));
    expect(namedGatesOf(message)).toEqual(REVIEW_GATES);
    for (const fact of ['4f2a9c1', 'ticket-012', bringUpFacts.worktree]) expect(message).toContain(fact);
    expect(message).not.toMatch(/\{\{\w+\}\}/);
    expect(namedGatesOf(resumeLineOf(board, bringUp))).toEqual(REVIEW_GATES);
  });

  test('is told Build gates where the ticket runs no review', () => {
    const builderBringUp = jobOf({ id: 'J7', kind: 'bring-up', role: 'builder' });
    const board = boardOf([builderBringUp], false);
    expect(namedGatesOf(firstMessageOf(builderBringUp, factsOf(board, builderBringUp, { bringUp: bringUpFacts })))).toEqual(BUILD_GATES);
    expect(namedGatesOf(resumeLineOf(board, builderBringUp))).toEqual(BUILD_GATES);
  });
});

describe('a session resumed on a tracker in a folder of its repository', () => {
  test('is told each gate\'s folder from the worktree\'s root it starts at, a gate with no folder in the project\'s', () => {
    const builder = jobOf({});
    const board = boardOf([builder]);
    const worktree = '/example-agency/storefront/.example-worktrees/ticket-012';
    const place: SessionPlace = {
      checkout: worktree, workingDirectory: worktree, holdsRepository: true, projectFolderFromStart: 'apps/shop'
    };
    const line = JobResumption.resumeLineOf('/example-agency/tracker', board, { ...builder, childInstance: 2, interruption: 'talos-lost' }, RESUME_MESSAGES, () => place);
    if (typeof line !== 'string') throw new Error('the resume line could not be read');
    expect(namedGatesOf(line)).toEqual(BUILD_GATES);
    expect(line).toContain('`bun run unit-tests` (in `apps/shop`)');
    expect(line).toContain('`bun run lint` (in `apps/shop`)');
  });
});

describe('a hook that may change the code', () => {
  const hookRun = jobOf({
    id: 'J6', kind: 'agent-hook', role: 'hook-agent', hookId: 'hook-1'
  });
  const inTheWorktree = agentHookOf('hook-1', { codeAccess: 'worktree' });
  const agentHook = {
    hookName:       'Example tidy-up',
    ticketId:       '012',
    hookPoint:      'after-the-build',
    code:           { commit: 'example-commit', folder: '/example-agency/storefront/.example-worktrees/ticket-012', changesCode: true },
    constitution:   null,
    artifactFolder: '/example-agency/storefront/.example-worktrees/hatch/J6/hand-over',
    delivers:       [],
  } as const;

  test.each([
    ['after-the-build', BUILD_GATES],
    ['after-the-review', REVIEW_GATES],
  ] as const)('%s is told the gates of its hook point\'s phase in its first message, when resumed, and after its red handoff', (hookPoint, gates) => {
    const board = boardOf([hookRun], true, { hook: inTheWorktree, hookPoint });
    expect(JobNextGateSteps.codeChangingRunOf(board, hookRun)).toBe(hookPoint === 'after-the-build' ? 'hook-after-the-build' : 'hook-after-the-review');
    expect(namedGatesOf(firstMessageOf(hookRun, factsOf(board, hookRun, { agentHook: { ...agentHook, hookPoint } })))).toEqual(gates);
    expect(namedGatesOf(resumeLineOf(board, hookRun))).toEqual(gates);
    expect(namedGatesOf(redHandoffResumeLineOf(board, hookRun, 'gate'))).toEqual(gates);
  });

  test('is told no gate when it only reads the code', () => {
    const board = boardOf([hookRun], true, { hook: agentHookOf('hook-1', { codeAccess: 'snapshot' }), hookPoint: 'after-the-build' });
    expect(JobNextGateSteps.nextGateStepOfJob(board, hookRun)).toBeNull();
    expect(resumeLineOf(board, hookRun)).toBe('Example resume message');
  });
});

describe('work a blocking hook returned', () => {
  const returnedWork = { hookName: 'Example architecture check', hookPoint: 'after-the-build', findings: ['Example Basket reads the clock.'] } as const;

  test('names the hook and its findings to the builder before the review, with Build gates', () => {
    const builder = jobOf({});
    const message = firstMessageOf(builder, factsOf(boardOf([builder]), builder, { returnedWork, targetCatchUp: { handover: null, resume: 1, resumesAllowed: 2 } }));
    expect(message).toContain('The hook "Example architecture check" said no while #012 waited after the build.');
    expect(message).toContain('- Example Basket reads the clock.');
    expect(namedGatesOf(message)).toEqual(BUILD_GATES);
  });

  test('names the hook to the reviewer after the review, with Review gates, in place of a review that did not hold', () => {
    const reviewer = jobOf({ id: 'J5', kind: 'review', role: 'reviewer' });
    const reviewFindings = {
      round: 1, itemsNotHolding: [], findings: [], resume: 1, resumesAllowed: 2
    };
    const facts = factsOf(boardOf([reviewer]), reviewer, { returnedWork: { ...returnedWork, hookPoint: 'after-the-review', findings: [] }, reviewFindings });
    const message = firstMessageOf(reviewer, facts);
    expect(message).toContain('The hook gave no findings.');
    expect(message).toContain('end with your review report again');
    expect(message).not.toContain('does not hold');
    expect(namedGatesOf(message)).toEqual(REVIEW_GATES);
  });
});

describe('a job that changes no code', () => {
  test('is told no gate when it is resumed', () => {
    const productOwner = jobOf({ id: 'J2', kind: 'product-owner', role: 'product-owner' });
    expect(resumeLineOf(boardOf([productOwner]), productOwner)).toBe('Example resume message');
  });

  test('never reads where its session starts, so its resume makes no folder for it', () => {
    const productOwner = jobOf({ id: 'J2', kind: 'product-owner', role: 'product-owner' });
    let placeWasRead = false;
    const placeOf = (): SessionPlace => {
      placeWasRead = true;
      return ROOT_PLACE;
    };
    JobResumption.resumeLineOf('/example-agency/tracker', boardOf([productOwner]), { ...productOwner, childInstance: 2, interruption: 'talos-lost' }, RESUME_MESSAGES, placeOf);
    expect(placeWasRead).toBe(false);
  });
});

describe('the prompts and templates under resources', () => {
  test('list no gate of their own: each names the gates by the one placeholder the launch fills from the record', () => {
    const resourcesFolder = resourceFilePathOf('prompts', '..');
    const files = readdirSync(resourcesFolder, { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith('.md'));
    const namingTheirOwn = files.filter((path) => /\{\{(?:gateList|checksLine)\}\}|checks line/i.test(readFileSync(join(resourcesFolder, path), 'utf8')));
    const namingThePlaceholder = files.filter((path) => readFileSync(join(resourcesFolder, path), 'utf8').includes('{{nextGates}}'));

    expect(namingTheirOwn).toEqual([]);
    expect(namingThePlaceholder.sort()).toEqual(['prompts/BuildPrompt.md', 'prompts/ReviewPrompt.md']);
  });
});

describe('the constitution in a resuming message', () => {
  test('follows the gates of a resumed instance whose launch found it changed, and nothing follows them when it did not', () => {
    const trackerDirectory = createScratchDirectory('next-gates-constitution-resume');
    try {
      const job = jobOf({});
      const board = boardOf([job]);
      const resumed = { ...job, childInstance: 2, interruption: 'talos-lost' } as unknown as Readonly<Job>;
      const lineOf = (): unknown => JobResumption.resumeLineOf(trackerDirectory, board, resumed, RESUME_MESSAGES, () => ROOT_PLACE);
      expect(lineOf()).not.toContain('Example rule');

      SessionLabelledData.storeResumeNotice(jobFolderIn(trackerDirectory, job.id), 2, '\n\n## The constitution of the board\n\nExample rule.\n');

      expect(String(lineOf()).endsWith('\n\n## The constitution of the board\n\nExample rule.\n')).toBe(true);
      expect(namedGatesOf(String(lineOf()))).toEqual(BUILD_GATES);
    } finally {
      removeScratchDirectory(trackerDirectory);
    }
  });
});
