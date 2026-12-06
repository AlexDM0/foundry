/**
 * The board artifacts' read client. What matters: it reads each of the relay's three routes at its version, naming a board artifact by the
 * segment the forge's path takes; an answer of this page's version is read and another is `unreadable`; a refusal reads as its sentence.
 */
import { describe, expect, test } from 'bun:test';

import { GAIA_ENDPOINT_VERSIONS } from '../../../src/shared/constants/GaiaSystemVersions.ts';
import { fakeRelayRequests }      from '../testing/FakeRelay.ts';
import { BoardArtifactsClient }   from './BoardArtifactsClient.ts';

const COMMIT = 'c0de'.repeat(10);
const UNREADABLE_MAIN_LINE = { readingVerdict: 'main-line-unreadable', path: 'forge/constitution.md' } as const;

describe('the board artifacts\' read client', () => {
  test('reads the artifacts, an artifact\'s versions and its text at a commit, each at its route\'s version', async () => {
    const relay = fakeRelayRequests();
    const client = BoardArtifactsClient.create('example-tracker', relay.sendRequest);
    relay.answerWith(Response.json({ boardArtifactsVersion: 2, artifacts: UNREADABLE_MAIN_LINE }));
    relay.answerWith(Response.json({ boardArtifactsVersion: 2, versions: UNREADABLE_MAIN_LINE }));
    relay.answerWith(Response.json({ boardArtifactsVersion: 2, version: UNREADABLE_MAIN_LINE }));
    const read = { verdict: 'read', reading: UNREADABLE_MAIN_LINE } as const;
    expect([
      await client.readArtifacts(),
      await client.readVersions({ kind: 'instructions-copy', agentStep: 're-review' }),
      await client.readVersion({ kind: 'hook-instructions', hookId: 'hook-3' }, COMMIT),
    ]).toEqual([read, read, read]);
    expect(relay.sent.map((request) => request.path)).toEqual([
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgeBoardDocuments}/forges/example-tracker/pipeline/board-documents`,
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgeBoardDocumentVersions}/forges/example-tracker/pipeline/board-documents/re-review/versions`,
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgeBoardDocumentVersion}/forges/example-tracker/pipeline/board-documents/hook-3/versions/${COMMIT}`,
    ]);
  });

  test('an answer of another version is unreadable, and Gaia\'s not found reads as its sentence', async () => {
    const relay = fakeRelayRequests();
    const client = BoardArtifactsClient.create('example-tracker', relay.sendRequest);
    relay.answerWith(Response.json({ boardArtifactsVersion: 3, artifacts: UNREADABLE_MAIN_LINE }));
    relay.answerWith(Response.json({ refusedBy: 'gaia', code: 'not-found', text: 'Gaia serves nothing at this address.' }, { status: 404 }));
    expect([await client.readArtifacts(), await client.readVersion({ kind: 'constitution' }, COMMIT)]).toEqual([
      { verdict: 'unreadable' },
      { verdict: 'refused', refusal: 'Gaia serves nothing at this address.' },
    ]);
  });
});
