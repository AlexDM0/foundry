/**
 * The page's account of an artifact frame. What matters: the artifact goes out once, only after the frame's own page has loaded and said it
 * is ready; the frame is shown only once the artifact's own load is witnessed with this frame's token; and every navigation away is caught,
 * after that load by a further load, and before it by a second load that no witness follows within the grace time.
 */
import { describe, expect, test } from 'bun:test';

import { PAGE_CONTRACT_VERSIONS }                                                           from '../../../../src/shared/constants/PageContractVersions.ts';
import { ARTIFACT_FRAME_PROTOCOL }                                                          from '../../../shared/@types/ArtifactFrameMessages.ts';
import { ArtifactFrameLoadModel, type ArtifactFrameLoadEvent, type ArtifactFrameLoadState } from './ArtifactFrameLoadModel.ts';

const LOAD_TOKEN = 'example-load-token';

interface Trace {
  readonly state:                ArtifactFrameLoadState;
  readonly sends:                number;
  readonly witnessGracesStarted: number;
}

function traceOf(events: readonly ArtifactFrameLoadEvent['kind'][]): Trace {
  let state = ArtifactFrameLoadModel.initialState;
  let sends = 0;
  let witnessGracesStarted = 0;
  for (const kind of events) {
    const step = ArtifactFrameLoadModel.stepOf(state, { kind });
    ({ state } = step);
    if (step.sendsArtifact) sends += 1;
    if (step.startsWitnessGrace) witnessGracesStarted += 1;
  }
  return { state, sends, witnessGracesStarted };
}

describe('sending the artifact', () => {
  test('sends it once, after both the frame\'s own load and its ready, in either order', () => {
    expect([traceOf(['frame-loaded']).sends, traceOf(['frame-ready']).sends]).toEqual([0, 0]);
    expect([traceOf(['frame-loaded', 'frame-ready']).sends, traceOf(['frame-ready', 'frame-loaded']).sends]).toEqual([1, 1]);
    expect(traceOf(['frame-loaded', 'frame-ready', 'frame-ready', 'frame-loaded']).sends).toBe(1);
  });
});

describe('showing the frame', () => {
  test('keeps it loading until the artifact\'s own load is witnessed, then shows it, whichever of the load and the witness comes first', () => {
    expect(traceOf(['frame-loaded', 'frame-ready', 'frame-loaded']).state.showing).toBe('loading');
    expect(traceOf(['frame-loaded', 'frame-ready', 'frame-loaded', 'artifact-loaded']).state.showing).toBe('shown');
    expect(traceOf(['frame-loaded', 'frame-ready', 'artifact-loaded', 'frame-loaded']).state.showing).toBe('shown');
  });

  test('takes no witness before the artifact was sent', () => {
    expect(traceOf(['artifact-loaded', 'frame-loaded', 'frame-ready', 'frame-loaded']).state.showing).toBe('loading');
  });
});

describe('catching a navigation away', () => {
  test('a load after the artifact\'s own is a navigation, and the frame has left', () => {
    expect(traceOf(['frame-loaded', 'frame-ready', 'frame-loaded', 'artifact-loaded', 'frame-loaded']).state.showing).toBe('left');
  });

  test('a second load starts the witness grace, and its end with no witness is a navigation made before the artifact loaded', () => {
    const cutShort = traceOf(['frame-loaded', 'frame-ready', 'frame-loaded', 'witness-grace-ended']);
    expect([cutShort.witnessGracesStarted, cutShort.state.showing]).toEqual([1, 'left']);
    expect(traceOf(['frame-loaded', 'frame-ready', 'frame-loaded', 'artifact-loaded', 'witness-grace-ended']).state.showing).toBe('shown');
  });

  test('starts no grace when the witness came before the artifact\'s load, and a frame that has left stays left', () => {
    expect(traceOf(['frame-loaded', 'frame-ready', 'artifact-loaded', 'frame-loaded']).witnessGracesStarted).toBe(0);
    expect(traceOf(['frame-loaded', 'frame-ready', 'frame-loaded', 'witness-grace-ended', 'artifact-loaded']).state.showing).toBe('left');
  });
});

describe('answerEventOf', () => {
  const frameWindow = { name: 'the frame' };
  const head = { protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame };

  test('reads the frame\'s ready, and its witness only with this frame\'s token', () => {
    expect([
      ArtifactFrameLoadModel.answerEventOf({ source: frameWindow as never, data: { ...head, kind: 'ready' } }, frameWindow, LOAD_TOKEN),
      ArtifactFrameLoadModel.answerEventOf({ source: frameWindow as never, data: { ...head, kind: 'loaded', loadToken: LOAD_TOKEN } }, frameWindow, LOAD_TOKEN),
      ArtifactFrameLoadModel.answerEventOf({ source: frameWindow as never, data: { ...head, kind: 'loaded', loadToken: 'guessed' } }, frameWindow, LOAD_TOKEN),
      ArtifactFrameLoadModel.answerEventOf({ source: frameWindow as never, data: { ...head, kind: 'loaded' } }, frameWindow, LOAD_TOKEN),
    ]).toEqual([{ kind: 'frame-ready' }, { kind: 'artifact-loaded' }, null, null]);
  });

  test('drops a message from another window, of another version or protocol, or with no frame', () => {
    const loaded = { ...head, kind: 'loaded', loadToken: LOAD_TOKEN };
    expect([
      ArtifactFrameLoadModel.answerEventOf({ source: {} as never, data: loaded }, frameWindow, LOAD_TOKEN),
      ArtifactFrameLoadModel.answerEventOf({ source: frameWindow as never, data: { ...loaded, protocolVersion: 1 } }, frameWindow, LOAD_TOKEN),
      ArtifactFrameLoadModel.answerEventOf({ source: frameWindow as never, data: { ...loaded, protocol: 'gaia-diagram-frame' } }, frameWindow, LOAD_TOKEN),
      ArtifactFrameLoadModel.answerEventOf({ source: null, data: loaded }, null, LOAD_TOKEN),
    ]).toEqual([null, null, null, null]);
  });
});
