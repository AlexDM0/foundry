/**
 * An HTML artifact runs only in the artifact frame, `/artifact-frame/` sandboxed with scripts alone: an opaque origin that reaches nothing of
 * Gaia, under the frame's own policy. Once the frame says it is ready, the page sends it the artifact once. It loads its own page, then the
 * artifact; a further load is the artifact navigating away, so the page takes the frame down and says so.
 */
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

import { PAGE_CONTRACT_VERSIONS }                             from '../../../../src/shared/constants/PageContractVersions.ts';
import { ARTIFACT_FRAME_PROTOCOL, type ArtifactFrameRequest } from '../../../shared/@types/ArtifactFrameMessages.ts';

export const ARTIFACT_FRAME_SOURCE = '/artifact-frame/';

export const ARTIFACT_FRAME_SANDBOX = 'allow-scripts';

/** Where the frame's page is served; a DOM spec, which serves none, hands `null` for an empty frame. */
export const ArtifactFrameAddressContext = createContext<string | null>(ARTIFACT_FRAME_SOURCE);

/** The frame's own page, then the artifact's document once it is written and has loaded. */
const LOADS_OF_A_SHOWN_ARTIFACT = 2;

export const LEFT_FRAME_NOTE = 'This page tried to open another address, so Gaia closed it. Open it again to see it as it was delivered.';

/** A message from the frame's own window saying it is ready, of this protocol and version. */
export function isReadyMessage(event: MessageEvent, frameWindow: Window | null): boolean {
  if (frameWindow === null || event.source !== frameWindow) return false;
  const { data } = event as { readonly data: unknown };
  if (typeof data !== 'object' || data === null) return false;
  const message = data as Readonly<Record<string, unknown>>;
  return message['protocol'] === ARTIFACT_FRAME_PROTOCOL && message['protocolVersion'] === PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame && message['kind'] === 'ready';
}

export function showRequestOf(html: string): ArtifactFrameRequest {
  return {
    protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame, kind: 'show', html
  };
}

/** A frame in an opaque origin can be named by no target origin; what goes in is the artifact it is there to run. */
const ANY_TARGET_ORIGIN = '*';

export interface ArtifactFrameProps {
  readonly title: string;
  readonly html:  string;
}

export function ArtifactFrame({ title, html }: ArtifactFrameProps) {
  const address = useContext(ArtifactFrameAddressContext);
  const frame = useRef<HTMLIFrameElement>(null);
  const loadCount = useRef(0);
  const [hasLeft, setHasLeft] = useState(false);

  // Before the frame's page can load and say it is ready, so its first message is never missed.
  useLayoutEffect(() => {
    let isSent = false;
    const sendWhenReady = (event: MessageEvent): void => {
      const frameWindow = frame.current?.contentWindow ?? null;
      if (isSent || !isReadyMessage(event, frameWindow)) return;
      isSent = true;
      window.removeEventListener('message', sendWhenReady);
      frameWindow?.postMessage(showRequestOf(html), ANY_TARGET_ORIGIN);
    };
    window.addEventListener('message', sendWhenReady);
    return () => window.removeEventListener('message', sendWhenReady);
  }, [html]);

  if (hasLeft) return <p className="board-artifact-frame-left" role="status">{LEFT_FRAME_NOTE}</p>;
  return (
    <iframe
      ref={frame}
      className="board-artifact-frame"
      title={title}
      sandbox={ARTIFACT_FRAME_SANDBOX}
      {...(address === null ? { srcDoc: '' } : { src: address })}
      onLoad={() => {
        loadCount.current += 1;
        if (loadCount.current > LOADS_OF_A_SHOWN_ARTIFACT) setHasLeft(true);
      }}
    />
  );
}
