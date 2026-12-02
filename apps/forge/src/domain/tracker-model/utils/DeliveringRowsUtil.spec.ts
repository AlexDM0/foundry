import { describe, expect, test } from 'bun:test';

import type { DeliversEntry, PipelineDefinition } from '../@types/Pipeline.ts';
import { DeliveringRowsUtil }                     from './DeliveringRowsUtil.ts';
import { PipelineDefinitionUtil }                 from './PipelineDefinitionUtil.ts';

function definitionWith(edit: (definition: PipelineDefinition) => void): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  edit(definition);
  return definition;
}

function anyNumberOf(fileName: string): DeliversEntry {
  return { fileName, expects: { kind: 'any-number', atMost: null } };
}

describe('the pipeline forge proposes', () => {
  test('delivers the ticket, the spec and the plan, and refuses nothing', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    expect(DeliveringRowsUtil.ownDocumentNameOf(definition, 'single-ticket')).toBe('ticket.md');
    expect(DeliveringRowsUtil.ownDocumentNameOf(definition, 'spec-then-plan')).toBe('spec.md');
    expect(DeliveringRowsUtil.deliveringRowOfFile(definition, 'spec-then-plan', 'Plan.md')?.rowId).toBe('plan');
    expect(DeliveringRowsUtil.deliveringRowOfFile(definition, 'single-ticket', 'meta.json')?.rowId).toBe('kept-by-forge');
    expect(DeliveringRowsUtil.deliversProblemOf(definition)).toBeNull();
    expect(DeliveringRowsUtil.crossRowProblemOf(definition, { wildcardClashes: true })).toBeNull();
  });
});

describe('what a dialog refuses', () => {
  test('the ticket\'s own document that is not one file', () => {
    const definition = definitionWith((edited) => { edited.ticketPhase.ticket.delivers = [anyNumberOf('ticket-*.md')]; });
    expect(DeliveringRowsUtil.deliversProblemOf(definition)).toEqual({ code: 'own-document-not-exactly-one', field: 'definition.ticketPhase.ticket.delivers[0]' });
  });

  test('an entry an earlier entry of its list fully covers', () => {
    const definition = definitionWith((edited) => { edited.buildPhase.builder.delivers = [anyNumberOf('notes-*.md'), anyNumberOf('Notes-a.md')]; });
    expect(DeliveringRowsUtil.deliversProblemOf(definition)).toEqual({
      code: 'entry-never-matches', field: 'definition.buildPhase.builder.delivers[1]', fileName: 'Notes-a.md', coveringFileName: 'notes-*.md',
    });
  });

  test('a name another row of the route already delivers, letter case ignored', () => {
    const definition = definitionWith((edited) => { edited.buildPhase.builder.delivers = [{ fileName: 'Spec.md', expects: { kind: 'exactly-one' } }]; });
    expect(DeliveringRowsUtil.deliversProblemOf(definition)).toEqual({
      code: 'delivered-by-another-row', field: 'definition.buildPhase.builder.delivers[0]', fileName: 'Spec.md', deliveringRowName: 'Spec',
    });
  });

  test('a name forge keeps', () => {
    const definition = definitionWith((edited) => { edited.reviewPhase.reviewer.delivers = [{ fileName: 'code-approval-notes-1.md', expects: { kind: 'exactly-one' } }]; });
    expect(DeliveringRowsUtil.deliversProblemOf(definition)).toMatchObject({ code: 'delivered-by-another-row', deliveringRowName: null });
  });
});

describe('what "Update pipeline" refuses', () => {
  test('two entries with a star of two rows, at the later row, with an example', () => {
    const definition = definitionWith((edited) => {
      edited.buildPhase.builder.delivers = [anyNumberOf('a-*.txt')];
      edited.reviewPhase.reviewer.delivers = [anyNumberOf('*-b.txt')];
    });
    expect(DeliveringRowsUtil.deliversProblemOf(definition)).toBeNull();
    expect(DeliveringRowsUtil.crossRowProblemOf(definition, { wildcardClashes: true })).toEqual({
      code:            'delivered-by-two-rows',
      field:           'definition.reviewPhase.reviewer.delivers[0]',
      fileName:        '*-b.txt',
      otherFileName:   'a-*.txt',
      otherRowName:    'Builder',
      exampleFileName: 'a-b.txt',
    });
  });

  test('a star entry that could deliver meta.json', () => {
    const definition = definitionWith((edited) => { edited.buildPhase.builder.delivers = [anyNumberOf('*.json')]; });
    expect(DeliveringRowsUtil.crossRowProblemOf(definition, { wildcardClashes: true })).toMatchObject({ otherRowName: null, exampleFileName: 'meta.json' });
  });

  test('two rows of two routes never clash', () => {
    const definition = definitionWith((edited) => { edited.ticketPhase.ticket.delivers = [{ fileName: 'plan.md', expects: { kind: 'exactly-one' } }]; });
    expect(DeliveringRowsUtil.crossRowProblemOf(definition, { wildcardClashes: true })).toBeNull();
  });
});
