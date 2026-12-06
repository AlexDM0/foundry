/**
 * The next gate step after each run that may change the code, on both routes: the gates of that one step in its own order with their
 * command, folder and network, never a gate of a later step, and none while the step is off by its phase or by its own switch. Each gate
 * step is placed differently, so a gate of the wrong step shows, and two versions that place different gates each give their own.
 */
import { describe, expect, test } from 'bun:test';

import { gateMovingVersions }                                   from '../../../testing/GateMovingVersions.ts';
import type { GateDefinition, PipelineDefinition, TicketRoute } from '../@types/Pipeline.ts';
import { type CodeChangingRun, NextGateStepUtil }               from './NextGateStepUtil.ts';
import { PipelineDefinitionUtil }                               from './PipelineDefinitionUtil.ts';

const CODE_CHANGING_RUNS: readonly CodeChangingRun[] = [
  'builder', 'builder-fixes-the-merge', 'reviewer', 'merge-main-into-the-tree-in-review', 'conflict-at-the-merge', 'hook-after-the-build', 'hook-after-the-review', 'bring-up',
];

function gateOf(gateId: GateDefinition['gateId'], name: string, fields: Partial<GateDefinition> = {}): GateDefinition {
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
    ...fields,
  };
}

/** Build gates run A, B and C, Review gates A, C and D, Airlock merge B, C, D and E. */
function placedDefinitionOf(route: TicketRoute, reviewPhaseIsOn: boolean): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.ticketPhase.route = route;
  definition.reviewPhase.enabled = reviewPhaseIsOn;
  definition.gates = [
    gateOf('gate-1', 'lint', { fixCommand: 'bun run lint:fix' }),
    gateOf('gate-2', 'types', { folder: 'apps/web' }),
    gateOf('gate-3', 'test', { network: { kind: 'reaches', domains: ['registry.example.com'] } }),
    gateOf('gate-4', 'end-to-end'),
    gateOf('gate-5', 'audit', { forgeOnly: true }),
  ];
  definition.buildPhase.buildGates.placedGateIds = ['gate-3', 'gate-1', 'gate-2'];
  definition.reviewPhase.reviewGates.placedGateIds = ['gate-1', 'gate-4', 'gate-3'];
  definition.mergePhase.airlockMerge.placedGateIds = ['gate-2', 'gate-3', 'gate-4', 'gate-5'];
  return definition;
}

function gateNamesOf(definition: Readonly<PipelineDefinition>, run: CodeChangingRun, ticketRunsAReview: boolean): string[] {
  return NextGateStepUtil.nextGateStepOf(definition, run, ticketRunsAReview).gates.map((gate) => gate.name);
}

describe.each(['single-ticket', 'spec-then-plan'] as const)('the next gate step on the route %s', (route) => {
  const definition = placedDefinitionOf(route, true);

  test('after the builder, and each round of work returned to it before the review, is Build gates in their order', () => {
    expect(NextGateStepUtil.nextGateStepOf(definition, 'builder', true)).toMatchObject({ gateStep: 'build-gates', switchedOff: false });
    expect(gateNamesOf(definition, 'builder', true)).toEqual(['test', 'lint', 'types']);
  });

  test('after "Builder fixes the merge" is Build gates', () => {
    expect(gateNamesOf(definition, 'builder-fixes-the-merge', true)).toEqual(['test', 'lint', 'types']);
  });

  test('after a reviewer\'s fix is Review gates, which run before the reviewer, never Airlock merge', () => {
    expect(NextGateStepUtil.nextGateStepOf(definition, 'reviewer', true).gateStep).toBe('review-gates');
    expect(gateNamesOf(definition, 'reviewer', true)).toEqual(['lint', 'end-to-end', 'test']);
  });

  test('after the merge of the main line into the tree in the review is Review gates', () => {
    expect(gateNamesOf(definition, 'merge-main-into-the-tree-in-review', true)).toEqual(['lint', 'end-to-end', 'test']);
  });

  test('after a conflict resolved at the merge is the merge\'s gates, the Hephaestus-only gate among them', () => {
    expect(NextGateStepUtil.nextGateStepOf(definition, 'conflict-at-the-merge', true).gateStep).toBe('airlock-merge');
    expect(gateNamesOf(definition, 'conflict-at-the-merge', true)).toEqual(['types', 'test', 'end-to-end', 'audit']);
  });

  test('after a hook that may change the code is the gates of its hook point\'s phase again, never a later step', () => {
    expect(gateNamesOf(definition, 'hook-after-the-build', true)).toEqual(['test', 'lint', 'types']);
    expect(gateNamesOf(definition, 'hook-after-the-review', true)).toEqual(['lint', 'end-to-end', 'test']);
  });

  test('after a bring-up is Review gates where the ticket runs a review, and Build gates where it runs none, never Airlock merge', () => {
    expect(NextGateStepUtil.nextGateStepOf(definition, 'bring-up', true)).toMatchObject({ gateStep: 'review-gates', switchedOff: false });
    expect(gateNamesOf(definition, 'bring-up', true)).toEqual(['lint', 'end-to-end', 'test']);
    const reviewPhaseOff = placedDefinitionOf(route, false);
    expect(NextGateStepUtil.nextGateStepOf(reviewPhaseOff, 'bring-up', false)).toMatchObject({ gateStep: 'build-gates', switchedOff: false });
    expect(gateNamesOf(reviewPhaseOff, 'bring-up', false)).toEqual(['test', 'lint', 'types']);
  });
});

