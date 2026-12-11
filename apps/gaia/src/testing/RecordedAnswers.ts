/**
 * The hephaestus-fetch mock every spec uses: it answers what was recorded from a real forge, or a program that is no forge, for one situation,
 * fails the spec on a call with no answer, and keeps the real boundary's demands: an address that parses, a bound above zero, an open stream
 * counted until closed. Test-only.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';

import type {
  AnsweredRequest,
  HephaestusAnswer,
  HephaestusAnswerForm,
  HephaestusByteBody,
  HephaestusFetch,
  HephaestusRequest,
  HephaestusStream,
  HephaestusStreamAnswer,
  HephaestusStreamRequest,
  StreamChunk,
} from '../lib/forge-client/HephaestusFetch.ts';

import {
  boundaryRecordingReadingOf,
  recordCommandOf,
  recordingPathOf,
  repositoryRoot,
} from './BoundaryRecordings.ts';

/**
 * The state of a forge at the version Gaia supports that a set of answers was taken in. `serving` is Example Project, whose summary Gaia
 * polls; `serving-every-contract` is Example Storefront at work at its setup's research, `not-set-up` before any setup; the three
 * `port-held-by-another-program`, `snapshot-unreadable` and `stream-cut-inside-event` are programs that are no forge.
 */
export const HEPHAESTUS_SITUATIONS = [
  'serving',
  'serving-every-contract',
  'not-set-up',
  'stopped',
  'not-answering',
  'token-rejected',
  'starting',
  'board-unreadable',
  'command-refused',
  'nothing-to-change',
  'port-held-by-another-program',
  'restart',
  'snapshot-unreadable',
  'stream-cut-inside-event',
  'connection-broken',
  'machine-limit-lowered',
] as const;

export type HephaestusSituation = typeof HEPHAESTUS_SITUATIONS[number];

/**
 * Example Storefront's board as the relay reads it, each situation one outcome of a shared call shape: board, stream, token, commands, pictures,
 * intake, profile run, Assistant, setup and a job not launched; and Example Checkout's run: one ticket approved, one moved past Approve the
 * code by hand, and a third halted by a code-reading hook's no, its red accepted and its code being brought up to date.
 */
export const BOARD_SITUATIONS = [
  'board-at-work',
  'board-token-rejected',
  'board-command-applied',
  'board-command-refused',
  'board-command-unknown-kind',
  'board-hook-run-again-refused',
  'board-hook-move-past-refused',
  'board-sign-off-refused',
  'board-red-accept-refused',
  'board-approval-move-past-refused',
  'board-code-approve-refused',
  'board-code-bring-up-refused',
  'board-install-held',
  'picture-accepted',
  'picture-too-large',
  'picture-not-a-picture',
  'intake-conversation',
  'gate-profile-run',
  'assistant-switched-off',
  'assistant-switched-on',
  'setup-choosing-billing',
  'setup-step-left',
  'job-not-launched',
  'board-at-code-approval',
  'board-code-approved',
  'board-approval-moved-past',
  'board-hook-said-no',
  'board-red-accepted',
  'board-bringing-up',
] as const;

export type BoardSituation = typeof BOARD_SITUATIONS[number];

/** Example Storefront's presence: serving with no work waiting, a crash log it does not have, and after User started it again after a crash. */
export const PRESENCE_SITUATIONS = [
  'presence-serving',
  'started-after-a-crash',
] as const;

export type PresenceSituation = typeof PRESENCE_SITUATIONS[number];

/**
 * Example Bookshop's board in the spec-then-plan route, read from a ticket's artifacts: a draft's spec saved, which opens its documents; a
 * ticket with no documents and an unknown ticket; the spec agent's question on a line of the spec, open with the spec's approval refused, then
 * answered; and the edit session's moves on the spec, a comment, a Compact and a Clear, and a comment on a file that is no markdown refused.
 */
export const TICKET_DOCUMENTS_SITUATIONS = [
  'ticket-documents-saved',
  'ticket-documents-absent',
  'ticket-documents-unknown-ticket',
  'ticket-documents-question-open',
  'ticket-documents-question-answered',
  'ticket-documents-commented',
  'ticket-documents-compacted',
  'ticket-documents-cleared',
  'ticket-documents-session-refused',
] as const;

export type TicketDocumentsSituation = typeof TICKET_DOCUMENTS_SITUATIONS[number];

/**
 * Example Catalogue's pipeline record, one recording per endpoint: its versions, one version, its draft edited and refused at its rows,
 * Update refused and applied, discarded and rolled back; and Example Gallery's board documents, a copy committed by hand with its versions
 * and text, a copy and a write in the draft with their refusals, a dialog left and dropped, and Update waiting for their commit.
 */
