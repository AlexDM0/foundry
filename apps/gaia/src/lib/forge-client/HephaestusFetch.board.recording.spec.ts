/**
 * The real-system spec of hephaestus-fetch against Example Storefront's board, run only by `GAIA_RECORDING_FORGE_PROGRAM=<program> bun run record
 * hephaestus-fetch-board`: it brings a scratch forge, its fake agent playing every session, through each of `BOARD_SITUATIONS` and records it at
 * the versioned path Gaia calls.
 */
import {
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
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
  streamCallShapeOf,
  type BoardSituation,
  type RecordedStream,
} from '../../testing/RecordedAnswers.ts';
import { agentAtTheFoundPlaceOf, createScratchForge, type ScratchForge } from '../../testing/ScratchForge.ts';
import { scratchRoot }                                                   from '../../testing/ScratchRoot.ts';
import { eventStreamParserOf }                                           from '../event-stream/EventStreamParser.ts';
import { forgeEndpointPathOf }                                           from './ForgeClient.ts';
import {
  realHephaestusFetch,
  type HephaestusAnswer,
  type HephaestusByteBody,
  type HephaestusRequest,
  type HephaestusStream,
  type HephaestusStreamRequest,
} from './HephaestusFetch.ts';

const RECORDING_NAME = 'hephaestus-fetch-board';
const SETUP_TIMEOUT_MILLISECONDS = 240_000;
const STEP_TIMEOUT_MILLISECONDS = 120_000;
const GENEROUS_BOUND_MILLISECONDS = 10_000;
const SUCCESS_STATUS = 200;
const BAD_REQUEST_STATUS = 400;
const UNAUTHORIZED_STATUS = 401;
const CONFLICT_STATUS = 409;
const TOO_LARGE_STATUS = 413;
const UNSUPPORTED_MEDIA_TYPE_STATUS = 415;
const INSTALL_HELD_STATUS = 423;
const STOREFRONT = {
  root:              '/Users/alexexample/development/example-storefront',
  trackerId:         'example-storefront-7c41',
  hephaestusAddress: '127.0.0.1:4951',
  processId:         48_107,
} as const;
/** Forge's test setting that keeps each fake agent's session working until it is stopped, so a conversation stays open while it is recorded. */
const FAKE_AGENT_KEEPS_WORKING_VARIABLE = 'FORGE_FAKE_AGENT_KEEPS_WORKING';
/** Forge's test setting under which each fake builder commits a line and reports it built, and each fake reviewer finds every item holding. */
const FAKE_AGENT_REPORTS_VARIABLE = 'FORGE_FAKE_AGENT_REPORTS';
/** A second board, Example Checkout, which a run drives past a build and a review to Approve the code. */
const CHECKOUT = {
  root:              '/Users/alexexample/development/example-checkout',
  trackerId:         'example-checkout-3b9e',
  hephaestusAddress: '127.0.0.1:4952',
  processId:         48_211,
} as const;
const RUN_TIMEOUT_MILLISECONDS = 300_000;
/** The fake agent reports no gate it ran, so only a gate forge runs alone passes. */
const RUN_GATE_ARGUMENTS = ['gate', 'add', 'unit', '--forge-only', '--json', '--', 'echo Example unit passed'] as const;
const RUN_TICKET_TITLES = ['Example payment form', 'Example order summary'] as const;
/** The ticket readied once the hook is in the pipeline, which its no halts and whose code User brings up to date. */
const HOOKED_TICKET_TITLE = 'Example receipt';
/** A script on Example Checkout's main line that delivers its report and says no, which a hook after the build runs in a snapshot of the code. */
const SMOKE_TEST_SCRIPT = {
  path: 'scripts/example-smoke-test.ts',
  text: [
    'import { writeFileSync } from \'node:fs\';',
    'import { join } from \'node:path\';',
    '',
    'writeFileSync(join(process.env[\'FORGE_DELIVERIES_FOLDER\'] ?? \'.\', \'smoke-report.md\'), \'# Example smoke test\\n\\nThe receipt page did not load.\\n\');',
    'console.log(\'Example smoke test: the receipt page did not load.\');',
    'process.exit(1);',
    '',
  ].join('\n'),
} as const;
/** User's change on Example Checkout's main line once the third ticket is built. */
const MAIN_LINE_CHANGE = { path: 'apps/web/CHANGELOG.md', text: '# Example changelog\n\nThe payment form takes cards.\n' } as const;
const SMOKE_TEST_HOOK = {
  name:         'Example smoke test',
  workDoneBy:   'script',
  command:      `bun ${SMOKE_TEST_SCRIPT.path}`,
  reads:        [],
  codeAccess:   'snapshot',
  delivers:     [{ fileName: 'smoke-report.md', expects: { kind: 'exactly-one' } }],
  network:      { kind: 'does-not-reach' },
  boundMinutes: 1,
  secrets:      [],
  whenItSaysNo: { kind: 'halts-for-you' },
} as const;
/** Room for the Assistant, both setups' pipeline agents and the intake's product owner at once. */
const RAISED_CONCURRENCY_LIMIT = 6;
const EVENTS_LOOKED_AT_MOST = 60;
/** A one-pixel PNG, a picture the forge takes. */
const EXAMPLE_PICTURE = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
/** One byte over the forge's picture size limit (`PICTURE_SIZE_LIMIT_BYTES`), led by a PNG's signature. */
const OVER_THE_PICTURE_LIMIT_BYTES = 3_932_161;
const PNG_SIGNATURE = EXAMPLE_PICTURE.slice(0, 8);
const NOT_A_PICTURE = new TextEncoder().encode('Example notes, which are no picture.');
const UNKNOWN_TICKET_REFERENCE = '999';
const WRONG_TOKEN = 'example-token-of-another-hephaestus';
/** The brief and numbered acceptance a ticket needs before it is readied. */
const READY_TICKET_BODY = '## Brief\nPay for an example order in one step.\n\n## Acceptance\nA1. The example order is paid.\n';
const INSTALL_MANIFEST_PATH = ['.forge', 'version.json'] as const;
/** The forge's own route a verb calls after a write so a pass runs at once; it carries nothing a recording keeps. */
const NUDGE_PATH = '/api/nudge';
const PIPELINE_GATE_NAME = 'unit';
/** The gate the second setup's draft adds, which no version holds; its benchmark is profiled before any Apply. */
const DRAFT_GATE_NAME = 'e2e';
/** Two example apps, the repository the pipeline agent reads. */
const APP_FOLDERS = ['apps/web', 'apps/api'] as const;

