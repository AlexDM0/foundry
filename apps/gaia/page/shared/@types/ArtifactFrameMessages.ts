/**
 * The messages between the page and an HTML artifact's frame, the sandboxed frame that runs one artifact. Every message both ways carries
 * the protocol's name and version; either side drops a message of another protocol or version, and each takes one only from the other.
 */
import type { PAGE_CONTRACT_VERSIONS } from '../../../src/shared/constants/PageContractVersions.ts';

export const ARTIFACT_FRAME_PROTOCOL = 'gaia-artifact-frame';

export interface ArtifactFrameMessageHead {
  readonly protocol:        typeof ARTIFACT_FRAME_PROTOCOL;
  readonly protocolVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame;
}

/**
 * The artifact's HTML, sent once: the frame becomes that document and listens no more. The load token, drawn fresh for each frame, is known
 * only to the page and the frame's script, so no document the artifact navigates to can say it is the artifact.
 */
export type ArtifactFrameRequest = ArtifactFrameMessageHead & { readonly kind: 'show'; readonly html: string; readonly loadToken: string };

/** The frame's script has loaded and waits for the artifact, or the written artifact's own document has loaded, with the page's token. */
export type ArtifactFrameAnswer =
  | ArtifactFrameMessageHead & { readonly kind: 'ready' }
  | ArtifactFrameMessageHead & { readonly kind: 'loaded'; readonly loadToken: string };
