import { describe, expect, test } from 'bun:test';

import { PipelineProblemWording }               from '../../adapters/pipeline/PipelineProblemWording.ts';
import type { PipelineDefinition }              from '../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }               from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { definitionProblemOf, updateProblemOf } from './SettingControls.ts';

function definitionWith(edit: (definition: PipelineDefinition) => void): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  edit(definition);
  return definition;
}

describe('the store\'s check of an edited definition', () => {
  test('a storage this machine has not installed is refused, with the installed ones named', () => {
    const problem = definitionProblemOf(definitionWith((edited) => { edited.ticketArtifactStorage = { adapterId: 'example-cloud' }; }));
    expect(problem).toEqual({
      code: 'storage-not-installed', field: 'definition.ticketArtifactStorage.adapterId', adapterId: 'example-cloud', installedAdapterIds: ['files'],
    });
    expect(problem === null ? '' : PipelineProblemWording.sentenceOf(problem))
      .toBe('definition.ticketArtifactStorage.adapterId names the storage "example-cloud", which is not installed on this machine; installed: files');
  });

  test('an edit leaves two star entries of two rows to the update, which refuses them with an example', () => {
    const definition = definitionWith((edited) => {
      edited.buildPhase.builder.delivers = [{ fileName: 'a-*.txt', expects: { kind: 'any-number', atMost: null } }];
      edited.reviewPhase.reviewer.delivers = [{ fileName: '*-b.txt', expects: { kind: 'at-least-one', atMost: 3 } }];
    });
    expect(definitionProblemOf(definition)).toBeNull();
    const problem = updateProblemOf(definition);
    expect(problem === null ? '' : PipelineProblemWording.sentenceOf(problem))
      .toBe('definition.reviewPhase.reviewer.delivers[0]: "*-b.txt" and "a-*.txt" of Builder could both deliver "a-b.txt"');
  });

  test('the words of a dialog\'s refusals', () => {
    const covered = definitionProblemOf(definitionWith((edited) => {
      edited.buildPhase.builder.delivers = [{ fileName: 'Plan-*.md', expects: { kind: 'any-number', atMost: null } }, { fileName: 'plan-a.md', expects: { kind: 'exactly-one' } }];
    }));
    expect(covered === null ? '' : PipelineProblemWording.sentenceOf(covered))
      .toBe('definition.buildPhase.builder.delivers[1] can never match a file: "Plan-*.md" also matches "plan-a.md"');
    const another = definitionProblemOf(definitionWith((edited) => { edited.buildPhase.builder.delivers = [{ fileName: 'ticket.md', expects: { kind: 'exactly-one' } }]; }));
    expect(another === null ? '' : PipelineProblemWording.sentenceOf(another)).toBe('definition.buildPhase.builder.delivers[0]: "ticket.md" is already delivered by Ticket');
  });
});