export const PIPELINE_RECORD_SITUATIONS = [
  'pipeline-versions-absent',
  'pipeline-versions-applied',
  'pipeline-version-readable',
  'pipeline-version-unknown',
  'pipeline-draft-absent',
  'pipeline-draft-edited',
  'pipeline-draft-checked',
  'pipeline-draft-refused',
  'pipeline-draft-hook-added',
  'pipeline-draft-hook-refused',
  'pipeline-draft-approval-saved',
  'pipeline-draft-approval-refused',
  'pipeline-draft-sign-off-hook-added',
  'pipeline-draft-steps-saved',
  'pipeline-draft-steps-refused',
  'pipeline-draft-refused-inside-an-edit',
  'pipeline-update-refused',
  'pipeline-draft-updated',
  'pipeline-draft-discarded',
  'pipeline-rollback-refused',
  'pipeline-rolled-back',
  'board-documents-read',
  'board-document-versions-read',
  'board-document-version-read',
  'board-document-version-unknown',
  'board-document-unknown',
  'board-documents-copied',
  'board-documents-copy-refused',
  'board-documents-written',
  'board-documents-return-refused',
  'pipeline-dialog-left',
  'pipeline-dialog-dropped',
  'board-documents-update-waiting',
] as const;

export type PipelineRecordSituation = typeof PIPELINE_RECORD_SITUATIONS[number];

/**
 * Example Atelier's ticket artifacts and storages: Files before and after the first version is applied, a filed ticket's list, its own
 * document not delivered yet, an unknown ticket, its code change before and after its branch has a commit, and the ticket held once its
 * `meta.json` is changed by hand; and Example Tailoring's ticket a run brought to Approve the code, its hook's report and its builder's commit.
 */
export const TICKET_ARTIFACTS_SITUATIONS = [
  'artifact-storages-before-apply',
  'artifact-storages-applied',
  'ticket-artifacts-listed',
  'ticket-artifact-file-not-delivered',
  'ticket-artifacts-unknown-ticket',
  'ticket-artifacts-delivered',
  'ticket-artifact-file-served',
  'ticket-artifact-file-at-version',
  'ticket-code-change-no-branch',
  'ticket-code-change-read',
  'ticket-code-change-unknown-ticket',
  'ticket-artifacts-held',
  'ticket-artifacts-made-by-a-run',
  'ticket-code-change-made-by-a-run',
] as const;

export type TicketArtifactsSituation = typeof TICKET_ARTIFACTS_SITUATIONS[number];

/**
 * Forges at another system version than the one Gaia supports: one ahead of it that still serves it, called at its versioned paths; one
 * too new to talk to; one older; and one that serves no `/api/versions`, as every forge before 1.0, which is older too.
 */
export const VERSIONS_SITUATIONS = [
  'versions-ahead',
  'versions-newer',
  'versions-older',
  'versions-absent',
] as const;

export type VersionsSituation = typeof VERSIONS_SITUATIONS[number];

/** `stays-open`: after its chunks the stream sends nothing more and ends only when it is closed. */
export type RecordedStreamEnding = 'closed' | 'broken' | 'stays-open';

/** An answered request as a recording holds it: the bytes of an answer read as bytes in base64, since a recording is JSON. */
export type RecordedRequestAnswer = Omit<AnsweredRequest, 'bodyBytes'> & { readonly bodyBytes: string | null };

export type RecordedAnswerOfRequest = RecordedRequestAnswer | Exclude<HephaestusAnswer, AnsweredRequest>;

/** What a stream sent, chunk by chunk, and how it ended. */
export interface RecordedStream {
  readonly verdict: 'streaming';
  readonly chunks:  readonly string[];
  readonly ending:  RecordedStreamEnding;
}

export type RecordedStreamAnswer = RecordedStream | RecordedAnswerOfRequest;

export interface RecordedHephaestusAnswer {
  readonly callShape: string;
  readonly answer:    RecordedAnswerOfRequest | RecordedStreamAnswer;
}

export interface AnsweredHephaestusCall {
  readonly callShape:   string;
  readonly bearerToken: string | null;
  readonly jsonBody:    string | null;
  readonly byteBody:    HephaestusByteBody | null;
  readonly answerAs:    HephaestusAnswerForm | null;
  readonly lastEventId: string | null;
}

