/**
 * The real-system spec of hephaestus-fetch against a ticket's artifacts and the installed storages, run only by
 * `GAIA_RECORDING_FORGE_PROGRAM=<program> bun run record hephaestus-fetch-ticket-artifacts`: `TICKET_ARTIFACTS_SITUATIONS` on Example Atelier,
 * changed by hand, and on Example Tailoring, whose run's fake builder commits and whose hook's script hands its report over.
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
import { agentAtTheFoundPlaceOf, createScratchForge, type ScratchForge }      from '../../testing/ScratchForge.ts';
import { scratchRoot }                                                        from '../../testing/ScratchRoot.ts';
import { eventStreamParserOf }                                                from '../event-stream/EventStreamParser.ts';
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

/** A second board, Example Tailoring, whose run's builder commits and whose hook after the build hands a report over, waiting at Approve the code. */
const TAILORING = {
  root:              '/Users/alexexample/development/example-tailoring',
  trackerId:         'example-tailoring-5d20',
  hephaestusAddress: '127.0.0.1:4955',
  processId:         48_412,
} as const;
/** Forge's test setting under which each fake builder commits a line and reports it built. */
const FAKE_AGENT_REPORTS_VARIABLE = 'FORGE_FAKE_AGENT_REPORTS';
const RUN_TIMEOUT_MILLISECONDS = 300_000;
const EVENTS_LOOKED_AT_MOST = 60;
const RUN_TICKET_TITLE = 'Example hem measurements';
/** The brief and numbered acceptance a ticket needs before it is readied. */
const READY_TICKET_BODY = '## Brief\nMeasure an example hem in one step.\n\n## Acceptance\nA1. The example hem is measured.\n';
const FITTING_REPORT_NAME = 'fitting-report.md';
/** The ticket's own document as User writes it before the ticket is readied, which the fitting check reads. */
const RUN_TICKET_TEXT = `# ${RUN_TICKET_TITLE}\n\n## Brief\nMeasure an example hem in one step.\n\n## Acceptance\nA1. The example hem is measured.\n`;
/** A script on Example Tailoring's main line that hands its report over and says yes, which a hook after the build runs in a snapshot of the code. */
const FITTING_CHECK_SCRIPT = {
  path: 'scripts/example-fitting-check.ts',
  text: [
    'import { writeFileSync } from \'node:fs\';',
    'import { join } from \'node:path\';',
    '',
    `writeFileSync(join(process.env['FORGE_DELIVERIES_FOLDER'] ?? '.', '${FITTING_REPORT_NAME}'), '# Example fitting check\\n\\nThe hem holds.\\n');`,
    'console.log(\'Example fitting check: the hem holds.\');',
    '',
  ].join('\n'),
} as const;
const FITTING_CHECK_HOOK = {
  name:         'Example fitting check',
  workDoneBy:   'script',
  command:      `bun ${FITTING_CHECK_SCRIPT.path}`,
  reads:        [{ kind: 'delivered-file', fileName: OWN_DOCUMENT_NAME }],
  codeAccess:   'snapshot',
  delivers:     [{ fileName: FITTING_REPORT_NAME, expects: { kind: 'exactly-one' } }],
  network:      { kind: 'does-not-reach' },
  boundMinutes: 1,
  secrets:      [],
  whenItSaysNo: { kind: 'halts-for-you' },
} as const;

interface KeptAnswer {
  readonly callShape: string;
  readonly answer:    HephaestusAnswer;
  /** The forge that answered, whose drawn values its examples replace. */
  readonly forge:     ScratchForge;
}

let scratchForge: ScratchForge;
let runForge: ScratchForge | null = null;
let answeringForge: ScratchForge;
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
  keptAnswers.push({ callShape: situationCallShapeOf(situation, requestCallShapeOf(request)), answer, forge: answeringForge });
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

function listOf(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value as Record<string, unknown>[] : [];
}

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}

async function sendCommand(command: Record<string, unknown>): Promise<HephaestusAnswer> {
  return realHephaestusFetch().request(requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(command)));
}

async function boardDocument(): Promise<Record<string, unknown>> {
  return bodyOf(await realHephaestusFetch().request(requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION))));
}