function gateFieldsOf(name: string): Record<string, unknown> {
  return {
    name, folder: null, command: `echo Example ${name} passed`, fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: [],
  };
}
/** Where in the scratch home the agent's program is pinned to a link to the program found, which is then taken away. */
const VANISHING_AGENT_PROGRAM_PATH = ['.local', 'bin', 'example-agent'] as const;
/** The refusal Apply meets while a setup question is open. */
const SETUP_QUESTION_OPEN = 'setup-question-open';
const PROGRESS_STORE_PATH = ['.forge', 'progress.json'] as const;
/** A job of an earlier Hephaestus's Assistant, gone from this board, whose turn the left incidents went out in. */
const ENDED_ASSISTANT_TURN = { jobId: 'J90', chatSequence: 1 } as const;
/** A builder's question as Talos hands the forge an agent's question, its first option the one it recommends. */
const EXAMPLE_AGENT_QUESTION = {
  question:    'Which example payment step should the checkout page show first?',
  header:      'Payment step',
  multiSelect: false,
  options:     [
    {
      label: 'Card first', description: 'The card form opens at once.', isRecommended: true, touches: ['apps/web/checkout.ts'], tradeOff: 'One step fewer.'
    },
    { label: 'Choice first', description: 'The shopper picks a way to pay first.', isRecommended: false },
  ],
} as const;

interface KeptAnswer {
  readonly callShape: string;
  readonly answer:    HephaestusAnswer | RecordedStream;
  /** The forge that answered, whose drawn values its examples replace. */
  readonly forge:     ScratchForge;
}

let scratchForge: ScratchForge;
let runForge: ScratchForge | null = null;
let answeringForge: ScratchForge;
let repository = '';
let trackerIdDrawn = '';
let hephaestusUrl = '';
let bearerToken = '';
let setupId = '';
let committedTicketId = '';
const keptAnswers: KeptAnswer[] = [];

function keep(situation: BoardSituation, callShape: string, answer: HephaestusAnswer | RecordedStream): void {
  keptAnswers.push({ callShape: situationCallShapeOf(situation, callShape), answer, forge: answeringForge });
}

type RequestOptions = Partial<Pick<HephaestusRequest, 'bearerToken' | 'jsonBody' | 'byteBody' | 'answerAs'>>;

function requestOf(method: HephaestusRequest['method'], path: string, options: RequestOptions = {}): HephaestusRequest {
  return {
    hephaestusUrl,
    method,
    path,
    bearerToken:         options.bearerToken === undefined ? bearerToken : options.bearerToken,
    jsonBody:            options.jsonBody ?? null,
    byteBody:            options.byteBody ?? null,
    answerAs:            options.answerAs ?? 'text',
    timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  };
}

function streamRequestOf(path: string, lastEventId: string | null = null): HephaestusStreamRequest {
  return {
    hephaestusUrl, path, bearerToken, lastEventId, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  };
}

function bodyOf(answer: HephaestusAnswer): Record<string, unknown> {
  if (answer.verdict !== 'answered') throw new Error(`The forge answered ${JSON.stringify(answer)}`);
  return JSON.parse(answer.bodyText) as Record<string, unknown>;
}

async function sendCommand(command: Record<string, unknown>): Promise<HephaestusAnswer> {
  return realHephaestusFetch().request(requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), { jsonBody: JSON.stringify(command) }));
}

async function keepCommand(situation: BoardSituation, command: Record<string, unknown>): Promise<HephaestusAnswer> {
  const commandRequest = requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), { jsonBody: JSON.stringify(command) });
  const answer = await realHephaestusFetch().request(commandRequest);
  keep(situation, requestCallShapeOf(commandRequest), answer);
  return answer;
}

async function boardDocument(): Promise<Record<string, unknown>> {
  return bodyOf(await realHephaestusFetch().request(requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION))));
}

async function uploaded(situation: BoardSituation, byteBody: HephaestusByteBody): Promise<HephaestusAnswer> {
  const uploadRequest = requestOf('POST', forgeEndpointPathOf('pictures', SUPPORTED_FORGE_VERSION), { byteBody });
  const answer = await realHephaestusFetch().request(uploadRequest);
  keep(situation, requestCallShapeOf(uploadRequest), answer);
  return answer;
}

async function openedStream(streamRequest: HephaestusStreamRequest): Promise<HephaestusStream> {
  const opening = await realHephaestusFetch().openStream(streamRequest);
  if (opening.verdict !== 'streaming') throw new Error(`${streamRequest.path} answered ${JSON.stringify(opening)}`);
  return opening.stream;
}

/** Reads the stream until `isEnough` holds for the names of the whole events read so far; the chunks read, the stream left open. */
async function chunksUntil(stream: HephaestusStream, isEnough: (eventNames: readonly string[]) => boolean): Promise<string[]> {
  const parser = eventStreamParserOf();
  const chunks: string[] = [];
  const eventNames: string[] = [];
  while (!isEnough(eventNames)) {
    if (eventNames.length > EVENTS_LOOKED_AT_MOST) throw new Error(`The stream sent ${eventNames.length} events and not the ones awaited.`);
    const chunk = await stream.nextChunk();
    if (chunk.kind === 'ended') throw new Error(`The stream ended ${chunk.ending} before the events awaited: ${eventNames.join(', ')}`);
    chunks.push(chunk.text);
    eventNames.push(...parser.eventsOf(chunk.text).map((event) => event.eventName));
  }
  return chunks;
}

/**
 * The chunks of a job's stream up to a history that holds an entry: the product owner shows at work once its session printed a line, which
 * can come before its first message is in its conversation, so an empty history waits for the stream's first message and is read again.
 */
async function historyWithItsFirstEntry(jobStreamRequest: HephaestusStreamRequest): Promise<string[]> {
  const firstStream = await openedStream(jobStreamRequest);
  const firstChunks = await chunksUntil(firstStream, (eventNames) => eventNames.includes('history')).catch((thrown: unknown) => {
    firstStream.close();
    throw thrown;
  });
  const parser = eventStreamParserOf();
  const history = firstChunks.flatMap((chunk) => parser.eventsOf(chunk)).find((event) => event.eventName === 'history');
  if (history !== undefined && history.data !== '[]') {
    firstStream.close();
    return firstChunks;
  }
  await chunksUntil(firstStream, (eventNames) => eventNames.includes('message')).finally(() => firstStream.close());
  const secondStream = await openedStream(jobStreamRequest);
  return await chunksUntil(secondStream, (eventNames) => eventNames.includes('history')).finally(() => secondStream.close());
}

/** Waits on the board's event stream until the board document shows what `boardShows` asks, and answers that document. */
async function boardOnceItShows(wanted: string, boardShows: (board: Record<string, unknown>) => boolean): Promise<Record<string, unknown>> {
  const stream = await openedStream(streamRequestOf(forgeEndpointPathOf('events', SUPPORTED_FORGE_VERSION)));
  const parser = eventStreamParserOf();
  try {
    for (let eventsSeen = 0; eventsSeen <= EVENTS_LOOKED_AT_MOST;) {
      const board = await boardDocument();
      if (boardShows(board)) return board;
      const chunk = await stream.nextChunk();
      if (chunk.kind === 'ended') throw new Error(`The board's stream ended ${chunk.ending} before the board showed ${wanted}.`);
      eventsSeen += parser.eventsOf(chunk.text).length;
    }
  } finally {
    stream.close();
  }
  throw new Error(`The board did not show ${wanted} within ${EVENTS_LOOKED_AT_MOST} events.`);
}

function listOf(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value as Record<string, unknown>[] : [];
}

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}

function applyRefusalCodeOf(board: Record<string, unknown>): unknown {
  return recordOf(recordOf(board['pipelineSetup'])['applyRefusal'])['code'];
}

