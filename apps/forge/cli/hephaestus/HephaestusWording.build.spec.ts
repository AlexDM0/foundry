/**
 * The build prompt's gates section: each gate the builder runs with its command and fix in the pipeline's order, `forgeOnly` gates never listed,
 * and no gates said when none are set. Also the branch as the board names it, a folder tracker's project folder, and that no launch message
 * states a budget of calls: a step's agent is bound in turns, and only the wind-down message says when it reached its bound.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test }    from 'bun:test';

import type { Job }            from '../../src/domain/tracker-model/@types/Job.ts';
import type { PipelineGate }   from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { NextGateStep }   from '../../src/domain/tracker-model/utils/NextGateStepUtil.ts';
import type { JobLaunchFacts } from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import { resourceFilePathOf }  from '../../src/shared/ResourceFilePath.ts';
import { fakeAgentAdapter }    from '../../src/testing/FakeAgentAdapter.ts';
import { HephaestusWording }   from './HephaestusWording.ts';

const PROMPT_FILLS = fakeAgentAdapter().promptFills;

const BUILD_INSTRUCTIONS = readFileSync(resourceFilePathOf('prompts', 'BuildPrompt.md'), 'utf8');

const BUILD_JOB = {
  id: 'J4', kind: 'build', role: 'builder', ticketIds: ['012'], attempt: 1
} as unknown as Readonly<Job>;

const GATES: readonly PipelineGate[] = [
  { name: 'format', run: 'bun run format:check', fix: 'bun run format' },
  { name: 'tests', run: 'bun test', in: 'packages/example' },
  { name: 'audit', run: 'bun audit', forgeOnly: true },
  { name: 'lint', run: 'bun run lint', fix: 'bun run lint --fix' },
];

const BUILD_GATE_STEP: NextGateStep = { gateStep: 'build-gates', switchedOff: false, gates: [...GATES] };

function buildMessageOf(gates: readonly PipelineGate[] | null, confinement: JobLaunchFacts['confinement'] = 'confined', branch = 'ticket-012'): string {
  const facts: JobLaunchFacts = {
    confinement,
    tickets: [{
      id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch
    }],
    nextGateStep:           gates === null ? null : { gateStep: 'build-gates', switchedOff: false, gates: [...gates] },
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions:           BUILD_INSTRUCTIONS,
  };
  return HephaestusWording.launchTextOf(BUILD_JOB, facts, PROMPT_FILLS).firstMessage;
}

describe('the build prompt\'s gates', () => {
  const message = buildMessageOf(GATES);

  test('lists each gate of Build gates by name, command, folder, network and fix, in the step\'s order, as the definition of done', () => {
    expect(message).toContain('Build gates runs next on your commits. Its gates are your definition of done');
    expect(message).toContain('Claim each gate in your report\'s `gates`, with the commit it passed on.');
    expect(message).toContain('give its name\nand the reason in your report\'s `gatesNotRun`. Hephaestus still runs it.');
    const entries = [
      '1. `format`: `bun run format:check`\n   Fix: `bun run format`. Run it before you fix anything by hand.\n   Network: none.',
      '2. `tests`: `bun test` (in `packages/example`)\n   Network: none.',
      '3. `lint`: `bun run lint`\n   Fix: `bun run lint --fix`. Run it before you fix anything by hand.\n   Network: none.',
    ];
    const positions = entries.map((entry) => message.indexOf(entry));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(message).not.toMatch(/\{\{\w+\}\}/);
  });

  test('names an forgeOnly gate as Hephaestus\'s and never lists it as one to run or claim', () => {
    expect(message).toContain('Hephaestus alone runs `audit`: do not run or claim it.');
    expect(message).not.toContain('`audit`: `bun audit`');
    expect(message).not.toContain('bun audit');
  });

  test('says Build gates places no gate after gate none, and no pipeline is applied with none stored', () => {
    expect(buildMessageOf([])).toContain('Build gates places no gate, so no gate runs next on your commits. Nothing must pass before you report. '
      + 'Your report\'s `gates` is empty.');
    expect(buildMessageOf(null)).toContain('No pipeline is applied, so no gate runs on your commits. Nothing must pass before you report.');
    expect(buildMessageOf([])).not.toContain('definition of done');
  });

  test('with only forgeOnly gates, says no gate is the builder\'s and names Hephaestus\'s', () => {
    const forgeOnly = buildMessageOf([{ name: 'audit', run: 'bun audit', forgeOnly: true }]);

    expect(forgeOnly).toContain('No gate of Build gates is yours to run.');
    expect(forgeOnly).toContain('Hephaestus alone runs `audit`');
  });
});

describe('the bound in turns', () => {
  test('no launch message under resources/prompts states a budget of calls or leaves one to fill', () => {
    const promptFolder = resourceFilePathOf('prompts');
    for (const fileName of readdirSync(promptFolder)) {
      const prompt = readFileSync(`${promptFolder}/${fileName}`, 'utf8');
      expect(prompt).not.toContain('{{callBudget}}');
      expect(prompt).not.toMatch(/\b\d+ (?:tool )?calls\b/);
    }
  });

  test('the build prompt filled for a job names no number of calls', () => {
    expect(buildMessageOf([...GATES])).not.toMatch(/\bcalls\b/);
  });
});

// A claim that a sandbox refuses a branch move holds only where the session runs confined.
describe('the build prompt\'s branch rule', () => {
  test('says the sandbox refuses a branch move in a confined session', () => {
    expect(buildMessageOf(GATES, 'confined')).toContain('move another branch: the sandbox refuses it, and verification\n  fails a rewritten history.');
  });

  test('claims no sandbox refusal in a session unconfined by design', () => {
    const message = buildMessageOf(GATES, 'unconfined-by-design');
    expect(message).toContain('move another branch: verification\n  fails a rewritten history.');
    expect(message).not.toContain('sandbox');
  });

  test('the review prompt claims no sandbox refusal in a session unconfined by design, and claims it in a confined one', () => {
    const reviewJob = { ...BUILD_JOB, kind: 'review', role: 'reviewer' } as unknown as Readonly<Job>;
    const reviewMessageOf = (confinement: JobLaunchFacts['confinement']): string => HephaestusWording.launchTextOf(reviewJob, {
      confinement,
      tickets: [{
        id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
      }],
      nextGateStep:           BUILD_GATE_STEP,
      earlierSessionReplaced: false,
      intake:                 null,
      airlock:                null,
      assistant:              null,
      instructions:           readFileSync(resourceFilePathOf('prompts', 'ReviewPrompt.md'), 'utf8'),
    }, PROMPT_FILLS).firstMessage;
    expect(reviewMessageOf('confined')).toContain('move another branch: the sandbox refuses it, and verification fails');
    expect(reviewMessageOf('unconfined-by-design')).toContain('move another branch: verification fails a rewritten history or a moved ref.');
    expect(reviewMessageOf('unconfined-by-design')).not.toContain('sandbox');
  });

  test('with merge approval on, the review prompt names the merge of the target as the review\'s last step; off, it says nothing of it', () => {
    const reviewJob = {
      ...BUILD_JOB, kind: 'review', role: 'reviewer', target: 'main'
    } as unknown as Readonly<Job>;
    const reviewMessageOf = (mergeApprovalIsOn: boolean): string => HephaestusWording.launchTextOf(reviewJob, {
      confinement: 'confined',
      tickets:     [{
        id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
      }],
      nextGateStep:           BUILD_GATE_STEP,
      mergeApprovalIsOn,
      earlierSessionReplaced: false,
      intake:                 null,
      airlock:                null,
      assistant:              null,
      instructions:           readFileSync(resourceFilePathOf('prompts', 'ReviewPrompt.md'), 'utf8'),
    }, PROMPT_FILLS).firstMessage;
    expect(reviewMessageOf(true)).toContain('As the last step of your review, merge the target into the branch: `git merge --no-edit main` on `ticket-012`');
    expect(reviewMessageOf(false)).not.toContain('Merge approval');
    expect(reviewMessageOf(false)).not.toContain('{{mergeApprovalStep}}');
  });
});

// A review that does not hold resumes its own reviewer, told the items and findings of its record, never its brief again; only a branch that
// could not be brought up to the target before the review resumes the builder.
describe('the first line of a reviewer resumed after its own review', () => {
  const reviewJob = { ...BUILD_JOB, kind: 'review', role: 'reviewer' } as unknown as Readonly<Job>;
  const facts: JobLaunchFacts = {
    tickets: [{
      id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
    }],
    nextGateStep:           BUILD_GATE_STEP,
    earlierSessionReplaced: false,
    reviewFindings:         {
      round:           1,
      itemsNotHolding: ['A1'],
      findings:        [{
        class:         'acceptance-gap',
        severity:      'acceptance-fails',
        file:          'src/Basket.ts',
        summary:       'The example total is off by one',
        evidence:      'probe',
        outcome:       'filed',
        filedTicketId: '014',
      }],
      resume:         1,
      resumesAllowed: 2,
    },
    confinement:  'confined',
    intake:       null,
    airlock:      null,
    assistant:    null,
    instructions: readFileSync(resourceFilePathOf('prompts', 'ReviewPrompt.md'), 'utf8'),
  };
  const message = HephaestusWording.launchTextOf(reviewJob, facts, PROMPT_FILLS).firstMessage;

  test('carries the items that do not hold, its findings and the resume count, and not the review prompt', () => {
    expect(message).toContain('Your review of #012, round 1, does not hold, so your session is resumed to fix it yourself (resume 1 of 2).');
    expect(message).toContain('These Acceptance items do not hold: A1.');
    expect(message).toContain('- acceptance-gap in src/Basket.ts: The example total is off by one (filed as #014)');
    expect(message).not.toContain('{{');
  });
});

describe('the first line of a builder resumed before its review', () => {
  const facts: JobLaunchFacts = {
    tickets: [{
      id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
    }],
    nextGateStep:           BUILD_GATE_STEP,
    earlierSessionReplaced: false,
    targetCatchUp:          {
      handover:       { kind: 'conflict', targetTip: 'example-target-tip', conflictedFiles: ['src/Basket.ts', 'docs/basket.md'] },
      resume:         1,
      resumesAllowed: 2,
    },
    confinement:  'confined',
    intake:       null,
    airlock:      null,
    assistant:    null,
    instructions: BUILD_INSTRUCTIONS,
  };

  test('after a conflicted target merge, names the target tip and each conflicted file, and not the build prompt', () => {
    const conflictMessage = HephaestusWording.launchTextOf(BUILD_JOB, facts, PROMPT_FILLS).firstMessage;
    expect(conflictMessage).toContain('Merge `example-target-tip` into your branch');
    expect(conflictMessage).toContain('- src/Basket.ts\n- docs/basket.md');
    expect(conflictMessage).toContain('resume 1 of 2');
    expect(conflictMessage).not.toContain('Pass every gate on your final commit');
  });

  test('with no catch-up kept, is told to carry on with its work', () => {
    const message = HephaestusWording.launchTextOf(BUILD_JOB, { ...facts, targetCatchUp: { handover: null, resume: 1, resumesAllowed: 2 } }, PROMPT_FILLS).firstMessage;
    expect(message.startsWith('Your session on #012 is resumed (resume 1 of 2). Carry on with the work, commit, and end with your report again.\n\n'
      + 'Build gates runs next on your commits.')).toBe(true);
  });
});

// A reviewer without the code makes no fix: it is told no worktree and no gates, and the builder resumed in its place fixes what does not hold.
describe('a reviewer without the code, and the builder its review returns the work to', () => {
  const ticket = {
    id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
  };
  const baseFacts: JobLaunchFacts = {
    tickets:                [ticket],
    nextGateStep:           BUILD_GATE_STEP,
    earlierSessionReplaced: false,
    confinement:            'confined',
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions:           '# Example reviewer\n',
  };

  test('the reviewer is told the commit it reviews, no worktree, no gates and no fix of its own', () => {
    const reviewJob = { ...BUILD_JOB, kind: 'review', role: 'reviewer' } as unknown as Readonly<Job>;
    const message = HephaestusWording.launchTextOf(reviewJob, { ...baseFacts, reviewWithoutTheCode: { headCommit: 'example-head-commit' } }, PROMPT_FILLS).firstMessage;

    expect(message).toContain('Your step does not give\nyou the code');
    expect(message).toContain('`headCommit` `example-head-commit`');
    expect(message).toContain('You make no fix.');
    expect(message).not.toContain('worktree');
    expect(message).not.toContain('`unit-tests`');
    expect(message).not.toContain('{{');
  });

  test('the builder is resumed with the items that do not hold and the review\'s findings, then the gates of its next gate step', () => {
    const returnedReview = {
      round:           1,
      itemsNotHolding: ['A1'],
      findings:        [],
      resume:          1,
      resumesAllowed:  2,
    };
    const message = HephaestusWording.launchTextOf(BUILD_JOB, { ...baseFacts, returnedReview, instructions: BUILD_INSTRUCTIONS }, PROMPT_FILLS).firstMessage;

    expect(message.startsWith('The review of #012, round 1, does not hold. The reviewer had no snapshot of the code and makes no fix, so the work returns to you'))
      .toBe(true);
    expect(message).toContain('These Acceptance items do not hold: A1.');
    expect(message).toContain('Build gates runs next on your commits.');
  });
});

// The answer to a question that outlived its job is in no ticket: the next agent of the ticket reads it in its first message.
describe('the answers to questions an earlier agent asked', () => {
  test('follow the first message of the next builder, and nothing follows with none', () => {
    const facts: JobLaunchFacts = {
      tickets: [{
        id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
      }],
      nextGateStep:           BUILD_GATE_STEP,
      earlierSessionReplaced: false,
      confinement:            'confined',
      intake:                 null,
      airlock:                null,
      assistant:              null,
      instructions:           BUILD_INSTRUCTIONS,
    };
    const answered = HephaestusWording.launchTextOf(BUILD_JOB, { ...facts, outlivedAnswers: [{ 'Which currency?': 'Euro, by Alex Example.' }] }, PROMPT_FILLS).firstMessage;
    expect(answered.endsWith('User\'s answers:\n\nQuestion: Which currency?\nAnswer: Euro, by Alex Example.')).toBe(true);
    expect(HephaestusWording.launchTextOf(BUILD_JOB, facts, PROMPT_FILLS).firstMessage).not.toContain('User\'s answers');
  });
});

describe('the build prompt\'s branch', () => {
  test('is the ticket\'s branch as the board names it, bare or under its namespace', () => {
    expect(buildMessageOf(GATES)).toContain('worktree on branch `ticket-012`');
    const namespaced = buildMessageOf(GATES, 'confined', 'forge/web/ticket-012');
    expect(namespaced).toContain('worktree on branch `forge/web/ticket-012`');
    expect(namespaced).toContain('Commit on `forge/web/ticket-012`');
    expect(namespaced).not.toContain('`ticket-012`');
  });
});

describe('the project\'s folder', () => {
  const reviewJob = { ...BUILD_JOB, kind: 'review', role: 'reviewer' } as unknown as Readonly<Job>;
  const factsFor = (instructionsFile: string, projectFolder: string | undefined): JobLaunchFacts => ({
    confinement: 'confined',
    tickets:     [{
      id: '012', title: 'Example basket total', body: '## Acceptance\nA1. Example basket adds up.\n', branch: 'ticket-012'
    }],
    nextGateStep:           BUILD_GATE_STEP,
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions:           readFileSync(resourceFilePathOf('prompts', instructionsFile), 'utf8'),
    ...projectFolder === undefined ? {} : { projectFolder },
  });

  test('is named first to a builder and a reviewer at the root of a folder tracker\'s worktree, with where the ticket\'s paths start', () => {
    for (const [job, instructionsFile] of [[BUILD_JOB, 'BuildPrompt.md'], [reviewJob, 'ReviewPrompt.md']] as const) {
      const message = HephaestusWording.launchTextOf(job, factsFor(instructionsFile, 'apps/example'), PROMPT_FILLS).firstMessage;
      expect(message.startsWith('Your working directory is the root of this worktree. The project of this board is in the folder `apps/example`')).toBe(true);
      expect(message).toContain('A path in the ticket starts from that folder. A path that starts with `/` starts from the root of the worktree.');
    }
  });

  test('is not named to a session that starts in it', () => {
    expect(HephaestusWording.launchTextOf(BUILD_JOB, factsFor('BuildPrompt.md', undefined), PROMPT_FILLS).firstMessage).not.toContain('Your working directory');
    expect(HephaestusWording.launchTextOf(reviewJob, factsFor('ReviewPrompt.md', undefined), PROMPT_FILLS).firstMessage).not.toContain('Your working directory');
  });
});

describe('the build prompt of a track-merge ticket whose line merge conflicted', () => {
  const facts: JobLaunchFacts = {
    confinement: 'confined',
    tickets:     [{
      id: '012', title: 'Merge checkout to main', body: '## Acceptance\nA1. The track and main both hold.\n', branch: 'ticket-012'
    }],
    nextGateStep:           BUILD_GATE_STEP,
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    instructions:           BUILD_INSTRUCTIONS,
    lineMergeConflict:      {
      mainLine: 'main', mainTip: '4f2a9c1', trackBranch: 'track-checkout', conflictedFiles: ['src/Basket.ts', 'src/Checkout.ts']
    },
  };

  test('opens with the main tip to merge in and the files that conflicted, before the build instructions', () => {
    const message = HephaestusWording.launchTextOf(BUILD_JOB, facts, PROMPT_FILLS).firstMessage;

    expect(message.startsWith('Ticket #012 merges the track `track-checkout` with `main`. Hephaestus merged the tip 4f2a9c1 of `main`')).toBe(true);
    expect(message).toContain('These files had conflicts: `src/Basket.ts`, `src/Checkout.ts`. Merge `4f2a9c1` into your branch.');
    expect(message.indexOf('Merge `4f2a9c1` into your branch.')).toBeLessThan(message.indexOf('Build gates runs next on your commits'));
    expect(message).not.toMatch(/\{\{\w+\}\}/);
  });

  test('says nothing of a line merge when the merge went clean or the ticket merges no track', () => {
    const message = HephaestusWording.launchTextOf(BUILD_JOB, { ...facts, lineMergeConflict: null }, PROMPT_FILLS).firstMessage;

    expect(message).not.toContain('merges the track');
  });
});
