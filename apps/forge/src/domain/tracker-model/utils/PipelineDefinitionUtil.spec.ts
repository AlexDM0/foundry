/**
 * A new board's definition is today's pipeline, field by field; a phase hash moves only with what changes a gate run (the prepare steps and
 * that phase's gates by content), never with an id, a name of a step or a switch of another step; a gate step's own switch empties the
 * gates its run runs, so it moves that phase's hash alone; identifiers are issued once each.
 */
import { describe, expect, test } from 'bun:test';

import { gateDefinitionFixture, pipelineDefinitionFixture, prepareStepFixture } from '../../../testing/BoardFixtures.ts';
import { GATE_PHASES }                                                          from '../@types/GatePhase.ts';
import type { PipelineDefinition }                                              from '../@types/Pipeline.ts';
import { PipelineDefinitionUtil }                                               from './PipelineDefinitionUtil.ts';

function withKeysReversed(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withKeysReversed);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).reverse().map(([key, entry]) => [key, withKeysReversed(entry)]));
}

function editedDefinition(edit: (definition: PipelineDefinition) => void): PipelineDefinition {
  const definition = pipelineDefinitionFixture();
  edit(definition);
  return definition;
}

describe('the default definition of a new board', () => {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();

  test('writes a ticket as a single ticket, approved by User, with the spec and plan approvals on for the other route', () => {
    expect(definition.ticketPhase.route).toBe('single-ticket');
    expect([definition.ticketPhase.ticketApproval.enabled, definition.ticketPhase.specApproval.enabled, definition.ticketPhase.planApproval.enabled])
      .toEqual([true, true, true]);
  });

  test('runs no review phase, and the Airlock alone approves the merge', () => {
    expect(definition.reviewPhase.enabled).toBe(false);
    expect(definition.mergePhase.codeApprover).toBe('airlock-only');
  });

  test('defines no gate and no prepare step and places none', () => {
    expect([definition.gates, definition.prepareSteps]).toEqual([[], []]);
    expect(GATE_PHASES.map((phase) => PipelineDefinitionUtil.gateStepOfPhase(definition, phase).placedGateIds)).toEqual([[], [], []]);
  });

  test('starts both re-review thresholds at 750 lines', () => {
    expect([definition.reviewPhase.reReview.thresholdLines, definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines]).toEqual([750, 750]);
  });

  test('names every step as the screens draw it', () => {
    expect([
      definition.ticketPhase.spec.name,
      definition.ticketPhase.specApproval.name,
      definition.ticketPhase.plan.name,
      definition.ticketPhase.planApproval.name,
      definition.ticketPhase.ticket.name,
      definition.ticketPhase.ticketApproval.name,
      definition.buildPhase.builder.name,
      definition.buildPhase.buildGates.name,
      definition.reviewPhase.reviewGates.name,
      definition.reviewPhase.reviewer.name,
      definition.reviewPhase.reReview.name,
      definition.mergePhase.codeApproval.name,
      definition.mergePhase.airlockMerge.name,
    ]).toEqual([
      'Spec',
      'Approve the spec',
      'Plan',
      'Approve the plan and test criteria',
      'Ticket',
      'Approve the ticket',
      'Builder',
      'Build gates',
      'Review gates',
      'Reviewer',
      'Re-review',
      'Approve the code',
      'Airlock merge',
    ]);
  });

  test('launches each agent step on today\'s default model and effort', () => {
    const { ticketPhase, buildPhase, reviewPhase } = definition;
    const agentSteps = [ticketPhase.spec, ticketPhase.plan, ticketPhase.ticket, buildPhase.builder, reviewPhase.reviewer, reviewPhase.reReview];
    expect(agentSteps.map(({ model, effort }) => `${model}/${effort}`)).toEqual(['sonnet/medium', 'opus/high', 'opus/medium', 'opus/medium', 'opus/medium', 'opus/medium']);
  });

  test('is a fresh record on every call, so a draft that edits it leaves the next default whole', () => {
    PipelineDefinitionUtil.defaultDefinitionOf().gates.push(gateDefinitionFixture());
    expect(PipelineDefinitionUtil.defaultDefinitionOf().gates).toEqual([]);
  });
});

