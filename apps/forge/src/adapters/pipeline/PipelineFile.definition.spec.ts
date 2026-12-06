/**
 * The validation of the record that replaces `pipeline.json`: each refusal of a stored definition, its counters and the board settings,
 * with its allowed twin beside it. Names may repeat and a gate is known by its id; a threshold may be as low as one; a folder stays inside
 * the repository and a network that is reached names a domain.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardSettingsRecord, PipelineDefinition }                         from '../../domain/tracker-model/@types/Pipeline.ts';
import { DEFAULT_AGENT_PAIR_OF_STEP }                                           from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { DEFAULT_AGENT_PAIR_OF_ROLE }                                           from '../../shared/constants/HephaestusLimits.ts';
import { gateDefinitionFixture, pipelineDefinitionFixture, prepareStepFixture } from '../../testing/BoardFixtures.ts';
import { PipelineFile }                                                         from './PipelineFile.ts';
import { PipelineProblemWording }                                               from './PipelineProblemWording.ts';

type StoredDefinition = Record<string, unknown> & PipelineDefinition;

/** The fixture as stored, with `edit` applied to the stored document, so a case may write what the type would refuse. */
function storedDefinitionWith(edit: (stored: StoredDefinition) => void): unknown {
  const stored = JSON.parse(JSON.stringify(pipelineDefinitionFixture())) as StoredDefinition;
  edit(stored);
  return stored;
}

function readingOf(edit: (stored: StoredDefinition) => void): ReturnType<typeof PipelineFile.definitionReadingOf> {
  return PipelineFile.definitionReadingOf(storedDefinitionWith(edit), 'definition');
}

function reasonOf(edit: (stored: StoredDefinition) => void): string {
  const reading = readingOf(edit);
  return reading.verdict === 'malformed' ? PipelineProblemWording.sentenceOf(reading.problem) : 'readable';
}

function writableRecord(value: unknown): Record<string, unknown> {
  return value as Record<string, unknown>;
}

describe('a stored definition', () => {
  test('reads back whole as the definition it was written from', () => {
    const reading = PipelineFile.definitionReadingOf(JSON.parse(JSON.stringify(pipelineDefinitionFixture())), 'definition');
    expect(reading).toEqual({ verdict: 'readable', definition: pipelineDefinitionFixture() });
  });

  test('is refused when it is not an object', () => {
    expect(PipelineFile.definitionReadingOf([], 'definition')).toEqual({ verdict: 'malformed', problem: { code: 'not-an-object', field: 'definition' } });
  });

  test('is refused with a key it does not know, such as the retired entities', () => {
    expect(reasonOf((stored) => { stored['entities'] = []; }))
      .toBe('definition."entities" is not a pipeline key; the keys are ticketPhase, buildPhase, reviewPhase, mergePhase, hookPoints, gates, prepareSteps, ticketArtifactStorage');
  });

  test('is refused with a key of today\'s agent settings on a step', () => {
    expect(reasonOf((stored) => { writableRecord(stored.buildPhase.builder)['instructions'] = []; }))
      .toBe('definition.buildPhase.builder."instructions" is not a pipeline key; the keys are name, model, effort, context, delivers, boundTurns');
  });

  test('is refused when a key of its closed shape is missing', () => {
    expect(reasonOf((stored) => { delete writableRecord(stored.reviewPhase)['reReview']; })).toBe('definition.reviewPhase.reReview is missing');
  });
});

