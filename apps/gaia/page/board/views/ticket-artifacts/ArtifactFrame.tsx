/**
 * An HTML artifact runs only in the artifact frame, `/artifact-frame/` sandboxed with scripts alone: an opaque origin that reaches nothing of
 * Gaia, held by its `csp` attribute to the frame's policy on any document it navigates to. The page sends the artifact once the frame says
 * it is ready, shows the frame only when the artifact's own load answers with its token, and takes it down on a navigation away.
 */
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

import { ArtifactFramePolicyUtil }                                                        from '../../../../src/shared/utils/ArtifactFramePolicyUtil.ts';
import { useBoardClock }                                                                  from '../../shared/BoardClock.ts';
import { ArtifactFrameLoadModel, type ArtifactFrameLoadEvent, type ArtifactFrameShowing } from './ArtifactFrameLoadModel.ts';

export const ARTIFACT_FRAME_SOURCE = '/artifact-frame/';

export const ARTIFACT_FRAME_SANDBOX = 'allow-scripts';

/** How long the page waits, after the artifact's load, for the frame to answer it with the token; the answer trails the load by a message. */
export const ARTIFACT_LOAD_WITNESS_GRACE_MILLISECONDS = 1_000;

/** Where the frame's page is served; a DOM spec, which serves none, hands `null` for an empty frame. */
export const ArtifactFrameAddressContext = createContext<string | null>(ARTIFACT_FRAME_SOURCE);

export const LEFT_FRAME_NOTE = 'This page tried to open another address, so Gaia closed it. Open it again to see it as it was delivered.';

/** A frame in an opaque origin can be named by no target origin; what goes in is the artifact it is there to run. */
const ANY_TARGET_ORIGIN = '*';

const HIDDEN_UNTIL_WITNESSED = { visibility: 'hidden' } as const;

export interface ArtifactFrameProps {
  readonly title: string;
  readonly html:  string;
}

/** A new artifact is a new frame with a new token, so nothing of the frame that ran the last one carries over. */
export function ArtifactFrame({ title, html }: ArtifactFrameProps) {
  return <WitnessedFrame key={html} title={title} html={html} />;
}

function WitnessedFrame({ title, html }: ArtifactFrameProps) {
  const [loadToken] = useState(() => crypto.randomUUID());
  const address = useContext(ArtifactFrameAddressContext);
  const clock = useBoardClock();
  const frame = useRef<HTMLIFrameElement>(null);
  const [showing, setShowing] = useState<ArtifactFrameShowing>('loading');
  const takeFrameEvent = useRef<(event: ArtifactFrameLoadEvent) => void>(() => undefined);

  // Before the frame's page can load and say it is ready, so its first message is never missed.
  useLayoutEffect(() => {
    let state = ArtifactFrameLoadModel.initialState;
    let stopWitnessGrace = (): void => undefined;
    const take = (event: ArtifactFrameLoadEvent): void => {
      const step = ArtifactFrameLoadModel.stepOf(state, event);
      ({ state } = step);
      if (step.sendsArtifact) frame.current?.contentWindow?.postMessage(ArtifactFrameLoadModel.showRequestOf(html, loadToken), ANY_TARGET_ORIGIN);
      if (step.startsWitnessGrace) stopWitnessGrace = clock.after(ARTIFACT_LOAD_WITNESS_GRACE_MILLISECONDS, () => take({ kind: 'witness-grace-ended' }));
      setShowing(state.showing);
    };
    const takeMessage = (message: MessageEvent): void => {
      const event = ArtifactFrameLoadModel.answerEventOf(message, frame.current?.contentWindow ?? null, loadToken);
      if (event !== null) take(event);
    };
    takeFrameEvent.current = take;
    window.addEventListener('message', takeMessage);
    return () => {
      window.removeEventListener('message', takeMessage);
      stopWitnessGrace();
    };
  }, [html, loadToken, clock]);

  if (showing === 'left') return <p className="board-artifact-frame-left" role="status">{LEFT_FRAME_NOTE}</p>;
  return (
    <iframe
      ref={frame}
      className="board-artifact-frame"
      title={title}
      sandbox={ARTIFACT_FRAME_SANDBOX}
      aria-busy={showing === 'loading'}
      {...(showing === 'shown' ? {} : { style: HIDDEN_UNTIL_WITNESSED })}
      {...{ csp: ArtifactFramePolicyUtil.embeddedPolicyFor(window.location.origin) }}
      {...(address === null ? { srcDoc: '' } : { src: address })}
      onLoad={() => takeFrameEvent.current({ kind: 'frame-loaded' })}
    />
  );
}
