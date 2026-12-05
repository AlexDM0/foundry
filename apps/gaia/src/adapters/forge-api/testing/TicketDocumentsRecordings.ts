/**
 * The answers to the spec's save and the session's moves, the board in the spec-then-plan route and the board events up to the `documents`
 * event, taken through the forge client from the `hephaestus-fetch-ticket-documents` recording of a scratch forge at the supported forge
 * version. Test-only.
 */
import type { ForgeStreamEvent, HephaestusAccess }                                                  from '../../../lib/forge-client/@types/ForgeClientAnswer.ts';
import { forgeClientOf, type ForgeClient }                                                          from '../../../lib/forge-client/ForgeClient.ts';
import { SUPPORTED_FORGE_VERSION }                                                                  from '../../../shared/constants/SupportedForgeVersions.ts';
import { recordedHephaestusFetch, recordedTicketDocumentsAnswersOf, type TicketDocumentsSituation } from '../../../testing/RecordedAnswers.ts';

/** The tracker id the recording's scratch forge was drawn with, as the registry names it. */
export const RECORDED_BOOKSHOP_TRACKER_ID = 'example-bookshop-3e9a';

/** The draft whose spec was saved, and so has documents; the draft that has none; and a reference that names no ticket. */
export const RECORDED_TICKET_IDS = {
  withDocuments:    '001',
  withoutDocuments: '002',
  unknown:          '999',
} as const;

const EXAMPLE_ACCESS: HephaestusAccess = { hephaestusUrl: 'http://127.0.0.1:47100', bearerToken: 'example-token-0123456789abcdef' };

/** The handshake, the board, the `documents` event of the save, and the board after it. */
const RECORDED_EVENTS_OF_THE_SAVE = 4;

function recordedForgeClientOf(situation: TicketDocumentsSituation): ForgeClient {
  return forgeClientOf({ supportedForgeVersion: SUPPORTED_FORGE_VERSION, hephaestusFetch: recordedHephaestusFetch(recordedTicketDocumentsAnswersOf(situation)) });
}

/** The answer to the spec's save that opened the ticket's documents, or to a move of the session: its status and its parsed body. */
export async function recordedSessionMoveAnswerOf(
  situation: Exclude<TicketDocumentsSituation, 'ticket-documents-absent' | 'ticket-documents-unknown-ticket' | `ticket-documents-question-${string}`> = 'ticket-documents-saved',
): Promise<{ readonly status: number; readonly body: unknown }> {
  const answer = await recordedForgeClientOf(situation).sendBoardCommand(EXAMPLE_ACCESS, { kind: 'artifact-session-save' });
  if (answer.verdict !== 'answered') throw new Error(`The ${situation} answers hold no command answer: ${answer.verdict}.`);
  return { status: answer.status, body: answer.body };
}

/** The board read after the save: a pipeline in the spec-then-plan route and a ticket with its documents' summary. */
export async function recordedSpecThenPlanBoardDocument(): Promise<unknown> {
  const answer = await recordedForgeClientOf('ticket-documents-saved').boardOf(EXAMPLE_ACCESS);
  if (answer.verdict !== 'answered') throw new Error(`The saved documents' answers hold no board document: ${answer.verdict}.`);
  return answer.document;
}

/** The board in one situation of the spec agent's question: the decision anchored on the spec and the draft that waits on it, or neither. */
export async function recordedQuestionBoardDocumentOf(situation: Extract<TicketDocumentsSituation, `ticket-documents-question-${string}`>): Promise<unknown> {
  const answer = await recordedForgeClientOf(situation).boardOf(EXAMPLE_ACCESS);
  if (answer.verdict !== 'answered') throw new Error(`The ${situation} answers hold no board document: ${answer.verdict}.`);
  return answer.document;
}

/** A board command's answer in one situation of the spec agent's question: the refused approval, or the answer to the question. */
export async function recordedQuestionCommandAnswerOf(
  situation: Extract<TicketDocumentsSituation, `ticket-documents-question-${string}`>, kind: 'ticket-document-approve' | 'decision-answer'
): Promise<{ readonly status: number; readonly body: unknown }> {
  const answer = await recordedForgeClientOf(situation).sendBoardCommand(EXAMPLE_ACCESS, { kind });
  if (answer.verdict !== 'answered') throw new Error(`The ${situation} answers hold no command answer: ${answer.verdict}.`);
  return { status: answer.status, body: answer.body };
}

export async function recordedDocumentsStreamEventsOf(): Promise<readonly ForgeStreamEvent[]> {
  const events: ForgeStreamEvent[] = [];
  const following = recordedForgeClientOf('ticket-documents-saved').followEvents(EXAMPLE_ACCESS, null, (event) => {
    events.push(event);
    if (events.length === RECORDED_EVENTS_OF_THE_SAVE) following.stop();
  });
  await following.ended;
  return events;
}
