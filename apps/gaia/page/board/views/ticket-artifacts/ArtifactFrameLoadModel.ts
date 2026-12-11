/**
 * The page's account of one artifact frame, pure: when to send the artifact, and whether the frame shows it, still loads it or has left it.
 * The frame loads its own page, then the written artifact. Only the artifact's own load, witnessed with the page's token, shows the frame;
 * a load after it, or a second load that no witness follows, is a navigation away.
 */
import { PAGE_CONTRACT_VERSIONS }                             from '../../../../src/shared/constants/PageContractVersions.ts';
import { ARTIFACT_FRAME_PROTOCOL, type ArtifactFrameRequest } from '../../../shared/@types/ArtifactFrameMessages.ts';

export type ArtifactFrameShowing = 'loading' | 'shown' | 'left';

export interface ArtifactFrameLoadState {
  readonly frameLoads:        number;
  readonly frameIsReady:      boolean;
  readonly artifactIsSent:    boolean;
  readonly artifactHasLoaded: boolean;
  readonly showing:           ArtifactFrameShowing;
}

export type ArtifactFrameLoadEvent =
  | { readonly kind: 'frame-loaded' }
  | { readonly kind: 'frame-ready' }
  | { readonly kind: 'artifact-loaded' }
  | { readonly kind: 'witness-grace-ended' };

export interface ArtifactFrameLoadStep {
  readonly state:              ArtifactFrameLoadState;
  readonly sendsArtifact:      boolean;
  /** The witness trails the artifact's load by a message; the page waits a grace time for it before it calls the load a navigation. */
  readonly startsWitnessGrace: boolean;
}

/** The frame's own page, then the artifact's document, written only once the frame's own page has loaded. */
const LOADS_OF_A_SHOWN_ARTIFACT = 2;

const LOADS_OF_THE_FRAME_PAGE = 1;

const INITIAL_STATE: ArtifactFrameLoadState = {
  frameLoads: 0, frameIsReady: false, artifactIsSent: false, artifactHasLoaded: false, showing: 'loading',
};

function takenEventOf(state: ArtifactFrameLoadState, event: ArtifactFrameLoadEvent): ArtifactFrameLoadState {
  switch (event.kind) {
    case 'frame-loaded': {
      const frameLoads = state.frameLoads + 1;
      return { ...state, frameLoads, showing: frameLoads > LOADS_OF_A_SHOWN_ARTIFACT ? 'left' : state.showing };
    }
    case 'frame-ready':
      return { ...state, frameIsReady: true };
    case 'artifact-loaded':
      if (!state.artifactIsSent) return state;
      return { ...state, artifactHasLoaded: true, showing: state.showing === 'left' ? 'left' : 'shown' };
    case 'witness-grace-ended':
      return state.artifactHasLoaded ? state : { ...state, showing: 'left' };
  }
}

function stepOf(state: ArtifactFrameLoadState, event: ArtifactFrameLoadEvent): ArtifactFrameLoadStep {
  const taken = takenEventOf(state, event);
  const sendsArtifact = !taken.artifactIsSent && taken.frameIsReady && taken.frameLoads >= LOADS_OF_THE_FRAME_PAGE && taken.showing !== 'left';
  const startsWitnessGrace = event.kind === 'frame-loaded' && taken.frameLoads === LOADS_OF_A_SHOWN_ARTIFACT && !taken.artifactHasLoaded;
  return { state: sendsArtifact ? { ...taken, artifactIsSent: true } : taken, sendsArtifact, startsWitnessGrace };
}

/** A message from the frame's own window, of this protocol and version: it is ready, or the artifact has loaded with this frame's token. */
function answerEventOf(event: Pick<MessageEvent, 'source' | 'data'>, frameWindow: unknown, loadToken: string): ArtifactFrameLoadEvent | null {
  if (frameWindow === null || event.source !== frameWindow) return null;
  const { data } = event as { readonly data: unknown };
  if (typeof data !== 'object' || data === null) return null;
  const message = data as Readonly<Record<string, unknown>>;
  if (message['protocol'] !== ARTIFACT_FRAME_PROTOCOL || message['protocolVersion'] !== PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame) return null;
  if (message['kind'] === 'ready') return { kind: 'frame-ready' };
  return message['kind'] === 'loaded' && message['loadToken'] === loadToken ? { kind: 'artifact-loaded' } : null;
}

function showRequestOf(html: string, loadToken: string): ArtifactFrameRequest {
  return {
    protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame, kind: 'show', html, loadToken
  };
}

export const ArtifactFrameLoadModel = Object.freeze({
  initialState: INITIAL_STATE, stepOf, answerEventOf, showRequestOf
});