describe('a name', () => {
  test.each<[string, (stored: StoredDefinition) => void, string]>([
    ['a step', (stored) => { stored.reviewPhase.reviewer.name = ' '; }, 'definition.reviewPhase.reviewer has no name'],
    ['an approval', (stored) => { stored.mergePhase.codeApproval.name = ''; }, 'definition.mergePhase.codeApproval has no name'],
    ['a gate', (stored) => { stored.gates[0] = { ...gateDefinitionFixture(), name: '' }; }, 'definition.gates[0] has no name'],
    ['a prepare step', (stored) => { stored.prepareSteps[0] = { ...prepareStepFixture(), name: '' }; }, 'definition.prepareSteps[0] has no name'],
  ])('of %s may not be empty', (_row, edit, sentence) => {
    expect(reasonOf(edit)).toBe(sentence);
  });

  test('may repeat across steps, gates and prepare steps', () => {
    expect(reasonOf((stored) => {
      stored.buildPhase.builder.name = 'Example lint';
      stored.reviewPhase.reviewer.name = 'Example lint';
      stored.gates = [gateDefinitionFixture(), gateDefinitionFixture({ gateId: 'gate-2' })];
      stored.prepareSteps = [prepareStepFixture({ name: 'Example lint' })];
    })).toBe('readable');
  });
});

describe('a command', () => {
  test.each<[string, (stored: StoredDefinition) => void, string]>([
    ['a gate', (stored) => { stored.gates[0] = { ...gateDefinitionFixture(), command: ' ' }; }, 'definition.gates[0] has no command'],
    ['a prepare step', (stored) => { stored.prepareSteps[0] = { ...prepareStepFixture(), command: '' }; }, 'definition.prepareSteps[0] has no command'],
  ])('of %s may not be empty', (_row, edit, sentence) => {
    expect(reasonOf(edit)).toBe(sentence);
  });

  test('to fix a gate may be none, but not an empty text', () => {
    expect(reasonOf((stored) => { stored.gates[0] = { ...gateDefinitionFixture(), fixCommand: null }; })).toBe('readable');
    expect(reasonOf((stored) => { writableRecord(stored.gates[0])['fixCommand'] = ''; })).toBe('definition.gates[0].fixCommand is not a non-blank text');
  });
});

describe('a re-review threshold', () => {
  test.each<[string, (stored: StoredDefinition, lines: number) => void, string]>([
    ['the re-review', (stored, lines) => { stored.reviewPhase.reReview.thresholdLines = lines; }, 'definition.reviewPhase.reReview.thresholdLines'],
    ['the re-review after a conflict',
      (stored, lines) => { stored.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines = lines; },
      'definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines'],
  ])('of %s may be one line, not under one, and is a whole number', (_row, edit, field) => {
    expect(reasonOf((stored) => edit(stored, 1))).toBe('readable');
    expect(reasonOf((stored) => edit(stored, 0))).toBe(`${field} is under one`);
    expect(reasonOf((stored) => edit(stored, 2.5))).toBe(`${field} is not a whole number`);
  });
});

describe('the network', () => {
  test.each<[string, (stored: StoredDefinition, reach: unknown) => void, string]>([
    ['a gate', (stored, reach) => { writableRecord(stored.gates[0])['network'] = reach; }, 'definition.gates[0].network'],
    ['a prepare step', (stored, reach) => { writableRecord(stored.prepareSteps[0])['network'] = reach; }, 'definition.prepareSteps[0].network'],
  ])('of %s, when reached, names at least one domain', (_row, edit, field) => {
    expect(reasonOf((stored) => edit(stored, { kind: 'reaches', domains: [] }))).toBe(`${field} reaches the network and names no domain`);
    expect(reasonOf((stored) => edit(stored, { kind: 'reaches', domains: ['registry.example.com'] }))).toBe('readable');
    expect(reasonOf((stored) => edit(stored, { kind: 'does-not-reach' }))).toBe('readable');
  });

  test('is refused with a kind it does not know, or a domain list beside not reaching it', () => {
    expect(reasonOf((stored) => { writableRecord(stored.gates[0])['network'] = { kind: 'sometimes' }; }))
      .toBe('definition.gates[0].network.kind is not one of does-not-reach, reaches');
    expect(reasonOf((stored) => { writableRecord(stored.gates[0])['network'] = { kind: 'does-not-reach', domains: [] }; }))
      .toBe('definition.gates[0].network."domains" is not a pipeline key; the keys are kind');
  });
});

