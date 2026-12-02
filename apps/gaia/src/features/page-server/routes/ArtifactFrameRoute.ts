/**
 * `GET /artifact-frame/` and its script: page files, unversioned like `/`, served under the artifact frame's own policy, a sandbox with
 * scripts and no origin of its own that loads only what an artifact shows over https. Gaia's page may hold the frame to that policy with its
 * `csp` attribute, so the browser refuses any document the frame navigates to that does not accept it. A refusal keeps the page's policy.
 */
import { artifactFrameContentSecurityPolicyFor }                        from '../../../lib/local-http-guards/ContentSecurityPolicy.ts';
import { ARTIFACT_FRAME_PATH, pageFileAnswerFor, type PageFilesSource } from './PageFilesRoute.ts';

const SERVED_STATUS = 200;

const ALLOW_CONTENT_SECURITY_POLICY_FROM_HEADER = 'allow-csp-from';

export function isArtifactFramePath(pathname: string): boolean {
  return pathname.startsWith(ARTIFACT_FRAME_PATH);
}

export async function artifactFrameAnswerFor(artifactFrameFiles: PageFilesSource, pathname: string, gaiaOrigin: string): Promise<Response> {
  const answer = await pageFileAnswerFor(artifactFrameFiles, pathname);
  if (answer.status !== SERVED_STATUS) return answer;
  answer.headers.set('content-security-policy', artifactFrameContentSecurityPolicyFor(gaiaOrigin));
  answer.headers.set(ALLOW_CONTENT_SECURITY_POLICY_FROM_HEADER, gaiaOrigin);
  return answer;
}
