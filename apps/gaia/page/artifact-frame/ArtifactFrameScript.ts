/**
 * The artifact frame's one script, served as a classic bundle: it says it is ready, takes the one artifact its page sends, and becomes that
 * document, which tells the page with its token once the artifact itself has loaded. Opening the document again removes this script's
 * message listener, so the artifact's own scripts cannot be sent another.
 */
import { PAGE_CONTRACT_VERSIONS }                            from '../../src/shared/constants/PageContractVersions.ts';
import { ARTIFACT_FRAME_PROTOCOL, type ArtifactFrameAnswer } from '../shared/@types/ArtifactFrameMessages.ts';
import { showRequestOf, writeArtifactWithLoadWitness }       from './ArtifactWriter.ts';

/** A page in another origin than its frame's opaque one can be named by no target origin; what goes out says only that the frame is ready. */
const ANY_TARGET_ORIGIN = '*';

function showArtifact(event: MessageEvent): void {
  const request = showRequestOf(event, window.parent);
  if (request === null) return;
  window.removeEventListener('message', showArtifact);
  // Written in a later task: while the show message is dispatched, the artifact's scripts could read its token from `window.event`.
  window.setTimeout(() => writeArtifactWithLoadWitness(window, request));
}

window.addEventListener('message', showArtifact);
const ready: ArtifactFrameAnswer = { protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame, kind: 'ready' };
window.parent.postMessage(ready, ANY_TARGET_ORIGIN);