function appliedVersionOf(board: Record<string, unknown>): Record<string, unknown> {
  return recordOf(recordOf(board['pipelineRecord'])['appliedVersion']);
}

function assistantIsOnOf(board: Record<string, unknown>): unknown {
  return recordOf(board['boardSettings'])['assistantIsOn'];
}

/** Sends the Assistant's switch, waits until the board's settings show it, and keeps the command's answer and that board. */
async function keepTheAssistantSwitched(situation: BoardSituation, on: boolean): Promise<Record<string, unknown>> {
  expect(await keepCommand(situation, { kind: 'pipeline-assistant-set', on })).toMatchObject({ status: SUCCESS_STATUS });
  await boardOnceItShows(`the Assistant switched ${on ? 'on' : 'off'}`, (board) => assistantIsOnOf(board) === on);
  const boardRequest = requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION));
  const answer = await realHephaestusFetch().request(boardRequest);
  keep(situation, requestCallShapeOf(boardRequest), answer);
  return bodyOf(answer);
}

function setupOfAnswer(answer: HephaestusAnswer): Record<string, unknown> {
  return recordOf(recordOf(bodyOf(answer)['result'])['setup']);
}

/**
 * The fake agent asks no question and leaves no incident, so the stopped board is given what an earlier Hephaestus whose Assistant's turn ended
 * leaves in the forge's own store: an incident of a merge's notes still to deliver, one delivered in that turn, and an agent's question routed to
 * the Assistant in that turn. The forge itself defaults the second, with its notice, and escalates the third into a question to User.
 */
function leaveIncidentsOfAnEndedAssistantTurn(): void {
  const progressPath = join(repository, ...PROGRESS_STORE_PATH);
  const progress = JSON.parse(readFileSync(progressPath, 'utf8')) as Record<string, unknown>;
  const openedAt = String(progress['startedAt']);
  const mergeNotesIncident = {
    kind:            'system-question',
    ticketIds:       [] as string[],
    jobId:           null,
    facts:           { notes: 'The example merge stopped: the example lockfile differs on the main line.', mergeJobId: 'J91' },
    defaultMove:     'incident-escalate',
    deliveredInTurn: null as typeof ENDED_ASSISTANT_TURN | null,
    openedAt,
  };
  const incidents = [
    { ...mergeNotesIncident, id: 'I1' },
    { ...mergeNotesIncident, id: 'I2', deliveredInTurn: ENDED_ASSISTANT_TURN },
    {
      ...mergeNotesIncident,
      id:              'I3',
      ticketIds:       [committedTicketId],
      facts:           { requestId: 'example-request-1', questions: JSON.stringify([EXAMPLE_AGENT_QUESTION]) },
      deliveredInTurn: ENDED_ASSISTANT_TURN,
    },
  ];
  writeFileSync(progressPath, `${JSON.stringify({ ...progress, incidents, nextIncidentId: incidents.length + 1 }, null, 2)}\n`);
}

interface LiveHephaestus {
  readonly url:       string;
  readonly processId: number;
  readonly tokenPath: string;
}

/** Points the recording's requests at Hephaestus the registry names now, with its token. */
function followTheLiveHephaestusOf(forge: ScratchForge, trackerId: string): LiveHephaestus {
  const hephaestus = forge.registryEntryOf(trackerId)?.['hephaestus'] as LiveHephaestus | undefined;
  if (hephaestus === undefined) throw new Error('the registry names no live Hephaestus');
  hephaestusUrl = hephaestus.url;
  bearerToken = readFileSync(hephaestus.tokenPath, 'utf8').trim();
  return hephaestus;
}

/** Follows Hephaestus a start left, and records the address, process id and token it drew as the Storefront's examples. */
function followTheLiveHephaestusWithItsExamples(): void {
  const hephaestus = followTheLiveHephaestusOf(scratchForge, trackerIdDrawn);
  scratchForge.exampleValueFor({ drawn: new URL(hephaestus.url).host, example: STOREFRONT.hephaestusAddress });
  scratchForge.exampleValueFor({ drawn: `"processId":${hephaestus.processId}`, example: `"processId":${STOREFRONT.processId}` });
  scratchForge.exampleValueFor({ drawn: `process ${hephaestus.processId}`, example: `process ${STOREFRONT.processId}` });
  scratchForge.exampleValueFor({ drawn: bearerToken, example: 'example-token' });
}

function noticeKindsOf(board: Record<string, unknown>): unknown[] {
  return listOf(board['notices']).map((notice) => notice['kind']);
}

async function commitTheApps(forge: ScratchForge, appsRepository: string, scripts: readonly { path: string; text: string }[] = []): Promise<void> {
  for (const appFolder of APP_FOLDERS) {
    const appPackage = { name: appFolder.replace('apps/', 'example-'), version: '1.0.0' };
    await Bun.write(join(appsRepository, appFolder, 'package.json'), `${JSON.stringify(appPackage)}\n`);
  }
  for (const script of scripts) await Bun.write(join(appsRepository, script.path), script.text);
  const gitIdentity = ['-c', 'user.name=Alex Example', '-c', 'user.email=alex@example.com'];
  for (const gitArguments of [['add', '.'], [...gitIdentity, 'commit', '--quiet', '-m', 'Add the example apps']]) {
    const answer = await forge.processRun.run({
      program: 'git', programArguments: gitArguments, workingDirectory: appsRepository, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
    });
    if (answer.verdict !== 'finished' || answer.exitCode !== 0) throw new Error(`git ${gitArguments.join(' ')} answered ${JSON.stringify(answer)}`);
  }
}

async function commitOnTheMainLine(forge: ScratchForge, appsRepository: string, change: { path: string; text: string }): Promise<void> {
  await Bun.write(join(appsRepository, change.path), change.text);
  const gitIdentity = ['-c', 'user.name=Alex Example', '-c', 'user.email=alex@example.com'];
  for (const gitArguments of [['add', '--', change.path], [...gitIdentity, 'commit', '--quiet', '-m', `Change ${change.path}`]]) {
    const answer = await forge.processRun.run({
      program: 'git', programArguments: gitArguments, workingDirectory: appsRepository, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
    });
    if (answer.verdict !== 'finished' || answer.exitCode !== 0) throw new Error(`git ${gitArguments.join(' ')} answered ${JSON.stringify(answer)}`);
  }
}

/** Edits the one draft, the setup's, at the revision the previous edit left, and answers the revision this one leaves. */
async function draftRevisionAfterEditing(revision: number, edits: readonly Record<string, unknown>[]): Promise<number> {
  const edited = await sendCommand({ kind: 'pipeline-edit', revision, edits });
  expect(edited).toMatchObject({ status: SUCCESS_STATUS });
  return Number(recordOf(recordOf(bodyOf(edited)['result'])['draft'])['revision']);
}

/** The setup's draft revision as the board serves it, which an edit and an Apply name. */
function setupDraftRevisionOf(board: Record<string, unknown>): number {
  const draft = recordOf(recordOf(recordOf(board['pipelineRecord'])['draft'])['draft']);
  return typeof draft['revision'] === 'number' ? draft['revision'] : 0;
}