export interface RecordedHephaestusFetch extends HephaestusFetch {
  /** Every call answered so far, in order. */
  readonly callsAnswered:   () => readonly AnsweredHephaestusCall[];
  /** The streams opened and neither read to their end nor closed. */
  readonly streamsLeftOpen: () => number;
}

/**
 * The recordings of a forge at the version Gaia supports and of programs that are no forge.
 * Each situation's call shapes are unique across them.
 */
export const HEPHAESTUS_RECORDING_NAMES = [
  'hephaestus-fetch-supported-forge',
  'hephaestus-fetch-board',
  'hephaestus-fetch-presence',
  'hephaestus-fetch-ticket-documents',
  'hephaestus-fetch-pipeline-versions',
  'hephaestus-fetch-pipeline-version',
  'hephaestus-fetch-pipeline-draft',
  'hephaestus-fetch-board-documents',
  'hephaestus-fetch-ticket-artifacts',
  'hephaestus-fetch-other-programs',
] as const;

/**
 * The recording of forges at another system version than the one Gaia supports: the supported forge answering older, ahead or newer through
 * its test setting `FORGE_VERSIONS_ANSWER`, and a forge from before system versions.
 */
export const VERSIONS_HEPHAESTUS_RECORDING_NAME = 'hephaestus-fetch-versions';

const STREAM_CALL_SHAPE_PREFIX = 'STREAM ';
const BEARER_SUFFIX = ' with bearer';
const LAST_EVENT_ID_SUFFIX = ' from a last event id';
const SITUATION_SEPARATOR = ': ';
const STREAM_ENDINGS: ReadonlySet<unknown> = new Set<RecordedStreamEnding>(['closed', 'broken', 'stays-open']);

/** The address, the token's value and the body are left out: a recorded answer holds for any of them. */
export function requestCallShapeOf(request: Pick<HephaestusRequest, 'method' | 'path' | 'bearerToken'>): string {
  return `${request.method} ${request.path}${request.bearerToken === null ? '' : BEARER_SUFFIX}`;
}

/** The last event id's value is left out too: a reconnect's answer holds for any id the stream sent. */
export function streamCallShapeOf(request: Pick<HephaestusStreamRequest, 'path' | 'bearerToken' | 'lastEventId'>): string {
  const bearer = request.bearerToken === null ? '' : BEARER_SUFFIX;
  return `${STREAM_CALL_SHAPE_PREFIX}${request.path}${bearer}${request.lastEventId === null ? '' : LAST_EVENT_ID_SUFFIX}`;
}

export type RecordedSituation =
  | HephaestusSituation
  | VersionsSituation
  | BoardSituation
  | PresenceSituation
  | TicketDocumentsSituation
  | PipelineRecordSituation
  | TicketArtifactsSituation;

export function situationCallShapeOf(situation: RecordedSituation, callShape: string): string {
  return `${situation}${SITUATION_SEPARATOR}${callShape}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTextOrNull(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isHephaestusAnswer(answer: unknown): answer is RecordedAnswerOfRequest {
  if (!isRecord(answer)) return false;
  if (answer['verdict'] === 'unreachable' || answer['verdict'] === 'timed-out') return true;
  return answer['verdict'] === 'answered' && Number.isInteger(answer['status']) && typeof answer['bodyText'] === 'string'
    && isTextOrNull(answer['contentType']) && isTextOrNull(answer['bodyBytes']);
}

/** The answer as a recording holds it: the bytes of an answer read as bytes in base64. */
export function recordedFormOf(answer: HephaestusAnswer | RecordedStream): RecordedStreamAnswer {
  if (answer.verdict !== 'answered') return answer;
  return { ...answer, bodyBytes: answer.bodyBytes === null ? null : Buffer.from(answer.bodyBytes).toString('base64') };
}

function answerOfRecordedForm(answer: RecordedAnswerOfRequest): HephaestusAnswer {
  if (answer.verdict !== 'answered') return answer;
  return { ...answer, bodyBytes: answer.bodyBytes === null ? null : new Uint8Array(Buffer.from(answer.bodyBytes, 'base64')) };
}

function isRecordedStreamAnswer(answer: unknown): answer is RecordedStreamAnswer {
  if (isHephaestusAnswer(answer)) return true;
  if (!isRecord(answer) || answer['verdict'] !== 'streaming') return false;
  const { chunks, ending } = answer;
  return Array.isArray(chunks) && chunks.every((chunk) => typeof chunk === 'string') && STREAM_ENDINGS.has(ending);
}

function callShapeWithoutSituation(callShape: string): string {
  const separatorIndex = callShape.indexOf(SITUATION_SEPARATOR);
  return separatorIndex === -1 ? callShape : callShape.slice(separatorIndex + SITUATION_SEPARATOR.length);
}

function answerFitsCallShape(callShape: string, answer: unknown): boolean {
  return callShapeWithoutSituation(callShape).startsWith(STREAM_CALL_SHAPE_PREFIX) ? isRecordedStreamAnswer(answer) : isHephaestusAnswer(answer);
}

function answersOfRecording(recordingName: string, operatingSystem: string): readonly RecordedHephaestusAnswer[] {
  const recordingPath = recordingPathOf(recordingName, operatingSystem);
  const remedy        = `Record it with \`${recordCommandOf(recordingName)}\`.`;
  let recordingText: string;
  try {
    recordingText = readFileSync(join(repositoryRoot(), recordingPath), 'utf8');
  } catch {
    throw new Error(`${recordingName} has no recording for ${operatingSystem} at ${recordingPath}. ${remedy}`);
  }
  const reading = boundaryRecordingReadingOf(recordingText);
  if (reading.verdict === 'unreadable') throw new Error(`${recordingPath} is unreadable: ${reading.reason}. ${remedy}`);
  return reading.recording.answers.map(({ callShape, answer }) => {
    if (!answerFitsCallShape(callShape, answer)) throw new Error(`${recordingPath} holds no hephaestus-fetch answer for ${callShape}. ${remedy}`);
    return { callShape, answer } as RecordedHephaestusAnswer;
  });
}

