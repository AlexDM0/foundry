/**
 * The content security policies a loopback server serves. The page's takes everything from its own origin and is never framed, so its only frames
 * are an agent's sandboxed `srcdoc` HTML, the diagram frame and the artifact frame. Each frame's own is a sandbox with scripts and no origin: the
 * diagram frame loads its script, inline styles and data images alone; the artifact frame also loads what an artifact shows over https.
 */
const CONTENT_SECURITY_POLICY_HEADER = 'content-security-policy';

export function pageContentSecurityPolicyFor(): string {
  return [
    'default-src \'self\'',
    'script-src \'self\'',
    'style-src \'self\'',
    'connect-src \'self\'',
    'font-src \'self\'',
    'img-src \'self\' data:',
    'object-src \'none\'',
    'base-uri \'none\'',
    'form-action \'none\'',
    'frame-ancestors \'none\'',
    'frame-src \'self\'',
  ].join('; ');
}

export function diagramFrameContentSecurityPolicyFor(): string {
  return [
    'default-src \'none\'',
    'script-src \'self\'',
    'style-src \'self\' \'unsafe-inline\'',
    'img-src data:',
    'sandbox allow-scripts',
  ].join('; ');
}

/**
 * An HTML artifact's frame: its own script and the artifact's inline and https scripts, styles, fonts and images; no connection, form,
 * nested frame, worker or plugin, so the artifact makes no request of its own but the loads it shows.
 */
export function artifactFrameContentSecurityPolicyFor(): string {
  return [
    'default-src \'none\'',
    'script-src \'self\' https: \'unsafe-inline\'',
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
    'sandbox allow-scripts',
  ].join('; ');
}

/** The answer with the policy, unless it already carries one of its own, such as a sandbox for a served file. */
export function withContentSecurityPolicy(response: Response, policy: string): Response {
  if (!response.headers.has(CONTENT_SECURITY_POLICY_HEADER)) response.headers.set(CONTENT_SECURITY_POLICY_HEADER, policy);
  return response;
}

export const ContentSecurityPolicies = Object.freeze({
  page:          pageContentSecurityPolicyFor,
  diagramFrame:  diagramFrameContentSecurityPolicyFor,
  artifactFrame: artifactFrameContentSecurityPolicyFor,
});
