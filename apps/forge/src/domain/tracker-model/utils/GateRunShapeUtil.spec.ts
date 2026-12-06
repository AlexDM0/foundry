/**
 * A definition's gates and prepare steps in the shape a gate run executes and records them. What matters: each field maps to the run's key
 * and an empty, off or null one is left out, and a name an earlier gate or prepare step holds is given the later holder's id beside it, so
 * each run name is one row's.
 */
import { describe, expect, test } from 'bun:test';

import { gateDefinitionFixture, pipelineDefinitionFixture, prepareStepFixture } from '../../../testing/BoardFixtures.ts';
import type { PipelineDefinition }                                              from '../@types/Pipeline.ts';
import { GateRunShapeUtil }                                                     from './GateRunShapeUtil.ts';

function definitionWith(edit: (definition: PipelineDefinition) => void): PipelineDefinition {
  const definition = pipelineDefinitionFixture();
  edit(definition);
  return definition;
}

describe('the run shape of a definition', () => {
  test('maps each prepare step\'s command to run and its folder to in, a step with no folder to none', () => {
    const definition = definitionWith((edited) => {
      edited.prepareSteps = [prepareStepFixture(), prepareStepFixture({
        prepareStepId: 'prepare-2', name: 'Example generate', command: 'bun run generate', folder: 'packages/example'
      })];
    });
    expect(GateRunShapeUtil.runPrepareStepsOf(definition)).toEqual([
      { name: 'Example install', run: 'bun install --frozen-lockfile' },
      { name: 'Example generate', run: 'bun run generate', in: 'packages/example' },
    ]);
  });

  test('maps each gate\'s fields to the run\'s keys, leaving out what is empty, off or null', () => {
    const definition = definitionWith((edited) => {
      edited.gates = [
        gateDefinitionFixture(),
        gateDefinitionFixture({
          gateId:                'gate-2',
          name:                  'Example tests',
          folder:                '/apps/example',
          command:               'bun test',
          fixCommand:            'bun run fix',
          network:               { kind: 'reaches', domains: ['registry.example.com'] },
          writesOutsideWorktree: ['~/.cache/example'],
          definedBy:             ['bunfig.toml'],
          forgeOnly:             true,
        }),
      ];
    });
    expect(GateRunShapeUtil.runGatesOf(definition)).toEqual([
      { name: 'Example lint', run: 'bun run lint' },
      {
        name:      'Example tests',
        run:       'bun test',
        fix:       'bun run fix',
        in:        '/apps/example',
        definedBy: ['bunfig.toml'],
        network:   ['registry.example.com'],
        writes:    ['~/.cache/example'],
        forgeOnly: true,
      },
    ]);
  });

  test('gives a gate whose name an earlier gate or prepare step holds its id beside the name, so each name is one row\'s', () => {
    const definition = definitionWith((edited) => {
      edited.prepareSteps = [prepareStepFixture({ name: 'Example lint' })];
      edited.gates = [gateDefinitionFixture({ name: 'Example lint' }), gateDefinitionFixture({ gateId: 'gate-2', name: 'Example lint', command: 'bun run lint:strict' })];
    });
    expect(GateRunShapeUtil.runNamesOf(definition)).toEqual({
      prepareStepNames: ['Example lint'],
      gateNameOfId:     new Map([['gate-1', 'Example lint (gate-1)'], ['gate-2', 'Example lint (gate-2)']]),
    });
    expect(GateRunShapeUtil.runGatesOf(definition).map((gate) => gate.name)).toEqual(['Example lint (gate-1)', 'Example lint (gate-2)']);
  });

  test('names a subset of the gates by the run names the whole definition gives them', () => {
    const definition = definitionWith((edited) => {
      edited.gates = [gateDefinitionFixture(), gateDefinitionFixture({ gateId: 'gate-2', name: 'Example lint', command: 'bun run lint:strict' })];
    });
    const laterGate = definition.gates.filter((gate) => gate.gateId === 'gate-2');
    expect(GateRunShapeUtil.runGatesOf(definition, laterGate)).toEqual([{ name: 'Example lint (gate-2)', run: 'bun run lint:strict' }]);
  });
});
