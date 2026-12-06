/**
 * The pipeline record mapped out to the page's contract, on the recorded record: every value of the board's part, the versions, one version,
 * the draft with a hook and each command's result, a hook done by User's among them, reaches its page field, a board with an open draft
 * reads where that draft stands, the three answers carry the page's contract version, and a refused edit's place keeps its row and field.
 */
import { describe, expect, test } from 'bun:test';

import { BoardStateIngestion }     from '../forge-api/BoardStateIngestion.ts';
import { CommandAnswerIngestion }  from '../forge-api/CommandAnswerIngestion.ts';
import { PipelineRecordIngestion } from '../forge-api/PipelineRecordIngestion.ts';
import { RECORDED_TRACKER_ID }     from '../forge-api/testing/BoardDocuments.ts';
import {
  recordedBoardWithADraftOf,
  recordedPipelineCommandAnswerOf,
  recordedPipelineDraftAnswerOf,
  recordedPipelineVersionAnswerOf,
  recordedPipelineVersionsAnswerOf,
  type RecordedForgeAnswer,
} from '../forge-api/testing/PipelineRecordRecordings.ts';
import { PipelineRecordDocumentMapUtil }                   from './PipelineRecordDocumentMapUtil.ts';
import { modelLeavesOf, pageLeavesOf, recordedBoardModel } from './testing/BoardModelLeaves.ts';

const INGESTION = new PipelineRecordIngestion();

function readOf<Reading>(reading: { readonly verdict: string; readonly reading?: Reading }): Reading {
  if (reading.verdict !== 'read' || reading.reading === undefined) throw new Error('the recorded answer does not ingest');
  return reading.reading;
}

async function commandResultOf(answer: Promise<RecordedForgeAnswer>) {
  const { status, body } = await answer;
  const commandAnswer = new CommandAnswerIngestion().answerOf(status, body);
  if (commandAnswer.outcome !== 'applied' || commandAnswer.pipelineRecordResult === null) throw new Error('the recorded command left no record');
  return commandAnswer.pipelineRecordResult;
}

