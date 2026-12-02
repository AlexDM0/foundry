/**
 * The relay's endpoints. What matters: each names its forge, decoded once, and its item; an item that would move the forge's path up a
 * folder, or holds what no forge path template takes, names nothing; and an endpoint names nothing under another endpoint's name.
 */
import { describe, expect, test } from 'bun:test';

import { BoardRelayEndpointUtil } from './BoardRelayEndpointUtil.ts';

describe('a relay endpoint', () => {
  test('names its forge, decoded once, and its item', () => {
    expect(BoardRelayEndpointUtil.valuesOf('forgeBoard', 'forges/example%20storefront/board')).toEqual({ trackerId: 'example storefront', itemId: null, fileName: null });
    expect(BoardRelayEndpointUtil.valuesOf('forgeJobStream', 'forges/example-storefront-7c41/jobs/J4/stream'))
      .toEqual({ trackerId: 'example-storefront-7c41', itemId: 'J4', fileName: null });
    expect(BoardRelayEndpointUtil.valuesOf('forgePicture', `forges/example/pictures/${'a'.repeat(64)}`)).toEqual({ trackerId: 'example', itemId: 'a'.repeat(64), fileName: null });
    expect(BoardRelayEndpointUtil.valuesOf('forgeTicketDocuments', 'forges/example/tickets/001/documents')).toEqual({ trackerId: 'example', itemId: '001', fileName: null });
    expect(BoardRelayEndpointUtil.valuesOf('forgeTicketDocuments', 'forges/example/tickets/..%2F001/documents')).toBeNull();
  });

  test('a ticket\'s file names its ticket and its file, and a file that would move the path up a folder names nothing', () => {
    expect(BoardRelayEndpointUtil.valuesOf('forgeTicketArtifactFile', 'forges/example/tickets/001/artifacts/notes-a.md'))
      .toEqual({ trackerId: 'example', itemId: '001', fileName: 'notes-a.md' });
    expect(BoardRelayEndpointUtil.valuesOf('forgeTicketArtifactFile', 'forges/example/tickets/001/artifacts/.notes.md'))
      .toEqual({ trackerId: 'example', itemId: '001', fileName: '.notes.md' });
    expect(BoardRelayEndpointUtil.valuesOf('forgeTicketArtifactFile', 'forges/example/tickets/001/artifacts/..')).toBeNull();
    expect(BoardRelayEndpointUtil.valuesOf('forgeTicketArtifactFile', 'forges/example/tickets/001/artifacts/.')).toBeNull();
    expect(BoardRelayEndpointUtil.valuesOf('forgeTicketArtifactFile', 'forges/example/tickets/001/artifacts/a%2Fb.md')).toBeNull();
    expect(BoardRelayEndpointUtil.matches('forgeTicketArtifacts')('forges/example/tickets/001/artifacts/notes-a.md')).toBe(false);
    expect(BoardRelayEndpointUtil.valuesOf('forgeArtifactStorages', 'forges/example/artifact-storages')).toEqual({ trackerId: 'example', itemId: null, fileName: null });
  });

  test('names nothing for an item that would move the forge\'s path up a folder or that no path template takes', () => {
    for (const itemId of ['..', '.', '%2E%2E', 'J4%2Fstream', 'J%204', '']) {
      expect([itemId, BoardRelayEndpointUtil.valuesOf('forgeJobStream', `forges/example/jobs/${itemId}/stream`)]).toEqual([itemId, null]);
    }
  });

  test('names nothing for an empty forge, one that does not decode, or another endpoint', () => {
    expect(BoardRelayEndpointUtil.valuesOf('forgeBoard', 'forges//board')).toBeNull();
    expect(BoardRelayEndpointUtil.valuesOf('forgeBoard', 'forges/example%E0%A4%A/board')).toBeNull();
    expect(BoardRelayEndpointUtil.valuesOf('forgeBoard', 'forges/example/board/events')).toBeNull();
    expect(BoardRelayEndpointUtil.matches('forgePictureUpload')('forges/example/pictures/abc')).toBe(false);
    expect(BoardRelayEndpointUtil.matches('forgePicture')('forges/example/pictures/abc')).toBe(true);
    expect(BoardRelayEndpointUtil.matches('forgePipelineVersions')('forges/example/pipeline/versions/2')).toBe(false);
    expect(BoardRelayEndpointUtil.valuesOf('forgePipelineVersion', 'forges/example/pipeline/versions/2')).toEqual({ trackerId: 'example', itemId: '2', fileName: null });
  });
});
