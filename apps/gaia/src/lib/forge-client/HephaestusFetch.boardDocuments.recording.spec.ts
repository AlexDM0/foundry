/**
 * The real-system spec of hephaestus-fetch against a forge's board documents, run only by `GAIA_RECORDING_FORGE_PROGRAM=<program> bun run
 * record hephaestus-fetch-board-documents`: Example Gallery with a reviewer's copy committed by hand, its versions and text, a copy and a
 * write in the draft with their refusals, a dialog left and dropped, and Update waiting for the board documents' commit.
 */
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
  type PipelineRecordSituation
} from '../../testing/RecordedAnswers.ts';
import { createScratchForge, type ScratchForge }                              from '../../testing/ScratchForge.ts';
import { scratchRoot }                                                        from '../../testing/ScratchRoot.ts';
import { forgeEndpointPathOf }                                                from './ForgeClient.ts';
import { realHephaestusFetch, type HephaestusAnswer, type HephaestusRequest } from './HephaestusFetch.ts';

const RECORDING_NAME = 'hephaestus-fetch-board-documents';
const CONFLICT_STATUS = 409;
const NOT_FOUND_STATUS = 404;
const SETUP_TIMEOUT_MILLISECONDS = 240_000;
const GENEROUS_BOUND_MILLISECONDS = 10_000;
const COMMIT_OF_NO_VERSION = 'a71f'.repeat(10);
/** The commit of the copy made by hand, drawn anew in each recording, as the recording holds it in its call shapes and bodies. */
const EXAMPLE_HAND_COMMIT = 'c0de'.repeat(10);
const GALLERY = {
  root:              '/Users/alexexample/development/example-gallery',
  trackerId:         'example-gallery-7c31',
  hephaestusAddress: '127.0.0.1:4955',
  processId:         48_303,
} as const;

/** A reviewer's copy as a pull brings one: committed on the main line by hand, with no version of the pipeline. */
const REVIEWER_COPY = '# Reviewer\n\nRead the change as its next maintainer would.\n\n## What you deliver\n\n`review-notes.md`\n';

const BUILDER_COPY = '# Builder\n\nCompose before you add a part.\n';

interface KeptAnswer {
  readonly callShape: string;
  readonly answer:    HephaestusAnswer;
}

let scratchForge: ScratchForge;
let repository = '';
let hephaestusUrl = '';
let bearerToken = '';
let handCommit = '';
let revision = 0;
const keptAnswers: KeptAnswer[] = [];

function requestOf(method: HephaestusRequest['method'], path: string, jsonBody: string | null = null): HephaestusRequest {
  return {
    hephaestusUrl, method, path, bearerToken, jsonBody, byteBody: null, answerAs: 'text', timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  };
}

async function kept(situation: PipelineRecordSituation, request: HephaestusRequest): Promise<HephaestusAnswer> {
  const answer = await realHephaestusFetch().request(request);
  keptAnswers.push({ callShape: situationCallShapeOf(situation, requestCallShapeOf(request)), answer });
  return answer;
}

async function keptDocuments(situation: PipelineRecordSituation): Promise<HephaestusAnswer> {
  return kept(situation, requestOf('GET', forgeEndpointPathOf('boardDocuments', SUPPORTED_FORGE_VERSION)));
}

async function keptCommand(situation: PipelineRecordSituation, command: Record<string, unknown>): Promise<HephaestusAnswer> {
  return kept(situation, requestOf('POST', forgeEndpointPathOf('commands', SUPPORTED_FORGE_VERSION), JSON.stringify(command)));
}

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function bodyOf(answer: HephaestusAnswer): Record<string, unknown> {
  if (answer.verdict !== 'answered') throw new Error(`The forge answered ${JSON.stringify(answer)}`);
  return JSON.parse(answer.bodyText) as Record<string, unknown>;
}

function draftRevisionOf(answer: HephaestusAnswer): number {
  return Number(recordOf(recordOf(bodyOf(answer)['result'])['draft'])['revision']);
}

async function git(gitArguments: readonly string[]): Promise<string> {
  const answer = await scratchForge.processRun.run({
    program: 'git', programArguments: gitArguments, workingDirectory: repository, timeoutMilliseconds: GENEROUS_BOUND_MILLISECONDS,
  });
  if (answer.verdict !== 'finished' || answer.exitCode !== 0) throw new Error(`git ${gitArguments.join(' ')} answered ${JSON.stringify(answer)}`);
  return answer.standardOutput.trim();
}

/** The reviewer's copy committed on the main line by hand, which no version of the pipeline made. */
async function commitTheReviewersCopyByHand(): Promise<void> {
  mkdirSync(join(repository, 'forge', 'agents'), { recursive: true });
  writeFileSync(join(repository, 'forge', 'agents', 'reviewer.md'), REVIEWER_COPY);
  await git(['add', 'forge/agents/reviewer.md']);
  await git(['-c', 'user.name=Alex Example', '-c', 'user.email=alex@example.com', 'commit', '--quiet', '-m', 'Copy the reviewer\'s instructions']);
  handCommit = await git(['rev-parse', 'HEAD']);
  scratchForge.exampleValueFor({ drawn: handCommit, example: EXAMPLE_HAND_COMMIT });
}

