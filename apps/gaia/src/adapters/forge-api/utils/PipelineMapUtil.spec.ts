/**
 * The pipeline mapper against its own contract, on parts the recorded board does not hold: every typed draft edit keeps its target and values;
 * of the stored pipeline only its billing is kept, an API billing with its budget and none where the pipeline names none or cannot be read;
 * and the spec-then-plan route keeps its route in the applied version, as the single-ticket route keeps its own.
 */
import { describe, expect, test }         from 'bun:test';
import type { PipelineDraftEditDocument } from 'forge-contracts/BoardPipelineDocuments';
import type { ForgeBoardDocument }        from 'forge-contracts/ForgeBoardDocument';

import type { BoardDraftEdit }               from '../../../shared/@types/board/BoardPipeline.ts';
import { recordedBoardDocumentOf }           from '../testing/BoardDocuments.ts';
import { recordedSpecThenPlanBoardDocument } from '../testing/TicketDocumentsRecordings.ts';
import { PipelineMapUtil }                   from './PipelineMapUtil.ts';

async function recordedDocument(): Promise<ForgeBoardDocument> {
  return structuredClone(await recordedBoardDocumentOf('board-at-work')) as ForgeBoardDocument;
}

describe('draftEditOf', () => {
  const EDITS: readonly { readonly edit: PipelineDraftEditDocument; readonly expected: BoardDraftEdit }[] = [
    {
      edit:     { target: 'gate', name: 'unit', value: { name: 'unit', run: 'bun test', in: 'apps/web' } },
      expected: {
        target: 'gate',
        name:   'unit',
        value:  {
          name: 'unit', run: 'bun test', fix: null, runsIn: 'apps/web', network: [], writes: []
        }
      },
    },
    { edit: { target: 'gate', name: 'unit', value: null }, expected: { target: 'gate', name: 'unit', value: null } },
    { edit: { target: 'phase-order', phase: 'review', names: ['unit'] }, expected: { target: 'phase-order', phase: 'review', names: ['unit'] } },
    {
      edit:     { target: 'prepare', name: 'install', value: { name: 'install', run: 'bun install' } },
      expected: { target: 'prepare', name: 'install', value: { name: 'install', run: 'bun install', runsIn: null } },
    },
    { edit: { target: 'prepare-order', names: ['install'] }, expected: { target: 'prepare-order', names: ['install'] } },
    {
      edit:     { target: 'review', value: { name: 'review', reReview: { thresholdLines: 100 } } },
      expected: { target: 'review', value: { name: 'review', reReview: { thresholdLines: 100 } } },
    },
    { edit: { target: 'constitution', value: { path: 'forge/constitution.md' } }, expected: { target: 'constitution', constitutionPath: 'forge/constitution.md' } },
    {
      edit:     { target: 'role', role: 'assistant', value: { model: 'opus' } },
      expected: { target: 'role', role: 'assistant', value: { model: 'opus', effort: null, instructions: null } },
    },
    { edit: { target: 'airlock', value: {} }, expected: { target: 'airlock', value: { reReview: null } } },
    {
      edit:     { target: 'tools', value: [{ name: 'bun', path: '/Users/example/.bun/bin/bun' }, { name: 'gh' }] },
      expected: { target: 'tools', value: [{ name: 'bun', path: '/Users/example/.bun/bin/bun' }, { name: 'gh', path: null }] },
    },
    { edit: { target: 'tools', value: null }, expected: { target: 'tools', value: null } },
    { edit: { target: 'approval', approval: 'merge', value: true }, expected: { target: 'approval', approval: 'merge', value: true } },
  ];

  for (const { edit, expected } of EDITS) {
    test(`keeps a ${edit.target} edit`, () => {
      expect(PipelineMapUtil.draftEditOf(edit)).toEqual(expected);
    });
  }
});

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
