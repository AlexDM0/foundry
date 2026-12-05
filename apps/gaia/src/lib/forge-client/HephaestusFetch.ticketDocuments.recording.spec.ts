/**
 * The real-system spec of hephaestus-fetch against a ticket's spec and plan, read from its artifacts, run only by
 * `GAIA_RECORDING_FORGE_PROGRAM=<program> bun run record hephaestus-fetch-ticket-documents`: it brings Example Bookshop through each of
 * `TICKET_DOCUMENTS_SITUATIONS`, planting the spec agent's question itself since the fake agent asks none.
 */
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync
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
  type RecordedStream,
  type TicketDocumentsSituation,
} from '../../testing/RecordedAnswers.ts';
import { createScratchForge, type ScratchForge } from '../../testing/ScratchForge.ts';
import { scratchRoot }                           from '../../testing/ScratchRoot.ts';
import { eventStreamParserOf }                   from '../event-stream/EventStreamParser.ts';
import { forgeEndpointPathOf }                   from './ForgeClient.ts';
import {
  realHephaestusFetch,
  type HephaestusAnswer,
  type HephaestusRequest,
  type HephaestusStream,
  type HephaestusStreamRequest,
} from './HephaestusFetch.ts';

const RECORDING_NAME = 'hephaestus-fetch-ticket-documents';
const SETUP_TIMEOUT_MILLISECONDS = 240_000;
const STEP_TIMEOUT_MILLISECONDS = 120_000;
const GENEROUS_BOUND_MILLISECONDS = 10_000;
const SUCCESS_STATUS = 200;
const NOT_FOUND_STATUS = 404;
const EVENTS_LOOKED_AT_MOST = 40;
const BOOKSHOP = {
  root:              '/Users/alexexample/development/example-bookshop',
  trackerId:         'example-bookshop-3e9a',
  hephaestusAddress: '127.0.0.1:4952',
  processId:         48_213,
} as const;
const PROGRESS_STORE_PATH = ['.forge', 'progress.json'] as const;
const LOG_STORE_PATH = ['.forge', 'log.jsonl'] as const;
const ARTIFACT_SESSIONS_STORE_PATH = ['.forge', 'artifact-sessions'] as const;
const CONFLICT_STATUS = 409;
/** The spec's line the agent's question changes, in the example spec's first version. */
const QUESTION_LINE = 3;
const QUESTION_NOTE = 'Keep the example search by title as it is.';
const UNKNOWN_TICKET_REFERENCE = '999';
const SPEC_FILE_NAME = 'spec.md';
const NOT_MARKDOWN_FILE_NAME = 'search-index.json';
/** A product owner's ticket in the spec-then-plan route: its Report and its Wanted. */
const DRAFT_TICKET_BODY = '## Report\nA shopper cannot find an example book by its author.\n\n## Wanted\nSearch finds a book by its author.\n';
const EXAMPLE_SPEC_MARKDOWN = [
  '# Search by author',
  '',
  'Search finds an example book by the name of its author.',
  '',
  '```mermaid',
  'flowchart LR',
  '  query[Search query] --> authors[Author index]',
  '  authors --> results[Results]',
  '```',
  '',
  '## Acceptance',
  '',
  'A1. A search for an author lists that author\'s example books.',
  '',
].join('\n');

interface KeptAnswer {
  readonly callShape: string;
  readonly answer:    HephaestusAnswer | RecordedStream;
}

let scratchForge: ScratchForge;
let repository = '';
let trackerIdDrawn = '';
let hephaestusUrl = '';
let bearerToken = '';
let specTicketId = '';
let ticketWithoutDocumentsId = '';
const keptAnswers: KeptAnswer[] = [];

function keep(situation: TicketDocumentsSituation, callShape: string, answer: HephaestusAnswer | RecordedStream): void {
  keptAnswers.push({ callShape: situationCallShapeOf(situation, callShape), answer });
}

function requestOf(method: HephaestusRequest['method'], path: string, jsonBody: string | null = null): HephaestusRequest {
  return {
    hephaestusUrl, method, path, bearerToken, jsonBody, byteBody: null, answerAs: 'text', timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  };
}

async function keptRequest(situation: TicketDocumentsSituation, request: HephaestusRequest): Promise<HephaestusAnswer> {
  const answer = await realHephaestusFetch().request(request);
  keep(situation, requestCallShapeOf(request), answer);
  return answer;
}

