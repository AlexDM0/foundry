/**
 * The real-system spec of hephaestus-fetch against a ticket's artifacts and the installed storages, run only by
 * `GAIA_RECORDING_FORGE_PROGRAM=<program> bun run record hephaestus-fetch-ticket-artifacts`: Example Atelier through each of
 * `TICKET_ARTIFACTS_SITUATIONS`, its own document handed over, a commit on its branch and its `meta.json` changed, each by hand.
 */
import { createHash }                             from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join }                                   from 'node:path';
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
  type TicketArtifactsSituation
} from '../../testing/RecordedAnswers.ts';
import { createScratchForge, type ScratchForge }                              from '../../testing/ScratchForge.ts';
import { scratchRoot }                                                        from '../../testing/ScratchRoot.ts';
import { forgeEndpointPathOf }                                                from './ForgeClient.ts';
import { realHephaestusFetch, type HephaestusAnswer, type HephaestusRequest } from './HephaestusFetch.ts';

const RECORDING_NAME = 'hephaestus-fetch-ticket-artifacts';
const SETUP_TIMEOUT_MILLISECONDS = 240_000;
const GENEROUS_BOUND_MILLISECONDS = 10_000;
const SUCCESS_STATUS = 200;
const NOT_FOUND_STATUS = 404;
const UNKNOWN_TICKET_REFERENCE = '999';
const OWN_DOCUMENT_NAME = 'ticket.md';
const RECORD_FILE_NAME = 'meta.json';
const BRANCH_FILE_NAME = 'fitting-rooms.ts';
const EXAMPLE_IDENTITY = ['-c', 'user.name=Example Builder', '-c', 'user.email=builder@example.com'] as const;
/** Two versions of the ticket's own document, the second with bytes no text decoding keeps, so the bytes are recorded as served. */
const FIRST_DELIVERED_BYTES = new TextEncoder().encode('# Example fitting room\r\n\r\nA fitting room with a mirror of caf\u00e9 glass.\n');
const SECOND_DELIVERED_BYTES = Uint8Array.from([0x23, 0x20, 0x46, 0x69, 0x74, 0x0d, 0x0a, 0x00, 0xff, 0xfe, 0x80, 0x0a]);
const FIRST_DELIVERED_AT = '2026-11-30T09:00:00.000Z';
const SECOND_DELIVERED_AT = '2026-11-30T09:20:00.000Z';
const ATELIER = {
  root:              '/Users/alexexample/development/example-atelier',
  trackerId:         'example-atelier-8b17',
  hephaestusAddress: '127.0.0.1:4954',
  processId:         48_377,
} as const;

interface KeptAnswer {
  readonly callShape: string;
  readonly answer:    HephaestusAnswer;
}

let scratchForge: ScratchForge;
let repository = '';
let hephaestusUrl = '';
let bearerToken = '';
let ticketId = '';
const keptAnswers: KeptAnswer[] = [];

function requestOf(method: HephaestusRequest['method'], path: string, jsonBody: string | null = null, answerAs: HephaestusRequest['answerAs'] = 'text'): HephaestusRequest {
  return {
    hephaestusUrl, method, path, bearerToken, jsonBody, byteBody: null, answerAs, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  };
}

/** A file is asked for as bytes, as the client asks it, and its refusal read from them. */
async function keptRequest(situation: TicketArtifactsSituation, path: string, answerAs: HephaestusRequest['answerAs'] = 'text'): Promise<HephaestusAnswer> {
  const request = requestOf('GET', path, null, answerAs);
  const answer = await realHephaestusFetch().request(request);
  keptAnswers.push({ callShape: situationCallShapeOf(situation, requestCallShapeOf(request)), answer });
  return answer;
}

function bodyOf(answer: HephaestusAnswer): Record<string, unknown> {
  if (answer.verdict !== 'answered') throw new Error(`The forge answered ${JSON.stringify(answer)}`);
  const bodyText = answer.bodyBytes === null ? answer.bodyText : new TextDecoder().decode(answer.bodyBytes);
  return JSON.parse(bodyText) as Record<string, unknown>;
}

