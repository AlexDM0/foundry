/**
 * The pipeline record's versions, one version, its draft and the answers of the draft's commands that the ingestion, route and answer specs
 * read, taken through the forge client from the three `hephaestus-fetch-pipeline-*` recordings of a scratch forge at the supported forge
 * version. Test-only.
 */
import type { HephaestusAccess }                                                                  from '../../../lib/forge-client/@types/ForgeClientAnswer.ts';
import { forgeClientOf, type ForgeClient }                                                        from '../../../lib/forge-client/ForgeClient.ts';
import { SUPPORTED_FORGE_VERSION }                                                                from '../../../shared/constants/SupportedForgeVersions.ts';
import { recordedHephaestusFetch, recordedPipelineRecordAnswersOf, type PipelineRecordSituation } from '../../../testing/RecordedAnswers.ts';

/** The version the recording read, and a number no version file held. */
export const RECORDED_VERSION_NUMBERS = { readable: 2, unknown: 9 } as const;

const EXAMPLE_ACCESS: HephaestusAccess = { hephaestusUrl: 'http://127.0.0.1:47100', bearerToken: 'example-token-0123456789abcdef' };

export type RecordedForgeAnswer = { readonly status: number; readonly body: unknown };

export function recordedPipelineRecordClientOf(situation: PipelineRecordSituation): ForgeClient {
  return forgeClientOf({ supportedForgeVersion: SUPPORTED_FORGE_VERSION, hephaestusFetch: recordedHephaestusFetch(recordedPipelineRecordAnswersOf(situation)) });
}

async function answerOf(situation: PipelineRecordSituation, read: (client: ForgeClient) => ReturnType<ForgeClient['pipelineDraftOf']>): Promise<RecordedForgeAnswer> {
  const answer = await read(recordedPipelineRecordClientOf(situation));
  if (answer.verdict !== 'answered') throw new Error(`The ${situation} answers hold no answer: ${answer.verdict}.`);
  return { status: answer.status, body: answer.body };
}

export function recordedPipelineVersionsAnswerOf(situation: Extract<PipelineRecordSituation, `pipeline-versions-${string}`>): Promise<RecordedForgeAnswer> {
  return answerOf(situation, (client) => client.pipelineVersionsOf(EXAMPLE_ACCESS));
}

export function recordedPipelineVersionAnswerOf(situation: Extract<PipelineRecordSituation, `pipeline-version-${string}`>): Promise<RecordedForgeAnswer> {
  const versionNumber = situation === 'pipeline-version-readable' ? RECORDED_VERSION_NUMBERS.readable : RECORDED_VERSION_NUMBERS.unknown;
  return answerOf(situation, (client) => client.pipelineVersionOf(EXAMPLE_ACCESS, versionNumber));
}

type DraftReadSituation = Extract<PipelineRecordSituation, 'pipeline-draft-absent' | 'pipeline-draft-edited' | 'pipeline-draft-hook-added'>;

export function recordedPipelineDraftAnswerOf(situation: DraftReadSituation): Promise<RecordedForgeAnswer> {
  return answerOf(situation, (client) => client.pipelineDraftOf(EXAMPLE_ACCESS));
}

/** A command of the draft as the forge answered it in one situation; the recording holds one command per situation. */
export function recordedPipelineCommandAnswerOf(situation: Exclude<PipelineRecordSituation, `pipeline-version${string}` | 'pipeline-draft-absent'>): Promise<RecordedForgeAnswer> {
  return answerOf(situation, (client) => client.sendBoardCommand(EXAMPLE_ACCESS, { kind: 'pipeline-update' }));
}

/** The copy the board documents' recording committed by hand, as the recording holds its commit, and a commit of no version. */
export const RECORDED_HAND_COMMIT = 'c0de'.repeat(10);
export const RECORDED_COMMIT_OF_NO_VERSION = 'a71f'.repeat(10);

export function recordedBoardDocumentsAnswerOf(situation: Extract<PipelineRecordSituation, 'board-documents-read' | 'board-documents-copied'>): Promise<RecordedForgeAnswer> {
  return answerOf(situation, (client) => client.boardDocumentsOf(EXAMPLE_ACCESS));
}

type VersionsSituation = Extract<PipelineRecordSituation, 'board-document-versions-read' | 'board-document-unknown'>;

type VersionSituation = Extract<PipelineRecordSituation, 'board-document-version-read' | 'board-document-version-unknown'>;

export function recordedBoardDocumentVersionsAnswerOf(situation: VersionsSituation): Promise<RecordedForgeAnswer> {
  return answerOf(situation, (client) => client.boardDocumentVersionsOf(EXAMPLE_ACCESS, situation === 'board-document-unknown' ? 'planner' : 'reviewer'));
}

export function recordedBoardDocumentVersionAnswerOf(situation: VersionSituation): Promise<RecordedForgeAnswer> {
  const commit = situation === 'board-document-version-read' ? RECORDED_HAND_COMMIT : RECORDED_COMMIT_OF_NO_VERSION;
  return answerOf(situation, (client) => client.boardDocumentVersionOf(EXAMPLE_ACCESS, 'reviewer', commit));
}

/** The board the forge served once the draft was opened. */
export async function recordedBoardWithADraftOf(): Promise<unknown> {
  const answer = await recordedPipelineRecordClientOf('pipeline-draft-edited').boardOf(EXAMPLE_ACCESS);
  if (answer.verdict !== 'answered') throw new Error(`The edited draft's answers hold no board: ${answer.verdict}.`);
  return answer.document;
}