describe('a folder', () => {
  test.each([['the project\'s', null], ['the repository\'s root', '/'], ['a folder from the root', '/apps/example'], ['a folder of the project', 'packages/example']])(
    'may be %s',
    (_row, folder) => {
      expect(reasonOf((stored) => { stored.gates[0] = { ...gateDefinitionFixture(), folder }; stored.prepareSteps[0] = { ...prepareStepFixture(), folder }; })).toBe('readable');
    },
  );

  test.each([['outside the repository', '../example'], ['empty', ''], ['a drive', 'C:\\example']])('may not be %s', (_row, folder) => {
    expect(reasonOf((stored) => { stored.gates[0] = { ...gateDefinitionFixture(), folder }; })).toBe('definition.gates[0].folder is not a folder inside the repository');
    expect(reasonOf((stored) => { stored.prepareSteps[0] = { ...prepareStepFixture(), folder }; })).toBe('definition.prepareSteps[0].folder is not a folder inside the repository');
  });

  test('a gate writes outside its worktree is absolute or under the home folder', () => {
    expect(reasonOf((stored) => { stored.gates[0] = { ...gateDefinitionFixture(), writesOutsideWorktree: ['~/.cache/example', '/var/example'] }; })).toBe('readable');
    expect(reasonOf((stored) => { stored.gates[0] = { ...gateDefinitionFixture(), writesOutsideWorktree: ['.cache'] }; }))
      .toBe('definition.gates[0].writesOutsideWorktree holds a folder that is not absolute or ~/');
  });
});

describe('a gate placed in a gate step', () => {
  test('may be placed in every gate step, or in none', () => {
    expect(reasonOf((stored) => {
      stored.gates.push(gateDefinitionFixture({ gateId: 'gate-3', name: 'Example smoke' }));
      stored.buildPhase.buildGates.placedGateIds = ['gate-2', 'gate-1'];
      stored.reviewPhase.reviewGates.placedGateIds = ['gate-1', 'gate-2'];
    })).toBe('readable');
  });

  test('is a gate the definition holds', () => {
    expect(reasonOf((stored) => { stored.reviewPhase.reviewGates.placedGateIds = ['gate-9']; }))
      .toBe('definition.reviewPhase.reviewGates.placedGateIds names "gate-9", which is not a gate');
  });

  test('is placed once in a step', () => {
    expect(reasonOf((stored) => { stored.mergePhase.airlockMerge.placedGateIds = ['gate-1', 'gate-2', 'gate-1']; }))
      .toBe('definition.mergePhase.airlockMerge.placedGateIds names "gate-1" twice');
  });

  test('is named by its id, never by its name', () => {
    expect(reasonOf((stored) => { writableRecord(stored.buildPhase.buildGates)['placedGateIds'] = ['Example lint']; }))
      .toBe('definition.buildPhase.buildGates.placedGateIds[0] is not an identifier of the form gate-<number>');
  });
});

describe('an identifier', () => {
  test('names one gate', () => {
    expect(reasonOf((stored) => { stored.gates = [gateDefinitionFixture(), gateDefinitionFixture({ name: 'Example other' })]; }))
      .toBe('definition.gates holds the identifier "gate-1" twice');
  });

  test('names one prepare step', () => {
    expect(reasonOf((stored) => { stored.prepareSteps = [prepareStepFixture(), prepareStepFixture({ name: 'Example other' })]; }))
      .toBe('definition.prepareSteps holds the identifier "prepare-1" twice');
  });

  test.each([['gate', 'gate-0'], ['name', 'lint'], ['prepare step\'s', 'prepare-1']])('of a gate is not a %s %p', (_row, gateId) => {
    expect(reasonOf((stored) => { writableRecord(stored.gates[1])['gateId'] = gateId; })).toBe('definition.gates[1].gateId is not an identifier of the form gate-<number>');
  });

  test('of a prepare step is of its own form', () => {
    expect(reasonOf((stored) => { writableRecord(stored.prepareSteps[0])['prepareStepId'] = 'gate-1'; }))
      .toBe('definition.prepareSteps[0].prepareStepId is not an identifier of the form prepare-<number>');
  });
});

