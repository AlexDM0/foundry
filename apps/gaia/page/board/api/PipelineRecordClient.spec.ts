/**
 * The pipeline record's read client. What matters: it reads each of the relay's three routes at its version with the session cookie and no
 * `Authorization` header; an answer of this page's version is read and another version, or one without its part, is `unreadable`; a
 * forge's refusal reads as its own sentence and Gaia's as Gaia's; a 401 is `no-session` and nothing answering `unreachable`.
 */
import { describe, expect, test } from 'bun:test';

import { GAIA_ENDPOINT_VERSIONS }       from '../../../src/shared/constants/GaiaSystemVersions.ts';
import { fakeRelayRequests, headersOf } from '../testing/FakeRelay.ts';
import { PipelineRecordClient }         from './PipelineRecordClient.ts';

const VERSIONS = { readingVerdict: 'readable', versions: [], appliedVersionNumber: 1 } as const;

describe('the pipeline record\'s read client', () => {
  test('reads each route with the session cookie and no Authorization header, and answers of this version are read', async () => {
    const relay = fakeRelayRequests();
    const client = PipelineRecordClient.create('example-tracker', relay.sendRequest);
    relay.answerWith(Response.json({ pipelineRecordVersion: 1, versions: VERSIONS }));
    relay.answerWith(Response.json({ pipelineRecordVersion: 1, version: { readingVerdict: 'older' } }));
    relay.answerWith(Response.json({ pipelineRecordVersion: 1, draft: { readingVerdict: 'absent' } }));
    expect([await client.readVersions(), await client.readVersion(2), await client.readDraft()]).toEqual([
      { verdict: 'read', reading: VERSIONS },
      { verdict: 'read', reading: { readingVerdict: 'older' } },
      { verdict: 'read', reading: { readingVerdict: 'absent' } },
    ]);
    expect(relay.sent.map((request) => request.path)).toEqual([
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgePipelineVersions}/forges/example-tracker/pipeline/versions`,
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgePipelineVersion}/forges/example-tracker/pipeline/versions/2`,
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgePipelineDraft}/forges/example-tracker/pipeline/draft`,
    ]);
    const [request] = relay.sent;
    expect([request?.requestOptions.method, request?.requestOptions.credentials, headersOf(request).has('authorization')]).toEqual(['GET', 'same-origin', false]);
  });

  test('an answer of another version, or without its part, is unreadable', async () => {
    const relay = fakeRelayRequests();
    const client = PipelineRecordClient.create('example-tracker', relay.sendRequest);
    relay.answerWith(Response.json({ pipelineRecordVersion: 2, versions: VERSIONS }));
    relay.answerWith(Response.json({ pipelineRecordVersion: 1, versions: VERSIONS }));
    expect([await client.readVersions(), await client.readDraft()]).toEqual([{ verdict: 'unreadable' }, { verdict: 'unreadable' }]);
  });

  test('a forge\'s refusal reads as its own sentence, Gaia\'s as Gaia\'s, a 401 as no-session and nothing answering as unreachable', async () => {
    const relay = fakeRelayRequests();
    const client = PipelineRecordClient.create('example-tracker', relay.sendRequest);
    const forgeRefusal = {
      refusedBy: 'forge', code: 'unknown-pipeline-version', fields: { versionNumber: 9 }, text: 'The board holds no pipeline version 9.'
    };
    relay.answerWith(Response.json(forgeRefusal, { status: 409 }));
    relay.answerWith(Response.json({ refusedBy: 'gaia', code: 'forge-unreachable', text: 'This forge does not answer.' }, { status: 502 }));
    relay.answerWith(new Response(null, { status: 401 }));
    expect([await client.readVersion(9), await client.readDraft(), await client.readDraft(), await client.readDraft()]).toEqual([
      { verdict: 'refused', refusal: 'The board holds no pipeline version 9.' },
      { verdict: 'refused', refusal: 'This forge does not answer.' },
      { verdict: 'no-session' },
      { verdict: 'unreachable' },
    ]);
  });
});
