/**
 * The addresses and arguments of a launch: the splash's address and the step it shows, Gaia's page with a window's session code, the
 * browser's arguments for an app window on Gaia's own profile, the dialog's arguments, which listed window shows the splash, whether
 * a listing holds a window of Gaia's, and which windows left Gaia for an outside address and how that address reaches the default browser.
 */
import { pathToFileURL } from 'node:url';

import type { ForgeCounts }                         from '../../../adapters/gaia-server/HealthDocument.ts';
import type { ThemeChoice }                         from '../../../shared/@types/GaiaSettings.ts';
import { PRODUCT_NAMES }                            from '../../../shared/constants/ProductNames.ts';
import type { FoundBrowser }                        from '../BrowserFinder.ts';
import { DEBUGGING_PIPE_ARGUMENT, type PageTarget } from '../BrowserWindowWatch.ts';

/** `starting`: the server is starting. `looking`: it answers, and its forges are being looked for. `opening`: Attention opens next. */
export type SplashStep = 'starting' | 'looking' | 'opening';

export interface ProgramRun {
  readonly program:          string;
  readonly programArguments: readonly string[];
}

/** The size of every artboard: Gaia's window opens at it. */
const WINDOW_SIZE = '1440,1016';

/**
 * Keeps the profile's secrets out of the account's keychain, whose read can hold the window at its first cookie. The profile keeps nothing
 * secret: Gaia's session lives in its server's memory, and a link that leaves Gaia opens in the default browser.
 */
const KEYCHAIN_FREE_ARGUMENT = '--use-mock-keychain';

/** Keeps Gaia's window drawn when macOS reports it covered, which a window opened by a restart can be reported as while on screen. */
const ALWAYS_DRAWN_ARGUMENT = '--disable-backgrounding-occluded-windows';

/** `osascript` and `open` at their places on every Mac, since a Finder launch has a bare `PATH`. */
const OSASCRIPT_PROGRAM = '/usr/bin/osascript';
const OPEN_PROGRAM = '/usr/bin/open';

/** Answers the path of the application macOS opens the address with, or nothing when none opens it. */
const DEFAULT_APPLICATION_SCRIPT = [
  'function run(argv) {',
  '  ObjC.import("AppKit");',
  '  const application = $.NSWorkspace.sharedWorkspace.URLForApplicationToOpenURL($.NSURL.URLWithString(argv[0]));',
  '  return application.isNil() ? "" : application.path.js;',
  '}',
].join('\n');

const WEB_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);

function addressOfPort(port: number): string {
  return `127.0.0.1:${port}`;
}

/** The splash as the launcher opens it: Gaia's address to show and the theme to paint in, in the query; no step yet. */
function splashAddressOf(splashPagePath: string, port: number, theme: ThemeChoice): string {
  const splashAddress = pathToFileURL(splashPagePath);
  splashAddress.search = new URLSearchParams({ address: addressOfPort(port), theme }).toString();
  return splashAddress.href;
}

/** The splash at a step, in its fragment, so the move is within the page; forge counts that Gaia did not report are left out. */
function splashStepAddressOf(splashAddress: string, step: SplashStep, forgeCounts: ForgeCounts | null): string {
  const fragment = new URLSearchParams({ step });
  if (forgeCounts !== null) {
    fragment.set('answered', String(forgeCounts.forgesAnswered));
    fragment.set('registered', String(forgeCounts.forgesRegistered));
  }
  const stepAddress = new URL(splashAddress);
  stepAddress.hash = fragment.toString();
  return stepAddress.href;
}

/** The page reads the code from the fragment, clears it and spends it for its session (`docs/architecture.md`, "Guards and sessions"). */
function pageAddressOf(port: number, sessionCode: string): string {
  return `http://${addressOfPort(port)}/#session=${sessionCode}`;
}

/** An app window on Gaia's own profile, whose windows the browser reports over the debugging pipe only the launcher holds. */
function browserArgumentsOf(startAddress: string, profileFolder: string): readonly string[] {
  return [
    `--app=${startAddress}`,
    `--user-data-dir=${profileFolder}`,
    '--no-first-run',
    '--no-default-browser-check',
    `--window-size=${WINDOW_SIZE}`,
    KEYCHAIN_FREE_ARGUMENT,
    ALWAYS_DRAWN_ARGUMENT,
    DEBUGGING_PIPE_ARGUMENT,
  ];
}

