/**
 * An HTML artifact runs only in the artifact frame, `/artifact-frame/` sandboxed with scripts alone: an opaque origin that reaches nothing of
 * Gaia, held by its `csp` attribute to the frame's policy on any document it navigates to. Once the frame's own page has loaded and says it
 * is ready, the page sends it the artifact once; a load after the artifact's is a navigation away, so the page takes the frame down.
 */
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

import { PAGE_CONTRACT_VERSIONS }                             from '../../../../src/shared/constants/PageContractVersions.ts';
import { ArtifactFramePolicyUtil }                            from '../../../../src/shared/utils/ArtifactFramePolicyUtil.ts';
import { ARTIFACT_FRAME_PROTOCOL, type ArtifactFrameRequest } from '../../../shared/@types/ArtifactFrameMessages.ts';

export const ARTIFACT_FRAME_SOURCE = '/artifact-frame/';

export const ARTIFACT_FRAME_SANDBOX = 'allow-scripts';

/** Where the frame's page is served; a DOM spec, which serves none, hands `null` for an empty frame. */
export const ArtifactFrameAddressContext = createContext<string | null>(ARTIFACT_FRAME_SOURCE);

/** The frame's own page, then the artifact's document, written only once the frame's own page has loaded. */
const LOADS_OF_A_SHOWN_ARTIFACT = 2;

const LOADS_OF_THE_FRAME_PAGE = 1;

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

  const sendArtifactWhenLoaded = useRef<() => void>(() => undefined);

  // Before the frame's page can load and say it is ready, so its first message is never missed. Written before the frame's own page has
  // loaded, the artifact would cut that load short, and its own navigation would then count as the artifact's load.
  useLayoutEffect(() => {
    let isReady = false;
    let isSent = false;
    const sendArtifact = (): void => {
      if (isSent || !isReady || loadCount.current < LOADS_OF_THE_FRAME_PAGE) return;
      isSent = true;
      frame.current?.contentWindow?.postMessage(showRequestOf(html), ANY_TARGET_ORIGIN);
    };
    const takeReady = (event: MessageEvent): void => {
      if (!isReadyMessage(event, frame.current?.contentWindow ?? null)) return;
      window.removeEventListener('message', takeReady);
      isReady = true;
      sendArtifact();
    };
    sendArtifactWhenLoaded.current = sendArtifact;
    window.addEventListener('message', takeReady);
    return () => window.removeEventListener('message', takeReady);
  }, [html]);

  if (hasLeft) return <p className="board-artifact-frame-left" role="status">{LEFT_FRAME_NOTE}</p>;
  return (
    <iframe
      ref={frame}
      className="board-artifact-frame"
      title={title}
      sandbox={ARTIFACT_FRAME_SANDBOX}
      {...{ csp: ArtifactFramePolicyUtil.embeddedPolicyFor(window.location.origin) }}
      {...(address === null ? { srcDoc: '' } : { src: address })}
      onLoad={() => {
        loadCount.current += 1;
        if (loadCount.current > LOADS_OF_A_SHOWN_ARTIFACT) setHasLeft(true);
        else sendArtifactWhenLoaded.current();
      }}
    />
  );
}
