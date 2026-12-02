/**
 * The real-system spec of hephaestus-fetch against one version of a pipeline, run only by `GAIA_RECORDING_FORGE_PROGRAM=<program> bun run
 * record hephaestus-fetch-pipeline-version`: Example Catalogue's second version, which a `gate` verb applied with a gate over the first's
 * prepare step, and a number no version file holds.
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

const RECORDING_NAME = 'hephaestus-fetch-pipeline-version';
const NOT_FOUND_STATUS = 404;
const VERSION_NUMBER_WITH_NO_FILE = 9;
/** `gate prepare` applies the first version, `gate add` the second. */
const VERSION_WITH_THE_GATE = 2;
const SETUP_TIMEOUT_MILLISECONDS = 240_000;
const GENEROUS_BOUND_MILLISECONDS = 10_000;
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

async function keptVersion(situation: PipelineRecordSituation, versionNumber: number): Promise<HephaestusAnswer> {
  const request = requestOf('GET', forgeEndpointPathOf('pipelineVersion', SUPPORTED_FORGE_VERSION, { versionNumber: String(versionNumber) }));
  const answer = await realHephaestusFetch().request(request);
  keptAnswers.push({ callShape: situationCallShapeOf(situation, requestCallShapeOf(request)), answer });
  return answer;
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
  await scratchForge.runForDocument(repository, ['gate', 'prepare', 'install', '--json', '--', 'bun install']);
  await scratchForge.runForDocument(repository, ['gate', 'add', 'unit', '--network', 'registry.example.com', '--json', '--', 'bun test']);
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

describe('Example Catalogue\'s pipeline version, read as the relay reads it', () => {
  test('answers a version with its definition: its gate placed in the gate steps and its prepare step', async () => {
    const answer = bodyOf(await keptVersion('pipeline-version-readable', VERSION_WITH_THE_GATE));
    expect(answer).toMatchObject({
      readingVerdict: 'readable',
      version:        {
        versionNumber:  VERSION_WITH_THE_GATE,
        appliedThrough: 'command-line',
        definition:     {
          gates: [{
            gateId: 'gate-1', name: 'unit', command: 'bun test', network: { kind: 'reaches', domains: ['registry.example.com'] }
          }],
          prepareSteps: [{ prepareStepId: 'prepare-1', name: 'install', command: 'bun install' }],
        },
      },
    });
  });

  test('refuses a number no version file holds with the forge\'s code, fields and sentence', async () => {
    const answer = await keptVersion('pipeline-version-unknown', VERSION_NUMBER_WITH_NO_FILE);
    expect(answer).toMatchObject({ status: NOT_FOUND_STATUS });
    expect(bodyOf(answer)).toMatchObject({ refusal: 'unknown-pipeline-version', fields: { versionNumber: VERSION_NUMBER_WITH_NO_FILE } });
  });
});