function followTheLiveHephaestus(trackerId: string): void {
  const hephaestus = scratchForge.registryEntryOf(trackerId)?.['hephaestus'] as { url: string; processId: number; tokenPath: string } | undefined;
  if (hephaestus === undefined) throw new Error('the registry names no live Hephaestus');
  hephaestusUrl = hephaestus.url;
  bearerToken = readFileSync(hephaestus.tokenPath, 'utf8').trim();
  scratchForge.exampleValueFor({ drawn: new URL(hephaestus.url).host, example: GALLERY.hephaestusAddress });
  scratchForge.exampleValueFor({ drawn: `"processId":${hephaestus.processId}`, example: `"processId":${GALLERY.processId}` });
  scratchForge.exampleValueFor({ drawn: bearerToken, example: 'example-token' });
}

beforeAll(async () => {
  scratchForge = createScratchForge(RECORDING_NAME);
  repository = await scratchForge.createRepository('example-gallery');
  scratchForge.exampleValueFor({ drawn: repository, example: GALLERY.root });
  const initialised = await scratchForge.runForDocument(repository, ['init', '--project', 'Example Gallery', '--no-hooks', '--json']);
  const trackerId = String(initialised['trackerId']);
  scratchForge.exampleValueFor({ drawn: trackerId, example: GALLERY.trackerId });
  await scratchForge.runForDocument(repository, ['gate', 'none', '--json']);
  await commitTheReviewersCopyByHand();
  // A new board starts paused and launches nothing.
  await scratchForge.runForDocument(repository, ['start', '--json']);
  followTheLiveHephaestus(trackerId);
  const { installVersion, codeVersion } = await scratchForge.runForDocument(repository, ['version', '--json']);
  recordSystemVersion(RECORDING_NAME, `install version ${String(installVersion)}, code ${String(codeVersion)}`);
}, SETUP_TIMEOUT_MILLISECONDS);

afterAll(async () => {
  const recorded = keptAnswers.splice(0).map(({ callShape: drawnCallShape, answer }) => {
    const callShape = scratchForge.exampleTextOf(drawnCallShape);
    const recordedAnswer = recordedFormOf(answer);
    if (recordedAnswer.verdict !== 'answered') return { callShape, answer: recordedAnswer };
    return { callShape, answer: { ...recordedAnswer, bodyText: scratchForge.exampleTextOf(recordedAnswer.bodyText) } };
  });
  const scratchPathsLeft = recorded.filter(({ answer }) => JSON.stringify(answer).includes(scratchRoot()));
  for (const { callShape, answer } of scratchPathsLeft.length === 0 ? recorded : []) recordAnswer(RECORDING_NAME, callShape, answer);
  await scratchForge.remove();
  if (scratchPathsLeft.length > 0) throw new Error(`A scratch path is left in ${scratchPathsLeft.map(({ callShape }) => callShape).join(', ')}: nothing is recorded.`);
}, SETUP_TIMEOUT_MILLISECONDS);