describe('the identifiers issued', () => {
  const definition = pipelineDefinitionFixture();

  test('cover every identifier the definition holds, and may run ahead of them', () => {
    expect(PipelineFile.identifiersIssuedReadingOf({ hooks: 0, gates: 2, prepareSteps: 1 }, 'identifiersIssued', definition).verdict).toBe('readable');
    expect(PipelineFile.identifiersIssuedReadingOf({ hooks: 3, gates: 9, prepareSteps: 4 }, 'identifiersIssued', definition))
      .toEqual({ verdict: 'readable', identifiersIssued: { hooks: 3, gates: 9, prepareSteps: 4 } });
  });

  test.each<[unknown, string]>([
    [{ hooks: 0, gates: 1, prepareSteps: 1 }, 'identifiersIssued.gates is "gate-2", a number not issued yet; the counter is at 1'],
    [{ hooks: 0, gates: 2, prepareSteps: 0 }, 'identifiersIssued.prepareSteps is "prepare-1", a number not issued yet; the counter is at 0'],
    [{ hooks: -1, gates: 2, prepareSteps: 1 }, 'identifiersIssued.hooks is not a whole number of at least 0'],
    [{ hooks: 0, gates: 2 }, 'identifiersIssued.prepareSteps is missing'],
  ])('refuse %p', (stored, sentence) => {
    const reading = PipelineFile.identifiersIssuedReadingOf(stored, 'identifiersIssued', definition);
    expect(reading.verdict === 'malformed' ? PipelineProblemWording.sentenceOf(reading.problem) : 'readable').toBe(sentence);
  });
});

describe('a closed value', () => {
  test.each<[string, (stored: StoredDefinition) => void, string]>([
    ['the route', (stored) => { writableRecord(stored.ticketPhase)['route'] = 'one-ticket'; }, 'definition.ticketPhase.route is not one of single-ticket, spec-then-plan'],
    ['the code\'s approver',
      (stored) => { writableRecord(stored.mergePhase)['codeApprover'] = 'you'; },
      'definition.mergePhase.codeApprover is not one of you-approve-the-code, airlock-only'],
    ['a model', (stored) => { writableRecord(stored.ticketPhase.plan)['model'] = 'example-model'; }, 'definition.ticketPhase.plan.model is not a known model'],
    ['an effort', (stored) => { writableRecord(stored.ticketPhase.spec)['effort'] = 'some'; }, 'definition.ticketPhase.spec.effort is not a known effort'],
    ['an approval\'s switch',
      (stored) => { writableRecord(stored.ticketPhase.planApproval)['enabled'] = 'yes'; },
      'definition.ticketPhase.planApproval.enabled is not true or false'],
    ['the review phase\'s switch', (stored) => { writableRecord(stored.reviewPhase)['enabled'] = 1; }, 'definition.reviewPhase.enabled is not true or false'],
    ['forge only', (stored) => { writableRecord(stored.gates[0])['forgeOnly'] = 'true'; }, 'definition.gates[0].forgeOnly is not true or false'],
  ])('%s is one the record knows', (_row, edit, sentence) => {
    expect(reasonOf(edit)).toBe(sentence);
  });

  test('every switch may be off', () => {
    expect(reasonOf((stored) => {
      stored.ticketPhase.route = 'spec-then-plan';
      stored.ticketPhase.specApproval.enabled = false;
      stored.ticketPhase.planApproval.enabled = false;
      stored.ticketPhase.ticketApproval.enabled = false;
      stored.reviewPhase.enabled = false;
      stored.mergePhase.codeApprover = 'you-approve-the-code';
    })).toBe('readable');
  });
});

