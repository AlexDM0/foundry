/**
 * How the artifact frame becomes its artifact. What matters: only a show request of this protocol and version from the parent is taken; the
 * load witness is added after the document is opened, which erases listeners, and before the artifact's first script can run; it answers
 * only a trusted load, with the page's token, to the parent taken before the artifact could replace `window.parent`.
 */
import { describe, expect, test } from 'bun:test';

import { PAGE_CONTRACT_VERSIONS }                                                  from '../../src/shared/constants/PageContractVersions.ts';
import { ARTIFACT_FRAME_PROTOCOL, type ArtifactFrameRequest }                      from '../shared/@types/ArtifactFrameMessages.ts';
import { showRequestOf, writeArtifactWithLoadWitness, type ArtifactWritingWindow } from './ArtifactWriter.ts';

const LOAD_TOKEN = 'example-load-token';

const HEAD = { protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame } as const;

const REQUEST: ArtifactFrameRequest = {
  ...HEAD, kind: 'show', html: '<p>Example artifact</p>', loadToken: LOAD_TOKEN
};

interface RecordingWindow extends ArtifactWritingWindow {
  readonly steps:         string[];
  readonly posted:        unknown[];
  readonly loadListeners: ((event: Pick<Event, 'isTrusted'>) => void)[];
}

/** A frame window whose artifact, as it is written, replaces `window.parent` with one of its own, as a hostile artifact may. */
function recordingWindow(): RecordingWindow {
  const steps: string[] = [];
  const posted: unknown[] = [];
  const loadListeners: ((event: Pick<Event, 'isTrusted'>) => void)[] = [];
  const frameWindow = {
    steps,
    posted,
    loadListeners,
    parent:   { postMessage: (message: unknown) => posted.push(message) } as Pick<Window, 'postMessage'>,
    document: {
      open:  () => steps.push('open'),
      write: (html: string) => {
        steps.push(`write ${html}`);
        frameWindow.parent = { postMessage: () => steps.push('the artifact\'s parent was posted to') } as Pick<Window, 'postMessage'>;
      },
      close: () => steps.push('close'),
    } as unknown as Pick<Document, 'open' | 'write' | 'close'>,
    addEventListener: (type: 'load', listener: (event: Pick<Event, 'isTrusted'>) => void) => {
      steps.push(`listen ${type}`);
      loadListeners.push(listener);
    },
  };
  return frameWindow;
}

describe('showRequestOf', () => {
  const parentWindow = { name: 'the page' };

  test('takes a show request of this protocol and version from the parent, with its HTML and token', () => {
    expect(showRequestOf({ source: parentWindow as never, data: REQUEST }, parentWindow)).toEqual(REQUEST);
  });

  test('drops one from another window, of another version, of another kind or without a token', () => {
    const { loadToken: _loadToken, ...withoutToken } = REQUEST;
    expect([
      showRequestOf({ source: {} as never, data: REQUEST }, parentWindow),
      showRequestOf({ source: parentWindow as never, data: { ...REQUEST, protocolVersion: 1 } }, parentWindow),
      showRequestOf({ source: parentWindow as never, data: { ...REQUEST, kind: 'ready' } }, parentWindow),
      showRequestOf({ source: parentWindow as never, data: withoutToken }, parentWindow),
    ]).toEqual([null, null, null, null]);
  });
});

describe('writeArtifactWithLoadWitness', () => {
  test('adds the load witness after opening the document and before writing the artifact', () => {
    const frameWindow = recordingWindow();
    writeArtifactWithLoadWitness(frameWindow, REQUEST);
    expect(frameWindow.steps).toEqual(['open', 'listen load', 'write <p>Example artifact</p>', 'close']);
  });

  test('answers the artifact\'s trusted load with the page\'s token, to the parent it had before the artifact ran', () => {
    const frameWindow = recordingWindow();
    writeArtifactWithLoadWitness(frameWindow, REQUEST);
    for (const listener of frameWindow.loadListeners) listener({ isTrusted: true });
    expect(frameWindow.posted).toEqual([{ ...HEAD, kind: 'loaded', loadToken: LOAD_TOKEN }]);
    expect(frameWindow.steps).not.toContain('the artifact\'s parent was posted to');
  });

  test('answers no load event the artifact dispatches itself', () => {
    const frameWindow = recordingWindow();
    writeArtifactWithLoadWitness(frameWindow, REQUEST);
    for (const listener of frameWindow.loadListeners) listener({ isTrusted: false });
    expect(frameWindow.posted).toEqual([]);
  });
});
