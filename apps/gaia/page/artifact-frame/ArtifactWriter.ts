/**
 * How the artifact frame takes the one show request its page sends and becomes that artifact, with a witness of the artifact's own load: a
 * navigation started while the artifact is written cuts that load short, so no other document can answer for it.
 */
import { PAGE_CONTRACT_VERSIONS }                                                       from '../../src/shared/constants/PageContractVersions.ts';
import { ARTIFACT_FRAME_PROTOCOL, type ArtifactFrameAnswer, type ArtifactFrameRequest } from '../shared/@types/ArtifactFrameMessages.ts';

/** A page in another origin than its frame's opaque one can be named by no target origin; what goes out is the page's own token. */
const ANY_TARGET_ORIGIN = '*';

export interface ArtifactWritingWindow {
  readonly parent:   Pick<Window, 'postMessage'>;
  readonly document: Pick<Document, 'open' | 'write' | 'close'>;
  addEventListener(type: 'load', listener: (event: Pick<Event, 'isTrusted'>) => void): void;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A show request of this protocol and version from the frame's own parent; anything else is dropped. */
export function showRequestOf(event: Pick<MessageEvent, 'source' | 'data'>, parentWindow: unknown): ArtifactFrameRequest | null {
  if (event.source !== parentWindow) return null;
  const { data } = event as { readonly data: unknown };
  if (!isRecord(data)) return null;
  if (data['protocol'] !== ARTIFACT_FRAME_PROTOCOL || data['protocolVersion'] !== PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame) return null;
  const { html, loadToken } = data;
  if (data['kind'] !== 'show' || typeof html !== 'string' || typeof loadToken !== 'string') return null;
  return {
    protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame, kind: 'show', html, loadToken
  };
}

/**
 * Opening the document erases every listener, so the witness is added after it and before the artifact's first script runs: it is the
 * first load listener, and the parent it answers is the one taken before the artifact could replace `window.parent`.
 */
export function writeArtifactWithLoadWitness(frameWindow: ArtifactWritingWindow, request: ArtifactFrameRequest): void {
  const parentWindow = frameWindow.parent;
  const loaded: ArtifactFrameAnswer = {
    protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame, kind: 'loaded', loadToken: request.loadToken,
  };
  frameWindow.document.open();
  frameWindow.addEventListener('load', (event) => {
    if (event.isTrusted) parentWindow.postMessage(loaded, ANY_TARGET_ORIGIN);
  });
  frameWindow.document.write(request.html);
  frameWindow.document.close();
}