function bodyOf(answer: HephaestusAnswer): Record<string, unknown> {
  if (answer.verdict !== 'answered') throw new Error(`The forge answered ${JSON.stringify(answer)}`);
  return JSON.parse(answer.bodyText) as Record<string, unknown>;
}

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function listOf(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value as Record<string, unknown>[] : [];
}

async function openedStream(streamRequest: HephaestusStreamRequest): Promise<HephaestusStream> {
  const opening = await realHephaestusFetch().openStream(streamRequest);
  if (opening.verdict !== 'streaming') throw new Error(`${streamRequest.path} answered ${JSON.stringify(opening)}`);
  return opening.stream;
}

/** Reads the stream until `isEnough` holds for the names of the whole events read so far, into `chunks`; the stream is left open. */
async function readUntil(stream: HephaestusStream, chunks: string[], isEnough: (eventNames: readonly string[]) => boolean): Promise<void> {
  const parser = eventStreamParserOf();
  const eventNames = parser.eventsOf(chunks.join('')).map((event) => event.eventName);
  while (!isEnough(eventNames)) {
    if (eventNames.length > EVENTS_LOOKED_AT_MOST) throw new Error(`The stream sent ${eventNames.length} events and not the ones awaited.`);
    const chunk = await stream.nextChunk();
    if (chunk.kind === 'ended') throw new Error(`The stream ended ${chunk.ending} before the events awaited: ${eventNames.join(', ')}`);
    chunks.push(chunk.text);
    eventNames.push(...parser.eventsOf(chunk.text).map((event) => event.eventName));
  }
}

function ticketIdOf(added: Record<string, unknown>): string {
  return String(recordOf(added['ticket'])['id'] ?? recordOf(recordOf(added['ticket'])['frontmatter'])['id'] ?? added['id']);
}

/** The pipeline `gate none` applied, put in the spec-then-plan route by an edit of its draft applied as the next version. */
async function applyTheSpecThenPlanRoute(): Promise<void> {
  const routeEdit = { kind: 'set-ticket-route', route: 'spec-then-plan' };
  await scratchForge.runForDocument(repository, ['pipeline', 'edit', '--revision', '0', '--json', '--', JSON.stringify(routeEdit)]);
  await scratchForge.runForDocument(repository, ['pipeline', 'update', '--json']);
}

/**
 * The spec agent that asked, launched and waiting for its next message, and its open question on the spec's third line, with its three
 * options, the first recommended, as `document ask` opens it: naming that job, which keeps running. The fake agent asks none, so the
 * stopped board is given both as the forge stores them, the job's launch in the log.
 */
function leaveTheSpecAgentsOpenQuestion(): void {
  const progressPath = join(repository, ...PROGRESS_STORE_PATH);
  const progress = JSON.parse(readFileSync(progressPath, 'utf8')) as Record<string, unknown>;
  const jobNumber = typeof progress['nextJobId'] === 'number' ? progress['nextJobId'] : 1;
  const jobId = `J${jobNumber}`;
  const openedAt = String(progress['startedAt']);
  const specAgent = {
    id:                 jobId,
    kind:               'document-agent',
    role:               'spec-agent',
    ticketIds:          [specTicketId],
    parentJobId:        null,
    attempt:            1,
    target:             null,
    state:              'awaiting-answer',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
  };
  const launched = {
    at:     openedAt,
    kind:   'job-launched',
    jobId,
    fields: {
      kind: 'document-agent', role: 'spec-agent', ticketIds: [specTicketId], attempt: 1, target: null, parentJobId: null
    },
  };
  appendFileSync(join(repository, ...LOG_STORE_PATH), `${JSON.stringify(launched)}\n`);
  const question = {
    id:        'E1',
    kind:      'agent-question',
    ticketIds: [specTicketId],
    jobId,
    askedBy:   'spec-agent',
    requestId: null,
    questions: [{
      question:    'Does a search by author also match a part of the author\'s name?',
      header:      'spec',
      multiSelect: false,
      options:     [
        {
          label: 'Whole names only', description: '', isRecommended: true, touches: ['apps/web/search.ts'], acceptanceEffect: 'A1 holds as written.'
        },
        {
          label: 'Any part of a name', description: '', isRecommended: false, acceptanceEffect: 'A1 needs a second item for a part of a name.'
        },
        { label: 'Leave it to the plan', description: '', isRecommended: false },
      ],
    }],
    context:  '',
    openedAt,
    document: 'spec',
    anchor:   {
      view:             'code',
      versionNumber:    1,
      lines:            { from: QUESTION_LINE, to: QUESTION_LINE },
      sectionPath:      ['Search by author'],
      surroundingLines: { from: 1, to: QUESTION_LINE + 2 },
    },
  };
  const jobs = Array.isArray(progress['jobs']) ? progress['jobs'] : [];
  writeFileSync(progressPath, `${JSON.stringify({
    ...progress, jobs: [...jobs, specAgent], nextJobId: jobNumber + 1, decisions: [question], nextDecisionId: 2
  }, null, 2)}\n`);
}