describe('Example Gallery\'s board documents, read as the relay reads them', () => {
  test('serve the reviewer\'s copy committed by hand, applied by that commit, and forge\'s default for the others', async () => {
    const documents = bodyOf(await keptDocuments('board-documents-read'));
    expect(documents).toMatchObject({
      readingVerdict: 'readable',
      documents:      {
        constitution:     { path: 'forge/constitution.md', inDraft: null },
        stepInstructions: [
          { agentStep: 'spec', copy: { onMainLine: null }, origin: { from: 'none' } },
          { agentStep: 'ticket' },
          { agentStep: 'plan' },
          { agentStep: 'builder', copy: { onMainLine: null } },
          { agentStep: 'reviewer', copy: { path: 'forge/agents/reviewer.md', onMainLine: { text: { markdown: REVIEWER_COPY }, applier: { by: 'commit' } } } },
          { agentStep: 're-review' },
        ],
        hookInstructions: [],
        draft:            null,
      },
    });
    const applied = recordOf(recordOf(documents['documents'])['applied']);
    expect(applied['instructions']).toContainEqual(expect.objectContaining({
      agent: { kind: 'step', stepKey: 'reviewer' }, source: 'board-copy', path: 'forge/agents/reviewer.md', deliveredNames: ['review-notes.md'],
    }));
  });

  test('list the copy\'s one version, serve its text there, and answer 404 for a commit of no version and a document no path names', async () => {
    const versionsPath = forgeEndpointPathOf('boardDocumentVersions', SUPPORTED_FORGE_VERSION, { boardDocument: 'reviewer' });
    const versions = bodyOf(await kept('board-document-versions-read', requestOf('GET', versionsPath)));
    const handVersion = { commit: handCommit, applier: { by: 'commit', commit: handCommit } };
    expect(versions).toMatchObject({ readingVerdict: 'readable', path: 'forge/agents/reviewer.md', versions: [handVersion] });
    const versionPath = forgeEndpointPathOf('boardDocumentVersion', SUPPORTED_FORGE_VERSION, { boardDocument: 'reviewer', commit: handCommit });
    const version = bodyOf(await kept('board-document-version-read', requestOf('GET', versionPath)));
    expect(version).toMatchObject({ readingVerdict: 'readable', commit: handCommit, text: { markdown: REVIEWER_COPY } });
    const noVersionPath = forgeEndpointPathOf('boardDocumentVersion', SUPPORTED_FORGE_VERSION, { boardDocument: 'reviewer', commit: COMMIT_OF_NO_VERSION });
    expect(await kept('board-document-version-unknown', requestOf('GET', noVersionPath))).toMatchObject({ status: NOT_FOUND_STATUS });
    const unknownPath = forgeEndpointPathOf('boardDocumentVersions', SUPPORTED_FORGE_VERSION, { boardDocument: 'planner' });
    expect(await kept('board-document-unknown', requestOf('GET', unknownPath))).toMatchObject({ status: NOT_FOUND_STATUS });
  });

  test('copy the builder\'s default into the draft, which serves the copy with the default it was made from', async () => {
    const copied = await keptCommand('board-documents-copied', { kind: 'pipeline-edit', revision, edits: [{ kind: 'copy-instructions', agentStep: 'builder' }] });
    const copyOfTheBuilder = { document: { kind: 'instructions-copy', agentStep: 'builder' }, change: 'copy-from-default' };
    expect(bodyOf(copied)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-edit', draft: { boardDocumentChanges: [copyOfTheBuilder] } } });
    revision = draftRevisionOf(copied);
    const documents = bodyOf(await keptDocuments('board-documents-copied'));
    const steps = recordOf(documents['documents'])['stepInstructions'];
    const copiedInTheDraft = expect.objectContaining({ inDraft: expect.objectContaining({ change: 'copy-from-default' }) });
    expect(steps).toContainEqual(expect.objectContaining({ agentStep: 'builder', copy: copiedInTheDraft, origin: expect.objectContaining({ from: 'draft' }) }));
  });

  test('refuse a second copy of the builder and a return of the reviewer\'s copy no draft holds as forge\'s default', async () => {
    const copiedAgain = await keptCommand('board-documents-copy-refused', { kind: 'pipeline-edit', revision, edits: [{ kind: 'copy-instructions', agentStep: 'builder' }] });
    expect(copiedAgain).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(copiedAgain)).toMatchObject({ refusal: 'instructions-already-copied', fields: { agentStep: 'builder' } });
    const returnOfTheSpec = { kind: 'return-instructions-to-default', agentStep: 'spec' };
    const returned = await keptCommand('board-documents-return-refused', { kind: 'pipeline-edit', revision, edits: [returnOfTheSpec] });
    expect(returned).toMatchObject({ status: CONFLICT_STATUS });
    expect(bodyOf(returned)).toMatchObject({ refusal: 'instructions-of-forge-default', fields: { agentStep: 'spec' } });
  });

  test('write the builder\'s copy in the draft', async () => {
    const write = { kind: 'write-board-document', document: { kind: 'instructions-copy', agentStep: 'builder' }, markdown: BUILDER_COPY };
    const written = await keptCommand('board-documents-written', { kind: 'pipeline-edit', revision, edits: [write] });
    expect(bodyOf(written)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-edit' } });
    revision = draftRevisionOf(written);
  });

  test('keep "Add a hook" left for another under the hook id forge reserves, and drop it', async () => {
    const addAHook = { kind: 'add-a-hook', hookPoint: 'after-the-build' };
    const unsavedEdit = { kind: 'add-hook', hookPoint: 'after-the-build' };
    const left = await keptCommand('pipeline-dialog-left', { kind: 'pipeline-dialog-leave', move: { kind: 'leave', dialog: addAHook, unsavedEdit } });
    const reserved = { ...addAHook, reservedHookId: 'hook-1' };
    expect(bodyOf(left)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-dialog-leave', draft: { leftDialogs: [{ dialog: reserved, unsavedEdit }] } } });
    const dropped = await keptCommand('pipeline-dialog-dropped', { kind: 'pipeline-dialog-drop', move: { kind: 'drop', dialog: reserved } });
    expect(bodyOf(dropped)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-dialog-drop', draft: { leftDialogs: [] } } });
  });

  test('answer Update with the draft that waits for the board documents\' commit', async () => {
    const updated = await keptCommand('board-documents-update-waiting', { kind: 'pipeline-update' });
    expect(bodyOf(updated)).toMatchObject({ outcome: 'done', result: { kind: 'pipeline-update', draft: { updateRequest: { through: 'api' } } } });
  });
});
