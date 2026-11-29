/**
 * The addresses of a launch: the splash's query and fragment, the page's code in the fragment only, the browser's arguments of
 * `docs/architecture.md`, "Processes", a dialog message passed as an argument and never script, the rule that tells the splash's window and
 * Gaia's windows from any other window on the profile, and the hand-off of an outside address, which never goes back to Gaia's profile.
 */
import { describe, expect, test } from 'bun:test';

import type { FoundBrowser } from '../BrowserFinder.ts';
import type { PageTarget }   from '../BrowserWindowWatch.ts';

import { LaunchAddressUtil } from './LaunchAddressUtil.ts';

const SPLASH_PAGE_PATH = '/Users/example/gaia/resources/page/loading.html';
const SPLASH_ADDRESS = 'file:///Users/example/gaia/resources/page/loading.html?address=127.0.0.1%3A4790&theme=dark';
const CHROME: FoundBrowser = { browser: 'chrome', program: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' };
const OUTSIDE_ADDRESS = 'https://example.com/docs?page=1#part';

function pageTargetAt(url: string, targetId = 'example-target'): PageTarget {
  return { targetId, url };
}

describe('the splash address', () => {
  test('is the splash file with Gaia\'s address and the theme in its query', () => {
    expect(LaunchAddressUtil.splashAddressOf(SPLASH_PAGE_PATH, 4790, 'dark')).toBe(SPLASH_ADDRESS);
  });

  test('carries a step and the forge counts in its fragment, and leaves out counts Gaia did not report', () => {
    expect(LaunchAddressUtil.splashStepAddressOf(SPLASH_ADDRESS, 'looking', { forgesRegistered: 5, forgesAnswered: 3 }))
      .toBe(`${SPLASH_ADDRESS}#step=looking&answered=3&registered=5`);
    expect(LaunchAddressUtil.splashStepAddressOf(SPLASH_ADDRESS, 'opening', null)).toBe(`${SPLASH_ADDRESS}#step=opening`);
  });
});

describe('the page address', () => {
  test('is Gaia\'s page on 127.0.0.1 with the session code in its fragment', () => {
    expect(LaunchAddressUtil.pageAddressOf(4790, 'abc123')).toBe('http://127.0.0.1:4790/#session=abc123');
  });
});

describe('the browser arguments', () => {
  test('open an app window on Gaia\'s profile at the artboards\' size, keep its secrets out of the keychain, stay drawn when covered, and report over a pipe, on no port', () => {
    expect(LaunchAddressUtil.browserArgumentsOf('http://127.0.0.1:4790/', '/Users/example/.gaia/browser-profile')).toEqual([
      '--app=http://127.0.0.1:4790/',
      '--user-data-dir=/Users/example/.gaia/browser-profile',
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1440,1016',
      '--use-mock-keychain',
      '--disable-backgrounding-occluded-windows',
      '--remote-debugging-pipe',
    ]);
  });
});

describe('the dialog', () => {
  test('runs osascript with the message as an argument after the script', () => {
    const message = 'A message with "quotes" and an end of script: end run';
    expect(LaunchAddressUtil.dialogRunOf(message)).toEqual({
      program:          '/usr/bin/osascript',
      programArguments: ['-e', 'on run argv', '-e', 'display alert (item 1 of argv) message (item 2 of argv) as critical', '-e', 'end run', 'Gaia', message],
    });
  });
});

describe('the splash\'s window', () => {
  test('is the listed window at the splash\'s file, whatever its step', () => {
    const splashTarget = pageTargetAt(`${SPLASH_ADDRESS}#step=looking`, 'splash');
    expect(LaunchAddressUtil.splashTargetAmong([pageTargetAt('http://127.0.0.1:4790/', 'page'), splashTarget], SPLASH_ADDRESS)).toEqual(splashTarget);
  });

  test('is the only window listed when none is at the splash\'s file, and none when several are', () => {
    const onlyTarget = pageTargetAt('http://127.0.0.1:59102/resources/page/loading.html');
    expect(LaunchAddressUtil.splashTargetAmong([onlyTarget], SPLASH_ADDRESS)).toEqual(onlyTarget);
    expect(LaunchAddressUtil.splashTargetAmong([pageTargetAt('http://127.0.0.1:4790/', 'one'), pageTargetAt('about:blank', 'two')], SPLASH_ADDRESS)).toBeNull();
    expect(LaunchAddressUtil.splashTargetAmong([], SPLASH_ADDRESS)).toBeNull();
  });
});

describe('a window of Gaia\'s', () => {
  const openedTarget = pageTargetAt(SPLASH_ADDRESS, 'opened');

  test('is the window the launch opened, whatever address it shows', () => {
    expect(LaunchAddressUtil.gaiaWindowIsAmong([pageTargetAt('about:blank', 'other'), pageTargetAt('about:blank', 'opened')], openedTarget, 4790)).toBe(true);
  });

  test('is a window at Gaia\'s address, whatever its id, path and fragment', () => {
    expect(LaunchAddressUtil.gaiaWindowIsAmong([pageTargetAt('http://127.0.0.1:4790/forge/example#session=abc123', 'other')], openedTarget, 4790)).toBe(true);
  });

  test('is no other window on the profile: another port, another host, a file page, an address that parses as none, or no window at all', () => {
    const otherAddresses = ['http://127.0.0.1:6006/', 'http://localhost:4790/', 'https://127.0.0.1:4790/', SPLASH_ADDRESS, 'about:blank', 'not an address'];
    for (const otherAddress of otherAddresses) {
      expect(LaunchAddressUtil.gaiaWindowIsAmong([pageTargetAt(otherAddress, 'other')], openedTarget, 4790)).toBe(false);
    }
    expect(LaunchAddressUtil.gaiaWindowIsAmong([], openedTarget, 4790)).toBe(false);
  });
});

describe('a window that left Gaia', () => {
  test('is a window at a web address outside Gaia: another host, another port, or https', () => {
    const outsideTargets = ['https://example.com/', 'http://example.com/', 'http://127.0.0.1:6006/', 'http://localhost:4790/', 'https://127.0.0.1:4790/']
      .map((address) => pageTargetAt(address, address));
    expect(LaunchAddressUtil.outsideWindowsAmong(outsideTargets, 4790)).toEqual(outsideTargets);
  });

  test('is never Gaia\'s own page, the splash, a blank or browser page, or an address that parses as none', () => {
    const insideTargets = ['http://127.0.0.1:4790/#forge/example', SPLASH_ADDRESS, 'about:blank', 'chrome://newtab/', 'not an address']
      .map((address) => pageTargetAt(address, address));
    expect(LaunchAddressUtil.outsideWindowsAmong(insideTargets, 4790)).toEqual([]);
  });
});

describe('the hand-off of an outside address', () => {
  test('asks macOS for the default application with the address as an argument after the script', () => {
    const query = LaunchAddressUtil.defaultApplicationQueryOf(OUTSIDE_ADDRESS);
    expect(query.program).toBe('/usr/bin/osascript');
    expect(query.programArguments).toEqual(['-l', 'JavaScript', '-e', expect.stringContaining('URLForApplicationToOpenURL'), OUTSIDE_ADDRESS]);
  });

  test('opens it with open when the default browser is another application than Gaia\'s', () => {
    expect(LaunchAddressUtil.handOffRunOf(OUTSIDE_ADDRESS, '/Applications/Safari.app', CHROME)).toEqual({ program: '/usr/bin/open', programArguments: [OUTSIDE_ADDRESS] });
  });

  test('opens it with the browser\'s own program and no profile of Gaia\'s when the default is Gaia\'s browser, or macOS named none', () => {
    const throughTheBrowser = { program: CHROME.program, programArguments: [OUTSIDE_ADDRESS] };
    expect(LaunchAddressUtil.handOffRunOf(OUTSIDE_ADDRESS, '/Applications/Google Chrome.app', CHROME)).toEqual(throughTheBrowser);
    expect(LaunchAddressUtil.handOffRunOf(OUTSIDE_ADDRESS, '', CHROME)).toEqual(throughTheBrowser);
  });

  test('takes an application whose name only begins like the browser\'s for another application', () => {
    expect(LaunchAddressUtil.handOffRunOf(OUTSIDE_ADDRESS, '/Applications/Google Chrome', CHROME).program).toBe('/usr/bin/open');
    expect(LaunchAddressUtil.handOffRunOf(OUTSIDE_ADDRESS, '/Applications/Google Chrome Beta.app', CHROME).program).toBe('/usr/bin/open');
  });
});