/**
 * The spec draft's documents opened with an empty session record, as an intake's close opens a draft it files: an edit session's save
 * opens no documents of a draft filed by `ticket add`.
 */
function openTheSpecDraftsDocuments(): void {
  const sessionsFolder = join(repository, ...ARTIFACT_SESSIONS_STORE_PATH);
  mkdirSync(sessionsFolder, { recursive: true });
  writeFileSync(join(sessionsFolder, `${specTicketId}.json`), `${JSON.stringify({ formatVersion: 1, ticketNumber: specTicketId, files: {} }, null, 2)}\n`);
}

function followTheLiveHephaestus(): void {
  const hephaestus = scratchForge.registryEntryOf(trackerIdDrawn)?.['hephaestus'] as { url: string; processId: number; tokenPath: string } | undefined;
  if (hephaestus === undefined) throw new Error('the registry names no live Hephaestus');
  hephaestusUrl = hephaestus.url;
  bearerToken = readFileSync(hephaestus.tokenPath, 'utf8').trim();
  scratchForge.exampleValueFor({ drawn: new URL(hephaestus.url).host, example: BOOKSHOP.hephaestusAddress });
  scratchForge.exampleValueFor({ drawn: `"processId":${hephaestus.processId}`, example: `"processId":${BOOKSHOP.processId}` });
  scratchForge.exampleValueFor({ drawn: `process ${hephaestus.processId}`, example: `process ${BOOKSHOP.processId}` });
  scratchForge.exampleValueFor({ drawn: bearerToken, example: 'example-token' });
}

beforeAll(async () => {
  scratchForge = createScratchForge(RECORDING_NAME);
  repository = await scratchForge.createRepository('example-bookshop');
  scratchForge.exampleValueFor({ drawn: repository, example: BOOKSHOP.root });
  const initialised = await scratchForge.runForDocument(repository, ['init', '--project', 'Example Bookshop', '--no-hooks', '--json']);
  trackerIdDrawn = String(initialised['trackerId']);
  scratchForge.exampleValueFor({ drawn: trackerIdDrawn, example: BOOKSHOP.trackerId });
  const addTicket = (title: string) => scratchForge.runForDocument(repository, ['ticket', 'add', title, '--type', 'ticket', '--body', DRAFT_TICKET_BODY, '--json']);
  // A ticket runs the Ticket phase of the version it was filed under, so both are filed once the route is applied.
  await scratchForge.runForDocument(repository, ['gate', 'none', '--json']);
  await applyTheSpecThenPlanRoute();
  specTicketId = ticketIdOf(await addTicket('Example search by author'));
  ticketWithoutDocumentsId = ticketIdOf(await addTicket('Example wish list'));
  openTheSpecDraftsDocuments();
  // A new board starts paused and launches nothing; the save sends no message, so no document agent is asked for either.
  await scratchForge.runForDocument(repository, ['start', '--json']);
  followTheLiveHephaestus();
  const { installVersion, codeVersion } = await scratchForge.runForDocument(repository, ['version', '--json']);
  recordSystemVersion(RECORDING_NAME, `install version ${String(installVersion)}, code ${String(codeVersion)}`);
}, SETUP_TIMEOUT_MILLISECONDS);

afterAll(async () => {
  const recorded = keptAnswers.splice(0).map(({ callShape, answer }) => {
    const recordedAnswer = recordedFormOf(answer);
    if (recordedAnswer.verdict === 'answered') return { callShape, answer: { ...recordedAnswer, bodyText: scratchForge.exampleTextOf(recordedAnswer.bodyText) } };
    if (recordedAnswer.verdict === 'streaming') {
      return { callShape, answer: { ...recordedAnswer, chunks: recordedAnswer.chunks.map((chunk) => scratchForge.exampleTextOf(chunk)) } };
    }
    return { callShape, answer: recordedAnswer };
  });
  const scratchPathsLeft = recorded.filter(({ answer }) => JSON.stringify(answer).includes(scratchRoot()));
  for (const { callShape, answer } of scratchPathsLeft.length === 0 ? recorded : []) recordAnswer(RECORDING_NAME, callShape, answer);
  await scratchForge.remove();
  if (scratchPathsLeft.length > 0) throw new Error(`A scratch path is left in ${scratchPathsLeft.map(({ callShape }) => callShape).join(', ')}: nothing is recorded.`);
}, SETUP_TIMEOUT_MILLISECONDS);