/** Looks at the board at each event of its stream until it shows what is wanted; a stream the forge closed is opened again. */
async function boardOnceItShows(wanted: string, boardShows: (board: Record<string, unknown>) => boolean): Promise<Record<string, unknown>> {
  const parser = eventStreamParserOf();
  let lastBoard: Record<string, unknown> = {};
  for (let eventsSeen = 0; eventsSeen <= EVENTS_LOOKED_AT_MOST;) {
    const opening = await realHephaestusFetch().openStream({
      hephaestusUrl, path: forgeEndpointPathOf('events', SUPPORTED_FORGE_VERSION), bearerToken, lastEventId: null, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
    });
    if (opening.verdict !== 'streaming') throw new Error(`The board's stream answered ${JSON.stringify(opening)}`);
    try {
      let streamIsOpen = true;
      while (streamIsOpen) {
        lastBoard = await boardDocument();
        if (boardShows(lastBoard)) return lastBoard;
        const chunk = await opening.stream.nextChunk();
        streamIsOpen = chunk.kind === 'text';
        eventsSeen += chunk.kind === 'text' ? parser.eventsOf(chunk.text).length : 1;
      }
    } finally {
      opening.stream.close();
    }
  }
  throw new Error(`The board did not show ${wanted} within ${EVENTS_LOOKED_AT_MOST} events: ${JSON.stringify(lastBoard['page'] ?? lastBoard)}`);
}

async function gitIn(forge: ScratchForge, directory: string, gitArguments: readonly string[]): Promise<void> {
  const answer = await forge.processRun.run({
    program: 'git', programArguments: gitArguments, workingDirectory: directory, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  });
  if (answer.verdict !== 'finished' || answer.exitCode !== 0) throw new Error(`git ${gitArguments.join(' ')} answered ${JSON.stringify(answer)}`);
}

/**
 * Example Tailoring: the fitting check's script on its main line, a gate forge runs alone, the code approved by User, its fake agent's
 * builder, the hook after the build, and one ticket readied on that version; answers the ticket's id once its Hephaestus runs.
 */
async function startExampleTailoringWithTheHook(forge: ScratchForge, tailoringRepository: string): Promise<string> {
  forge.exampleValueFor({ drawn: tailoringRepository, example: TAILORING.root });
  await Bun.write(join(tailoringRepository, FITTING_CHECK_SCRIPT.path), FITTING_CHECK_SCRIPT.text);
  await gitIn(forge, tailoringRepository, ['add', '.']);
  await gitIn(forge, tailoringRepository, [...EXAMPLE_IDENTITY, 'commit', '--quiet', '-m', 'Add the example fitting check']);
  const initialised = await forge.runForDocument(tailoringRepository, ['init', '--project', 'Example Tailoring', '--no-hooks', '--json']);
  const tailoringTrackerId = String(initialised['trackerId']);
  forge.exampleValueFor({ drawn: tailoringTrackerId, example: TAILORING.trackerId });
  // The fake agent reports no gate it ran, so only a gate forge runs alone passes.
  await forge.runForDocument(tailoringRepository, ['gate', 'add', 'unit', '--forge-only', '--json', '--', 'echo Example unit passed']);
  await forge.runForDocument(tailoringRepository, ['gate', 'approval', 'merge', 'on', '--json']);
  await forge.runForDocument(tailoringRepository, ['start', '--json']);
  const hephaestus = forge.registryEntryOf(tailoringTrackerId)?.['hephaestus'] as { url: string; processId: number; tokenPath: string } | undefined;
  if (hephaestus === undefined) throw new Error('the registry names no live Hephaestus for Example Tailoring');
  hephaestusUrl = hephaestus.url;
  bearerToken = readFileSync(hephaestus.tokenPath, 'utf8').trim();
  forge.exampleValueFor({ drawn: new URL(hephaestus.url).host, example: TAILORING.hephaestusAddress });
  forge.exampleValueFor({ drawn: `"processId":${hephaestus.processId}`, example: `"processId":${TAILORING.processId}` });
  forge.exampleValueFor({ drawn: bearerToken, example: 'example-tailoring-token' });
  expect(await sendCommand({ kind: 'pipeline-agent-set', agent: agentAtTheFoundPlaceOf(await boardDocument()) })).toMatchObject({ status: SUCCESS_STATUS });
  const edited = await sendCommand({ kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: FITTING_CHECK_HOOK }] });
  expect(edited).toMatchObject({ status: SUCCESS_STATUS });
  expect(await sendCommand({ kind: 'pipeline-update' })).toMatchObject({ status: SUCCESS_STATUS });
  const added = await forge.runForDocument(tailoringRepository, ['ticket', 'add', RUN_TICKET_TITLE, '--type', 'ticket', '--body', READY_TICKET_BODY, '--json']);
  const runTicketId = String(recordOf(added['ticket'])['id'] ?? added['id']);
  await forge.runForDocument(tailoringRepository, ['artifact', 'edit', runTicketId, OWN_DOCUMENT_NAME, '--text', RUN_TICKET_TEXT, '--json']);
  await forge.runForDocument(tailoringRepository, ['ticket', 'ready', runTicketId, '--json']);
  expect(await sendCommand({ kind: 'hephaestus-unpause' })).toMatchObject({ status: SUCCESS_STATUS });
  return runTicketId;
}