function statusOf(answer: HephaestusAnswer): number | null {
  return answer.verdict === 'answered' ? answer.status : null;
}

function versionOf(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function storedJsonTextOf(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * Hands the ticket's own document over twice by hand, as the files storage keeps it: each version under its SHA-256, and the record's
 * entries in its key order, sealed again with the SHA-256 of the record's text without the seal.
 */
function deliverTheOwnDocumentByHand(folder: string): void {
  const record = JSON.parse(readFileSync(join(folder, RECORD_FILE_NAME), 'utf8')) as { formatVersion: number; ticketNumber: string; entries: unknown[] };
  const fileFolder = join(folder, 'artifacts', OWN_DOCUMENT_NAME);
  mkdirSync(fileFolder, { recursive: true });
  const deliveries = [{ bytes: FIRST_DELIVERED_BYTES, at: FIRST_DELIVERED_AT }, { bytes: SECOND_DELIVERED_BYTES, at: SECOND_DELIVERED_AT }];
  const entries = [...record.entries];
  for (const { bytes, at } of deliveries) {
    writeFileSync(join(fileFolder, `${versionOf(bytes)}.md`), bytes);
    entries.push({
      entry:       'artifact-version',
      fileName:    OWN_DOCUMENT_NAME,
      version:     versionOf(bytes),
      byteCount:   bytes.byteLength,
      at,
      deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' },
    });
  }
  const unsealed = { formatVersion: record.formatVersion, ticketNumber: record.ticketNumber, entries };
  const seal = versionOf(new TextEncoder().encode(storedJsonTextOf(unsealed)));
  writeFileSync(join(folder, RECORD_FILE_NAME), storedJsonTextOf({ ...unsealed, seal }));
}

async function git(gitArguments: readonly string[]): Promise<string> {
  const answer = await scratchForge.processRun.run({
    program: 'git', programArguments: gitArguments, workingDirectory: repository, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  });
  if (answer.verdict !== 'finished' || answer.exitCode !== 0) throw new Error(`git ${gitArguments.join(' ')} answered ${JSON.stringify(answer)}`);
  return answer.standardOutput.trim();
}

/**
 * The main line's first commit, then a commit on the ticket's branch made by hand off it, as a builder would leave it, with the main
 * checkout back on the main line.
 */
async function commitOnTheBranchByHand(branch: string): Promise<void> {
  const mainLine = await git(['symbolic-ref', '--short', 'HEAD']);
  await git([...EXAMPLE_IDENTITY, 'commit', '--quiet', '--allow-empty', '-m', 'Open the atelier']);
  await git(['checkout', '--quiet', '-b', branch]);
  writeFileSync(join(repository, BRANCH_FILE_NAME), 'export const fittingRooms = 2;\n');
  await git(['add', BRANCH_FILE_NAME]);
  await git([...EXAMPLE_IDENTITY, 'commit', '--quiet', '-m', 'Add the fitting rooms']);
  await git(['checkout', '--quiet', mainLine]);
}

function codeChangePathOf(reference: string): string {
  return forgeEndpointPathOf('ticketCodeChange', SUPPORTED_FORGE_VERSION, { ticketId: reference });
}

function artifactsPathOf(reference: string): string {
  return forgeEndpointPathOf('ticketArtifacts', SUPPORTED_FORGE_VERSION, { ticketId: reference });
}

function followTheLiveHephaestus(trackerId: string): void {
  const hephaestus = scratchForge.registryEntryOf(trackerId)?.['hephaestus'] as { url: string; processId: number; tokenPath: string } | undefined;
  if (hephaestus === undefined) throw new Error('the registry names no live Hephaestus');
  hephaestusUrl = hephaestus.url;
  bearerToken = readFileSync(hephaestus.tokenPath, 'utf8').trim();
  scratchForge.exampleValueFor({ drawn: new URL(hephaestus.url).host, example: ATELIER.hephaestusAddress });
  scratchForge.exampleValueFor({ drawn: `"processId":${hephaestus.processId}`, example: `"processId":${ATELIER.processId}` });
  scratchForge.exampleValueFor({ drawn: bearerToken, example: 'example-token' });
}

beforeAll(async () => {
  scratchForge = createScratchForge(RECORDING_NAME);
  repository = await scratchForge.createRepository('example-atelier');
  scratchForge.exampleValueFor({ drawn: repository, example: ATELIER.root });
  const initialised = await scratchForge.runForDocument(repository, ['init', '--project', 'Example Atelier', '--no-hooks', '--json']);
  const trackerId = String(initialised['trackerId']);
  scratchForge.exampleValueFor({ drawn: trackerId, example: ATELIER.trackerId });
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

describe('Example Atelier\'s ticket artifacts and storages, read as the relay reads them', () => {
  test('answers Files, reachable, and no choice of the board before a version is applied', async () => {
    const answer = await keptRequest('artifact-storages-before-apply', forgeEndpointPathOf('artifactStorages', SUPPORTED_FORGE_VERSION));
    expect(bodyOf(answer)).toEqual({
      storages: [{
        adapterId: 'files', adapterName: 'Files', description: expect.any(String), reachability: { verdict: 'reachable' }
      }],
      boardChoice: null,
    });
  });

  test('answers the applied version\'s storage as the board\'s choice', async () => {
    await scratchForge.runForDocument(repository, ['gate', 'none', '--json']);
    const answer = await keptRequest('artifact-storages-applied', forgeEndpointPathOf('artifactStorages', SUPPORTED_FORGE_VERSION));
    expect(bodyOf(answer)).toMatchObject({ boardChoice: { adapterId: 'files' } });
  });

  test('lists a filed ticket\'s own document, not delivered yet, and the record forge keeps, with its storage and folder', async () => {
    const filed = await realHephaestusFetch().request(requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify({
      kind: 'ticket-add', title: 'Example fitting room', type: 'ticket', dependsOn: [], epics: [], network: [], introducedBy: null, foundInReview: null, bodyText: null,
    })));
    expect(statusOf(filed)).toBe(SUCCESS_STATUS);
    ticketId = '001';
    const answer = await keptRequest('ticket-artifacts-listed', artifactsPathOf(ticketId));
    expect(bodyOf(answer)).toMatchObject({
      ticketId,
      storageAdapterId: 'files',
      folder:           expect.stringContaining(ticketId),
      listing:          {
        verdict:   'listed',
        artifacts: [
          { fileName: OWN_DOCUMENT_NAME, standing: 'not-delivered-yet', deliveringRowId: 'ticket' },
          { fileName: RECORD_FILE_NAME, keptByForge: true },
        ],
      },
    });
  });

  test('answers a file no step has delivered yet 404 with its verdict, and an unknown ticket 404 with the forge\'s refusal', async () => {
    const filePath = forgeEndpointPathOf('ticketArtifactFile', SUPPORTED_FORGE_VERSION, { ticketId, fileName: OWN_DOCUMENT_NAME });
    const notDelivered = await keptRequest('ticket-artifact-file-not-delivered', filePath, 'bytes');
    expect([statusOf(notDelivered), bodyOf(notDelivered)]).toEqual([NOT_FOUND_STATUS, { refusal: 'artifact-not-served', verdict: 'not-delivered' }]);
    const unknown = await keptRequest('ticket-artifacts-unknown-ticket', artifactsPathOf(UNKNOWN_TICKET_REFERENCE));
    expect([statusOf(unknown), bodyOf(unknown)]).toMatchObject([NOT_FOUND_STATUS, { refusal: 'no-readable-ticket', fields: { reference: UNKNOWN_TICKET_REFERENCE } }]);
  });

  test('lists the own document delivered by hand with its versions and deliverer, and serves its bytes unchanged, now and at an earlier version', async () => {
    const listed = bodyOf(await realHephaestusFetch().request(requestOf('GET', artifactsPathOf(ticketId))));
    deliverTheOwnDocumentByHand(String(listed['folder']));
    const delivered = await keptRequest('ticket-artifacts-delivered', artifactsPathOf(ticketId));
    expect(bodyOf(delivered)).toMatchObject({
      listing: {
        verdict:   'listed',
        artifacts: [{
          fileName:        OWN_DOCUMENT_NAME,
          standing:        'delivered',
          currentVersion:  { version: versionOf(SECOND_DELIVERED_BYTES), byteCount: SECOND_DELIVERED_BYTES.byteLength, deliveredBy: { kind: 'person', rowId: 'ticket' } },
          earlierVersions: [{ version: versionOf(FIRST_DELIVERED_BYTES), at: FIRST_DELIVERED_AT }],
        }, { fileName: RECORD_FILE_NAME, keptByForge: true }],
      },
    });
    const filePath = forgeEndpointPathOf('ticketArtifactFile', SUPPORTED_FORGE_VERSION, { ticketId, fileName: OWN_DOCUMENT_NAME });
    const served = await keptRequest('ticket-artifact-file-served', filePath, 'bytes');
    expect(served).toMatchObject({
      verdict: 'answered', status: SUCCESS_STATUS, contentType: 'application/octet-stream', bodyBytes: SECOND_DELIVERED_BYTES
    });
    const atVersion = await keptRequest('ticket-artifact-file-at-version', `${filePath}?version=${versionOf(FIRST_DELIVERED_BYTES)}`, 'bytes');
    expect(atVersion).toMatchObject({ verdict: 'answered', status: SUCCESS_STATUS, bodyBytes: FIRST_DELIVERED_BYTES });
  });

  test('answers no branch for the ticket before one exists, then its change with its commit and diff, and an unknown ticket 404', async () => {
    const noBranch = await keptRequest('ticket-code-change-no-branch', codeChangePathOf(ticketId));
    const noBranchBody = bodyOf(noBranch);
    const branch = String(noBranchBody['branch']);
    expect(noBranchBody).toMatchObject({ ticketId, target: expect.any(String), reading: { verdict: 'no-branch' } });
    await commitOnTheBranchByHand(branch);
    const read = await keptRequest('ticket-code-change-read', codeChangePathOf(ticketId));
    expect(bodyOf(read)).toMatchObject({
      reading: {
        verdict:  'read',
        commits:  [{ subject: 'Add the fitting rooms', authorName: 'Example Builder', madeBy: null }],
        files:    [{ path: BRANCH_FILE_NAME, linesAdded: 1, linesRemoved: 0 }],
        diffText: expect.stringContaining('+export const fittingRooms = 2;'),
      },
    });
    const unknown = await keptRequest('ticket-code-change-unknown-ticket', codeChangePathOf(UNKNOWN_TICKET_REFERENCE));
    expect([statusOf(unknown), bodyOf(unknown)]).toMatchObject([NOT_FOUND_STATUS, { refusal: 'no-readable-ticket', fields: { reference: UNKNOWN_TICKET_REFERENCE } }]);
  });

  test('holds the ticket whose meta.json was changed by hand, with the forge\'s sentence', async () => {
    const listed = bodyOf(await realHephaestusFetch().request(requestOf('GET', artifactsPathOf(ticketId))));
    writeFileSync(join(String(listed['folder']), RECORD_FILE_NAME), '{"formatVersion": 1}\n');
    const answer = await keptRequest('ticket-artifacts-held', artifactsPathOf(ticketId));
    expect(bodyOf(answer)).toMatchObject({ ticketId, listing: { verdict: 'held', record: { verdict: 'damaged', reason: expect.any(String) } } });
  });
});