describe('Example Bookshop\'s ticket documents, read as the relay reads them', () => {
  test('opens a draft\'s documents with a save of its spec, sends the documents event, and serves the documents and the board after it', async () => {
    const eventsRequest: HephaestusStreamRequest = {
      hephaestusUrl, path: forgeEndpointPathOf('events', SUPPORTED_FORGE_VERSION), bearerToken, lastEventId: null, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
    };
    const events = await openedStream(eventsRequest);
    const chunks: string[] = [];
    try {
      await readUntil(events, chunks, (eventNames) => eventNames.includes('board'));
      const save = {
        kind: 'artifact-session-save', ticketReference: specTicketId, fileName: SPEC_FILE_NAME, baseVersion: null, markdown: EXAMPLE_SPEC_MARKDOWN
      };
      const saved = await keptRequest('ticket-documents-saved', requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(save)));
      expect(saved).toMatchObject({ status: SUCCESS_STATUS });
      await readUntil(events, chunks, (eventNames) => eventNames.includes('documents'));
    } finally {
      events.close();
    }
    keep('ticket-documents-saved', streamCallShapeOf(eventsRequest), { verdict: 'streaming', chunks, ending: 'stays-open' });
    const artifactsPath = forgeEndpointPathOf('ticketArtifacts', SUPPORTED_FORGE_VERSION, { ticketId: specTicketId });
    const artifacts = bodyOf(await keptRequest('ticket-documents-saved', requestOf('GET', artifactsPath)));
    const spec = listOf(recordOf(artifacts['listing'])['artifacts']).find((artifact) => artifact['fileName'] === SPEC_FILE_NAME);
    expect(spec).toMatchObject({
      deliveringRowId: 'spec', stepStanding: 'at-its-step', currentVersion: { number: 1, deliveredBy: { kind: 'person' } }, session: { messages: [] }
    });
    const specPath = forgeEndpointPathOf('ticketArtifactFile', SUPPORTED_FORGE_VERSION, { ticketId: specTicketId, fileName: SPEC_FILE_NAME });
    const specBytes = await keptRequest('ticket-documents-saved', { ...requestOf('GET', specPath), answerAs: 'bytes' });
    expect(specBytes).toMatchObject({ status: SUCCESS_STATUS, bodyBytes: new TextEncoder().encode(EXAMPLE_SPEC_MARKDOWN) });
    const board = bodyOf(await keptRequest('ticket-documents-saved', requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION))));
    expect(recordOf(recordOf(board['pipeline'])['pipeline'])['ticketWriting']).toBe('spec-then-plan');
    const ticketsWithDocuments = listOf(recordOf(board['page'])['tickets']).filter((ticket) => ticket['documents'] !== undefined);
    expect(ticketsWithDocuments.map((ticket) => ticket['id'])).toEqual([specTicketId]);
  }, STEP_TIMEOUT_MILLISECONDS);

  test('serves the spec agent\'s open question anchored on its line, refuses the spec\'s approval while it is open, and takes its answer', async () => {
    await scratchForge.runForDocument(repository, ['stop', '--now', '--json']);
    leaveTheSpecAgentsOpenQuestion();
    await scratchForge.runForDocument(repository, ['start', '--json']);
    followTheLiveHephaestus();
    const openBoard = bodyOf(await keptRequest('ticket-documents-question-open', requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION))));
    const [question] = listOf(openBoard['decisions']);
    expect(question).toMatchObject({ id: 'E1', document: 'spec', placement: { from: QUESTION_LINE, to: QUESTION_LINE } });
    expect(question?.['jobId']).toMatch(/^J\d+$/u);
    const draft = listOf(recordOf(openBoard['page'])['tickets']).find((ticket) => ticket['id'] === specTicketId)?.['draft'];
    expect(draft).toMatchObject({ stage: 'spec', waitsOnUser: 'answer', agent: { jobId: question?.['jobId'], role: 'spec-agent' } });
    const approval = {
      kind: 'ticket-document-approve', ticketReference: specTicketId, document: 'spec', version: 1
    };
    const refused = await keptRequest('ticket-documents-question-open', requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(approval)));
    expect(refused).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(refused)).toMatchObject({ refusal: 'document-has-open-questions' });
    const answer = { kind: 'decision-answer', decisionId: 'E1', answer: { form: 'letters', choices: ['b'], note: QUESTION_NOTE } };
    const answered = await keptRequest('ticket-documents-question-answered', requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(answer)));
    expect(answered).toMatchObject({ status: SUCCESS_STATUS });
    const artifactsPath = forgeEndpointPathOf('ticketArtifacts', SUPPORTED_FORGE_VERSION, { ticketId: specTicketId });
    const artifacts = bodyOf(await keptRequest('ticket-documents-question-answered', requestOf('GET', artifactsPath)));
    const spec = listOf(recordOf(artifacts['listing'])['artifacts']).find((artifact) => artifact['fileName'] === SPEC_FILE_NAME);
    expect(listOf(recordOf(spec?.['session'])['messages'])).toEqual([expect.objectContaining({
      decisionId: 'E1',
      answer:     { question: 'Does a search by author also match a part of the author\'s name?', choice: 'Any part of a name', note: QUESTION_NOTE },
      placement:  { from: QUESTION_LINE, to: QUESTION_LINE },
    })]);
    const answeredBoard = bodyOf(await keptRequest('ticket-documents-question-answered', requestOf('GET', forgeEndpointPathOf('board', SUPPORTED_FORGE_VERSION))));
    expect(listOf(answeredBoard['decisions'])).toEqual([]);
  }, STEP_TIMEOUT_MILLISECONDS);

  test('lists the spec of a ticket that has no documents as not delivered yet, and refuses a reference that names no ticket', async () => {
    const absent = await keptRequest('ticket-documents-absent', requestOf(
      'GET',
      forgeEndpointPathOf('ticketArtifacts', SUPPORTED_FORGE_VERSION, { ticketId: ticketWithoutDocumentsId }),
    ));
    expect(absent).toMatchObject({ status: SUCCESS_STATUS });
    const spec = listOf(recordOf(bodyOf(absent)['listing'])['artifacts']).find((artifact) => artifact['fileName'] === SPEC_FILE_NAME);
    expect(spec).toMatchObject({ standing: 'not-delivered-yet', currentVersion: null });
    const unknown = await keptRequest('ticket-documents-unknown-ticket', requestOf(
      'GET',
      forgeEndpointPathOf('ticketArtifacts', SUPPORTED_FORGE_VERSION, { ticketId: UNKNOWN_TICKET_REFERENCE }),
    ));
    expect(unknown).toMatchObject({ status: NOT_FOUND_STATUS });
    expect(bodyOf(unknown)).toMatchObject({ refusal: 'no-readable-ticket', fields: { reference: UNKNOWN_TICKET_REFERENCE }, text: expect.any(String) });
  }, STEP_TIMEOUT_MILLISECONDS);

  test('takes the edit session\'s moves on the spec, Compact and Clear among them, and refuses a file that is no markdown', async () => {
    const commandsPath = forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION);
    const sessionMove = (situation: TicketDocumentsSituation, kind: string, extra: Record<string, unknown> = {}): Promise<HephaestusAnswer> => keptRequest(
      situation,
      requestOf('POST', commandsPath, JSON.stringify({
        kind, ticketReference: specTicketId, fileName: SPEC_FILE_NAME, ...extra
      })),
    );
    expect(await sessionMove('ticket-documents-commented', 'artifact-session-comment', { anchor: null, text: 'Name the index.' })).toMatchObject({ status: SUCCESS_STATUS });
    expect(await sessionMove('ticket-documents-compacted', 'artifact-session-compact')).toMatchObject({ verdict: 'answered' });
    expect(await sessionMove('ticket-documents-cleared', 'artifact-session-clear')).toMatchObject({ verdict: 'answered' });
    const notMarkdown = await sessionMove('ticket-documents-session-refused', 'artifact-session-comment', { fileName: NOT_MARKDOWN_FILE_NAME, anchor: null, text: 'Why?' });
    expect(notMarkdown).toMatchObject({ status: CONFLICT_STATUS });
    const artifacts = bodyOf(await keptRequest('ticket-documents-commented', requestOf(
      'GET',
      forgeEndpointPathOf('ticketArtifacts', SUPPORTED_FORGE_VERSION, { ticketId: specTicketId }),
    )));
    const spec = listOf(recordOf(artifacts['listing'])['artifacts']).find((artifact) => artifact['fileName'] === SPEC_FILE_NAME);
    expect(listOf(recordOf(spec?.['session'])['messages']).map((message) => message['text'])).toContain('Name the index.');
  }, STEP_TIMEOUT_MILLISECONDS);
});
