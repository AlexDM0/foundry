/**
 * The artifact frame's policy, built for Gaia's origin. The server sends it with the frame's files and the page sets it as the frame's
 * `csp` attribute, so the browser also holds it on any document the frame navigates to, and refuses one that does not accept it.
 */
export const ARTIFACT_FRAME_SCRIPT_PATH = '/artifact-frame/ArtifactFrameScript.js';

const ARTIFACT_FRAME_SANDBOX_DIRECTIVE = 'sandbox allow-scripts';

/** Every directive but the sandbox, which the frame's own `sandbox` attribute holds. */
function embeddedPolicyFor(gaiaOrigin: string): string {
  return [
    'default-src \'none\'',
    `script-src ${gaiaOrigin}${ARTIFACT_FRAME_SCRIPT_PATH} https: 'unsafe-inline'`,
    'style-src https: \'unsafe-inline\'',
    'font-src https: data:',
    'img-src https: data:',
    'connect-src \'none\'',
    'form-action \'none\'',
    'base-uri \'none\'',
    'frame-src \'none\'',
    'worker-src \'none\'',
    'object-src \'none\'',
    'manifest-src \'none\'',
    'media-src \'none\'',
  ].join('; ');
}

function servedPolicyFor(gaiaOrigin: string): string {
  return `${embeddedPolicyFor(gaiaOrigin)}; ${ARTIFACT_FRAME_SANDBOX_DIRECTIVE}`;
}

export const ArtifactFramePolicyUtil = { embeddedPolicyFor, servedPolicyFor } as const;
