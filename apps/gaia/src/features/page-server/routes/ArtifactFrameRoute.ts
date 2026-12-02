/**
 * `GET /artifact-frame/` and its script: page files, unversioned like `/`, served under the artifact frame's own policy, a sandbox with
 * scripts and no origin of its own that loads only what an artifact shows over https. A refusal keeps the page's policy.
 */
import { artifactFrameContentSecurityPolicyFor }                        from '../../../lib/local-http-guards/ContentSecurityPolicy.ts';
import { ARTIFACT_FRAME_PATH, pageFileAnswerFor, type PageFilesSource } from './PageFilesRoute.ts';

const SERVED_STATUS = 200;

export function isArtifactFramePath(pathname: string): boolean {
  return pathname.startsWith(ARTIFACT_FRAME_PATH);
}

export async function artifactFrameAnswerFor(artifactFrameFiles: PageFilesSource, pathname: string): Promise<Response> {
  const answer = await pageFileAnswerFor(artifactFrameFiles, pathname);
  if (answer.status === SERVED_STATUS) answer.headers.set('content-security-policy', artifactFrameContentSecurityPolicyFor());
  return answer;
}