/** Every answer of the recordings `HEPHAESTUS_RECORDING_NAMES` names for an OS, each call shape still led by its situation. */
export function everyRecordedHephaestusAnswerOf(operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return HEPHAESTUS_RECORDING_NAMES.flatMap((recordingName) => answersOfRecording(recordingName, operatingSystem));
}

/** Every answer of the versions recording for an OS, each call shape still led by its situation. */
export function everyRecordedVersionsAnswerOf(operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return answersOfRecording(VERSIONS_HEPHAESTUS_RECORDING_NAME, operatingSystem);
}

function answersOfSituation(answers: readonly RecordedHephaestusAnswer[], situation: RecordedSituation): readonly RecordedHephaestusAnswer[] {
  const situationPrefix = situationCallShapeOf(situation, '');
  return answers
    .filter(({ callShape }) => callShape.startsWith(situationPrefix))
    .map(({ callShape, answer }) => ({ callShape: callShape.slice(situationPrefix.length), answer }));
}

/** The answers of one situation, from every recording `HEPHAESTUS_RECORDING_NAMES` names, each call shape without its situation. */
export function recordedHephaestusAnswersOf(situation: HephaestusSituation, operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return answersOfSituation(everyRecordedHephaestusAnswerOf(operatingSystem), situation);
}

/** The answers of one situation of Example Storefront's board, each call shape without its situation. */
export function recordedBoardAnswersOf(situation: BoardSituation, operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return answersOfSituation(everyRecordedHephaestusAnswerOf(operatingSystem), situation);
}

/** The answers of one situation of Example Storefront's presence, each call shape without its situation. */
export function recordedPresenceAnswersOf(situation: PresenceSituation, operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return answersOfSituation(everyRecordedHephaestusAnswerOf(operatingSystem), situation);
}

/** The answers of one situation of Example Bookshop's ticket documents, each call shape without its situation. */
export function recordedTicketDocumentsAnswersOf(situation: TicketDocumentsSituation, operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return answersOfSituation(everyRecordedHephaestusAnswerOf(operatingSystem), situation);
}

/** The answers of one situation of Example Catalogue's pipeline record, each call shape without its situation. */
export function recordedPipelineRecordAnswersOf(situation: PipelineRecordSituation, operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return answersOfSituation(everyRecordedHephaestusAnswerOf(operatingSystem), situation);
}

/** The answers of one situation of Example Atelier's ticket artifacts and storages, each call shape without its situation. */
export function recordedTicketArtifactsAnswersOf(situation: TicketArtifactsSituation, operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return answersOfSituation(everyRecordedHephaestusAnswerOf(operatingSystem), situation);
}

/** The answers of one forge at another system version, each call shape without its situation. */
export function recordedVersionsAnswersOf(situation: VersionsSituation, operatingSystem: string = process.platform): readonly RecordedHephaestusAnswer[] {
  return answersOfSituation(everyRecordedVersionsAnswerOf(operatingSystem), situation);
}