/** Keeps the board as it shows `wanted`, read once the board's event stream brought it there. */
async function keepTheBoardOnceItShows(situation: BoardSituation, wanted: string, boardShows: (board: Record<string, unknown>) => boolean): Promise<Record<string, unknown>> {
  await boardOnceItShows(wanted, boardShows);
  const boardRequest = requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION));
  const answer = await realHephaestusFetch().request(boardRequest);
  const board = bodyOf(answer);
  expect(boardShows(board)).toBe(true);
  keep(situation, requestCallShapeOf(boardRequest), answer);
  return board;
}

function gateStatisticsSourcesOf(board: Record<string, unknown>): unknown[] {
  return listOf(recordOf(recordOf(board['pipelineRecord'])['gateStatistics'])['gates']).map((gate) => gate['source']);
}

function agentOf(board: Record<string, unknown>): Record<string, unknown> {
  return recordOf(board['agent']);
}

function setupRecordOfBoard(board: Record<string, unknown>): Record<string, unknown> {
  return recordOf(recordOf(board['pipelineSetup'])['record']);
}

/** The pipeline agent's word that its research is done, through the command line, as its relayed verb gives it. */
async function readyTheResearch(atSetupId: string): Promise<void> {
  await scratchForge.runForDocument(repository, ['pipeline', 'ready', atSetupId, 'research', '--json']);
  const researchIsReady = (board: Record<string, unknown>): boolean => {
    const { readyToContinue } = setupRecordOfBoard(board);
    return Array.isArray(readyToContinue) && readyToContinue.includes('research');
  };
  await boardOnceItShows('the research ready to continue', researchIsReady);
}

/**
 * Starts pipeline setup with the agent the board offers, which leaves the record at Billing with no billing chosen, which the recording
 * keeps; chooses the subscription and continues, which launches the pipeline agent; has a note of each app found as the pipeline agent
 * reports it and its word that the research is done, continues, adds one gate to the setup's draft and applies it as version 1.
 */
async function applyAPipelineOverTheApps(): Promise<void> {
  const boardBeforeTheSetup = await boardOnceItShows('a board with no setup record', (board) => board['pipelineSetup'] === null);
  const opened = await sendCommand({ kind: 'pipeline-setup-start', agent: agentAtTheFoundPlaceOf(boardBeforeTheSetup), replacesUnreadablePipeline: false });
  const firstSetupId = String(setupOfAnswer(opened)['setupId']);
  setupId = firstSetupId;
  await keepTheBoardOnceItShows('setup-choosing-billing', 'a setup record at Billing with no billing chosen, held for it', (board) => {
    const record = setupRecordOfBoard(board);
    return record['currentStep'] === 'billing' && record['billing'] === null && record['agent'] !== null
      && recordOf(recordOf(board['pipelineSetup'])['continueHold'])['kind'] === 'billing-not-chosen';
  });
  expect(await sendCommand({ kind: 'pipeline-setup-billing', setupId: firstSetupId, billing: { mode: 'subscription' } })).toMatchObject({ status: SUCCESS_STATUS });
  expect(await sendCommand({
    kind: 'pipeline-setup-step', setupId: firstSetupId, step: 'billing', move: 'continue'
  })).toMatchObject({ status: SUCCESS_STATUS });
  for (const appFolder of APP_FOLDERS) {
    const finding = {
      topic: 'note', label: `${appFolder} is a stand-alone codebase`, value: appFolder, sourcePaths: [`${appFolder}/package.json`], script: null,
    };
    await scratchForge.runForDocument(repository, ['pipeline', 'finding', firstSetupId, '--json', '--', JSON.stringify(finding)]);
  }
  await readyTheResearch(firstSetupId);
  expect(await sendCommand({
    kind: 'pipeline-setup-step', setupId: firstSetupId, step: 'research', move: 'continue'
  })).toMatchObject({ status: SUCCESS_STATUS });
  const draftRevision = setupDraftRevisionOf(await boardDocument());
  const draftRevisionToApply = await draftRevisionAfterEditing(draftRevision, [
    { kind: 'define-gate', gate: gateFieldsOf(PIPELINE_GATE_NAME), placeInGateStep: 'build-gates' },
  ]);
  expect(await sendCommand({
    kind: 'pipeline-apply', setupId: firstSetupId, draftRevision: draftRevisionToApply, resumesBoard: false
  })).toMatchObject({ status: SUCCESS_STATUS });
  await boardOnceItShows('the applied pipeline', (board) => appliedVersionOf(board)['readingVerdict'] === 'readable' && board['pipelineSetup'] === null);
}

/**
 * Sets the applied pipeline up again with the subscription, which opens the record at its research with its pipeline agent launched; the
 * agent's word that its research is done and a Continue bring it to the constitution, and a new gate goes into the setup's draft.
 */
async function openASecondSetupAtItsConstitution(): Promise<void> {
  const board = await boardDocument();
  const opened = await sendCommand({
    kind: 'pipeline-setup-start', agent: agentAtTheFoundPlaceOf(board), billing: { mode: 'subscription' }, replacesUnreadablePipeline: false,
  });
  expect(opened).toMatchObject({ status: SUCCESS_STATUS });
  setupId = String(setupOfAnswer(opened)['setupId']);
  await readyTheResearch(setupId);
  expect(await sendCommand({
    kind: 'pipeline-setup-step', setupId, step: 'research', move: 'continue'
  })).toMatchObject({ status: SUCCESS_STATUS });
  const draftRevision = setupDraftRevisionOf(await boardDocument());
  await draftRevisionAfterEditing(draftRevision, [{ kind: 'define-gate', gate: gateFieldsOf(DRAFT_GATE_NAME), placeInGateStep: 'build-gates' }]);
}

/** Has the setup's pipeline agent ask a question at the constitution, which holds its Continue and which Apply refuses while it is open. */
async function leaveTheSetupWithAnOpenQuestion(): Promise<void> {
  const question = {
    step: 'constitution', question: 'Name the example test runner in the constitution?', options: ['Yes', 'No'], recommended: ['a'],
  };
  await scratchForge.runForDocument(repository, ['pipeline', 'ask', setupId, '--json', '--', JSON.stringify(question)]);
  await boardOnceItShows('an open setup question, which holds Continue and which Apply refuses', (board) => applyRefusalCodeOf(board) === SETUP_QUESTION_OPEN
    && recordOf(recordOf(board['pipelineSetup'])['continueHold'])['kind'] === 'questions-open');
}

function ticketsOf(board: Record<string, unknown>): Record<string, unknown>[] {
  return listOf(recordOf(board['page'])['tickets']);
}

function ticketOf(board: Record<string, unknown>, ticketId: string): Record<string, unknown> {
  return ticketsOf(board).find((ticket) => ticket['id'] === ticketId) ?? {};
}

function codeApprovalStageOf(board: Record<string, unknown>, ticketId: string): unknown {
  return recordOf(ticketOf(board, ticketId)['codeApproval'])['stage'];
}

/**
 * Example Checkout: a board whose one gate forge runs alone and whose code User approves, with two tickets readied, served by a Hephaestus
 * that runs every builder and reviewer as the fake agent that reports. Answers the two tickets' ids.
 */
