/**
 * Each refusal of an approval's lists stated beside the twin it lets through: something to sign off, Approve the code's fixed row
 * counting; never the constitution there; no entry in both lists; only a file a row before it delivers, a dormant deliverer counting. Picking
 * an entry of the other list moves it.
 */
import { describe, expect, test } from 'bun:test';

import type { ApprovalLists, StepApprovalEntry } from '../@types/Pipeline.ts';
import { ApprovalRulesUtil }                     from './ApprovalRulesUtil.ts';
import { PipelineDefinitionUtil }                from './PipelineDefinitionUtil.ts';

const FIELD = 'definition.ticketPhase.ticketApproval';

function fileEntry(fileName: string): StepApprovalEntry {
  return { kind: 'delivered-file', fileName };
}

function listsOf(mustSignOff: StepApprovalEntry[], alsoSee: StepApprovalEntry[] = []): ApprovalLists<StepApprovalEntry> {
  return { mustSignOff, alsoSee, showMe: 'what-changed-since-signed-off' };
}

describe('the lists themselves', () => {
  test('an approval without a file to sign off is refused; with one it is not', () => {
    expect(ApprovalRulesUtil.listsProblemOf(listsOf([]), FIELD, { signsOffAFixedRow: false })).toEqual({ code: 'nothing-to-sign-off', field: `${FIELD}.mustSignOff` });
    expect(ApprovalRulesUtil.listsProblemOf(listsOf([fileEntry('ticket.md')]), FIELD, { signsOffAFixedRow: false })).toBeNull();
  });

  test('Approve the code\'s fixed row counts as a file to sign off', () => {
    expect(ApprovalRulesUtil.listsProblemOf(listsOf([]), 'definition.mergePhase.codeApproval', { signsOffAFixedRow: true })).toBeNull();
  });

  test('the constitution is refused in You must sign off and kept in You also see', () => {
    expect(ApprovalRulesUtil.listsProblemOf(listsOf([fileEntry('ticket.md'), { kind: 'constitution' }]), FIELD, { signsOffAFixedRow: false }))
      .toEqual({ code: 'constitution-to-sign-off', field: `${FIELD}.mustSignOff[1]` });
    expect(ApprovalRulesUtil.listsProblemOf(listsOf([fileEntry('ticket.md')], [{ kind: 'constitution' }]), FIELD, { signsOffAFixedRow: false })).toBeNull();
  });

  test('a file in both lists is refused; two files, one in each, are not', () => {
    expect(ApprovalRulesUtil.listsProblemOf(listsOf([fileEntry('ticket.md')], [fileEntry('ticket.md')]), FIELD, { signsOffAFixedRow: false }))
      .toEqual({ code: 'in-both-lists', field: `${FIELD}.alsoSee[0]`, entry: fileEntry('ticket.md') });
    expect(ApprovalRulesUtil.listsProblemOf(listsOf([fileEntry('ticket.md')], [fileEntry('spec.md')]), FIELD, { signsOffAFixedRow: false })).toBeNull();
  });
});

describe('picking an entry of the other list', () => {
  test('picking a file of You also see into You must sign off moves it there', () => {
    const stored = listsOf([fileEntry('ticket.md')], [fileEntry('spec.md')]);
    expect(ApprovalRulesUtil.movedListsOf(stored, { mustSignOff: [fileEntry('ticket.md'), fileEntry('spec.md')], alsoSee: [fileEntry('spec.md')] }))
      .toEqual({ mustSignOff: [fileEntry('ticket.md'), fileEntry('spec.md')], alsoSee: [] });
  });

  test('picking a file of You must sign off into You also see moves it there', () => {
    const stored = listsOf([fileEntry('ticket.md'), fileEntry('spec.md')]);
    expect(ApprovalRulesUtil.movedListsOf(stored, { mustSignOff: [fileEntry('ticket.md'), fileEntry('spec.md')], alsoSee: [fileEntry('spec.md')] }))
      .toEqual({ mustSignOff: [fileEntry('ticket.md')], alsoSee: [fileEntry('spec.md')] });
  });

  test('a file new to both lists is not moved, so the lists\' own check refuses it', () => {
    const sent = { mustSignOff: [fileEntry('ticket.md')], alsoSee: [fileEntry('ticket.md')] };
    expect(ApprovalRulesUtil.movedListsOf(listsOf([]), sent)).toEqual(sent);
  });
});

describe('what an approval reads at "Update pipeline"', () => {
  test('the pipeline forge proposes holds no approval reading a file nothing earlier delivers', () => {
    expect(ApprovalRulesUtil.updateProblemOf(PipelineDefinitionUtil.defaultDefinitionOf())).toBeNull();
  });

  test('a file nothing before the approval delivers is refused at the approval\'s row', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    definition.ticketPhase.ticketApproval.alsoSee = [fileEntry('notes.md')];
    expect(ApprovalRulesUtil.updateProblemOf(definition)).toEqual({
      code: 'reads-what-nothing-earlier-delivers', field: `${FIELD}.alsoSee[0]`, readerName: 'Approve the ticket', fileName: 'notes.md',
    });
  });

  test('a file only a later row delivers is refused', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    definition.buildPhase.builder.delivers = [{ fileName: 'build-notes.md', expects: { kind: 'exactly-one' } }];
    definition.ticketPhase.ticketApproval.alsoSee = [fileEntry('build-notes.md')];
    expect(ApprovalRulesUtil.updateProblemOf(definition)).toMatchObject({ code: 'reads-what-nothing-earlier-delivers', fileName: 'build-notes.md' });
  });

  test('a file whose only deliverer is on the other route is kept, dormant, and not refused', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    expect(definition.ticketPhase.route).toBe('single-ticket');
    expect(definition.mergePhase.codeApproval.alsoSee).toContainEqual(fileEntry('spec.md'));
    expect(ApprovalRulesUtil.updateProblemOf(definition)).toBeNull();
  });

  test('a file whose only deliverer is a step that is off is kept, dormant, and not refused', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    definition.reviewPhase.reviewer.delivers = [{ fileName: 'review.md', expects: { kind: 'exactly-one' } }];
    definition.mergePhase.codeApproval.alsoSee.push(fileEntry('review.md'));
    expect(definition.reviewPhase.enabled).toBe(false);
    expect(ApprovalRulesUtil.updateProblemOf(definition)).toBeNull();
  });

  test('meta.json, which no row delivers, is refused in an approval\'s list', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    definition.mergePhase.codeApproval.alsoSee.push(fileEntry('meta.json'));
    expect(ApprovalRulesUtil.updateProblemOf(definition)).toMatchObject({ code: 'reads-what-nothing-earlier-delivers', fileName: 'meta.json' });
  });
});
