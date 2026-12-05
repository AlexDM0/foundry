/**
 * The pipeline mapper against its own contract, on parts the recorded board does not hold: of the stored pipeline only its billing is kept,
 * an API billing with its budget and none where the pipeline names none or cannot be read; a step's choices are every model and effort; and
 * the spec-then-plan route keeps its route in the applied version, as the single-ticket route keeps its own.
 */
import { describe, expect, test }  from 'bun:test';
import type { ForgeBoardDocument } from 'forge-contracts/ForgeBoardDocument';

import { recordedBoardDocumentOf }           from '../testing/BoardDocuments.ts';
import { recordedSpecThenPlanBoardDocument } from '../testing/TicketDocumentsRecordings.ts';
import { PipelineMapUtil }                   from './PipelineMapUtil.ts';

async function recordedDocument(): Promise<ForgeBoardDocument> {
  return structuredClone(await recordedBoardDocumentOf('board-at-work')) as ForgeBoardDocument;
}

describe('pipelineFactsOf', () => {
  test('keeps the stored pipeline\'s billing alone, an API billing with its budget', async () => {
    const document = await recordedDocument();
    const pipeline = {
      version: 5, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }, billing: { mode: 'api', maxBudgetUsd: 2.5 }
    } as const;
    const stored = {
      readingVerdict: 'readable', pipeline, contentHash: 'example-hash', fileText: '{}', application: null
    } as const;
    const facts = PipelineMapUtil.pipelineFactsOf({ ...document, pipeline: stored });
    expect([facts.storedBilling, Object.hasOwn(facts, 'applied')]).toEqual([{ mode: 'api', maximumBudgetDollars: 2.5 }, false]);
  });

  test('keeps no billing for a stored pipeline that names none, or that the forge cannot read', async () => {
    const document = await recordedDocument();
    const unbilled = {
      readingVerdict: 'readable',
      pipeline:       {
        version: 5, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
      },
      contentHash: 'example-hash',
      fileText:    '{}',
      application: null
    } as const;
    const unreadable = { readingVerdict: 'malformed', reason: 'example reason', fileText: 'example' } as const;
    expect([
      PipelineMapUtil.pipelineFactsOf({ ...document, pipeline: unbilled }).storedBilling,
      PipelineMapUtil.pipelineFactsOf({ ...document, pipeline: unreadable }).storedBilling,
    ]).toEqual([null, null]);
  });

  test('maps the recorded pipeline facts: the profile run and the pipeline agent\'s defaults, and none of the old flow or history', async () => {
    const facts = PipelineMapUtil.pipelineFactsOf(await recordedDocument());
    expect(facts.profileRuns).toEqual([{
      profileRunId: 'P1', gateId: expect.stringMatching(/^gate-\d+$/), gateName: 'e2e', phase: 'build', state: 'passed', elapsedMilliseconds: expect.any(Number), cacheReport: null
    }]);
    expect(facts.agentDefaults).toEqual({ model: 'opus', effort: 'high' });
    expect(facts.choices).toEqual({ models: ['haiku', 'sonnet', 'opus', 'fable'], efforts: ['low', 'medium', 'high', 'xhigh', 'max'] });
    expect(['flow', 'history'].filter((key) => Object.hasOwn(facts, key))).toEqual([]);
  });
});

describe('a pipeline in the spec-then-plan route', () => {
  test('keeps its route in the applied version, and the single-ticket route keeps its own', async () => {
    const specThenPlan = PipelineMapUtil.pipelineFactsOf(await recordedSpecThenPlanBoardDocument() as ForgeBoardDocument);
    const routeOf = (facts: ReturnType<typeof PipelineMapUtil.pipelineFactsOf>): string | null => {
      const { appliedVersion } = facts.record;
      return appliedVersion.readingVerdict === 'readable' ? appliedVersion.version.definition.ticketPhase.route : null;
    };
    expect([routeOf(specThenPlan), routeOf(PipelineMapUtil.pipelineFactsOf(await recordedDocument()))]).toEqual(['spec-then-plan', 'single-ticket']);
  });
});