describe('the phase hash', () => {
  const definition = pipelineDefinitionFixture();

  test('does not move with the ids of the gates and prepare steps, so a gate defined again unchanged stales no green', () => {
    const renumbered = editedDefinition((edited) => {
      edited.gates = edited.gates.map((gate, index) => ({ ...gate, gateId: index === 0 ? 'gate-7' : 'gate-8' }));
      edited.prepareSteps = [prepareStepFixture({ prepareStepId: 'prepare-4' })];
      edited.buildPhase.buildGates.placedGateIds = ['gate-7'];
      edited.reviewPhase.reviewGates.placedGateIds = ['gate-7'];
      edited.mergePhase.airlockMerge.placedGateIds = ['gate-7', 'gate-8'];
    });
    for (const phase of GATE_PHASES) expect(PipelineDefinitionUtil.phaseHashOf(renumbered, phase)).toBe(PipelineDefinitionUtil.phaseHashOf(definition, phase));
  });

  test.each<[string, (definition: PipelineDefinition) => void]>([
    ['a step\'s name', (edited) => { edited.buildPhase.buildGates.name = 'Example checks'; }],
    ['an agent\'s model', (edited) => { edited.buildPhase.builder.model = 'sonnet'; }],
    ['the review phase\'s switch', (edited) => { edited.reviewPhase.enabled = true; }],
    ['an approval\'s switch', (edited) => { edited.ticketPhase.ticketApproval.enabled = false; }],
    ['the route', (edited) => { edited.ticketPhase.route = 'spec-then-plan'; }],
    ['a re-review threshold', (edited) => { edited.reviewPhase.reReview.thresholdLines = 20; }],
    ['a gate placed nowhere', (edited) => { edited.gates.push(gateDefinitionFixture({ gateId: 'gate-3', command: 'bun run smoke' })); }],
  ])('does not move with %s', (_edit, edit) => {
    const edited = editedDefinition(edit);
    for (const phase of GATE_PHASES) expect(PipelineDefinitionUtil.phaseHashOf(edited, phase)).toBe(PipelineDefinitionUtil.phaseHashOf(definition, phase));
  });

  test('moves in every phase with a prepare step\'s command', () => {
    const edited = editedDefinition((changed) => { changed.prepareSteps = [prepareStepFixture({ command: 'bun install' })]; });
    for (const phase of GATE_PHASES) expect(PipelineDefinitionUtil.phaseHashOf(edited, phase)).not.toBe(PipelineDefinitionUtil.phaseHashOf(definition, phase));
  });

  test('moves in every phase with a prepare step\'s network and its domains, which a step that does not reach leaves out', () => {
    const reaching = editedDefinition((changed) => { changed.prepareSteps = [prepareStepFixture({ network: { kind: 'reaches', domains: ['registry.npmjs.org'] } })]; });
    const otherDomain = editedDefinition((changed) => { changed.prepareSteps = [prepareStepFixture({ network: { kind: 'reaches', domains: ['registry.example.com'] } })]; });
    for (const phase of GATE_PHASES) {
      expect(PipelineDefinitionUtil.phaseHashOf(reaching, phase)).not.toBe(PipelineDefinitionUtil.phaseHashOf(definition, phase));
      expect(PipelineDefinitionUtil.phaseHashOf(otherDomain, phase)).not.toBe(PipelineDefinitionUtil.phaseHashOf(reaching, phase));
    }
  });

  test('moves only in the phases that place a gate whose command changed', () => {
    const edited = editedDefinition((changed) => { changed.gates = changed.gates.map((gate) => (gate.gateId === 'gate-2' ? { ...gate, command: 'bun test --bail' } : gate)); });
    expect(GATE_PHASES.map((phase) => PipelineDefinitionUtil.phaseHashOf(edited, phase) === PipelineDefinitionUtil.phaseHashOf(definition, phase))).toEqual([true, true, false]);
  });

  test('moves with the order a phase places its gates in', () => {
    const edited = editedDefinition((changed) => { changed.mergePhase.airlockMerge.placedGateIds = ['gate-2', 'gate-1']; });
    expect(PipelineDefinitionUtil.phaseHashOf(edited, 'merge')).not.toBe(PipelineDefinitionUtil.phaseHashOf(definition, 'merge'));
  });

  test.each<[string, (definition: PipelineDefinition) => void, boolean[]]>([
    ['"Run build gates"', (edited) => { edited.buildPhase.buildGates.enabled = false; }, [false, true, true]],
    ['"Run review gates"', (edited) => { edited.reviewPhase.reviewGates.enabled = false; }, [true, false, true]],
    ['"Run merge gates"', (edited) => { edited.mergePhase.airlockMerge.runMergeGates = false; }, [true, true, false]],
  ])('moves only in its own phase with %s switched off, which then hashes as a phase that places no gate', (_switch, edit, unmoved) => {
    const edited = editedDefinition(edit);
    expect(GATE_PHASES.map((phase) => PipelineDefinitionUtil.phaseHashOf(edited, phase) === PipelineDefinitionUtil.phaseHashOf(definition, phase))).toEqual(unmoved);
    const placingNone = editedDefinition((changed) => {
      changed.buildPhase.buildGates.placedGateIds = [];
      changed.reviewPhase.reviewGates.placedGateIds = [];
      changed.mergePhase.airlockMerge.placedGateIds = [];
    });
    const switchedOffPhase = GATE_PHASES[unmoved.indexOf(false)] ?? 'build';
    expect(PipelineDefinitionUtil.phaseHashOf(edited, switchedOffPhase)).toBe(PipelineDefinitionUtil.phaseHashOf(placingNone, switchedOffPhase));
  });

  test('is stamped on a gate run with its phase', () => {
    expect(PipelineDefinitionUtil.gateRunStampOf(definition, 'review')).toEqual({ phase: 'review', phaseHash: PipelineDefinitionUtil.phaseHashOf(definition, 'review') });
  });
});