/** The message travels as an argument, never inside the script, so no text of it is read as AppleScript. */
function dialogRunOf(message: string): ProgramRun {
  return {
    program:          OSASCRIPT_PROGRAM,
    programArguments: ['-e', 'on run argv', '-e', 'display alert (item 1 of argv) message (item 2 of argv) as critical', '-e', 'end run', PRODUCT_NAMES.applicationName, message],
  };
}

function addressWithoutQueryOrFragment(address: string): string {
  if (!URL.canParse(address)) return address;
  const parsed = new URL(address);
  return `${parsed.origin === 'null' ? parsed.protocol : parsed.origin}${parsed.pathname}`;
}

/**
 * The window that shows the splash: the page target at the splash's file. A profile that lists one window only, as a browser that
 * reports the address otherwise does, shows the splash in that one; more windows and none at the splash is none.
 */
function splashTargetAmong(pageTargets: readonly PageTarget[], splashAddress: string): PageTarget | null {
  const splashFile = addressWithoutQueryOrFragment(splashAddress);
  const atSplash   = pageTargets.find((pageTarget) => addressWithoutQueryOrFragment(pageTarget.url) === splashFile);
  if (atSplash !== undefined) return atSplash;
  const [onlyTarget, ...otherTargets] = pageTargets;
  return onlyTarget !== undefined && otherTargets.length === 0 ? onlyTarget : null;
}

/**
 * Whether a listing holds a window of Gaia's: the window the launch opened, or any window at Gaia's own address. Another window on Gaia's
 * profile, as of a link macOS handed this browser, is not Gaia's.
 */
function gaiaWindowIsAmong(pageTargets: readonly PageTarget[], openedTarget: PageTarget, port: number): boolean {
  const gaiaOrigin = `http://${addressOfPort(port)}`;
  return pageTargets.some((pageTarget) => (
    pageTarget.targetId === openedTarget.targetId || (URL.canParse(pageTarget.url) && new URL(pageTarget.url).origin === gaiaOrigin)
  ));
}

/** The windows on Gaia's profile at a web address outside Gaia, as a link in a document opens; a blank or browser page is left alone. */
function outsideWindowsAmong(pageTargets: readonly PageTarget[], port: number): readonly PageTarget[] {
  const gaiaOrigin = `http://${addressOfPort(port)}`;
  return pageTargets.filter((pageTarget) => {
    if (!URL.canParse(pageTarget.url)) return false;
    const address = new URL(pageTarget.url);
    return WEB_PROTOCOLS.has(address.protocol) && address.origin !== gaiaOrigin;
  });
}

/** The address travels as an argument, never inside the script. */
function defaultApplicationQueryOf(address: string): ProgramRun {
  return { program: OSASCRIPT_PROGRAM, programArguments: ['-l', 'JavaScript', '-e', DEFAULT_APPLICATION_SCRIPT, address] };
}

/**
 * Hands an outside address to the default browser. When that is the browser Gaia's window runs in, or macOS named none, the browser's own
 * program opens it without Gaia's profile, so it reaches the account's own profile; `open` could hand it back to Gaia's.
 */
function handOffRunOf(address: string, defaultApplicationPath: string, foundBrowser: FoundBrowser): ProgramRun {
  const defaultIsGaiasBrowser = defaultApplicationPath === '' || foundBrowser.program.startsWith(`${defaultApplicationPath}/`);
  return defaultIsGaiasBrowser ? { program: foundBrowser.program, programArguments: [address] } : { program: OPEN_PROGRAM, programArguments: [address] };
}

export const LaunchAddressUtil = {
  splashAddressOf,
  splashStepAddressOf,
  pageAddressOf,
  browserArgumentsOf,
  dialogRunOf,
  splashTargetAmong,
  gaiaWindowIsAmong,
  outsideWindowsAmong,
  defaultApplicationQueryOf,
  handOffRunOf,
} as const;
