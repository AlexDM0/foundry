/**
 * The artifact frame built from the real `page/artifact-frame/`, served with its script under its own sandboxed policy that Gaia's page may
 * hold it to, and that policy itself. The built script runs against a recording window to pin the witness of the artifact's own load, and
 * that the artifact is written in a later task than the show message, whose dispatch would hand the artifact's scripts its token.
 */
import { describe, expect, test } from 'bun:test';

import { artifactFrameContentSecurityPolicyFor }                                    from '../../../lib/local-http-guards/ContentSecurityPolicy.ts';
import { PAGE_CONTRACT_VERSIONS }                                                   from '../../../shared/constants/PageContractVersions.ts';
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

type FrameEventListener = (event: object) => void;

interface RecordingFrameWindow {
  readonly steps:               string[];
  readonly parent:              { readonly postMessage: (message: { readonly kind: string; readonly loadToken?: string }) => void };
  readonly document:            { readonly open: () => void; readonly write: (html: string) => void; readonly close: () => void };
  readonly addEventListener:    (type: string, listener: FrameEventListener) => void;
  readonly removeEventListener: (type: string, listener: FrameEventListener) => void;
  readonly setTimeout:          (callback: () => void) => void;
  readonly deliver:             (type: string, event: object) => void;
  readonly runLaterTasks:       () => void;
}

/**
 * The frame's window as its script sees it, each call recorded; `deliver` hands an event to the listeners of its type, and `runLaterTasks`
 * runs what the script set for a later task.
 */
function recordingFrameWindow(): RecordingFrameWindow {
  const steps: string[] = [];
  const listeners = new Map<string, FrameEventListener[]>();
  const laterTasks: (() => void)[] = [];
  return {
    steps,
    parent:   { postMessage: (message) => steps.push(['post', message.kind, message.loadToken].filter(Boolean).join(' ')) },
    document: {
      open:  () => steps.push('open'),
      write: (html) => steps.push(`write ${html}`),
      close: () => steps.push('close'),
    },
    addEventListener: (type, listener) => {
      steps.push(`listen ${type}`);
      listeners.set(type, [...listeners.get(type) ?? [], listener]);
    },
    removeEventListener: (type, listener) => {
      steps.push(`unlisten ${type}`);
      listeners.set(type, (listeners.get(type) ?? []).filter((candidate) => candidate !== listener));
    },
    setTimeout: (callback) => {
      steps.push('later');
      laterTasks.push(callback);
    },
    deliver: (type, event) => {
      for (const listener of listeners.get(type) ?? []) listener(event);
    },
    runLaterTasks: () => {
      for (const task of laterTasks.splice(0)) task();
    },
  };
}

/** The built bundle is a classic script that reads only `window`, so it runs with the recording window as that global. */
function runClassicScript(script: string, frameWindow: RecordingFrameWindow): void {
  const classicScript = new Function('window', script) as (window: RecordingFrameWindow) => void;
  classicScript(frameWindow);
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

  test('runs as a script that says it is ready, writes the artifact it is sent in a later task, and witnesses only its trusted load', async () => {
    const script = await (await artifactFrameAnswerFor(frameFiles(), ARTIFACT_FRAME_SCRIPT_PATH, GAIA_ORIGIN)).text();
    const frameWindow = recordingFrameWindow();
    runClassicScript(script, frameWindow);
    const head = { protocol: 'gaia-artifact-frame', protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame };
    frameWindow.deliver('message', {
      source: frameWindow.parent,
      data:   {
        ...head, kind: 'show', html: '<p>Example artifact</p>', loadToken: 'example-load-token'
      }
    });
    expect(frameWindow.steps).not.toContain('open');
    frameWindow.runLaterTasks();
    frameWindow.deliver('load', { isTrusted: false });
    frameWindow.deliver('load', { isTrusted: true });
    expect(frameWindow.steps).toEqual([
      'listen message',
      'post ready',
      'unlisten message',
      'later',
      'open',
      'listen load',
      'write <p>Example artifact</p>',
      'close',
      'post loaded example-load-token',
    ]);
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
