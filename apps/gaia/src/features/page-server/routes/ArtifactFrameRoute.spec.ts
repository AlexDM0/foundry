/**
 * The artifact frame built from the real `page/artifact-frame/`, served with its script under its own sandboxed policy that Gaia's page may
 * hold it to, and that policy itself: the frame's script, scripts, styles, fonts and images over https and inline, and no connection, form,
 * frame, worker, plugin or media of its own.
 */
import { describe, expect, test } from 'bun:test';

import { artifactFrameContentSecurityPolicyFor }                                    from '../../../lib/local-http-guards/ContentSecurityPolicy.ts';
import { ARTIFACT_FRAME_SCRIPT_PATH, ArtifactFramePolicyUtil }                      from '../../../shared/utils/ArtifactFramePolicyUtil.ts';
import { artifactFrameAnswerFor, isArtifactFramePath }                              from './ArtifactFrameRoute.ts';
import { artifactFrameFolderPath, builtArtifactFrameFilesOf, type PageFilesSource } from './PageFilesRoute.ts';

const GAIA_ORIGIN = 'http://127.0.0.1:4100';

const SCRIPT_REFERENCE = /<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g;

const MODULE_SCRIPT = /type="module"/;

const LATER_MODULE_LOAD = /\bimport\s*\(/;

let sharedFrameFiles: PageFilesSource | null = null;

function frameFiles(): PageFilesSource {
  sharedFrameFiles ??= builtArtifactFrameFilesOf(artifactFrameFolderPath());
  return sharedFrameFiles;
}

function directivesOf(policy: string): ReadonlyMap<string, string> {
  return new Map(policy.split('; ').map((directive) => {
    const [name = '', ...sources] = directive.split(' ');
    return [name, sources.join(' ')];
  }));
}

describe('the real artifact frame', () => {
  test('is served at /artifact-frame/ under the frame\'s own policy, as HTML that loads its one classic script', async () => {
    const frame = await artifactFrameAnswerFor(frameFiles(), '/artifact-frame/', GAIA_ORIGIN);
    expect([frame.status, frame.headers.get('content-type'), frame.headers.get('content-security-policy'), frame.headers.get('allow-csp-from')]).toEqual([
      200,
      'text/html;charset=utf-8',
      artifactFrameContentSecurityPolicyFor(GAIA_ORIGIN),
      GAIA_ORIGIN,
    ]);
    const text = await frame.text();
    expect(text).not.toMatch(MODULE_SCRIPT);
    expect([...text.matchAll(SCRIPT_REFERENCE)].map((reference) => reference[1])).toEqual(['ArtifactFrameScript.js']);
  });

  test('serves its script beside it under the frame\'s policy, as one bundle that loads no module later', async () => {
    const script = await artifactFrameAnswerFor(frameFiles(), ARTIFACT_FRAME_SCRIPT_PATH, GAIA_ORIGIN);
    expect([script.status, (script.headers.get('content-type') ?? '').split(';')[0], script.headers.get('content-security-policy')]).toEqual([
      200,
      'text/javascript',
      artifactFrameContentSecurityPolicyFor(GAIA_ORIGIN),
    ]);
    expect(await script.text()).not.toMatch(LATER_MODULE_LOAD);
  });

  test('answers a file the build did not make as not found, under no policy of its own', async () => {
    const absent = await artifactFrameAnswerFor(frameFiles(), '/artifact-frame/absent.js', GAIA_ORIGIN);
    expect([absent.status, absent.headers.get('content-security-policy'), absent.headers.get('allow-csp-from')]).toEqual([404, null, null]);
  });
});

describe('the artifact frame\'s policy', () => {
  const directives = directivesOf(artifactFrameContentSecurityPolicyFor(GAIA_ORIGIN));

  test('sandboxes the frame with scripts and no origin of its own, no popups, forms or navigation of its parent', () => {
    expect(directives.get('sandbox')).toBe('allow-scripts');
  });

  test('loads the frame\'s own script alone of Gaia\'s origin, and scripts, styles, fonts and images over https or inline', () => {
    expect([directives.get('script-src'), directives.get('style-src'), directives.get('font-src'), directives.get('img-src')]).toEqual([
      `${GAIA_ORIGIN}/artifact-frame/ArtifactFrameScript.js https: 'unsafe-inline'`,
      'https: \'unsafe-inline\'',
      'https: data:',
      'https: data:',
    ]);
  });

  test('refuses every request of the artifact\'s own: a connection, a form, a frame, a worker, a plugin, media, a manifest or a base address', () => {
    for (const directive of ['default-src', 'connect-src', 'form-action', 'frame-src', 'worker-src', 'object-src', 'media-src', 'manifest-src', 'base-uri']) {
      expect([directive, directives.get(directive)]).toEqual([directive, '\'none\'']);
    }
  });

  test('is the policy the page sets on the frame, with the sandbox, which the frame\'s own attribute holds there', () => {
    expect(artifactFrameContentSecurityPolicyFor(GAIA_ORIGIN)).toBe(`${ArtifactFramePolicyUtil.embeddedPolicyFor(GAIA_ORIGIN)}; sandbox allow-scripts`);
  });
});

describe('isArtifactFramePath', () => {
  test('takes the frame\'s folder and what is in it, and no other page path', () => {
    expect(['/artifact-frame/', '/artifact-frame/ArtifactFrameScript.js', '/', '/artifact-frame', '/diagram-frame/'].map(isArtifactFramePath)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });
});