beforeAll(async () => {
  scratchForge = createScratchForge(RECORDING_NAME);
  answeringForge = scratchForge;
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
  const recorded = keptAnswers.splice(0).map(({ callShape, answer, forge }) => {
    const recordedAnswer = recordedFormOf(answer);
    if (recordedAnswer.verdict !== 'answered') return { callShape, answer: recordedAnswer };
    return { callShape, answer: { ...recordedAnswer, bodyText: forge.exampleTextOf(recordedAnswer.bodyText) } };
  });
  const scratchPathsLeft = recorded.filter(({ answer }) => JSON.stringify(answer).includes(scratchRoot()));
  for (const { callShape, answer } of scratchPathsLeft.length === 0 ? recorded : []) recordAnswer(RECORDING_NAME, callShape, answer);
  await runForge?.remove();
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
    writeFileSync(join(String(listed['folder']), RECORD_FILE_NAME), '{"formatVersion": 2}\n');
    const answer = await keptRequest('ticket-artifacts-held', artifactsPathOf(ticketId));
    expect(bodyOf(answer)).toMatchObject({ ticketId, listing: { verdict: 'held', record: { verdict: 'damaged', reason: expect.any(String) } } });
  });
  test('lists the report a run\'s hook handed over with the version of the ticket\'s document it read, and the builder\'s commit with the step '
    + 'and job that made it', async () => {
    runForge = createScratchForge(RECORDING_NAME, { forgeVariables: { [FAKE_AGENT_REPORTS_VARIABLE]: '1' } });
    answeringForge = runForge;
    const tailoringRepository = await runForge.createRepository('example-tailoring');
    const runTicketId = await startExampleTailoringWithTheHook(runForge, tailoringRepository);
    await boardOnceItShows('the ticket at Approve the code past its hook', (board) => {
      const ticket = listOf(recordOf(board['page'])['tickets']).find((candidate) => candidate['id'] === runTicketId) ?? {};
      return recordOf(ticket['codeApproval'])['stage'] === 'in-review';
    });
    const artifacts = await keptRequest('ticket-artifacts-made-by-a-run', artifactsPathOf(runTicketId));
    const report = listOf(recordOf(bodyOf(artifacts)['listing'])['artifacts']).find((artifact) => artifact['fileName'] === FITTING_REPORT_NAME);
    expect(report).toMatchObject({
      standing:        'delivered',
      deliveringRowId: 'hook-1',
      currentVersion:  {
        deliveredBy: { kind: 'script', rowId: 'hook-1' },
        // A script's run names no main line commit it started from.
        madeFrom:    { files: [{ fileName: OWN_DOCUMENT_NAME, version: versionOf(new TextEncoder().encode(RUN_TICKET_TEXT)) }], mainCommit: null },
      },
    });
    const codeChange = await keptRequest('ticket-code-change-made-by-a-run', codeChangePathOf(runTicketId));
    expect(bodyOf(codeChange)).toMatchObject({ reading: { verdict: 'read', commits: [{ madeBy: { kind: 'step', step: 'builder', jobId: expect.any(String) } }] } });
  }, RUN_TIMEOUT_MILLISECONDS);
});