async function startExampleCheckoutWithTwoTickets(forge: ScratchForge, checkoutRepository: string): Promise<readonly string[]> {
  forge.exampleValueFor({ drawn: checkoutRepository, example: CHECKOUT.root });
  await commitTheApps(forge, checkoutRepository, [SMOKE_TEST_SCRIPT]);
  const initialised = await forge.runForDocument(checkoutRepository, ['init', '--project', 'Example Checkout', '--no-hooks', '--json']);
  const checkoutTrackerId = String(initialised['trackerId']);
  forge.exampleValueFor({ drawn: checkoutTrackerId, example: CHECKOUT.trackerId });
  await forge.runForDocument(checkoutRepository, [...RUN_GATE_ARGUMENTS]);
  await forge.runForDocument(checkoutRepository, ['gate', 'approval', 'merge', 'on', '--json']);
  const ticketIds: string[] = [];
  for (const title of RUN_TICKET_TITLES) {
    const added = await forge.runForDocument(checkoutRepository, ['ticket', 'add', title, '--type', 'ticket', '--body', READY_TICKET_BODY, '--json']);
    const ticketId = String(recordOf(added['ticket'])['id'] ?? added['id']);
    await forge.runForDocument(checkoutRepository, ['ticket', 'ready', ticketId, '--json']);
    ticketIds.push(ticketId);
  }
  await forge.runForDocument(checkoutRepository, ['start', '--json']);
  const hephaestus = followTheLiveHephaestusOf(forge, checkoutTrackerId);
  forge.exampleValueFor({ drawn: new URL(hephaestus.url).host, example: CHECKOUT.hephaestusAddress });
  forge.exampleValueFor({ drawn: `"processId":${hephaestus.processId}`, example: `"processId":${CHECKOUT.processId}` });
  forge.exampleValueFor({ drawn: `process ${hephaestus.processId}`, example: `process ${CHECKOUT.processId}` });
  forge.exampleValueFor({ drawn: bearerToken, example: 'example-checkout-token' });
  expect(await sendCommand({ kind: 'pipeline-agent-set', agent: agentAtTheFoundPlaceOf(await boardDocument()) })).toMatchObject({ status: SUCCESS_STATUS });
  expect(await sendCommand({ kind: 'hephaestus-unpause' })).toMatchObject({ status: SUCCESS_STATUS });
  return ticketIds;
}

function hookOfTicket(board: Record<string, unknown>, ticketId: string): Record<string, unknown> {
  return listOf(recordOf(ticketOf(board, ticketId)['hookPoint'])['hooks'])[0] ?? {};
}

