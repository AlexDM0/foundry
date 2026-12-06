/**
 * The pipeline record's routes over the recorded forge: each read reaches the page at its contract version, uncached and with no token; a
 * version with no file answers the forge's refusal unchanged, a board document's commit of no version Gaia's not found; a version segment
 * that is no whole number never reaches the forge; a forge that does not answer and a body that does not ingest answer Gaia's refusals.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import { PipelineRecordIngestion }  from '../../../adapters/forge-api/PipelineRecordIngestion.ts';
import {
  RECORDED_COMMIT_OF_NO_VERSION,
  RECORDED_HAND_COMMIT,
  RECORDED_VERSION_NUMBERS,
  recordedPipelineDraftAnswerOf,
  recordedPipelineVersionAnswerOf
} from '../../../adapters/forge-api/testing/PipelineRecordRecordings.ts';
import { PipelineRecordDocumentMapUtil } from '../../../adapters/page-api/PipelineRecordDocumentMapUtil.ts';
import {
  recordedHephaestusFetch,
  recordedPipelineRecordAnswersOf,
  type PipelineRecordSituation,
  type RecordedHephaestusAnswer,
} from '../../../testing/RecordedAnswers.ts';
import { createScratchDirectory, removeScratchPath } from '../../../testing/ScratchRoot.ts';
import type { BoardRelayLogEntry }                   from '../@types/BoardRelayLogEntry.ts';
import {
  EXAMPLE_FORGE_TOKEN,
  STOREFRONT_TRACKER_ID,
  exampleRelayForgeOf,
  exampleTokenFileIn,
  relaySourcesOver,
  stoppedForgeAnswering,
} from '../testing/ExampleRelayForge.ts';
import { createPipelineRecordRoutes, type PipelineRecordRoutes } from './PipelineRecordRoutes.ts';

const READ_CALL_SHAPE = /^GET \/api\/v1\/pipeline\//;
const UNREADABLE_REFUSAL = { refusedBy: 'gaia', code: 'forge-document-unreadable', text: 'This forge answered with something Gaia cannot read.' };

let scratchFolder = '';
let tokenPath = '';
const loggedEntries: BoardRelayLogEntry[] = [];

beforeEach(() => {
  scratchFolder = createScratchDirectory('pipeline-record-routes');
  tokenPath     = exampleTokenFileIn(scratchFolder);
  loggedEntries.splice(0);
});

afterEach(() => {
  removeScratchPath(scratchFolder);
});

function readAnswersOf(situation: PipelineRecordSituation): readonly RecordedHephaestusAnswer[] {
  return recordedPipelineRecordAnswersOf(situation).filter(({ callShape }) => READ_CALL_SHAPE.test(callShape));
}

function routesOver(answers: readonly RecordedHephaestusAnswer[]): PipelineRecordRoutes {
  const sources = relaySourcesOver(exampleRelayForgeOf(scratchFolder, tokenPath), recordedHephaestusFetch(answers));
  return createPipelineRecordRoutes(sources, (entry) => loggedEntries.push(entry));
}

describe('the pipeline record\'s routes, over the recorded forge', () => {
  test('answer the versions and the draft as the page reads them, uncached and with no token in the answer', async () => {
    const versions = await routesOver(readAnswersOf('pipeline-versions-applied')).versionsAnswerFor(STOREFRONT_TRACKER_ID);
    const versionsText = await versions.text();
    expect([versions.status, versions.headers.get('cache-control')]).toEqual([200, 'no-store']);
    expect(JSON.parse(versionsText)).toMatchObject({ pipelineRecordVersion: 2, versions: { readingVerdict: 'readable', appliedVersionNumber: 3 } });
    expect(versionsText).not.toContain(EXAMPLE_FORGE_TOKEN);
    const draft = await routesOver(readAnswersOf('pipeline-draft-edited')).draftAnswerFor(STOREFRONT_TRACKER_ID);
    const { status, body } = await recordedPipelineDraftAnswerOf('pipeline-draft-edited');
    const reading = new PipelineRecordIngestion().draftOf(status, body);
    if (reading.verdict !== 'read') throw new Error('the recorded draft does not ingest');
    expect([draft.status, await draft.json()]).toEqual([200, PipelineRecordDocumentMapUtil.draftAnswerOf(reading.reading)]);
  });

  test('answer a version, and the forge\'s refusal of a number it holds no file of with its sentence unchanged', async () => {
    const readable = await routesOver(readAnswersOf('pipeline-version-readable')).versionAnswerFor(STOREFRONT_TRACKER_ID, String(RECORDED_VERSION_NUMBERS.readable));
    expect([readable.status, await readable.json()]).toMatchObject([200, { pipelineRecordVersion: 2, version: { readingVerdict: 'readable', version: { versionNumber: 2 } } }]);
    const unknown = await routesOver(readAnswersOf('pipeline-version-unknown')).versionAnswerFor(STOREFRONT_TRACKER_ID, String(RECORDED_VERSION_NUMBERS.unknown));
    const { body } = await recordedPipelineVersionAnswerOf('pipeline-version-unknown');
    expect([unknown.status, await unknown.json()]).toEqual([409, {
      refusedBy: 'forge', code: 'unknown-pipeline-version', fields: (body as { readonly fields: unknown }).fields, text: (body as { readonly text: string }).text,
    }]);
  });

  test('answer the board documents, a board document\'s versions and its text, at the board artifacts\' contract version', async () => {
    const documents = await routesOver(readAnswersOf('board-documents-read')).boardDocumentsAnswerFor(STOREFRONT_TRACKER_ID);
    expect([documents.status, documents.headers.get('cache-control')]).toEqual([200, 'no-store']);
    expect(await documents.json()).toMatchObject({ boardArtifactsVersion: 2, artifacts: { readingVerdict: 'readable', artifacts: { draft: null } } });
    const versions = await routesOver(readAnswersOf('board-document-versions-read')).boardDocumentVersionsAnswerFor(STOREFRONT_TRACKER_ID, 'reviewer');
    expect(await versions.json()).toMatchObject({ boardArtifactsVersion: 2, versions: { readingVerdict: 'readable', versions: [{ commit: RECORDED_HAND_COMMIT }] } });
    const version = await routesOver(readAnswersOf('board-document-version-read')).boardDocumentVersionAnswerFor(STOREFRONT_TRACKER_ID, 'reviewer', RECORDED_HAND_COMMIT);
    expect(await version.json()).toMatchObject({ boardArtifactsVersion: 2, version: { readingVerdict: 'readable', commit: RECORDED_HAND_COMMIT } });
  });

  test('answer a board document\'s commit of no version with the forge\'s sentence, and a document no path names as not found', async () => {
    const routes = routesOver([...readAnswersOf('board-document-version-unknown')]);
    const unknownCommit = await routes.boardDocumentVersionAnswerFor(STOREFRONT_TRACKER_ID, 'reviewer', RECORDED_COMMIT_OF_NO_VERSION);
    expect([unknownCommit.status, await unknownCommit.json()]).toMatchObject([409, { refusedBy: 'forge', code: 'unknown-board-document-version', text: expect.any(String) }]);
    const unknownDocument = await routesOver(readAnswersOf('board-document-unknown')).boardDocumentVersionsAnswerFor(STOREFRONT_TRACKER_ID, 'planner');
    expect(unknownDocument.status).toBe(404);
  });

  test('answer a version segment that is no whole number from 1 as not found, and ask the forge nothing', async () => {
    const routes = routesOver([]);
    for (const segment of ['0', '01', '-1', '2.5', 'two']) {
      const answer = await routes.versionAnswerFor(STOREFRONT_TRACKER_ID, segment);
      expect([segment, answer.status]).toEqual([segment, 404]);
    }
  });

  test('refuse a forge that does not answer, and a body that does not ingest, which they log with its keys', async () => {
    const [draftAnswer] = readAnswersOf('pipeline-draft-absent');
    if (draftAnswer === undefined) throw new Error('the recording holds no draft answer');
    const stoppedSources = relaySourcesOver(exampleRelayForgeOf(scratchFolder, tokenPath), stoppedForgeAnswering([draftAnswer.callShape]));
    const stopped = await createPipelineRecordRoutes(stoppedSources, () => undefined).draftAnswerFor(STOREFRONT_TRACKER_ID);
    expect([stopped.status, await stopped.json()]).toEqual([502, { refusedBy: 'gaia', code: 'forge-unreachable', text: 'This forge does not answer.' }]);
    const unreadable = { ...draftAnswer, answer: { ...draftAnswer.answer, bodyText: JSON.stringify({ readingVerdict: 'readable' }) } };
    const answer = await routesOver([unreadable]).draftAnswerFor(STOREFRONT_TRACKER_ID);
    expect([answer.status, await answer.json()]).toEqual([502, UNREADABLE_REFUSAL]);
    expect(loggedEntries).toEqual([{
      kind: 'pipeline-record-unreadable', trackerId: STOREFRONT_TRACKER_ID, part: 'draft', invalidKeys: ['draft']
    }]);
  });
});