describe('a gate step\'s switch and count', () => {
  test('runs a step\'s placed gates only while its switch is on, Airlock merge\'s by "Run merge gates"', () => {
    const definition = editedDefinition((edited) => {
      edited.buildPhase.buildGates.enabled = false;
      edited.mergePhase.airlockMerge.runMergeGates = false;
    });
    expect(GATE_PHASES.map((phase) => PipelineDefinitionUtil.gateStepRunsItsGates(definition, phase))).toEqual([false, true, false]);
    expect(GATE_PHASES.map((phase) => PipelineDefinitionUtil.gatesRunInPhaseOf(definition, phase).map((gate) => gate.gateId))).toEqual([[], ['gate-1'], []]);
    expect(PipelineDefinitionUtil.gatesOfPhase(definition, 'merge').map((gate) => gate.gateId)).toEqual(['gate-1', 'gate-2']);
  });

  test('returns the work at most its count, and not once where the step halts for User', () => {
    expect(PipelineDefinitionUtil.redResumesAllowedOf(pipelineDefinitionFixture().buildPhase.buildGates.whenAGateFails)).toBe(2);
    expect(PipelineDefinitionUtil.redResumesAllowedOf({ kind: 'returns-the-work', atMostTimes: 3 })).toBe(3);
    expect(PipelineDefinitionUtil.redResumesAllowedOf({ kind: 'halts-for-you' })).toBe(0);
  });
});

describe('the gates of a phase', () => {
  test('are the placed gates in the step\'s own order, one gate placed in several steps', () => {
    const definition = pipelineDefinitionFixture();
    expect(GATE_PHASES.map((phase) => PipelineDefinitionUtil.gatesOfPhase(definition, phase).map((gate) => gate.gateId))).toEqual([['gate-1'], ['gate-1'], ['gate-1', 'gate-2']]);
  });
});

describe('whether two definitions are the same pipeline', () => {
  test('holds for the same values built in another key order', () => {
    const definition = pipelineDefinitionFixture();
    const reordered  = withKeysReversed(definition) as PipelineDefinition;
    expect(JSON.stringify(reordered)).not.toBe(JSON.stringify(definition));
    expect(PipelineDefinitionUtil.definitionsAreEqual(reordered, definition)).toBe(true);
  });

  test('fails on a switch turned off', () => {
    const edited = editedDefinition((changed) => { changed.ticketPhase.specApproval.enabled = false; });
    expect(PipelineDefinitionUtil.definitionsAreEqual(edited, pipelineDefinitionFixture())).toBe(false);
  });

  test('fails on a prepare step\'s network switched on with no domain yet', () => {
    const edited = editedDefinition((changed) => { changed.prepareSteps = [prepareStepFixture({ network: { kind: 'reaches', domains: [] } })]; });
    expect(PipelineDefinitionUtil.definitionsAreEqual(edited, pipelineDefinitionFixture())).toBe(false);
  });
});