/** Adds the smoke test after the build and readies a ticket on that version, whose hook then says no; answers the ticket's id. */
async function readyATicketTheHookHalts(forge: ScratchForge, checkoutRepository: string): Promise<string> {
  const edited = await sendCommand({ kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', hook: SMOKE_TEST_HOOK }] });
  expect(edited).toMatchObject({ status: SUCCESS_STATUS });
  expect(await sendCommand({ kind: 'pipeline-update' })).toMatchObject({ status: SUCCESS_STATUS });
  const added = await forge.runForDocument(checkoutRepository, ['ticket', 'add', HOOKED_TICKET_TITLE, '--type', 'ticket', '--body', READY_TICKET_BODY, '--json']);
  const ticketId = String(recordOf(added['ticket'])['id'] ?? added['id']);
  await forge.runForDocument(checkoutRepository, ['ticket', 'ready', ticketId, '--json']);
  return ticketId;
}

beforeAll(async () => {
  scratchForge = createScratchForge(RECORDING_NAME, { forgeVariables: { [FAKE_AGENT_KEEPS_WORKING_VARIABLE]: '1' } });
  answeringForge = scratchForge;
  repository = await scratchForge.createRepository('example-storefront');
  scratchForge.exampleValueFor({ drawn: repository, example: STOREFRONT.root });
  await commitTheApps(scratchForge, repository);
  const initialised = await scratchForge.runForDocument(repository, ['init', '--project', 'Example Storefront', '--no-hooks', '--json']);
  trackerIdDrawn = String(initialised['trackerId']);
  scratchForge.exampleValueFor({ drawn: trackerIdDrawn, example: STOREFRONT.trackerId });
  await scratchForge.runForDocument(repository, ['ticket', 'add', 'Search suggestions', '--type', 'ticket', '--json']);
  const committed = await scratchForge.runForDocument(repository, ['ticket', 'add', 'Example checkout page', '--type', 'ticket', '--body', READY_TICKET_BODY, '--json']);
  committedTicketId = String(recordOf(committed['ticket'])['id'] ?? recordOf(recordOf(committed['ticket'])['frontmatter'])['id'] ?? committed['id']);
  await scratchForge.runForDocument(repository, ['ticket', 'ready', committedTicketId, '--json']);
  // A new board starts paused and launches nothing, so the stop that follows interrupts no job. The Assistant's switch needs a stored pipeline.
  await scratchForge.runForDocument(repository, ['start', '--json']);
  followTheLiveHephaestusWithItsExamples();
  await applyAPipelineOverTheApps();
  // A board whose Assistant is off defaults every incident at once, leaving no open incident to record.
  expect(await sendCommand({ kind: 'pipeline-assistant-set', on: true })).toMatchObject({ status: SUCCESS_STATUS });
  await scratchForge.runForDocument(repository, ['stop', '--now', '--json']);
  leaveIncidentsOfAnEndedAssistantTurn();
  await scratchForge.runForDocument(repository, ['start', '--json']);
  followTheLiveHephaestusWithItsExamples();
  expect(await sendCommand({ kind: 'concurrency-set', limit: RAISED_CONCURRENCY_LIMIT })).toMatchObject({ status: SUCCESS_STATUS });
  // A new board starts paused; a forge at work runs.
  expect(await sendCommand({ kind: 'hephaestus-unpause' })).toMatchObject({ status: SUCCESS_STATUS });
  await boardOnceItShows('its first question, an escalated question and a defaulted incident\'s notice', (board) => listOf(board['openDecisionIds']).length > 0
    && listOf(board['escalatedDecisionIds']).length > 0 && noticeKindsOf(board).includes('incident-defaulted'));
  await openASecondSetupAtItsConstitution();
  const { installVersion, codeVersion } = await scratchForge.runForDocument(repository, ['version', '--json']);
  recordSystemVersion(RECORDING_NAME, `install version ${String(installVersion)}, code ${String(codeVersion)}`);
}, SETUP_TIMEOUT_MILLISECONDS);

afterAll(async () => {
  const recorded = keptAnswers.splice(0).map(({ callShape, answer, forge }) => {
    const recordedAnswer = recordedFormOf(answer);
    if (recordedAnswer.verdict === 'answered') return { callShape, answer: { ...recordedAnswer, bodyText: forge.exampleTextOf(recordedAnswer.bodyText) } };
    if (recordedAnswer.verdict === 'streaming') {
      return { callShape, answer: { ...recordedAnswer, chunks: recordedAnswer.chunks.map((chunk) => forge.exampleTextOf(chunk)) } };
    }
    return { callShape, answer: recordedAnswer };
  });
  const scratchPathsLeft = recorded.filter(({ answer }) => JSON.stringify(answer).includes(scratchRoot()));
  for (const { callShape, answer } of scratchPathsLeft.length === 0 ? recorded : []) recordAnswer(RECORDING_NAME, callShape, answer);
  await runForge?.remove();
  await scratchForge.remove();
  if (scratchPathsLeft.length > 0) throw new Error(`A scratch path is left in ${scratchPathsLeft.map(({ callShape }) => callShape).join(', ')}: nothing is recorded.`);
}, SETUP_TIMEOUT_MILLISECONDS);

describe('Example Storefront\'s board, read as the relay reads it', () => {
  test('starts a profile of the setup draft\'s new gate, and streams its output lines', async () => {
    const started = await keepCommand('gate-profile-run', {
      kind: 'gate-profile-start', setupId, gateName: DRAFT_GATE_NAME, phase: 'build'
    });
    expect(started).toMatchObject({ status: SUCCESS_STATUS });
    const board = await boardOnceItShows('a profile run', (shown) => listOf(shown['profileRuns']).length > 0);
    expect(listOf(board['profileRuns'])[0]?.['gateId']).toMatch(/^gate-\d+$/);
    const profileRunId = String(listOf(board['profileRuns'])[0]?.['profileRunId'] ?? listOf(board['profileRuns'])[0]?.['id']);
    const profileStreamRequest = streamRequestOf(forgeEndpointPathOf('profileStream', SUPPORTED_FORGE_VERSION, { profileRunId }));
    const profileStream = await openedStream(profileStreamRequest);
    const chunks = await chunksUntil(profileStream, (eventNames) => eventNames.includes('line')).finally(() => profileStream.close());
    keep('gate-profile-run', streamCallShapeOf(profileStreamRequest), { verdict: 'streaming', chunks, ending: 'stays-open' });
  }, STEP_TIMEOUT_MILLISECONDS);

  test('shows a setup step left and opened again: "Back" to the research, then the constitution, each with when it was shown', async () => {
    expect(await sendCommand({
      kind: 'pipeline-setup-step', setupId, step: 'research', move: 'open'
    })).toMatchObject({ status: SUCCESS_STATUS });
    await keepTheBoardOnceItShows('setup-step-left', 'the research shown while the setup stands at its constitution', (board) => {
      const record = setupRecordOfBoard(board);
      return record['shownStep'] === 'research' && record['currentStep'] === 'constitution' && typeof record['leftAt'] === 'string';
    });
    expect(await sendCommand({
      kind: 'pipeline-setup-step', setupId, step: 'constitution', move: 'open'
    })).toMatchObject({ status: SUCCESS_STATUS });
    await boardOnceItShows('the constitution shown again', (board) => setupRecordOfBoard(board)['shownStep'] === 'constitution');
  }, STEP_TIMEOUT_MILLISECONDS);

  test('answers its board with a recommended question, an open incident, a default\'s notice, an applied pipeline, a setup at its constitution '
    + 'whose new gate shows its benchmark and whose open question holds Continue and Apply refuses, and 401 to another token', async () => {
    await boardOnceItShows('the profiled gate\'s benchmark in the gates\' statistics', (shown) => gateStatisticsSourcesOf(shown).includes('benchmark'));
    await leaveTheSetupWithAnOpenQuestion();
    const boardRequest = requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION));
    const answer = await realHephaestusFetch().request(boardRequest);
    const board = bodyOf(answer);
    const optionsOfOpenQuestions = listOf(board['decisions'])
      .flatMap((decision) => listOf(decision['questions']).flatMap((question) => listOf(question['options'])));
    expect(optionsOfOpenQuestions.some((option) => option['recommended'] === true)).toBe(true);
    expect(listOf(board['escalatedDecisionIds']).length).toBeGreaterThan(0);
    expect(listOf(board['incidents']).length).toBeGreaterThan(0);
    expect(listOf(board['notices']).some((notice) => typeof notice['causeSentence'] === 'string')).toBe(true);
    expect(applyRefusalCodeOf(board)).toBe(SETUP_QUESTION_OPEN);
    expect(appliedVersionOf(board)).toMatchObject({ readingVerdict: 'readable', version: { versionNumber: 1 } });
    expect(Object.keys(recordOf(board['boardSettings']))).toEqual(['billing', 'assistantIsOn']);
    keep('board-at-work', requestCallShapeOf(boardRequest), answer);
    const wrongTokenRequest = requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION), { bearerToken: WRONG_TOKEN });
    const wrongToken = await realHephaestusFetch().request(wrongTokenRequest);
    expect(wrongToken).toMatchObject({ status: UNAUTHORIZED_STATUS });
    keep('board-token-rejected', requestCallShapeOf(wrongTokenRequest), wrongToken);
    const wrongTokenStreamRequest = { ...streamRequestOf(forgeEndpointPathOf('events', SUPPORTED_FORGE_VERSION)), bearerToken: WRONG_TOKEN };
    const wrongTokenStream = await realHephaestusFetch().openStream(wrongTokenStreamRequest);
    expect(wrongTokenStream).toMatchObject({ status: UNAUTHORIZED_STATUS });
    if (wrongTokenStream.verdict !== 'streaming') keep('board-token-rejected', streamCallShapeOf(wrongTokenStreamRequest), wrongTokenStream);
  });

  test('streams its handshake and a whole board event, and replays from that event\'s id on a reconnect', async () => {
    const firstRequest = streamRequestOf(forgeEndpointPathOf('events', SUPPORTED_FORGE_VERSION));
    const firstStream = await openedStream(firstRequest);
    const firstChunks = await chunksUntil(firstStream, (eventNames) => eventNames.includes('board')).finally(() => firstStream.close());
    expect(firstChunks.join('')).toStartWith('event: handshake\n');
    keep('board-at-work', streamCallShapeOf(firstRequest), { verdict: 'streaming', chunks: firstChunks, ending: 'stays-open' });
    const firstEventId = /\nid: ([^\n]+)\nevent: board\n/.exec(`\n${firstChunks.join('')}`)?.[1];
    if (firstEventId === undefined) throw new Error('The first board event carried no id.');
    // A change after the first event, so the reconnect has an event to replay.
    expect(await sendCommand({ kind: 'concurrency-set', limit: RAISED_CONCURRENCY_LIMIT - 1 })).toMatchObject({ status: SUCCESS_STATUS });
    const reconnectRequest = streamRequestOf(forgeEndpointPathOf('events', SUPPORTED_FORGE_VERSION), firstEventId);
    const reconnected = await openedStream(reconnectRequest);
    const reconnectChunks = await chunksUntil(reconnected, (eventNames) => eventNames.includes('board')).finally(() => reconnected.close());
    keep('board-at-work', streamCallShapeOf(reconnectRequest), { verdict: 'streaming', chunks: reconnectChunks, ending: 'stays-open' });
  });

  test('applies a hold of a committed ticket, refuses one of an unknown ticket with its code, fields and sentence, and an unknown kind', async () => {
    const held = await keepCommand('board-command-applied', { kind: 'ticket-hold', ticketReference: committedTicketId, reason: 'Waits for the example design' });
    expect(bodyOf(held)).toMatchObject({ outcome: 'done' });
    const refused = await keepCommand('board-command-refused', { kind: 'ticket-hold', ticketReference: UNKNOWN_TICKET_REFERENCE, reason: 'Example' });
    expect(refused).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(refused)).toMatchObject({ refusal: expect.any(String), fields: expect.any(Object), text: expect.any(String) });
    const unknownKind = await keepCommand('board-command-unknown-kind', { kind: 'example-unknown-kind' });
    expect(unknownKind).toMatchObject({ status: BAD_REQUEST_STATUS });
  });

  test('refuses a hook\'s run again and move past of a ticket at no hook point with the code, fields and sentence of a hook not waiting', async () => {
    for (const [situation, kind] of [['board-hook-run-again-refused', 'ticket-hook-run-again'], ['board-hook-move-past-refused', 'ticket-hook-move-past']] as const) {
      const refused = await keepCommand(situation, {
        kind, ticketReference: committedTicketId, hookId: 'hook-1', reason: 'The example service is back.'
      });
      expect(refused).toMatchObject({ status: CONFLICT_STATUS });
      expect(bodyOf(refused)).toMatchObject({ refusal: 'hook-not-waiting', fields: { hookId: 'hook-1', hookPoint: null }, text: expect.any(String) });
    }
  });

  test('refuses a sign-off of a ticket at no approval with the code, fields and sentence of no approval waiting', async () => {
    const refused = await keepCommand('board-sign-off-refused', { kind: 'ticket-sign-off', ticketReference: committedTicketId, signOffs: 'every-open-file' });
    expect(refused).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(refused)).toMatchObject({ refusal: 'no-approval-waits', fields: { ticketId: committedTicketId }, text: expect.any(String) });
  });

  test('refuses a red\'s accept of a ticket at no hook point as a hook not waiting, and a move by hand of it as no approval waiting', async () => {
    const accept = await keepCommand('board-red-accept-refused', {
      kind: 'ticket-hook-red-accept', ticketReference: committedTicketId, hookId: 'hook-1', reason: 'The example check fails on an unrelated file.'
    });
    expect(accept).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(accept)).toMatchObject({ refusal: 'hook-not-waiting', fields: { hookId: 'hook-1', hookPoint: null }, text: expect.any(String) });
    const movePastCommand = { kind: 'ticket-approval-move-past', ticketReference: committedTicketId, reason: 'Reviewed outside forge.' };
    const movePast = await keepCommand('board-approval-move-past-refused', movePastCommand);
    expect(movePast).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(movePast)).toMatchObject({ refusal: 'no-approval-waits', fields: { ticketId: committedTicketId }, text: expect.any(String) });
  });

  test('refuses an approval of the code of a ticket with no branch, and a bring-up of a ticket not at Approve the code, each with its sentence', async () => {
    const approve = await keepCommand('board-code-approve-refused', {
      kind: 'code-approve', ticketReference: committedTicketId, notes: 'Example notes.', confirmed: []
    });
    expect(approve).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(approve)).toMatchObject({ refusal: 'code-branch-unreadable', fields: { ticketId: committedTicketId }, text: expect.any(String) });
    const bringUp = await keepCommand('board-code-bring-up-refused', { kind: 'code-bring-up', ticketReference: committedTicketId });
    expect(bringUp).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(bringUp)).toMatchObject({ refusal: 'code-approval-off', fields: { ticketId: committedTicketId }, text: expect.any(String) });
  });

  test('accepts a picture, and refuses one too large and one that is no picture', async () => {
    const accepted = bodyOf(await uploaded('picture-accepted', { bytes: EXAMPLE_PICTURE, mediaType: 'image/png' }));
    expect(accepted).toMatchObject({ pictureId: expect.any(String), mediaType: 'image/png' });
    const overTheLimit = new Uint8Array(OVER_THE_PICTURE_LIMIT_BYTES);
    overTheLimit.set(PNG_SIGNATURE);
    expect(await uploaded('picture-too-large', { bytes: overTheLimit, mediaType: 'image/png' })).toMatchObject({ status: TOO_LARGE_STATUS });
    expect(await uploaded('picture-not-a-picture', { bytes: NOT_A_PICTURE, mediaType: 'text/plain' })).toMatchObject({ status: UNSUPPORTED_MEDIA_TYPE_STATUS });
  });

  test('starts an intake with an uploaded picture, serves the picture back, and streams the product owner\'s conversation the fake agent plays', async () => {
    const uploadedPicture = bodyOf(await uploaded('intake-conversation', { bytes: EXAMPLE_PICTURE, mediaType: 'image/png' }));
    const pictures = [{ pictureId: uploadedPicture['pictureId'], name: 'example-sketch.png' }];
    const started = await keepCommand('intake-conversation', { kind: 'intake-start', text: 'Example: suggest searches as the shopper types.', pictures });
    expect(started).toMatchObject({ status: SUCCESS_STATUS });
    // An upload no command names is swept at the next pass, so the picture an intake names is the one read back.
    const pictureRequest = requestOf('GET', forgeEndpointPathOf('picture', SUPPORTED_FORGE_VERSION, { pictureId: String(uploadedPicture['pictureId']) }), { answerAs: 'bytes' });
    const picture = await realHephaestusFetch().request(pictureRequest);
    expect(picture).toMatchObject({ status: SUCCESS_STATUS, contentType: 'image/png', bodyBytes: EXAMPLE_PICTURE });
    keep('picture-accepted', requestCallShapeOf(pictureRequest), picture);
    const intakeProductOwnerIsAtWork = (job: Record<string, unknown>): boolean => job['role'] === 'product-owner' && job['lastLine'] !== null;
    const board = await boardOnceItShows('the intake\'s product owner at work', (shown) => listOf(shown['jobs']).some(intakeProductOwnerIsAtWork));
    const jobId = String(listOf(board['jobs']).find(intakeProductOwnerIsAtWork)?.['id']);
    const jobStreamRequest = streamRequestOf(forgeEndpointPathOf('jobStream', SUPPORTED_FORGE_VERSION, { jobId }));
    const chunks = await historyWithItsFirstEntry(jobStreamRequest);
    keep('intake-conversation', streamCallShapeOf(jobStreamRequest), { verdict: 'streaming', chunks, ending: 'stays-open' });
  }, STEP_TIMEOUT_MILLISECONDS);

  test('answers 423 to a command while launches are held for an install change, and serves the board in that hold', async () => {
    const manifestPath = join(repository, ...INSTALL_MANIFEST_PATH);
    const manifestText = readFileSync(manifestPath, 'utf8');
    const { installVersion } = JSON.parse(manifestText) as { installVersion: number };
    writeFileSync(manifestPath, `${JSON.stringify({ ...JSON.parse(manifestText) as object, installVersion: installVersion + 1 })}\n`);
    try {
      await realHephaestusFetch().request(requestOf('POST', NUDGE_PATH, { bearerToken: null }));
      await boardOnceItShows('launches held', (board) => recordOf(board['hephaestus'])['state'] === 'held-by-install-change');
      const held = await sendCommand({ kind: 'ticket-hold', ticketReference: UNKNOWN_TICKET_REFERENCE, reason: 'Example' });
      expect(held).toMatchObject({ status: INSTALL_HELD_STATUS });
      keep('board-install-held', requestCallShapeOf(requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION))), held);
      const boardRequest = requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION));
      keep('board-install-held', requestCallShapeOf(boardRequest), await realHephaestusFetch().request(boardRequest));
    } finally {
      writeFileSync(manifestPath, manifestText);
    }
  }, STEP_TIMEOUT_MILLISECONDS);

  test('switches the Assistant off and on again, which the board\'s settings show', async () => {
    // The install hold refuses every command and outlasts the manifest put back, so User's stop and start come first, as after an update.
    await scratchForge.runForDocument(repository, ['stop', '--now', '--json']);
    await scratchForge.runForDocument(repository, ['start', '--json']);
    followTheLiveHephaestusWithItsExamples();
    const switchedOff = await keepTheAssistantSwitched('assistant-switched-off', false);
    expect(assistantIsOnOf(switchedOff)).toBe(false);
    const switchedOn = await keepTheAssistantSwitched('assistant-switched-on', true);
    expect(assistantIsOnOf(switchedOn)).toBe(true);
  }, STEP_TIMEOUT_MILLISECONDS);

  test('stands an intake\'s product owner not launched once the program its agent is pinned to is gone, and looks again', async () => {
    const vanishingProgramPath = join(scratchForge.home(), ...VANISHING_AGENT_PROGRAM_PATH);
    const { vendor, program } = agentAtTheFoundPlaceOf(await boardDocument());
    mkdirSync(join(vanishingProgramPath, '..'), { recursive: true });
    symlinkSync(program.pinned, vanishingProgramPath);
    const pinned = await sendCommand({ kind: 'pipeline-agent-set', agent: { vendor, program: { pinned: vanishingProgramPath } } });
    expect(pinned).toMatchObject({ status: SUCCESS_STATUS });
    rmSync(vanishingProgramPath);
    expect(await sendCommand({ kind: 'intake-start', text: 'Example: remember the shopper\'s last search.', pictures: [] })).toMatchObject({ status: SUCCESS_STATUS });
    await boardOnceItShows('a job not launched', (board) => listOf(board['jobs']).some((job) => job['notLaunched'] !== null));
    expect(await keepCommand('job-not-launched', { kind: 'agent-look-again' })).toMatchObject({ status: SUCCESS_STATUS });
    await keepTheBoardOnceItShows('job-not-launched', 'a job not launched and the program looked at again', (board) => listOf(board['jobs'])
      .some((job) => job['notLaunched'] !== null) && recordOf(agentOf(board)['check'])['verdict'] === 'does-not-run');
  }, STEP_TIMEOUT_MILLISECONDS);

  test('drives a second board\'s two tickets past a build and a review to Approve the code, approves one, and moves the other past by hand; '
    + 'halts a third at a hook\'s no, accepts its red, and brings its code up to date', async () => {
    // A bring-up reports nothing under the fake agent, so its session keeps working and the bring-up stands with its gates.
    runForge = createScratchForge(RECORDING_NAME, { forgeVariables: { [FAKE_AGENT_REPORTS_VARIABLE]: '1', [FAKE_AGENT_KEEPS_WORKING_VARIABLE]: '1' } });
    answeringForge = runForge;
    const checkoutRepository = await runForge.createRepository('example-checkout');
    const [approvedTicketId = '', movedTicketId = ''] = await startExampleCheckoutWithTwoTickets(runForge, checkoutRepository);
    const atApproveTheCode = await keepTheBoardOnceItShows('board-at-code-approval', 'both tickets at Approve the code after a build and a review', (board) => (
      codeApprovalStageOf(board, approvedTicketId) === 'in-review' && codeApprovalStageOf(board, movedTicketId) === 'in-review'
    ));
    expect(recordOf(ticketOf(atApproveTheCode, approvedTicketId)['codeApproval'])['offers']).toContain('code-approve');
    expect(await keepCommand('board-code-approved', {
      kind: 'code-approve', ticketReference: approvedTicketId, notes: 'Example notes: the payment form reads well.', confirmed: []
    })).toMatchObject({ status: SUCCESS_STATUS });
    await boardOnceItShows('the approved ticket delivered', (board) => ticketOf(board, approvedTicketId)['status'] === 'delivered');
    const hookedTicketId = await readyATicketTheHookHalts(runForge, checkoutRepository);
    const halted = await keepTheBoardOnceItShows('board-hook-said-no', 'the third ticket halted by the smoke test\'s no', (board) => (
      hookOfTicket(board, hookedTicketId)['standing'] === 'said-no'
    ));
    const haltingHook = hookOfTicket(halted, hookedTicketId);
    expect(haltingHook['findings']).toEqual(['Example smoke test: the receipt page did not load.']);
    expect(haltingHook['offers']).toContain('ticket-hook-red-accept');
    const movePastCommand = { kind: 'ticket-approval-move-past', ticketReference: movedTicketId, reason: 'Example: reviewed outside forge.' };
    expect(await keepCommand('board-approval-moved-past', movePastCommand)).toMatchObject({ status: SUCCESS_STATUS });
    const movedPast = await keepTheBoardOnceItShows('board-approval-moved-past', 'the other ticket moved past Approve the code by hand', (board) => (
      listOf(ticketOf(board, movedTicketId)['movesByHand']).some((move) => move['move'] === 'move-past-approval')
    ));
    expect(listOf(ticketOf(movedPast, movedTicketId)['movesByHand'])[0]).toMatchObject({ move: 'move-past-approval', commit: expect.any(String) });
    // User's own commit moves the main line past the third ticket's branch, so its bring-up is User's to choose.
    await commitOnTheMainLine(runForge, checkoutRepository, MAIN_LINE_CHANGE);

    const redAccept = {
      kind: 'ticket-hook-red-accept', ticketReference: hookedTicketId, hookId: 'hook-1', reason: 'Example: the receipt page loads on staging.'
    };
    expect(await keepCommand('board-red-accepted', redAccept)).toMatchObject({ status: SUCCESS_STATUS });
    await keepTheBoardOnceItShows('board-red-accepted', 'the red accepted, and the ticket behind the main line at Approve the code', (board) => (
      listOf(ticketOf(board, hookedTicketId)['movesByHand']).some((move) => move['move'] === 'accept-red') && codeApprovalStageOf(board, hookedTicketId) === 'choosing'
    ));
    expect(await keepCommand('board-bringing-up', { kind: 'code-bring-up', ticketReference: hookedTicketId })).toMatchObject({ status: SUCCESS_STATUS });
    const bringingUp = await keepTheBoardOnceItShows('board-bringing-up', 'the bring-up with its gates', (board) => (
      recordOf(ticketOf(board, hookedTicketId)['codeApproval'])['bringUpGates'] !== null && codeApprovalStageOf(board, hookedTicketId) === 'bringing-up'
    ));
    expect(recordOf(ticketOf(bringingUp, hookedTicketId)['codeApproval'])['bringUpGates']).toMatchObject({ phase: 'build', gates: [{ name: 'unit' }] });
  }, RUN_TIMEOUT_MILLISECONDS);
});