describe('the pipeline record, out to the page', () => {
  test('carries every value of the board\'s part to its page field', async () => {
    const { record } = (await recordedBoardModel()).pipeline;
    expect(Object.fromEntries(pageLeavesOf(PipelineRecordDocumentMapUtil.boardRecordOut(record)))).toEqual(Object.fromEntries(modelLeavesOf(record)));
  });

  test('reads where an open draft stands on the board, and carries every value of it to its page field', async () => {
    const reading = new BoardStateIngestion().boardOf(RECORDED_TRACKER_ID, await recordedBoardWithADraftOf());
    if (reading.board === null) throw new Error(`The board with a draft did not read: ${reading.reason.invalidKeys.join(', ')}.`);
    const { record } = reading.board.pipeline;
    expect(record.draft).toEqual({
      readingVerdict: 'readable',
      draft:          {
        purpose: 'edit', baseVersionNumber: 1, revision: 1, changeCount: 1, differs: true
      },
    });
    expect(Object.fromEntries(pageLeavesOf(PipelineRecordDocumentMapUtil.boardRecordOut(record)))).toEqual(Object.fromEntries(modelLeavesOf(record)));
  });

  test('carries every value of the versions, a version and the draft, each under the page\'s contract version', async () => {
    const versionsAnswer = await recordedPipelineVersionsAnswerOf('pipeline-versions-applied');
    const versions = readOf(INGESTION.versionsOf(versionsAnswer.status, versionsAnswer.body));
    const versionAnswer = await recordedPipelineVersionAnswerOf('pipeline-version-readable');
    const version = readOf(INGESTION.versionOf(versionAnswer.status, versionAnswer.body));
    const draftAnswer = await recordedPipelineDraftAnswerOf('pipeline-draft-edited');
    const draft = readOf(INGESTION.draftOf(draftAnswer.status, draftAnswer.body));
    const versionsDocument = PipelineRecordDocumentMapUtil.versionsAnswerOf(versions);
    const versionDocument = PipelineRecordDocumentMapUtil.versionAnswerOf(version);
    const draftDocument = PipelineRecordDocumentMapUtil.draftAnswerOf(draft);
    expect([versionsDocument, versionDocument, draftDocument].map((answer) => answer.pipelineRecordVersion)).toEqual([2, 2, 2]);
    expect(Object.fromEntries(pageLeavesOf(versionsDocument.versions))).toEqual(Object.fromEntries(modelLeavesOf(versions)));
    expect(Object.fromEntries(pageLeavesOf(versionDocument.version))).toEqual(Object.fromEntries(modelLeavesOf(version)));
    expect(Object.fromEntries(pageLeavesOf(draftDocument.draft))).toEqual(Object.fromEntries(modelLeavesOf(draft)));
  });

  test('carries every value of a change\'s artifact row and of the pipeline agent beside an artifact with its held write', async () => {
    const draftAnswer = await recordedPipelineDraftAnswerOf('pipeline-draft-edited');
    const recorded = readOf(INGESTION.draftOf(draftAnswer.status, draftAnswer.body));
    if (recorded.readingVerdict !== 'readable') throw new Error('The recorded draft does not read.');
    const artifact = { kind: 'instructions-copy', agentStep: 'builder' } as const;
    const proposedEdit = { markdown: '# Builder\n\nExample rule.\n', at: '2026-12-02T10:00:00+01:00' };
    const change = {
      changeNumber: 1, by: 'pipeline-agent', through: 'command-line', editKinds: ['write-board-document'], rows: [{ kind: 'artifact', artifact }], at: proposedEdit.at,
    } as const;
    const draft = {
      readingVerdict: 'readable',
      draft:          {
        ...recorded.draft,
        changes:       [change],
        artifactAgent: {
          jobId: 'J7', artifact, writes: 'ask-first', proposedEdit
        }
      },
    } as const;
    const draftDocument = PipelineRecordDocumentMapUtil.draftAnswerOf(draft);
    expect(draftDocument.draft).toMatchObject({ draft: { changes: [{ rows: [{ kind: 'artifact', artifact }] }], artifactAgent: { artifact, proposedEdit } } });
    expect(Object.fromEntries(pageLeavesOf(draftDocument.draft))).toEqual(Object.fromEntries(modelLeavesOf(draft)));
  });

  test('carries every value of a draft that holds a hook, its hook point\'s list and the change naming its row among them', async () => {
    const draftAnswer = await recordedPipelineDraftAnswerOf('pipeline-draft-hook-added');
    const draft = readOf(INGESTION.draftOf(draftAnswer.status, draftAnswer.body));
    const draftDocument = PipelineRecordDocumentMapUtil.draftAnswerOf(draft);

    expect(draftDocument.draft).toMatchObject({ draft: { definition: { hookPoints: { 'after-the-build': [{ hookId: 'hook-1', workDoneBy: 'script' }] } } } });
    expect(Object.fromEntries(pageLeavesOf(draftDocument.draft))).toEqual(Object.fromEntries(modelLeavesOf(draft)));
  });

  test('carries every value of a command\'s draft or version, an approval\'s lists, a hook done by User and a file the forge keeps among them', async () => {
    const situations = [
      'pipeline-draft-edited',
      'pipeline-draft-hook-added',
      'pipeline-draft-approval-saved',
      'pipeline-draft-sign-off-hook-added',
      'pipeline-draft-updated',
      'pipeline-draft-discarded',
    ] as const;
    for (const situation of situations) {
      const result = await commandResultOf(recordedPipelineCommandAnswerOf(situation));
      expect(Object.fromEntries(pageLeavesOf(PipelineRecordDocumentMapUtil.commandResultOut(result)))).toEqual(Object.fromEntries(modelLeavesOf(result)));
    }
  });

  test('keeps a refused edit\'s row and field, a hook\'s by its id, and a field with no row', () => {
    expect(PipelineRecordDocumentMapUtil.refusalPlaceOut({ row: { kind: 'hook', hookId: 'hook-2' }, field: 'codeAccess' }))
      .toEqual({ row: { kind: 'hook', hookId: 'hook-2' }, field: 'codeAccess' });
    expect(PipelineRecordDocumentMapUtil.refusalPlaceOut({ row: { kind: 'prepare-step', prepareStepId: 'prepare-2' }, field: 'command' }))
      .toEqual({ row: { kind: 'prepare-step', prepareStepId: 'prepare-2' }, field: 'command' });
    expect(PipelineRecordDocumentMapUtil.refusalPlaceOut({ row: null, field: 'name' })).toEqual({ row: null, field: 'name' });
  });
});
