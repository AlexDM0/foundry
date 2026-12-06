/**
 * The fields of the agent steps and the gate steps in a stored definition, each refusal beside the twin it lets through: a step's Context of
 * delivered files and the constitution, never a file forge keeps; a bound, the turns until the first delivery and a gate step's count of at
 * least one, any height stored; how the plan is made on Plan alone; a gate step's switch and Airlock merge's "Run merge gates".
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineDefinition }   from '../../domain/tracker-model/@types/Pipeline.ts';
import { pipelineDefinitionFixture } from '../../testing/BoardFixtures.ts';
import { PipelineFile }              from './PipelineFile.ts';
import { PipelineProblemWording }    from './PipelineProblemWording.ts';

type StoredDefinition = Record<string, unknown> & PipelineDefinition;

function readingOf(edit: (stored: StoredDefinition) => void): ReturnType<typeof PipelineFile.definitionReadingOf> {
  const stored = JSON.parse(JSON.stringify(pipelineDefinitionFixture())) as StoredDefinition;
  edit(stored);
  return PipelineFile.definitionReadingOf(stored, 'definition');
}

function reasonOf(edit: (stored: StoredDefinition) => void): string {
  const reading = readingOf(edit);
  return reading.verdict === 'malformed' ? PipelineProblemWording.sentenceOf(reading.problem) : 'readable';
}

const AIRLOCK_MERGE_KEYS = 'name, placedGateIds, whenAGateFails, runMergeGates, reReviewAfterConflictThresholdLines';

function writableRecord(value: unknown): Record<string, unknown> {
  return value as Record<string, unknown>;
}

describe('an agent step', () => {
  test('reads its Context of delivered files and the constitution', () => {
    const context = [{ kind: 'constitution' as const }, { kind: 'delivered-file' as const, fileName: 'notes-*.md' }];
    expect(readingOf((stored) => { stored.buildPhase.builder.context = context; })).toMatchObject({ verdict: 'readable', definition: { buildPhase: { builder: { context } } } });
  });

  test('is refused with a file forge keeps in its Context, which only a hook reads', () => {
    expect(reasonOf((stored) => {
      writableRecord(stored.reviewPhase.reviewer)['context'] = [{ kind: 'kept-by-forge', file: 'meta.json' }];
    })).toBe('definition.reviewPhase.reviewer.context[0].kind is not one of delivered-file, constitution');
  });

  test('is refused with a Context entry that names no file', () => {
    expect(reasonOf((stored) => { stored.ticketPhase.plan.context = [{ kind: 'delivered-file', fileName: 'notes/plan.md' }]; }))
      .toBe('definition.ticketPhase.plan.context[0].fileName is not a file name of letters, digits, ., -, _ and *');
  });

  test('a bound under one is refused, one is not, and one over two hundred is stored', () => {
    expect(reasonOf((stored) => { stored.buildPhase.builder.boundTurns = 0; })).toBe('definition.buildPhase.builder.boundTurns is under one');
    expect(readingOf((stored) => { stored.buildPhase.builder.boundTurns = 1; })).toMatchObject({ verdict: 'readable' });
    expect(readingOf((stored) => { stored.reviewPhase.reReview.boundTurns = 500; }))
      .toMatchObject({ verdict: 'readable', definition: { reviewPhase: { reReview: { boundTurns: 500 } } } });
  });

  test('turns until the first delivery under one are refused on Spec, Ticket and Plan, one is not', () => {
    expect(reasonOf((stored) => { stored.ticketPhase.spec.turnsUntilFirstDelivery = 0; })).toBe('definition.ticketPhase.spec.turnsUntilFirstDelivery is under one');
    expect(reasonOf((stored) => { stored.ticketPhase.ticket.turnsUntilFirstDelivery = 0; })).toBe('definition.ticketPhase.ticket.turnsUntilFirstDelivery is under one');
    expect(reasonOf((stored) => { stored.ticketPhase.plan.turnsUntilFirstDelivery = 0; })).toBe('definition.ticketPhase.plan.turnsUntilFirstDelivery is under one');
    expect(readingOf((stored) => { stored.ticketPhase.plan.turnsUntilFirstDelivery = 1; })).toMatchObject({ verdict: 'readable' });
  });

  test('how the plan is made is one of its two ways, and on Plan alone', () => {
    expect(readingOf((stored) => { stored.ticketPhase.plan.howThePlanIsMade = 'the-planner-works-alone'; }))
      .toMatchObject({ verdict: 'readable', definition: { ticketPhase: { plan: { howThePlanIsMade: 'the-planner-works-alone' } } } });
    expect(reasonOf((stored) => { writableRecord(stored.ticketPhase.plan)['howThePlanIsMade'] = 'by-committee'; }))
      .toBe('definition.ticketPhase.plan.howThePlanIsMade is not one of the-planner-works-alone, in-a-conversation-with-you');
    expect(reasonOf((stored) => { writableRecord(stored.ticketPhase.spec)['howThePlanIsMade'] = 'the-planner-works-alone'; }))
      .toBe('definition.ticketPhase.spec."howThePlanIsMade" is not a pipeline key; the keys are name, model, effort, context, delivers, turnsUntilFirstDelivery');
  });

  test('a reviewer reads the code or not, and the builder holds no such switch', () => {
    expect(readingOf((stored) => { stored.reviewPhase.reviewer.readsTheCode = false; }))
      .toMatchObject({ verdict: 'readable', definition: { reviewPhase: { reviewer: { readsTheCode: false } } } });
    expect(reasonOf((stored) => { writableRecord(stored.reviewPhase.reReview)['readsTheCode'] = 'yes'; }))
      .toBe('definition.reviewPhase.reReview.readsTheCode is not true or false');
    expect(reasonOf((stored) => { writableRecord(stored.buildPhase.builder)['readsTheCode'] = true; }))
      .toBe('definition.buildPhase.builder."readsTheCode" is not a pipeline key; the keys are name, model, effort, context, delivers, boundTurns');
  });
});

describe('a gate step', () => {
  test('holds its switch and its count, and halts for User with no count', () => {
    expect(readingOf((stored) => {
      stored.buildPhase.buildGates.enabled = false;
      stored.reviewPhase.reviewGates.whenAGateFails = { kind: 'halts-for-you' };
      stored.mergePhase.airlockMerge.runMergeGates = false;
    })).toMatchObject({
      verdict:    'readable',
      definition: {
        buildPhase:  { buildGates: { enabled: false } },
        reviewPhase: { reviewGates: { whenAGateFails: { kind: 'halts-for-you' } } },
        mergePhase:  { airlockMerge: { runMergeGates: false } },
      },
    });
  });

  test('a count under one is refused, one is not', () => {
    expect(reasonOf((stored) => { stored.buildPhase.buildGates.whenAGateFails = { kind: 'returns-the-work', atMostTimes: 0 }; }))
      .toBe('definition.buildPhase.buildGates.whenAGateFails.atMostTimes is under one');
    expect(readingOf((stored) => { stored.buildPhase.buildGates.whenAGateFails = { kind: 'returns-the-work', atMostTimes: 1 }; })).toMatchObject({ verdict: 'readable' });
  });

  test('halting for User holds no count', () => {
    expect(reasonOf((stored) => { writableRecord(stored.mergePhase.airlockMerge)['whenAGateFails'] = { kind: 'halts-for-you', atMostTimes: 2 }; }))
      .toBe('definition.mergePhase.airlockMerge.whenAGateFails."atMostTimes" is not a pipeline key; the keys are kind');
  });

  test('Airlock merge holds "Run merge gates" and no switch of its own', () => {
    expect(reasonOf((stored) => { writableRecord(stored.mergePhase.airlockMerge)['enabled'] = true; }))
      .toBe(`definition.mergePhase.airlockMerge."enabled" is not a pipeline key; the keys are ${AIRLOCK_MERGE_KEYS}`);
    expect(reasonOf((stored) => { delete writableRecord(stored.reviewPhase.reviewGates)['enabled']; })).toBe('definition.reviewPhase.reviewGates.enabled is missing');
  });
});
