/**
 * The real-system spec of hephaestus-fetch against a pipeline's versions, run only by `GAIA_RECORDING_FORGE_PROGRAM=<program> bun run record
 * hephaestus-fetch-pipeline-versions`: Example Catalogue's versions read before any is applied, and after three, the first applied by a `gate`
 * verb, the second by an edit and Update through the API and the third by a rollback through the API.
 */
import { readFileSync } from 'node:fs';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  test
} from 'bun:test';

import { SUPPORTED_FORGE_VERSION }           from '../../shared/constants/SupportedForgeVersions.ts';
import { recordAnswer, recordSystemVersion } from '../../testing/BoundaryRecordings.ts';
import {
  recordedFormOf,
  requestCallShapeOf,
  situationCallShapeOf,
  type PipelineRecordSituation
} from '../../testing/RecordedAnswers.ts';
import { createScratchForge, type ScratchForge }                              from '../../testing/ScratchForge.ts';
import { scratchRoot }                                                        from '../../testing/ScratchRoot.ts';
import { forgeEndpointPathOf }                                                from './ForgeClient.ts';
import { realHephaestusFetch, type HephaestusAnswer, type HephaestusRequest } from './HephaestusFetch.ts';

const RECORDING_NAME = 'hephaestus-fetch-pipeline-versions';
const SETUP_TIMEOUT_MILLISECONDS = 240_000;
const GENEROUS_BOUND_MILLISECONDS = 10_000;
const SUCCESS_STATUS = 200;
const CATALOGUE = {
  root:              '/Users/alexexample/development/example-catalogue',
  trackerId:         'example-catalogue-5d20',
  hephaestusAddress: '127.0.0.1:4953',
  processId:         48_301,
} as const;

interface KeptAnswer {
  readonly callShape: string;
  readonly answer:    HephaestusAnswer;
}

let scratchForge: ScratchForge;
let repository = '';
let hephaestusUrl = '';
let bearerToken = '';
const keptAnswers: KeptAnswer[] = [];

function requestOf(method: HephaestusRequest['method'], path: string, jsonBody: string | null = null): HephaestusRequest {
  return {
    hephaestusUrl, method, path, bearerToken, jsonBody, byteBody: null, answerAs: 'text', timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  };
}

async function keptVersions(situation: PipelineRecordSituation): Promise<HephaestusAnswer> {
  const request = requestOf('GET', forgeEndpointPathOf('pipelineVersions', SUPPORTED_FORGE_VERSION));
  const answer = await realHephaestusFetch().request(request);
  keptAnswers.push({ callShape: situationCallShapeOf(situation, requestCallShapeOf(request)), answer });
  return answer;
}

async function sendCommand(command: Record<string, unknown>): Promise<HephaestusAnswer> {
  return realHephaestusFetch().request(requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(command)));
}

function bodyOf(answer: HephaestusAnswer): Record<string, unknown> {
  if (answer.verdict !== 'answered') throw new Error(`The forge answered ${JSON.stringify(answer)}`);
  return JSON.parse(answer.bodyText) as Record<string, unknown>;
}

function followTheLiveHephaestus(trackerId: string): void {
  const hephaestus = scratchForge.registryEntryOf(trackerId)?.['hephaestus'] as { url: string; processId: number; tokenPath: string } | undefined;
  if (hephaestus === undefined) throw new Error('the registry names no live Hephaestus');
  hephaestusUrl = hephaestus.url;
  bearerToken = readFileSync(hephaestus.tokenPath, 'utf8').trim();
  scratchForge.exampleValueFor({ drawn: new URL(hephaestus.url).host, example: CATALOGUE.hephaestusAddress });
  scratchForge.exampleValueFor({ drawn: `"processId":${hephaestus.processId}`, example: `"processId":${CATALOGUE.processId}` });
  scratchForge.exampleValueFor({ drawn: bearerToken, example: 'example-token' });
}

beforeAll(async () => {
  scratchForge = createScratchForge(RECORDING_NAME);
  repository = await scratchForge.createRepository('example-catalogue');
  scratchForge.exampleValueFor({ drawn: repository, example: CATALOGUE.root });
  const initialised = await scratchForge.runForDocument(repository, ['init', '--project', 'Example Catalogue', '--no-hooks', '--json']);
  const trackerId = String(initialised['trackerId']);
  scratchForge.exampleValueFor({ drawn: trackerId, example: CATALOGUE.trackerId });
  // A new board starts paused and launches nothing.
  await scratchForge.runForDocument(repository, ['start', '--json']);
  followTheLiveHephaestus(trackerId);
  const { installVersion, codeVersion } = await scratchForge.runForDocument(repository, ['version', '--json']);
  recordSystemVersion(RECORDING_NAME, `install version ${String(installVersion)}, code ${String(codeVersion)}`);
}, SETUP_TIMEOUT_MILLISECONDS);

afterAll(async () => {
  const recorded = keptAnswers.splice(0).map(({ callShape, answer }) => {
    const recordedAnswer = recordedFormOf(answer);
    if (recordedAnswer.verdict !== 'answered') return { callShape, answer: recordedAnswer };
    return { callShape, answer: { ...recordedAnswer, bodyText: scratchForge.exampleTextOf(recordedAnswer.bodyText) } };
  });
  const scratchPathsLeft = recorded.filter(({ answer }) => JSON.stringify(answer).includes(scratchRoot()));
  for (const { callShape, answer } of scratchPathsLeft.length === 0 ? recorded : []) recordAnswer(RECORDING_NAME, callShape, answer);
  await scratchForge.remove();
  if (scratchPathsLeft.length > 0) throw new Error(`A scratch path is left in ${scratchPathsLeft.map(({ callShape }) => callShape).join(', ')}: nothing is recorded.`);
}, SETUP_TIMEOUT_MILLISECONDS);

describe('Example Catalogue\'s pipeline versions, read as the relay reads them', () => {
  test('answers none before a version is applied', async () => {
    expect(bodyOf(await keptVersions('pipeline-versions-absent'))).toEqual({ readingVerdict: 'absent' });
  });

  test('answers three versions, lowest first, applied from the command line, through the API and by a rollback', async () => {
    await scratchForge.runForDocument(repository, ['gate', 'none', '--json']);
    const edit = { kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-review-phase', enabled: true }] };
    expect(await sendCommand(edit)).toMatchObject({ status: SUCCESS_STATUS });
    expect(await sendCommand({ kind: 'pipeline-update' })).toMatchObject({ status: SUCCESS_STATUS });
    expect(await sendCommand({ kind: 'pipeline-rollback', versionNumber: 1 })).toMatchObject({ status: SUCCESS_STATUS });
    expect(bodyOf(await keptVersions('pipeline-versions-applied'))).toMatchObject({
      readingVerdict:       'readable',
      appliedVersionNumber: 3,
      versions:             [
        { versionNumber: 1, appliedThrough: 'command-line', rolledBackTo: null },
        { versionNumber: 2, application: 'update-pipeline', appliedThrough: 'api' },
        {
          versionNumber: 3, application: 'rollback', appliedThrough: 'api', rolledBackTo: 1
        },
      ],
    });
  });
});
