/**
 * The pipeline part of the board model mapped out to the page's contract, on the recorded board's pipeline: every value reaches its page
 * field, a refusal's sentence under `text` unchanged and its fix with its typed draft edits, and an API billing with its budget.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardPipelineFacts } from '../../shared/@types/board/BoardPipeline.ts';
import { PipelineDocumentMapUtil } from './PipelineDocumentMapUtil.ts';
import {
  markdownLeftAsWritten,
  modelLeavesOf,
  pageLeavesOf,
  recordedBoardModel
} from './testing/BoardModelLeaves.ts';

describe('pipelineFactsOut', () => {
  test('carries every value of the recorded pipeline facts to its page field', async () => {
    const { pipeline } = await recordedBoardModel();
    expect(Object.fromEntries(pageLeavesOf(PipelineDocumentMapUtil.pipelineFactsOut(pipeline, markdownLeftAsWritten)))).toEqual(Object.fromEntries(modelLeavesOf(pipeline)));
  });

  test('words no refusal itself: the Apply refusal\'s text is the forge\'s sentence', async () => {
    const { pipeline } = await recordedBoardModel();
    const { setup } = PipelineDocumentMapUtil.pipelineFactsOut(pipeline, markdownLeftAsWritten);
    expect(setup?.applyRefusal?.text).toBe(pipeline.setup?.applyRefusal?.sentence);
  });
});

describe('refusalOut', () => {
  test('marks the refusal as the forge\'s and keeps its code, fields and sentence', () => {
    const sentence = 'There is no readable ticket 999. Run `forge ticket list` to see what this tracker holds.';
    expect(PipelineDocumentMapUtil.refusalOut({ code: 'no-readable-ticket', fields: { reference: '999' }, sentence })).toEqual({
      refusedBy: 'forge', code: 'no-readable-ticket', fields: { reference: '999' }, text: sentence
    });
  });
});

describe('pipelineFactsOut, with a stored API billing', () => {
  test('carries the billing and its budget, as every other value, to its page field', async () => {
    const pipeline: BoardPipelineFacts = { ...(await recordedBoardModel()).pipeline, storedBilling: { mode: 'api', maximumBudgetDollars: 2.5 } };
    expect(Object.fromEntries(pageLeavesOf(PipelineDocumentMapUtil.pipelineFactsOut(pipeline, markdownLeftAsWritten)))).toEqual(Object.fromEntries(modelLeavesOf(pipeline)));
    expect(PipelineDocumentMapUtil.pipelineFactsOut(pipeline, markdownLeftAsWritten).storedBilling).toEqual({ mode: 'api', maximumBudgetDollars: 2.5 });
  });
});