describe('the board settings', () => {
  function settingsReasonOf(document: unknown): string {
    const reading = PipelineFile.boardSettingsReadingOf(document);
    return reading.verdict === 'malformed' ? PipelineProblemWording.sentenceOf(reading.problem) : reading.verdict;
  }

  test('read back whole with every setting, and with none', () => {
    const boardSettings: BoardSettingsRecord = {
      formatVersion: 1,
      billing:       { mode: 'api', maxBudgetUsd: 2.5 },
      agent:         { vendor: 'example-vendor', program: { pinned: '/opt/example/agent' } },
      tools:         [{ name: 'git', path: '/usr/bin/git' }],
      assistant:     true,
      reach:         ['/packages/shared'],
    };
    expect(PipelineFile.boardSettingsReadingOf(boardSettings)).toEqual({ verdict: 'readable', boardSettings });
    expect(PipelineFile.boardSettingsReadingOf({ formatVersion: 1 })).toEqual({ verdict: 'readable', boardSettings: { formatVersion: 1 } });
  });

  test.each<[string, unknown]>([['no format version', {}], ['a lower format version', { formatVersion: 0 }]])('of %s are older', (_row, document) => {
    expect(settingsReasonOf(document)).toBe('older');
  });

  test.each<[string, unknown, string]>([
    ['a newer format version', { formatVersion: 2 }, 'formatVersion is 2, a newer format than version 1, which this build reads (newer-format)'],
    ['a format version that is no whole number', { formatVersion: '1' }, 'formatVersion is not a whole number'],
    ['no JSON object', [], 'the document is not a JSON object'],
    ['a key of the pipeline', { formatVersion: 1, gates: [] }, '"gates" is not a board settings key; the keys are formatVersion, billing, agent, tools, assistant, reach'],
    ['a budget with a subscription', { formatVersion: 1, billing: { mode: 'subscription', maxBudgetUsd: 1 } }, 'billing.maxBudgetUsd is present with mode subscription'],
    ['an agent program that follows anything but the machine',
      { formatVersion: 1, agent: { vendor: 'example-vendor', program: { follows: 'path' } } },
      'agent.program.follows is not machine'],
    ['an agent program that neither follows nor is pinned',
      { formatVersion: 1, agent: { vendor: 'example-vendor', program: {} } },
      'agent.program names neither follows nor pinned alone'],
    ['a tool named twice', { formatVersion: 1, tools: [{ name: 'git', path: '/usr/bin/git' }, { name: 'git', path: '/opt/git' }] }, 'tools names "git" twice'],
    ['the Assistant switched off by false', { formatVersion: 1, assistant: false }, 'assistant is present and is not true'],
    ['a reach outside the repository', { formatVersion: 1, reach: ['packages'] }, 'reach names "packages", which is not a repository path leading with /'],
  ])('with %s are refused', (_row, document, sentence) => {
    expect(settingsReasonOf(document)).toBe(sentence);
  });
});

describe('the model and effort a new definition gives each agent step', () => {
  test('are the launch defaults of the role that runs the step today, which the tracker model may not import', () => {
    expect(DEFAULT_AGENT_PAIR_OF_STEP).toEqual({
      'spec':      DEFAULT_AGENT_PAIR_OF_ROLE.specAgent,
      'plan':      DEFAULT_AGENT_PAIR_OF_ROLE.planAgent,
      'ticket':    DEFAULT_AGENT_PAIR_OF_ROLE.productOwner,
      'builder':   DEFAULT_AGENT_PAIR_OF_ROLE.builder,
      'reviewer':  DEFAULT_AGENT_PAIR_OF_ROLE.reviewer,
      're-review': DEFAULT_AGENT_PAIR_OF_ROLE.reReviewer,
    });
  });
});
