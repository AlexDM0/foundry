/**
 * The ticket artifacts' read client. What matters: it reads each of the relay's three routes at its version with the session cookie and no
 * `Authorization` header; a document of this page's version is read and another version is `unreadable`; a file's bytes are read as they
 * came; a refusal reads as its sentence; a 401 is `no-session` and nothing answering `unreachable`; and the folder opening is a POST that
 * names no path, opened only when Gaia answers with no content.
 */
import { describe, expect, test } from 'bun:test';

import { GAIA_ENDPOINT_VERSIONS }       from '../../../src/shared/constants/GaiaSystemVersions.ts';
import { fakeRelayRequests, headersOf } from '../testing/FakeRelay.ts';
import { exampleTicketPipeline }        from '../testing/TicketPipelineFixture.ts';
import { TicketArtifactsClient }        from './TicketArtifactsClient.ts';

const ARTIFACTS = {
  ticketArtifactsVersion: 1,
  ticketId:               '004',
  storageAdapterId:       'files',
  folder:                 null,
  currentStep:            'builder',
  pipeline:               exampleTicketPipeline(),
  listing:                { verdict: 'listed', artifacts: [] },
} as const;
const STORAGES = { ticketArtifactsVersion: 1, storages: [], boardChoice: null } as const;
const FILE_BYTES = Uint8Array.from([0x3c, 0x68, 0x31, 0x3e, 0x00, 0xff]);

describe('the ticket artifacts\' read client', () => {
  test('reads each route with the session cookie and no Authorization header, the documents of this version and the file\'s bytes as they came', async () => {
    const relay = fakeRelayRequests();
    const client = TicketArtifactsClient.create('example-tracker', relay.sendRequest);
    relay.answerWith(Response.json(ARTIFACTS));
    relay.answerWith(new Response(FILE_BYTES, { headers: { 'content-type': 'application/octet-stream' } }));
    relay.answerWith(Response.json(STORAGES));
    expect([await client.readArtifacts('004'), await client.readFile('004', 'notes-a.html', 'c'.repeat(64)), await client.readStorages()]).toEqual([
      { verdict: 'read', reading: ARTIFACTS },
      { verdict: 'read', reading: FILE_BYTES },
      { verdict: 'read', reading: STORAGES },
    ]);
    expect(relay.sent.map((request) => request.path)).toEqual([
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgeTicketArtifacts}/forges/example-tracker/tickets/004/artifacts`,
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgeTicketArtifactFile}/forges/example-tracker/tickets/004/artifacts/notes-a.html?version=${'c'.repeat(64)}`,
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgeArtifactStorages}/forges/example-tracker/artifact-storages`,
    ]);
    const [request] = relay.sent;
    expect([request?.requestOptions.method, request?.requestOptions.credentials, headersOf(request).has('authorization')]).toEqual(['GET', 'same-origin', false]);
  });

  test('reads a ticket\'s code change at its route, and one of another version as unreadable', async () => {
    const relay = fakeRelayRequests();
    const client = TicketArtifactsClient.create('example-tracker', relay.sendRequest);
    const codeChange = {
      ticketCodeChangeVersion: 1, ticketId: '004', branch: 'ticket-004', target: 'main', reading: { verdict: 'no-branch' }
    } as const;
    relay.answerWith(Response.json(codeChange));
    relay.answerWith(Response.json({ ...codeChange, ticketCodeChangeVersion: 2 }));
    expect([await client.readCodeChange('004'), await client.readCodeChange('004')]).toEqual([{ verdict: 'read', reading: codeChange }, { verdict: 'unreadable' }]);
    expect(relay.sent[0]?.path).toBe(`/api/v${GAIA_ENDPOINT_VERSIONS.forgeTicketCodeChange}/forges/example-tracker/tickets/004/code-change`);
  });

  test('a document of another version is unreadable', async () => {
    const relay = fakeRelayRequests();
    const client = TicketArtifactsClient.create('example-tracker', relay.sendRequest);
    relay.answerWith(Response.json({ ...ARTIFACTS, ticketArtifactsVersion: 2 }));
    expect(await client.readArtifacts('004')).toEqual({ verdict: 'unreadable' });
  });

  test('a forge\'s refusal reads as its own sentence, Gaia\'s as Gaia\'s, a 401 as no-session and nothing answering as unreachable', async () => {
    const relay = fakeRelayRequests();
    const client = TicketArtifactsClient.create('example-tracker', relay.sendRequest);
    relay.answerWith(Response.json({
      refusedBy: 'forge', code: 'no-readable-ticket', fields: { reference: '42' }, text: 'There is no readable ticket 42.'
    }, { status: 409 }));
    relay.answerWith(Response.json({ refusedBy: 'gaia', code: 'not-found', text: 'Gaia has nothing at this address.' }, { status: 404 }));
    relay.answerWith(new Response(null, { status: 401 }));
    expect([await client.readArtifacts('42'), await client.readFile('004', 'risks.md', null), await client.readStorages(), await client.readStorages()]).toEqual([
      { verdict: 'refused', refusal: 'There is no readable ticket 42.' },
      { verdict: 'refused', refusal: 'Gaia has nothing at this address.' },
      { verdict: 'no-session' },
      { verdict: 'unreachable' },
    ]);
  });

  test('asks Gaia to open a ticket\'s folder with a POST that names no path, and opened only on an answer with no content', async () => {
    const relay = fakeRelayRequests();
    const client = TicketArtifactsClient.create('example-tracker', relay.sendRequest);
    relay.answerWith(new Response(null, { status: 204 }));
    relay.answerWith(Response.json({ refusedBy: 'gaia', code: 'not-found' }, { status: 404 }));
    relay.answerWith(new Response('Gaia failed to answer this request.\n', { status: 500 }));
    relay.answerWith(new Response(null, { status: 401 }));
    const openings = [await client.openFolder('004'), await client.openFolder('004'), await client.openFolder('004'), await client.openFolder('004')];
    expect(openings).toEqual(['opened', 'not-opened', 'not-opened', 'no-session']);
    expect([relay.sent[0]?.path, relay.sent[0]?.requestOptions.method, relay.sent[0]?.requestOptions.body]).toEqual([
      `/api/v${GAIA_ENDPOINT_VERSIONS.forgeTicketFolderOpening}/forges/example-tracker/tickets/004/folder-opening`, 'POST', undefined,
    ]);
  });
});