describe('the identifiers forge issues', () => {
  test('are the next number of their counter, and the counter keeps it', () => {
    const issued = PipelineDefinitionUtil.nextIdentifierOf({ hooks: 4, gates: 2, prepareSteps: 0 }, 'gates');
    expect(issued).toEqual({ identifier: 'gate-3', identifiersIssued: { hooks: 4, gates: 3, prepareSteps: 0 } });
    expect(PipelineDefinitionUtil.nextIdentifierOf(issued.identifiersIssued, 'prepareSteps').identifier).toBe('prepare-1');
    expect(PipelineDefinitionUtil.nextIdentifierOf(issued.identifiersIssued, 'hooks').identifier).toBe('hook-5');
  });

  test('are written in the form a refusal names', () => {
    expect([PipelineDefinitionUtil.identifierFormOf('gates'), PipelineDefinitionUtil.identifierFormOf('prepareSteps'), PipelineDefinitionUtil.identifierFormOf('hooks')])
      .toEqual(['gate-<number>', 'prepare-<number>', 'hook-<number>']);
  });

  test.each<[string, number | null]>([['gate-12', 12], ['gate-0', null], ['gate-01', null], ['gate-', null], ['prepare-1', null], ['gate-1x', null]])(
    'reads %p as the gate number %p',
    (identifier, expectedNumber) => {
      expect(PipelineDefinitionUtil.numberOfIdentifier(identifier, 'gates')).toBe(expectedNumber);
    },
  );
});

describe('the steps\' fields of the definition forge starts from', () => {
  const constitution = { kind: 'constitution' };
  const fileEntry = (fileName: string): unknown => ({ kind: 'delivered-file', fileName });

  test('every agent step reads the constitution; Plan the spec; the builder and the reviewers both routes\' own documents and the plan', () => {
    const { ticketPhase, buildPhase, reviewPhase } = PipelineDefinitionUtil.defaultDefinitionOf();
    const codeReaders = [fileEntry('ticket.md'), fileEntry('spec.md'), fileEntry('plan.md'), constitution];
    expect<unknown>(ticketPhase.spec.context).toEqual([constitution]);
    expect<unknown>(ticketPhase.ticket.context).toEqual([constitution]);
    expect<unknown>(ticketPhase.plan.context).toEqual([fileEntry('spec.md'), constitution]);
    expect<unknown>([buildPhase.builder.context, reviewPhase.reviewer.context, reviewPhase.reReview.context]).toEqual([codeReaders, codeReaders, codeReaders]);
  });

  test('the bounds start at 150, 75 and 75, and 75 turns until the first delivery; Plan alone says how the plan is made', () => {
    const { ticketPhase, buildPhase, reviewPhase } = PipelineDefinitionUtil.defaultDefinitionOf();
    expect([buildPhase.builder.boundTurns, reviewPhase.reviewer.boundTurns, reviewPhase.reReview.boundTurns]).toEqual([150, 75, 75]);
    expect([ticketPhase.spec.turnsUntilFirstDelivery, ticketPhase.ticket.turnsUntilFirstDelivery, ticketPhase.plan.turnsUntilFirstDelivery]).toEqual([75, 75, 75]);
    expect(ticketPhase.plan.howThePlanIsMade).toBe('in-a-conversation-with-you');
    expect(ticketPhase.spec).not.toHaveProperty('howThePlanIsMade');
    expect([reviewPhase.reviewer.readsTheCode, reviewPhase.reReview.readsTheCode]).toEqual([true, true]);
  });

  test('every gate step runs, and a red returns the work at most twice', () => {
    const { buildPhase, reviewPhase, mergePhase } = PipelineDefinitionUtil.defaultDefinitionOf();
    const returnsTheWorkTwice = { kind: 'returns-the-work', atMostTimes: 2 };
    expect([buildPhase.buildGates.enabled, reviewPhase.reviewGates.enabled, mergePhase.airlockMerge.runMergeGates]).toEqual([true, true, true]);
    const failureActions: unknown[] = [buildPhase.buildGates, reviewPhase.reviewGates, mergePhase.airlockMerge].map((step) => step.whenAGateFails);
    expect(failureActions).toEqual([returnsTheWorkTwice, returnsTheWorkTwice, returnsTheWorkTwice]);
  });

  test('two definitions that differ in a step\'s new field are not the same pipeline', () => {
    const changes: ((definition: PipelineDefinition) => void)[] = [
      (definition) => { definition.buildPhase.builder.boundTurns = 151; },
      (definition) => { definition.reviewPhase.reviewer.readsTheCode = false; },
      (definition) => { definition.ticketPhase.plan.howThePlanIsMade = 'the-planner-works-alone'; },
      (definition) => { definition.ticketPhase.spec.turnsUntilFirstDelivery = 10; },
      (definition) => { definition.reviewPhase.reReview.context = []; },
      (definition) => { definition.buildPhase.buildGates.enabled = false; },
      (definition) => { definition.mergePhase.airlockMerge.runMergeGates = false; },
      (definition) => { definition.reviewPhase.reviewGates.whenAGateFails = { kind: 'halts-for-you' }; },
    ];
    for (const change of changes) expect(PipelineDefinitionUtil.definitionsAreEqual(pipelineDefinitionFixture(), editedDefinition(change))).toBe(false);
  });
});