function recordedStreamOf(chunks: readonly string[], ending: RecordedStreamEnding): { readonly stream: HephaestusStream; readonly isLeftOpen: () => boolean } {
  const chunksLeft = [...chunks];
  let isClosed     = false;
  let endWasRead   = false;
  let wakeOnClose: (() => void) | null = null;

  async function nextChunk(): Promise<StreamChunk> {
    const chunk = isClosed ? undefined : chunksLeft.shift();
    if (chunk !== undefined) return { kind: 'text', text: chunk };
    if (!isClosed && ending === 'stays-open') await new Promise<void>((resolve) => { wakeOnClose = resolve; });
    endWasRead = true;
    return { kind: 'ended', ending: isClosed || ending === 'stays-open' ? 'closed' : ending };
  }

  function close(): void {
    isClosed = true;
    wakeOnClose?.();
  }

  return { stream: { nextChunk, close }, isLeftOpen: () => !isClosed && !endWasRead };
}

export function recordedHephaestusFetch(recordedAnswers: readonly RecordedHephaestusAnswer[]): RecordedHephaestusFetch {
  const answerByCallShape = new Map<string, RecordedHephaestusAnswer['answer']>();
  for (const { callShape, answer } of recordedAnswers) {
    if (answerByCallShape.has(callShape)) throw new Error(`Two recorded answers for ${callShape}: a flow takes one answer set per stage.`);
    if (!answerFitsCallShape(callShape, answer)) throw new Error(`The answer recorded for ${callShape} is no hephaestus-fetch answer for that call.`);
    answerByCallShape.set(callShape, answer);
  }
  const callsAnswered: AnsweredHephaestusCall[] = [];
  const openedStreams: { readonly isLeftOpen: () => boolean }[] = [];

  function recordedAnswerFor(call: AnsweredHephaestusCall, hephaestusUrl: string, timeoutMilliseconds: number) {
    const { callShape } = call;
    if (!URL.canParse(hephaestusUrl)) throw new Error(`${callShape} was sent to ${hephaestusUrl}, which is no address; the real boundary throws there.`);
    if (!(timeoutMilliseconds > 0)) throw new Error(`${callShape} was sent with the bound ${timeoutMilliseconds}; the real boundary times out at once.`);
    if (call.jsonBody !== null && call.byteBody !== null) throw new Error(`${callShape} was sent with a JSON body and a byte body; the real boundary throws there.`);
    const answer = answerByCallShape.get(callShape);
    if (answer === undefined) {
      const recordedShapes = [...answerByCallShape.keys()].map((recordedShape) => `  ${recordedShape}`).join('\n');
      throw new Error(`No recorded answer for ${callShape}. The recorded call shapes are:\n${recordedShapes}`);
    }
    const answeredAsBytes = answer.verdict === 'answered' && answer.bodyBytes !== null;
    if (call.answerAs !== null && answer.verdict === 'answered' && answeredAsBytes !== (call.answerAs === 'bytes')) {
      throw new Error(`${callShape} asks its answer as ${call.answerAs}, and the answer was recorded as ${answeredAsBytes ? 'bytes' : 'text'}.`);
    }
    callsAnswered.push(call);
    return answer;
  }

  return {
    request: async (hephaestusRequest: HephaestusRequest) => {
      const {
        hephaestusUrl, timeoutMilliseconds, bearerToken, jsonBody, byteBody, answerAs
      } = hephaestusRequest;
      const call: AnsweredHephaestusCall = {
        callShape: requestCallShapeOf(hephaestusRequest), bearerToken, jsonBody, byteBody, answerAs, lastEventId: null,
      };
      return answerOfRecordedForm(recordedAnswerFor(call, hephaestusUrl, timeoutMilliseconds) as RecordedAnswerOfRequest);
    },
    openStream: async (streamRequest: HephaestusStreamRequest): Promise<HephaestusStreamAnswer> => {
      const {
        hephaestusUrl, timeoutMilliseconds, bearerToken, lastEventId
      } = streamRequest;
      const call: AnsweredHephaestusCall = {
        callShape: streamCallShapeOf(streamRequest), bearerToken, jsonBody: null, byteBody: null, answerAs: null, lastEventId,
      };
      const answer = recordedAnswerFor(call, hephaestusUrl, timeoutMilliseconds) as RecordedStreamAnswer;
      if (answer.verdict !== 'streaming') return answerOfRecordedForm(answer);
      const recordedStream = recordedStreamOf(answer.chunks, answer.ending);
      openedStreams.push(recordedStream);
      return { verdict: 'streaming', stream: recordedStream.stream };
    },
    callsAnswered:   () => [...callsAnswered],
    streamsLeftOpen: () => openedStreams.filter((openedStream) => openedStream.isLeftOpen()).length,
  };
}
