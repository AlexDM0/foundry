/**
 * The artifact frame's one script, served as a classic bundle: it says it is ready, takes the one artifact its page sends, and becomes that
 * document. Opening the document again removes this script's listener, so the artifact's own scripts cannot be sent another.
 */
import { PAGE_CONTRACT_VERSIONS }                            from '../../src/shared/constants/PageContractVersions.ts';
import { ARTIFACT_FRAME_PROTOCOL, type ArtifactFrameAnswer } from '../shared/@types/ArtifactFrameMessages.ts';

/** A page in another origin than its frame's opaque one can be named by no target origin; what goes out says only that the frame is ready. */
const ANY_TARGET_ORIGIN = '*';

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The HTML of a show request of this protocol and version from the frame's own parent; anything else is dropped. */
function htmlOf(event: MessageEvent): string | null {
  if (event.source !== window.parent) return null;
  const { data } = event as { readonly data: unknown };
  if (!isRecord(data)) return null;
  if (data['protocol'] !== ARTIFACT_FRAME_PROTOCOL || data['protocolVersion'] !== PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame) return null;
  const { html } = data;
  return data['kind'] === 'show' && typeof html === 'string' ? html : null;
}

function showArtifact(event: MessageEvent): void {
  const html = htmlOf(event);
  if (html === null) return;
  window.removeEventListener('message', showArtifact);
  document.open();
  document.write(html);
  document.close();
}

window.addEventListener('message', showArtifact);
const ready: ArtifactFrameAnswer = { protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame, kind: 'ready' };
window.parent.postMessage(ready, ANY_TARGET_ORIGIN);