describe('the key of the next gate step', () => {
  test('is the first gate step at or after the row the run\'s commits enter, a reviewer\'s going back to Review gates', () => {
    expect(CODE_CHANGING_RUNS.map((run) => NextGateStepUtil.nextGateStepKeyOf('single-ticket', run, true))).toEqual([
      'build-gates', 'build-gates', 'review-gates', 'review-gates', 'airlock-merge', 'build-gates', 'review-gates', 'review-gates',
    ]);
    expect(NextGateStepUtil.nextGateStepKeyOf('single-ticket', 'bring-up', false)).toBe('build-gates');
  });
});

describe('a gate of the next gate step', () => {
  const definition = placedDefinitionOf('single-ticket', true);
  const [testGate, lintGate, typesGate] = NextGateStepUtil.nextGateStepOf(definition, 'builder', true).gates;

  test('carries its command, folder, network and fix command as a gate run executes it', () => {
    expect(testGate).toEqual({ name: 'test', run: 'bun run test', network: ['registry.example.com'] });
    expect(lintGate).toEqual({ name: 'lint', run: 'bun run lint', fix: 'bun run lint:fix' });
    expect(typesGate).toEqual({ name: 'types', run: 'bun run types', in: 'apps/web' });
  });

  test('keeps the Hephaestus-only mark', () => {
    expect(NextGateStepUtil.nextGateStepOf(definition, 'conflict-at-the-merge', true).gates.at(-1)).toEqual({ name: 'audit', run: 'bun run audit', forgeOnly: true });
  });

  test('that shares its name with an earlier gate is named as a gate run names it, with its id', () => {
    const twoNamedAlike = placedDefinitionOf('single-ticket', true);
    twoNamedAlike.gates.push(gateOf('gate-6', 'lint', { command: 'bun run lint:strict' }));
    twoNamedAlike.buildPhase.buildGates.placedGateIds = ['gate-6'];
    expect(gateNamesOf(twoNamedAlike, 'builder', true)).toEqual(['lint (gate-6)']);
  });
});

describe('a next gate step that is switched off', () => {
  const reviewPhaseOff = placedDefinitionOf('single-ticket', false);

  test('names no gate, and no gate of a later step in its place, while the ticket runs no review', () => {
    for (const run of ['reviewer', 'merge-main-into-the-tree-in-review', 'hook-after-the-review'] as const) {
      expect(NextGateStepUtil.nextGateStepOf(reviewPhaseOff, run, false)).toEqual({ gateStep: 'review-gates', switchedOff: true, gates: [] });
    }
  });

  test('is on for a ticket that runs its merge review while the review phase is off', () => {
    expect(gateNamesOf(reviewPhaseOff, 'reviewer', true)).toEqual(['lint', 'end-to-end', 'test']);
  });

  test('is never Build gates or Airlock merge while their own switches are on, whatever the review phase', () => {
    for (const run of CODE_CHANGING_RUNS.filter((candidate) => !['reviewer', 'merge-main-into-the-tree-in-review', 'hook-after-the-review'].includes(candidate))) {
      expect(NextGateStepUtil.nextGateStepOf(reviewPhaseOff, run, false).switchedOff).toBe(false);
    }
  });
});

describe('a next gate step whose own switch is off', () => {
  test('names no gate where "Run build gates" is off, for the builder and for a bring-up of a ticket with no review', () => {
    const definition = placedDefinitionOf('single-ticket', false);
    definition.buildPhase.buildGates.enabled = false;
    for (const run of ['builder', 'builder-fixes-the-merge', 'hook-after-the-build', 'bring-up'] as const) {
      expect(NextGateStepUtil.nextGateStepOf(definition, run, false)).toEqual({ gateStep: 'build-gates', switchedOff: true, gates: [] });
    }
  });

  test('names no gate where "Run review gates" is off, though the ticket runs a review', () => {
    const definition = placedDefinitionOf('spec-then-plan', true);
    definition.reviewPhase.reviewGates.enabled = false;
    for (const run of ['reviewer', 'merge-main-into-the-tree-in-review', 'hook-after-the-review', 'bring-up'] as const) {
      expect(NextGateStepUtil.nextGateStepOf(definition, run, true)).toEqual({ gateStep: 'review-gates', switchedOff: true, gates: [] });
    }
    expect(gateNamesOf(definition, 'builder', true)).toEqual(['test', 'lint', 'types']);
  });

  test('names no gate at the merge where "Run merge gates" is off', () => {
    const definition = placedDefinitionOf('single-ticket', true);
    definition.mergePhase.airlockMerge.runMergeGates = false;
    expect(NextGateStepUtil.nextGateStepOf(definition, 'conflict-at-the-merge', true)).toEqual({ gateStep: 'airlock-merge', switchedOff: true, gates: [] });
  });
});

describe('a next gate step that places no gate', () => {
  test('is on and names no gate', () => {
    expect(NextGateStepUtil.nextGateStepOf(PipelineDefinitionUtil.defaultDefinitionOf(), 'builder', false)).toEqual({ gateStep: 'build-gates', switchedOff: false, gates: [], });
  });
});

describe('the next gate step of two versions that place different gates', () => {
  const [firstVersion, secondVersion] = gateMovingVersions();

  test('names each version\'s own Build gates after the builder', () => {
    expect(firstVersion === undefined ? null : gateNamesOf(firstVersion.definition, 'builder', true)).toEqual(['Example lint']);
    expect(secondVersion === undefined ? null : gateNamesOf(secondVersion.definition, 'builder', true)).toEqual(['Example tests']);
  });

  test('names the Review gates of the version that runs them, and none of the version that switched them off', () => {
    expect(firstVersion === undefined ? null : NextGateStepUtil.nextGateStepOf(firstVersion.definition, 'reviewer', true).switchedOff).toBe(false);
    expect(secondVersion === undefined ? null : NextGateStepUtil.nextGateStepOf(secondVersion.definition, 'reviewer', true))
      .toEqual({ gateStep: 'review-gates', switchedOff: true, gates: [] });
  });
});
