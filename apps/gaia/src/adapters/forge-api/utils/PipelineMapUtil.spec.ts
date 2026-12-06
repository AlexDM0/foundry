/**
 * The pipeline mapper against its own contract, on parts the recorded board does not hold: the board settings' billing is the stored billing,
 * an API billing with its budget and none where none is stored; a step's choices are every model and effort; and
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
  test('keeps the board settings\' billing as the stored billing, an API billing with its budget, and none where none is stored', async () => {
    const document = await recordedDocument();
    const billed = { billing: { mode: 'api', maxBudgetUsd: 2.5 }, assistantIsOn: false } as const;
    expect(PipelineMapUtil.pipelineFactsOf({ ...document, boardSettings: billed }).storedBilling).toEqual({ mode: 'api', maximumBudgetDollars: 2.5 });
    expect(PipelineMapUtil.pipelineFactsOf({ ...document, boardSettings: { billing: null, assistantIsOn: false } }).storedBilling).toBeNull();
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
