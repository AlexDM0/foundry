/**
 * The approvals of a stored definition: each approval holds its two lists and "Show me"; Approve the code alone holds its threshold for
 * asking again after the merge, a whole number of at least one that starts at Airlock merge's re-review threshold, and nothing holds a
 * switch of a second review. A hook done by User and a hook's entry of a file forge keeps read back as written, and a Delivers entry that
 * could deliver a file forge keeps is refused as delivered by forge.
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineDefinition }   from '../../domain/tracker-model/@types/Pipeline.ts';
import { DeliveringRowsUtil }        from '../../domain/tracker-model/utils/DeliveringRowsUtil.ts';
import { PipelineDefinitionUtil }    from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { pipelineDefinitionFixture } from '../../testing/BoardFixtures.ts';
import { PipelineFile }              from './PipelineFile.ts';

const CODE_APPROVAL = 'definition.mergePhase.codeApproval';

function storedDefinition(): PipelineDefinition {
  return structuredClone(pipelineDefinitionFixture());
}

function problemOf(stored: unknown): unknown {
  const reading = PipelineFile.definitionReadingOf(stored, 'definition');
  return reading.verdict === 'malformed' ? reading.problem : null;
}

describe('the threshold for asking again after the merge', () => {
  test('starts at Airlock merge\'s re-review threshold', () => {
    const { mergePhase } = PipelineDefinitionUtil.defaultDefinitionOf();
    expect(mergePhase.codeApproval.askedAgainAfterMergeThresholdLines).toBe(mergePhase.airlockMerge.reReviewAfterConflictThresholdLines);
  });

  test('one is the lowest it holds; under one, or no whole number, is refused', () => {
    const lowest = storedDefinition();
    lowest.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines = 1;
    expect(problemOf(lowest)).toBeNull();
    const underOne = storedDefinition();
    underOne.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines = 0;
    expect(problemOf(underOne)).toEqual({ code: 'under-one', field: `${CODE_APPROVAL}.askedAgainAfterMergeThresholdLines` });
    const fraction = storedDefinition();
    fraction.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines = 1.5;
    expect(problemOf(fraction)).toEqual({ code: 'not-a-whole-number', field: `${CODE_APPROVAL}.askedAgainAfterMergeThresholdLines` });
  });

  test('no other approval holds it', () => {
    const stored = storedDefinition();
    Object.assign(stored.ticketPhase.specApproval, { askedAgainAfterMergeThresholdLines: 750 });
    expect(problemOf(stored)).toMatchObject({ code: 'unknown-pipeline-key', field: 'definition.ticketPhase.specApproval', key: 'askedAgainAfterMergeThresholdLines' });
  });

  test('nothing holds a switch of a second review', () => {
    const stored = storedDefinition();
    Object.assign(stored.mergePhase.codeApproval, { secondReview: false });
    expect(problemOf(stored)).toMatchObject({ code: 'unknown-pipeline-key', key: 'secondReview' });
  });
});

describe('an approval\'s lists', () => {
  test('read back as written', () => {
    const stored = storedDefinition();
    stored.ticketPhase.ticketApproval.alsoSee = [{ kind: 'constitution' }];
    stored.ticketPhase.ticketApproval.showMe = 'the-whole-artifact';
    const reading = PipelineFile.definitionReadingOf(stored, 'definition');
    expect(reading.verdict === 'readable' ? reading.definition.ticketPhase.ticketApproval : null).toEqual(stored.ticketPhase.ticketApproval);
  });

  test('Approve the code reads with its own list empty, as its fixed row signs off the code', () => {
    const stored = storedDefinition();
    expect(stored.mergePhase.codeApproval.mustSignOff).toEqual([]);
    expect(problemOf(stored)).toBeNull();
  });

  test('a file in both lists of a stored approval is refused', () => {
    const stored = storedDefinition();
    stored.ticketPhase.specApproval.alsoSee = [{ kind: 'delivered-file', fileName: 'spec.md' }];
    expect(problemOf(stored)).toMatchObject({ code: 'in-both-lists', field: 'definition.ticketPhase.specApproval.alsoSee[0]' });
  });
});

describe('a hook done by User and forge\'s own files', () => {
  test('a hook done by User reads back as written', () => {
    const stored = storedDefinition();
    const hook = { hookId: 'hook-1' as const, ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Check the build'), mustSignOff: [{ kind: 'the-code' as const }] };
    stored.hookPoints['after-the-build'] = [hook];
    const reading = PipelineFile.definitionReadingOf(stored, 'definition');
    expect<unknown>(reading.verdict === 'readable' ? reading.definition.hookPoints['after-the-build'] : null).toEqual([hook]);
  });

  test('a hook done by User holds no field of a hook whose work runs', () => {
    const stored = storedDefinition();
    const hook = { hookId: 'hook-1' as const, ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Check the build'), mustSignOff: [{ kind: 'the-code' as const }] };
    stored.hookPoints['after-the-build'] = [Object.assign(hook, { boundTurns: 20 })];
    expect(problemOf(stored)).toMatchObject({ code: 'unknown-pipeline-key', key: 'boundTurns' });
  });

  test('a hook\'s Context names meta.json and the notes by forge\'s own entry', () => {
    const stored = storedDefinition();
    const context = [{ kind: 'kept-by-forge', file: 'meta.json' } as const, { kind: 'kept-by-forge', file: 'code-approval-notes' } as const];
    stored.hookPoints['after-the-merge'] = [{ hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Changelog note'), context }];
    const reading = PipelineFile.definitionReadingOf(stored, 'definition');
    expect(reading.verdict === 'readable' ? reading.definition.hookPoints['after-the-merge'][0] : null).toMatchObject({ context });
  });

  test.each(['meta.json', 'code-approval-notes-1.md', 'code-approval-notes-*.md', '*.json'])('a Delivers entry %s is refused as a name forge delivers', (fileName) => {
    const definition = pipelineDefinitionFixture();
    definition.buildPhase.builder.delivers = [{ fileName, expects: { kind: 'any-number', atMost: null } }];
    const problem = DeliveringRowsUtil.deliversProblemOf(definition) ?? DeliveringRowsUtil.crossRowProblemOf(definition, { wildcardClashes: true });
    expect(problem).toMatchObject({ field: 'definition.buildPhase.builder.delivers[0]', fileName });
    const forgeIsTheOtherRow = problem?.code === 'delivered-by-another-row'
      ? problem.deliveringRowName === null
      : problem?.code === 'delivered-by-two-rows' && problem.otherRowName === null;
    expect(forgeIsTheOtherRow).toBe(true);
  });

  test('a Delivers entry no file forge keeps could match is not refused', () => {
    const definition = pipelineDefinitionFixture();
    definition.buildPhase.builder.delivers = [{ fileName: 'build-notes.md', expects: { kind: 'exactly-one' } }];
    expect(DeliveringRowsUtil.crossRowProblemOf(definition, { wildcardClashes: true })).toBeNull();
  });
});
