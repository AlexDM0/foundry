/**
 * The visual pass's screens: each artboard the page builds but the pipeline's, painted from its fixture as a whole document a browser opens
 * at 1440 x 1016, in both themes, each showing the state its artboard draws. The by-eye comparison itself is not a spec: it opens
 * `screenDocumentOf` for each screen with reduced motion forced, since the package's pulse and dialog entry run even with motion off.
 */
import { readFileSync }           from 'node:fs';
import { join }                   from 'node:path';
import { describe, expect, test } from 'bun:test';
import { createElement }          from 'react';
import { renderToStaticMarkup }   from 'react-dom/server';

import { GaiaMark } from './components/GaiaMark.tsx';
import {
  Banner,
  Button,
  DataTable,
  Icon,
  SlotMeter,
  Stamp,
  Tag,
  Text
} from './lib/design-system/DesignSystemInterface.ts';
import {
  ARTBOARD_SCREENS,
  ARTBOARD_SIZE_PIXELS,
  ASSISTANT_DOWN_SENTENCE,
  type ArtboardScreen,
  B2_STOP_REFUSAL,
  BOARD_PART_SCREENS,
  boardPartScreenDocumentOf,
  boardPartScreenMarkupOf,
  RESTART_FAILED_SENTENCE,
  CRASHED_FORGE_SCREENS,
  FORGE_PROGRAM_FOUND_SCREENS,
  HIDDEN_FORGE_SCREENS,
  MONITOR_WARNING_SCREENS,
  OUTAGE_ENDINGS_SCREENS,
  type PageArtboard,
  TICKET_ARTIFACTS_SCREENS,
  ticketArtifactsScreenDocumentOf,
  ticketArtifactsScreenMarkupOf,
  RESTART_PENDING_SCREENS,
  screenDocumentOf,
  SCREEN_THEMES,
  screenMarkupOf,
  SLIDE_SIDE_PANELS_IN_SCRIPT,
  SPLASH_MARK_SIZE_PIXELS,
  SPLASH_PAGE_PATH,
  SPLASH_SCREENS,
  SPLASH_SIZE_PIXELS,
  splashScreenAddressOf,
  TICKET_DOCUMENT_SCREENS,
  ticketDocumentScreenDocumentOf,
  ticketDocumentScreenMarkupOf,
  TICKETS_SCREENS,
  ticketsScreenDocumentOf,
  ticketsScreenMarkupOf,
  trackScreenDocumentOf,
  trackScreenMarkupOf,
  VERSIONS_SCREENS,
  WHAT_NOTIFIES_SCREENS,
  whatNotifiesDocumentOf,
  whatNotifiesMarkupOf,
} from './testing/ArtboardScreens.tsx';
import { DesignSystemStylesheet }           from './testing/DesignSystemStylesheet.ts';
import { type MarkupElement, MarkupTree }   from './testing/MarkupTree.ts';
import { PackageStylesheet }                from './testing/PackageStylesheet.ts';
import { COLOUR_VALUE, ScreenMarkupChecks } from './testing/ScreenMarkupChecks.ts';
import { TRACK_SCREENS }                    from './testing/TrackArtboards.tsx';

const STYLESHEETS = ['tokens.css', 'gaia.css'].map((fileName) => readFileSync(join(import.meta.dir, 'styles', fileName), 'utf8'));

/** Every screen painted from the page: each artboard, and each state the owner added over one. */
const PAINTED_OVER_ARTBOARDS: readonly ArtboardScreen[] = [
  ...ARTBOARD_SCREENS,
  ...RESTART_PENDING_SCREENS,
  ...MONITOR_WARNING_SCREENS,
  ...OUTAGE_ENDINGS_SCREENS,
  ...CRASHED_FORGE_SCREENS,
  ...HIDDEN_FORGE_SCREENS,
  ...FORGE_PROGRAM_FOUND_SCREENS,
  ...VERSIONS_SCREENS,
];

function screenOf(artboard: PageArtboard): ArtboardScreen {
  const screen = ARTBOARD_SCREENS.find((candidate) => candidate.artboard === artboard);
  if (screen === undefined) throw new Error(`No screen paints artboard ${artboard}.`);
  return screen;
}

function textsOfClass(markup: string, className: string): string[] {
  return MarkupTree.textsOfClass(MarkupTree.parse(markup), className);
}

/** The ids of what waits on User, each in its row's id cell. */
function attentionRowIdsOf(markup: string): string[] {
  return textsOfClass(markup, 'gaia-attention-row-id');
}

/** The page title: the first-level heading in the shell's page title area. */
function pageTitleOf(markup: string): string[] {
  return MarkupTree.elementsIn(MarkupTree.parse(markup), MarkupTree.withClass('gaia-shell-page-title'))
    .flatMap((titleArea) => MarkupTree.elementsIn(titleArea, (element) => element.tag === 'h1'))
    .map(MarkupTree.textOf);
}

/** The brand bar's theme button, the one part of a screen that names its theme. */
function onlyThemeButtonOf(markup: string): MarkupElement {
  return MarkupTree.onlyElementIn(MarkupTree.parse(markup), MarkupTree.withRole('button', /^Theme: /));
}

function elementsReading(scope: MarkupElement, text: string): MarkupElement[] {
  return MarkupTree.elementsIn(scope, (element) => MarkupTree.textOf(element) === text);
}

/** The element the selection marks, the selected row. */
function selectedOf(markup: string): MarkupElement {
  return MarkupTree.onlyElementIn(MarkupTree.parse(markup), (element) => element.attributes['aria-current'] === 'true');
}

/** What Gaia hands a compact button, drawn as the package draws it. */
function compactButtonMarkupOf(label: string, disabled = false): string {
  return MarkupTree.drawnMarkupOf(createElement(Button, { label, compact: true, disabled }));
}

/** The pending steps an update left, each a status that opens with its word. */
function restartPendingStepsIn(scope: MarkupElement): MarkupElement[] {
  return MarkupTree.elementsIn(scope, (element) => MarkupTree.withRole('status')(element) && MarkupTree.textOf(element).startsWith('Updated; restart pending.'));
}

const PRIMARY_BUTTON = () => MarkupTree.variantAttributesOf(createElement(Button, { label: 'Example' }), createElement(Button, { label: 'Example', emphasis: 'primary' }));

describe('the screens of the visual pass', () => {
  test('paints every artboard the page builds, each from its own artboard source', () => {
    expect(ARTBOARD_SCREENS.map((screen) => [screen.artboard, screen.designFile])).toEqual([
      ['A1', 'Main.dc.html'],
      ['A2', 'Agents.dc.html'],
      ['A3', 'Activity.dc.html'],
      ['A4', 'Forges.dc.html'],
      ['B1', 'Forge.dc.html'],
      ['B2', 'ForgeControls.dc.html'],
      ['B3', 'Degraded.dc.html'],
      ['B4', 'Empty.dc.html'],
    ]);
    expect(ARTBOARD_SIZE_PIXELS).toEqual({ width: 1440, height: 1016 });
  });

  test('builds every screen in both themes, light first as the package\'s default, since version 2 designs both', () => {
    expect(SCREEN_THEMES).toEqual(['light', 'dark']);
  });

  test('a screen document names its theme on the root as the page does before its first paint, leaves motion off, and holds every stylesheet whole', () => {
    const packageStylesheets = [DesignSystemStylesheet.fontFaceRules(), DesignSystemStylesheet.text(), PackageStylesheet.inlinedText('lib/brand/styles/brand.css')];
    for (const screen of ARTBOARD_SCREENS) {
      for (const theme of SCREEN_THEMES) {
        const screenDocument = screenDocumentOf(screen, theme);
        expect(screenDocument).toStartWith(`<!doctype html>\n<html lang="en" data-theme="${theme}">`);
        const stylesheetPlaces = [...packageStylesheets, ...STYLESHEETS].map((stylesheet) => screenDocument.indexOf(stylesheet));
        expect(stylesheetPlaces.every((place) => place > 0)).toBe(true);
        expect(stylesheetPlaces).toEqual([...stylesheetPlaces].sort((a, b) => a - b));
        expect(screenDocument).toContain(`<div id="gaia-root">${screenMarkupOf(screen, theme)}</div>`);
      }
    }
  });

  test('paints the restart an update left pending over A1 and A4, each from its own artboard source, in both themes', () => {
    expect(RESTART_PENDING_SCREENS.map((screen) => [screen.artboard, screen.designFile])).toEqual([
      ['A1', 'Main.dc.html'],
      ['A4', 'Forges.dc.html'],
    ]);
  });

  test('paints each Versions board render over the artboard of its page, from its own board source, Example Billing at each update step', () => {
    expect(VERSIONS_SCREENS.map((screen) => [screen.renderName, screen.artboard, screen.designFile, screen.updateStep])).toEqual([
      ['U1-attention', 'A1', 'VersionsAttention.dc.html', 'idle'],
      ['U2-forges-example-billing', 'A4', 'VersionsForges.dc.html', 'idle'],
      ['U2-forges-analytics-sandbox', 'A4', 'VersionsForges.dc.html', 'idle'],
      ['U2-forges-example-storefront', 'A4', 'VersionsForges.dc.html', 'idle'],
      ['U2-forges-none', 'A4', 'VersionsForges.dc.html', 'idle'],
      ['U3-forge-newer', 'B1', 'VersionsForge.dc.html', 'idle'],
      ['U3-forge-older', 'B1', 'VersionsForgeBehind.dc.html', 'idle'],
      ['U3-forge-older-pending', 'B1', 'VersionsForgeBehind.dc.html', 'pending'],
      ['U3-forge-older-done', 'B1', 'VersionsForgeBehind.dc.html', 'done'],
      ['U3-forge-older-refused', 'B1', 'VersionsForgeBehind.dc.html', 'refused'],
      ['U3-forge-ahead', 'B1', 'VersionsForge.dc.html', 'idle'],
    ]);
  });

  test('a screen holds no colour of its own: no style of its markup names one, so every colour comes from the inlined tokens', () => {
    for (const screen of PAINTED_OVER_ARTBOARDS) {
      for (const theme of SCREEN_THEMES) {
        const markup = screenMarkupOf(screen, theme);
        expect(markup).not.toContain('<style');
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(markup)) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
      }
    }
  });

  test('the two themes paint the same markup, but for the theme the theme button shows', () => {
    for (const screen of PAINTED_OVER_ARTBOARDS) {
      const dark = screenMarkupOf(screen, 'dark');
      const light = screenMarkupOf(screen, 'light');
      const darkThemeButton = onlyThemeButtonOf(dark);
      const lightThemeButton = onlyThemeButtonOf(light);
      expect(MarkupTree.nameOf(darkThemeButton)).toBe('Theme: dark. Switch to auto');
      expect(MarkupTree.nameOf(lightThemeButton)).toBe('Theme: light. Switch to dark');
      expect(dark.replace(darkThemeButton.source, '')).toBe(light.replace(lightThemeButton.source, ''));
    }
  });
});

describe('each screen shows the state its artboard draws', () => {
  test('C2: the "What notifies" dialog over Forges, five of its seven kinds on, shown as a modal in each theme with no colour of its own', () => {
    for (const screen of WHAT_NOTIFIES_SCREENS) {
      for (const theme of SCREEN_THEMES) {
        const markup = whatNotifiesMarkupOf(screen, theme);
        expect(markup).toContain('>5 of 7 on<');
        expect(MarkupTree.elementsIn(MarkupTree.parse(markup), MarkupTree.withRole('checkbox'))).toHaveLength(7);
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(markup)) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
        const screenDocument = whatNotifiesDocumentOf(screen, theme);
        expect(screenDocument).toContain(`data-theme="${theme}"`);
        expect(screenDocument).toContain('dialog.showModal()');
        expect(pageTitleOf(screenDocument)).toEqual(['Forges']);
      }
    }
  });

  test('A1: Attention lists the five entries of the artboard in its order, under the brand bar, beside the rail and under its page title', () => {
    for (const theme of SCREEN_THEMES) {
      const markup = screenMarkupOf(screenOf('A1'), theme);
      expect(markup.indexOf('<header class="gaia-brand-bar">')).toBeLessThan(markup.indexOf('<nav class="gaia-rail"'));
      expect(textsOfClass(markup, 'gaia-brand-bar-sentence')).toEqual(['1 holds its launches · 1 dormant · 1 repository missing']);
      expect(pageTitleOf(markup)).toEqual(['Attention']);
      expect(attentionRowIdsOf(markup)).toEqual(['E4', '#015', 'E1', '#031', 'E2']);
    }
  });

  test('A2: the Agents table holds its ten agents under their four forges with J4 of Example Storefront selected, as its job tweak draws', () => {
    const markup = screenMarkupOf(screenOf('A2'), 'dark');
    const tree = MarkupTree.parse(markup);
    const agentRows = MarkupTree.elementsIn(tree, (element) => MarkupTree.withClass('gaia-agents-row')(element) && MarkupTree.withRole('row')(element));
    expect(agentRows.filter((row) => row.attributes['data-head'] === undefined)).toHaveLength(10);
    expect(MarkupTree.elementsIn(tree, (element) => MarkupTree.withClass('gaia-agents-group')(element) && MarkupTree.withRole('rowgroup')(element))).toHaveLength(4);
    const selectedRow = selectedOf(markup);
    expect(MarkupTree.roleOf(selectedRow)).toBe('row');
    expect(ScreenMarkupChecks.elementsLabelled(selectedRow, 'Example Storefront, J4')).toHaveLength(1);
    expect(elementsReading(selectedRow, 'J4').length).toBeGreaterThan(0);
    expect(markup).toContain('Open J4 in its forge');
  });

  test('A3 and A4: Activity and Forges each open under their own title', () => {
    expect(pageTitleOf(screenMarkupOf(screenOf('A3'), 'dark'))).toEqual(['Activity']);
    expect(pageTitleOf(screenMarkupOf(screenOf('A4'), 'dark'))).toEqual(['Forges']);
  });

  test('B1: Example Storefront in place, its bar over the board\'s header and main area, no frame and no page title', () => {
    const markup = screenMarkupOf(screenOf('B1'), 'dark');
    expect(textsOfClass(markup, 'gaia-forge-frame-bar-name')).toEqual(['Example Storefront']);
    const boardTitleAt = markup.indexOf('<h1 class="board-title">Example Storefront</h1>');
    expect([boardTitleAt > markup.indexOf('class="gaia-forge-frame-bar"'), boardTitleAt < markup.indexOf('class="board-panel"')]).toEqual([true, true]);
    expect([markup.includes('gaia-forge-frame-area'), markup.includes('<iframe')]).toEqual([false, false]);
    const figure = (text: string) => MarkupTree.drawnMarkupOf(createElement(Text, { typeRole: 'small', mono: true, children: text }));
    const line = `${figure('4 / 5')} agents · ${figure('2')} wait on you`;
    expect(markup).toContain(`<span class="gaia-forge-frame-bar-line" title="4 / 5 agents · 2 wait on you · since 09:12">${line}</span>`);
    const openInNewTab = MarkupTree.onlyElementIn(MarkupTree.parse(markup), MarkupTree.withRole('button', 'Open in new tab'));
    const arrowAfterTheWords = MarkupTree.drawnMarkupOf(createElement(Icon, { name: 'arrow-out-of-square', label: null }));
    expect(openInNewTab.source.indexOf(arrowAfterTheWords)).toBeGreaterThan(openInNewTab.source.lastIndexOf('Open in new tab'));
    expect(pageTitleOf(markup)).toEqual([]);
  });

  test('B1: the board shows its moved Questions view at E2, read over a live stream, not a board still waiting for its first', () => {
    const markup = screenMarkupOf(screenOf('B1'), 'dark');
    expect(markup).toContain('How long should a password reset link stay valid?');
    expect([markup.includes('Waiting for the forge\'s first board.'), markup.includes('>Connecting<')]).toEqual([false, false]);
  });

  test('B1: the document slides the question panel of E2 in beside the Questions view, as the page does once it has drawn', () => {
    const tree = MarkupTree.parse(screenMarkupOf(screenOf('B1'), 'light'));
    const questionPanel = MarkupTree.onlyElementIn(tree, (element) => element.tag === 'aside' && element.attributes['aria-label'] === 'Question E2 from J3');
    expect(questionPanel.attributes['data-motion']).toBe('out');
    expect(screenDocumentOf(screenOf('B1'), 'light')).toContain(`</div>\n${SLIDE_SIDE_PANELS_IN_SCRIPT}\n</body>`);
  });

  test('B2: the Stop dialog under Example Storefront, the refusal under Example Mobile App, and Design System starting', () => {
    const markup = screenMarkupOf(screenOf('B2'), 'dark');
    const tree = MarkupTree.parse(markup);
    const stopQuestion = MarkupTree.onlyElementIn(tree, (element) => MarkupTree.withRole('group')(element) && element.attributes['aria-label'] === 'Stop Example Storefront');
    expect(MarkupTree.textOf(stopQuestion)).toContain('Stop Hephaestus of Example Storefront? 4 agents are running.');
    const refusalCode = B2_STOP_REFUSAL.refusal ?? '';
    expect(MarkupTree.textOf(tree).split(refusalCode)).toHaveLength(2);
    const refusal = MarkupTree.onlyElementIn(tree, (element) => MarkupTree.withRole('alert')(element) && MarkupTree.textOf(element).includes(refusalCode));
    const refusalText = MarkupTree.textOf(refusal);
    expect(refusalText).toContain(B2_STOP_REFUSAL.text ?? '');
    const tryAgain = MarkupTree.onlyElementIn(refusal, MarkupTree.withRole('button', 'Try again'));
    expect(tryAgain.source).toBe(compactButtonMarkupOf('Try again'));
    expect(refusalText.indexOf(B2_STOP_REFUSAL.text ?? '')).toBeLessThan(refusalText.indexOf('Try again'));
    expect(textsOfClass(markup, 'gaia-forges-condition-detail')).toContain('forge start · waiting for its API');
    expect(MarkupTree.onlyElementIn(tree, MarkupTree.withRole('button', 'Starting')).source).toBe(compactButtonMarkupOf('Starting', true));
    expect(textsOfClass(markup, 'gaia-forges-controls-note')).toEqual([
      'A control stays disabled while its command is on its way. A refusal is the forge\'s own sentence, shown beside the control that caused it.',
    ]);
  });

  test('B3: the unreachable banner under the bar, the head that counts what is known, and the figures folded into one line atop the main column', () => {
    const markup = screenMarkupOf(screenOf('B3'), 'dark');
    const tree = MarkupTree.parse(markup);
    const lead = MarkupTree.onlyElementIn(tree, MarkupTree.withClass('gaia-attention-banner-lead'));
    expect(MarkupTree.textOf(lead)).toBe('Hephaestus unreachable: Invoice Service.');
    const errorTone = MarkupTree.variantAttributesOf(createElement(Banner, { tone: 'quiet', text: '' }), createElement(Banner, { tone: 'error', text: '' }));
    const banner = MarkupTree.onlyElementIn(tree, (element) => MarkupTree.carries(element, errorTone) && MarkupTree.elementsIn(element).includes(lead));
    expect(MarkupTree.textOf(banner)).toStartWith('Hephaestus unreachable: Invoice Service.');
    const waitingHead = MarkupTree.onlyElementIn(tree, (element) => MarkupTree.withRole('heading')(element) && MarkupTree.textOf(element).startsWith('Waiting on you'));
    const countTag = createElement(Tag, { key: 'count', text: '4 known, more possible', tone: 'warn' });
    const separator = createElement('span', { key: 'separator', className: 'gaia-visually-hidden' }, ' · ');
    expect(waitingHead.source).toBe(MarkupTree.drawnMarkupOf(createElement(Text, { typeRole: 'section', element: 'h2', children: ['Waiting on you', separator, countTag] })));
    expect(markup).toContain('<div class="gaia-attention-main"><div class="gaia-attention-figures" data-form="line">');
    expect(markup).not.toContain('data-form="stacked"');
  });

  test('A4 and B2: the Forges table sets its columns close, each root carrying its full path', () => {
    const tableOf = (rowHeight: 'regular' | 'tall', columnGap: 'regular' | 'narrow') => createElement(DataTable, {
      label:        'Forges',
      columns:      [],
      columnWidths: '',
      rows:         [],
      rowHeight,
      columnGap,
    });
    const tallRowsSetClose = MarkupTree.variantAttributesOf(tableOf('regular', 'regular'), tableOf('tall', 'narrow'));
    for (const artboard of ['A4', 'B2'] as const) {
      const markup = screenMarkupOf(screenOf(artboard), 'dark');
      const forgesTable = MarkupTree.onlyElementIn(MarkupTree.parse(markup), MarkupTree.withRole('table', 'Forges'));
      expect(MarkupTree.carries(forgesTable, tallRowsSetClose)).toBe(true);
      expect(markup).toContain('<span class="gaia-forges-forge-root" title="/Users/alexexample/development/example-storefront">~/development/example-storefront</span>');
    }
  });

  test('B4: no forge registered, with Add a repository in the head\'s place, the rail\'s forges group saying so, and every slot free', () => {
    const markup = screenMarkupOf(screenOf('B4'), 'dark');
    expect(markup).toContain('Nothing waits on you, because no forge is registered.');
    expect(markup).toContain('Add and start');
    expect(pageTitleOf(markup)).toEqual([]);
    expect(textsOfClass(markup, 'gaia-brand-bar-sentence')).toEqual(['nothing runs on this machine yet']);
    expect(textsOfClass(markup, 'gaia-rail-no-forge')).toEqual(['No forge is registered']);
    expect(textsOfClass(markup, 'gaia-rail-machine-line')).toEqual(['no limit known · 12 CPUs']);
    const rail = MarkupTree.onlyElementIn(MarkupTree.parse(markup), MarkupTree.withRole('navigation'));
    const slotMeter = MarkupTree.onlyElementIn(rail, MarkupTree.withRole('img'));
    const everySlotFree = createElement(SlotMeter, {
      label:  MarkupTree.nameOf(slotMeter),
      filled: 0,
      limit:  12,
      tone:   'accent',
      wrap:   true,
    });
    expect(slotMeter.source).toBe(MarkupTree.drawnMarkupOf(everySlotFree));
  });

  test('B4 found: the forge program named from ~ under the card, beside the one line that says a forge set up elsewhere appears by itself', () => {
    const [found] = FORGE_PROGRAM_FOUND_SCREENS;
    if (found === undefined) throw new Error('The forge program found screen is missing.');
    for (const theme of SCREEN_THEMES) {
      const markup = screenMarkupOf(found, theme);
      expect(textsOfClass(markup, 'gaia-attention-no-forge-program')).toEqual(['~/.bun/bin/forge']);
      expect(textsOfClass(markup, 'gaia-attention-no-forge-elsewhere')).toEqual(['A forge set up elsewhere appears here by itself.']);
      expect(markup.split('appears here by itself')).toHaveLength(2);
      expect(markup).not.toContain('gaia-add-repository-program-missing');
    }
  });
});

describe('B1\'s bar', () => {
  function barControlsOf(markup: string): MarkupElement {
    return MarkupTree.onlyElementIn(MarkupTree.parse(markup), MarkupTree.withClass('gaia-forge-frame-bar-controls'));
  }

  function buttonLabelsOf(controls: MarkupElement): string[] {
    return MarkupTree.elementsIn(controls, MarkupTree.withRole('button')).map(MarkupTree.textOf);
  }

  test('holds Pause, Stop and Open in new tab, and nothing more', () => {
    expect(buttonLabelsOf(barControlsOf(screenMarkupOf(screenOf('B1'), 'dark')))).toEqual(['Pause', 'Stop', 'Open in new tab']);
  });
});

describe('the restart an update left pending, over the artboard it changes', () => {
  test('A1: Updated; restart pending with Restart under Example Mobile App\'s callout, and the rest of A1 as drawn', () => {
    const attention = RESTART_PENDING_SCREENS[0];
    if (attention === undefined) throw new Error('A restart pending screen is missing.');
    const markup = screenMarkupOf(attention, 'dark');
    expect(attentionRowIdsOf(markup)).toEqual(['E4', '#015', 'E1', '#031', 'E2']);
    const tree = MarkupTree.parse(markup);
    expect(restartPendingStepsIn(tree)).toHaveLength(1);
    const heldLook = MarkupTree.onlyElementIn(tree, (element) => (
      MarkupTree.withClass('gaia-attention-look')(element) && ScreenMarkupChecks.elementsLabelled(element, 'Example Mobile App: Launches held.').length > 0
    ));
    const [pendingStep, ...otherPendingSteps] = restartPendingStepsIn(heldLook);
    if (pendingStep === undefined) throw new Error('Example Mobile App\'s callout holds no pending restart.');
    expect(otherPendingSteps).toEqual([]);
    expect(MarkupTree.textOf(pendingStep)).toStartWith('Updated; restart pending. Its Hephaestus runs the old code until it restarts.');
    expect(MarkupTree.elementsIn(heldLook, MarkupTree.withRole('button', 'Restart'))).toHaveLength(1);
  });

  test('A4: Updated; restart pending with Restart under Example Mobile App\'s held banner, and nothing under its row', () => {
    const forges = RESTART_PENDING_SCREENS[1];
    if (forges === undefined) throw new Error('A restart pending screen is missing.');
    const markup = screenMarkupOf(forges, 'dark');
    expect(pageTitleOf(markup)).toEqual(['Forges']);
    const tree = MarkupTree.parse(markup);
    expect(restartPendingStepsIn(tree)).toHaveLength(1);
    const heldGroup = MarkupTree.onlyElementIn(tree, MarkupTree.withClass('gaia-forges-held-group'));
    expect(restartPendingStepsIn(heldGroup)).toHaveLength(1);
    expect(MarkupTree.elementsIn(heldGroup, MarkupTree.withRole('button', 'Restart'))).toHaveLength(1);
  });
});

describe('A4 as drawn, with the forge hidden in Gaia that the five forges\' fixture does not hold', () => {
  test('counts seven registered and one hidden, folds Old Prototype under its head, and keeps Restart the held area\'s one primary', () => {
    const [forges] = HIDDEN_FORGE_SCREENS;
    if (forges === undefined) throw new Error('The hidden forge screen is missing.');
    const markup = screenMarkupOf(forges, 'dark');
    expect(textsOfClass(markup, 'gaia-forges-hidden-summary')).toEqual(['Hidden in Gaia · 1']);
    const tree = MarkupTree.parse(markup);
    expect(elementsReading(tree, 'Old Prototype').length).toBeGreaterThan(0);
    const heldGroup = MarkupTree.onlyElementIn(tree, MarkupTree.withClass('gaia-forges-held-group'));
    const primaryButton = PRIMARY_BUTTON();
    const primaries = MarkupTree.elementsIn(heldGroup, (element) => MarkupTree.carries(element, primaryButton));
    expect(primaries.map((primary) => [MarkupTree.roleOf(primary), MarkupTree.nameOf(primary)])).toEqual([['button', 'Restart']]);
  });
});

describe('the agents a network outage stopped, over the artboards that show them', () => {
  test('A1: the fleet\'s alert heads what waits, naming each forge with its own count, and the outage resume stands in the page title', () => {
    const [attention] = OUTAGE_ENDINGS_SCREENS;
    if (attention === undefined) throw new Error('An outage screen is missing.');
    const markup = screenMarkupOf(attention, 'dark');
    const [outageRow = MarkupTree.parse('')] = MarkupTree.elementsIn(MarkupTree.parse(markup), MarkupTree.withClass('gaia-attention-row'));
    expect(MarkupTree.textOf(outageRow)).toContain('3 agents stopped on a network outage');
    expect(MarkupTree.textOf(outageRow)).toContain('Example Storefront 2 · Invoice Service 1');
    expect(MarkupTree.elementsIn(MarkupTree.parse(markup), MarkupTree.withRole('button', 'Resume agents stopped by an outage'))).toHaveLength(1);
  });

  test('A4: each forge holding such agents says its own count under its row', () => {
    const forges = OUTAGE_ENDINGS_SCREENS[1];
    if (forges === undefined) throw new Error('An outage screen is missing.');
    expect(textsOfClass(screenMarkupOf(forges, 'dark'), 'gaia-forges-row-outage')).toEqual([
      '2 agents stopped on a network outage',
      '1 agent stopped on a network outage',
    ]);
  });
});

describe('a crashed forge in place, which no artboard draws', () => {
  test('off after its crash: the alert with the registry\'s crash summary and Start, and no board read', () => {
    const [crashed] = CRASHED_FORGE_SCREENS;
    if (crashed === undefined) throw new Error('A crashed forge\'s screen is missing.');
    const markup = screenMarkupOf(crashed, 'dark');
    expect(markup).toContain('Forge crashed');
    expect(markup).toContain('hephaestus · TypeError: Cannot read properties of undefined');
    expect(MarkupTree.elementsIn(MarkupTree.parse(markup), MarkupTree.withRole('button', 'Start'))).toHaveLength(1);
    expect(markup).not.toContain('How long should a password reset link stay valid?');
  });

  test('started again: its crash log open in place of Show log, with the error, the jobs active then and the tail of its log', () => {
    const started = CRASHED_FORGE_SCREENS[1];
    if (started === undefined) throw new Error('A crashed forge\'s screen is missing.');
    const markup = screenMarkupOf(started, 'dark');
    expect(markup).toContain('Crash log 1');
    expect(markup).toContain('Hephaestus crashed in pass 412: TypeError.');
    expect(MarkupTree.elementsIn(MarkupTree.parse(markup), MarkupTree.withRole('button', 'Show log'))).toEqual([]);
  });
});

describe('the warnings of monitor contract 2, over the artboard that shows each', () => {
  test('A1: a failed restart is Invoice Service\'s error look, in the forge\'s own sentence with Open, before the two looks A1 draws', () => {
    const [attention] = MONITOR_WARNING_SCREENS;
    if (attention === undefined) throw new Error('A monitor warning screen is missing.');
    const markup = screenMarkupOf(attention, 'dark');
    expect(attentionRowIdsOf(markup)).toEqual(['E4', '#015', 'E1', '#031', 'E2']);
    const looks = MarkupTree.elementsIn(MarkupTree.parse(markup), MarkupTree.withClass('gaia-attention-look'));
    expect(looks).toHaveLength(3);
    const [restartLook = MarkupTree.parse('')] = looks;
    expect(ScreenMarkupChecks.elementsLabelled(restartLook, 'Invoice Service: Restart failed.')).toHaveLength(1);
    expect(MarkupTree.textOf(restartLook)).toContain(RESTART_FAILED_SENTENCE);
    expect(MarkupTree.elementsIn(restartLook, MarkupTree.withRole('link', 'Open'))).toHaveLength(1);
  });

  test('A4: an Assistant that cannot come up is a notice under Research Wiki\'s row, in Gaia\'s words', () => {
    const forges = MONITOR_WARNING_SCREENS[1];
    if (forges === undefined) throw new Error('A monitor warning screen is missing.');
    const markup = screenMarkupOf(forges, 'dark');
    expect(textsOfClass(markup, 'gaia-forges-row-notice')).toEqual([ASSISTANT_DOWN_SENTENCE]);
  });

  test('A3: the usage line names when the current window resets, under the limit', () => {
    const activity = ARTBOARD_SCREENS.find((screen) => screen.artboard === 'A3');
    if (activity === undefined) throw new Error('No screen paints artboard A3.');
    const markup = screenMarkupOf(activity, 'dark');
    expect(textsOfClass(markup, 'gaia-activity-usage-line')).toEqual(['under its limit · window resets 16:00']);
    const usageLine = MarkupTree.onlyElementIn(MarkupTree.parse(markup), MarkupTree.withClass('gaia-activity-usage-line'));
    expect(usageLine.source).toEndWith(`window resets ${MarkupTree.drawnMarkupOf(createElement(Stamp, { shortText: '16:00' }))}</p>`);
  });
});

describe('C3, the launcher\'s splash, opened as the file it is', () => {
  const splashText = readFileSync(SPLASH_PAGE_PATH, 'utf8');

  test('is shown at both steps C3 draws, in both themes, at C3\'s size, from its own artboard source', () => {
    expect(SPLASH_SCREENS.map((screen) => [screen.artboard, screen.designFile, screen.step])).toEqual([
      ['C3', 'Splash.dc.html', 'starting'],
      ['C3', 'Splash.dc.html', 'opening'],
    ]);
    expect(SPLASH_SIZE_PIXELS).toEqual({ width: 900, height: 560 });
    const addresses = SPLASH_SCREENS.flatMap((screen) => SCREEN_THEMES.map((theme) => new URL(splashScreenAddressOf(screen, theme))));
    expect(addresses.map((address) => [address.protocol, address.searchParams.get('theme'), address.hash])).toEqual([
      ['file:', 'light', '#step=starting'],
      ['file:', 'dark', '#step=starting'],
      ['file:', 'light', '#step=opening'],
      ['file:', 'dark', '#step=opening'],
    ]);
  });

  test('draws the very mark the page draws, at the splash\'s size', () => {
    expect(splashText).toContain(renderToStaticMarkup(createElement(GaiaMark, { sizePixels: SPLASH_MARK_SIZE_PIXELS })));
  });

  test('paints the mark with the page\'s own rules for it, since a file page links no gaia.css', () => {
    const markRules = (STYLESHEETS[1] ?? '').split('\n').filter((line) => line.startsWith('.gaia-mark'));
    expect(markRules.length).toBeGreaterThan(0);
    for (const markRule of markRules) expect(splashText).toContain(markRule);
  });
});

/** What each documents artboard shows that no other does, in the words the page draws. */
const TICKET_DOCUMENT_SCREEN_STATES: Readonly<Record<string, readonly string[]>> = {
  1:  ['Reading package.json for C2', 'Sign off spec.md', 'Example Storefront›Tickets›In draft›#004 Account pages dark mode›spec.md'],
  2:  ['C3 · § 2 Outcome · line 11 · Preview', 'The agent gets the quote, its section and lines 9–13.'],
  3:  ['C3 · lines 17–23 · Code', '§ 3 Behaviour › mermaid block Theme flow'],
  4:  ['Spec agent proposes · line 29 only', 'Waiting on you · 1 edit to review', '1 edit proposed'],
  5:  ['Replying to C3 · started on v5', 'Queue ⌘↵', 'Queued for the agent', 'Editing', 'You changed line 34 while the agent works.'],
  6:  ['C3 · § 3 Behaviour · line 20 · Preview', 'The agent gets the node, its section and lines 18–22.'],
  11: [
    'Next waiting on you ›',
    '1 question open',
    'E7 · § 3 Behaviour · line 16',
    'Does this ticket add the saved theme choice?',
    'The answer goes on the ticket and to the agent.',
    'Or answer in your own words',
    'You answered Keep their colours, as A4 says',
    '✓ E8',
    'Waiting on your 1 answer · reads v4',
  ],
  ED3: ['test-criteria.md', '7d02', 'Changes since 51ab', 'Test criteria ran again · +2, ~1', 'Editing agent', 'C1', 'Sign off test-criteria.md'],
  ED7: [
    'Changes since 51ab',
    'Editing agent proposes · line 3 only',
    '1 edit proposed',
    'Waiting on you · 1 edit to review',
    'Apply or discard the agent\'s edit first',
  ],
};

describe('the ticket document screens', () => {
  test('artboards 1 to 6, 11, ED3 and ED7 are each painted once', () => {
    expect(TICKET_DOCUMENT_SCREENS.map((screen) => screen.artboard)).toEqual([1, 2, 3, 4, 5, 6, 11, 'ED3', 'ED7']);
  });

  test('each screen shows the state its artboard draws', () => {
    for (const screen of TICKET_DOCUMENT_SCREENS) {
      const text = MarkupTree.textOf(MarkupTree.parse(ticketDocumentScreenMarkupOf(screen)));
      for (const shown of TICKET_DOCUMENT_SCREEN_STATES[String(screen.artboard)] ?? []) expect([screen.artboard, text.includes(shown)]).toEqual([screen.artboard, true]);
    }
  });

  test('a screen holds no colour of its own, and its document names its theme and links the documents\' stylesheet', () => {
    for (const screen of TICKET_DOCUMENT_SCREENS) {
      for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(ticketDocumentScreenMarkupOf(screen))) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
      for (const theme of SCREEN_THEMES) {
        const screenDocument = ticketDocumentScreenDocumentOf(screen, theme);
        expect([screenDocument.includes(`<html lang="en" data-theme="${theme}">`), screenDocument.includes('.board-document-page')]).toEqual([true, true]);
      }
    }
  });
});

/** What each board document artboard shows, in the words the page draws. */
const TICKETS_SCREEN_STATES: Readonly<Record<string, readonly string[]>> = {
  'Tickets, In draft': [
    'Opens on In draft while something there waits on you.',
    'Account area changes',
    'Waiting on you · 2 questions',
    'Approve spec v3',
    '2 questions from the spec agent',
    'Approve plan v1',
    'Agent writing',
    'spec agent',
    '18k tokens',
    '4m 12s',
  ],
  'Tickets, Active':                           ['Asks E2', 'J3 builder asks you', 'J2 builder · 84k tokens', 'Waits on #012', 'ready 09:40'],
  'Tickets, Finished':                         ['Wishlist sharing', 'today 13:05', 'Abandoned', '35 earlier tickets · ', 'show all'],
  'Tickets, In draft on the one-ticket route': ['Ticket to review', 'Review ticket', '✓ Shape', 'Ticket review', 'Draft to make ready'],
};

describe('the Tickets screens', () => {
  test('artboard 0 is painted for each segment, and In draft again on the one-ticket route', () => {
    expect(TICKETS_SCREENS.map((screen) => [screen.artboard, screen.segment])).toEqual([['0', 'in-draft'], ['0', 'active'], ['0', 'finished'], ['0', 'in-draft']]);
  });

  test('each screen shows the segment and the state its artboard draws', () => {
    for (const screen of TICKETS_SCREENS) {
      const text = MarkupTree.textOf(MarkupTree.parse(ticketsScreenMarkupOf(screen, 'light')));
      for (const shown of TICKETS_SCREEN_STATES[screen.title] ?? []) expect([screen.title, shown, text.includes(shown)]).toEqual([screen.title, shown, true]);
    }
  });

  test('a screen holds no colour of its own, and its document names its theme', () => {
    for (const screen of TICKETS_SCREENS) {
      for (const theme of SCREEN_THEMES) {
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(ticketsScreenMarkupOf(screen, theme))) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
        expect(ticketsScreenDocumentOf(screen, theme).includes(`<html lang="en" data-theme="${theme}">`)).toBe(true);
      }
    }
  });
});

/** What each setup screen shows, in the words the page draws, by its mark. */
const TRACK_SCREEN_STATES: Readonly<Record<string, readonly string[]>> = {
  T1: [
    'Ticket to review',
    'Where it lands',
    'The product owner proposes a new track: Storage engine rewrite',
    'Proposed for #232, #234, #235, #236, #237, #238, #239 too.',
    'Its branch: track-storage-engine-rewrite',
    'Make ready',
  ],
  T2: ['so I propose a new track for them, Storage engine rewrite', 'Proposed track', 'On a track', 'Move to track', 'Close intake'],
  T3: ['Tracks', '17 ahead of main · 9 behind', 'Waits on #214, #215 and #233.', 'Becomes a track after #226 lands', 'Was a track; merged to main 11:02'],
  T4: [
    'Proto-track on track-search-reindex',
    'Becomes a track after #226 lands',
    'Awaiting merge with main',
    'an earlier gate set: regates',
    '#228 waits on #219, delivered to main after main last came into this track: Bring main in to build with it.',
    'Main\'s gates and fast-forward',
  ],
};

describe('the Tracks screens', () => {
  test('T1 to T4 are each painted once, from their own artboard source', () => {
    expect(TRACK_SCREENS.map((screen) => [screen.artboard, screen.designFile])).toEqual([
      ['T1', 'Main.dc.html'],
      ['T2', 'ReviewToggle.dc.html'],
      ['T3', 'Epics.dc.html'],
      ['T4', 'Track.dc.html'],
    ]);
  });

  test('each screen shows the state its artboard draws', () => {
    for (const screen of TRACK_SCREENS) {
      const text = MarkupTree.textOf(MarkupTree.parse(trackScreenMarkupOf(screen, 'light')));
      for (const shown of TRACK_SCREEN_STATES[screen.artboard] ?? []) expect([screen.artboard, shown, text.includes(shown)]).toEqual([screen.artboard, shown, true]);
    }
  });

  test('a screen holds no colour of its own, its document names its theme, and none opens a dialog', () => {
    for (const screen of TRACK_SCREENS) {
      for (const theme of SCREEN_THEMES) {
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(trackScreenMarkupOf(screen, theme))) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
        const screenDocument = trackScreenDocumentOf(screen, theme);
        expect([screen.artboard, screenDocument.includes(`<html lang="en" data-theme="${theme}">`), screenDocument.includes('showModal()')])
          .toEqual([screen.artboard, true, false]);
      }
    }
  });
});

/** What each screen of a ticket's artifacts shows, in the words the page draws, by its mark. */
const TICKET_ARTIFACTS_SCREEN_STATES: Readonly<Record<string, readonly string[]>> = {
  'TK1': ['Waiting on you · 2h 0m',
    'Approve the plan and test criteria',
    'Ticket phase',
    'You must sign off',
    '1 of 4 signed off',
    'Signed off by you at 4f1c · today 08:25',
    'Version 7d02 · delivered by Test criteria, today 08:27',
    'Signed off at 51ab · changed since',
    '+2, ~1',
    'illustration-*.html 2 files',
    'Also available',
    'notes-*.md 1 file',
    'Sign-offs on this ticket',
    'You signed off spec.md',
    'Test criteria ran again',
    'Send findings to the planner',
    'Made from: ticket version 2b7e · plan.md version 4f1c · main at 3e1b77',
    'Sign off all'],
  'TK3': ['This file changed.', 'Look at the new version.', 'Version e4a7 · delivered by Test criteria, today 09:28', '+2, ~2'],
  'TK4': ['Going on to Build', '4 of 4 signed off', 'Every file is signed off'],
  'TK7': ['1 of 3 signed off',
    'illustration-*.html 1 file · 1 withdrawn',
    'Withdrawn',
    'Plan\'s delivery of today 09:20 no longer holds it · version 0b5d stays readable',
    'illustration-2.html withdrawn; version 0b5d kept'],
  'TK2': ['Tickets',
    '#142 · Retry failed webhook deliveries',
    'File',
    'Delivered',
    'Sign-off',
    'Ticket',
    'Build',
    'Version 2b7e · Spec, yesterday 15:40',
    '2 earlier versions',
    'Signed off by you at 2b7e',
    'Also available',
    'Kept by forge',
    'Not delivered yet · Builder',
    'Preview',
    'Stored in: Files',
    'Builder',
    'Build phase',
    'After the merge',
    'Not delivered yet · Changelog note',
    'Version 7d02 · Test criteria, today 08:27'],
  'TK2-earlier-version': ['Reviewer', 'Review phase', 'security-report.md', 'Version 5e6f · Security scan, today 08:58'],
  'TK5':                 ['Draft',
    'Ticket phase',
    'Not delivered yet · Test criteria',
    'Not delivered yet · Spec',
    'Not delivered yet · Plan, any number',
    'Not delivered yet · Plan, at least one, at most 5'],
  'TK6':         ['test-criteria.md no longer matches its record', 'Its content was changed outside forge after version 7d02.', 'Open the ticket\'s folder', 'Damaged'],
  'TK6-meta':    ['meta.json no longer matches its record', 'No run of this ticket starts until the change is undone.', 'Open the ticket\'s folder'],
  'TK6-storage': ['The ticket\'s storage cannot be reached', 'No run of this ticket starts until the storage can be reached again.'],
  'TK8':         ['Waiting on you',
    'Ticket phase',
    'Test criteria could not run',
    'It ended without delivering test-criteria.md. Nothing runs it again by itself: the ticket waits here until you run it again or move the ticket past it.',
    'Move past Test criteria',
    'Run Test criteria again',
    'Not delivered',
    'Version 8c3d · Plan, today 09:05'],
  'TK9': ['Waiting on you · 20m',
    'Approve the code',
    'Merge phase',
    'This branch is 3 commits behind main.',
    'Bring up to date first',
    'Review it as it is',
    'The Reviewer merges main into this branch and the review gates run again. Your review starts after that.',
    'The code of the ticket',
    'Branch frg-142-retry-webhooks · at 5c2a91',
    'Build gates passed',
    'Review gates passed',
    '3 commits',
    '4 files changed +165 −15',
    'Open the diff'],
  'TK9-diff': ['Close the diff', 'src/webhooks/RetrySchedule.ts', '+    await this.sendWithRetries(delivery);', '-    await this.send(delivery);'],
  'TK10':     ['Being brought up to date',
    'Your review starts when the branch is up to date.',
    'The Reviewer is merging main',
    'Build gates passed',
    'Review gates',
    'typecheck',
    'Waiting'],
  'TK10-gates-running': ['Review gates', 'Passed', 'Running'],
  'TK11':               ['Up to date with main · review gates passed at 3f8e20',
    'Notes, kept with the ticket',
    'Optional',
    'I shortened the first retry delay',
    'Kept as code-approval-notes-1.md when you approve, written or empty.',
    'Approve the code',
    'Approving takes the latest commit of this branch, your own changes included.',
    'Start the retry delay at 30 seconds',
    'Log each failed attempt with its endpointReviewer'],
  'TK13': ['Review 2',
    'Main changed after you approved.',
    'Up to date with main · merge gates passed',
    'Signed off at e07b44 in review 1 · changed since',
    '2 commits, 2 files',
    'Resolve the conflict in the delivery worker',
    '2 files changed by the agent +612 −188',
    'Show the whole change: 5 commits, 4 files',
    'code-approval-notes-1.md',
    'You approved the code',
    'Asked again',
    'Kept as code-approval-notes-2.md when you approve, written or empty.'],
  'TK8-said-no': ['Merge phase', 'Staging smoke said no', 'The checkout page answered 502 on staging.', 'Run Staging smoke again', 'Accept the red'],
};

describe('the ticket\'s artifacts screens', () => {
  test('TK1 to TK13 are each painted once from their own artboard source, but TK12, drawn for later, with the variants no artboard draws', () => {
    expect(TICKET_ARTIFACTS_SCREENS.map((screen) => [screen.mark, screen.designFile])).toEqual([
      ['TK1', 'colour-PG-TicketSignoff.dc.html'],
      ['TK2', 'colour-PA-TicketArtifacts.dc.html'],
      ['TK2-earlier-version', null],
      ['TK5', 'colour-PB-TicketNothingDelivered.dc.html'],
      ['TK6', 'colour-PC-TicketRecordDamaged.dc.html'],
      ['TK6-meta', null],
      ['TK6-storage', null],
      ['TK3', 'colour-PB-TicketSignoffChanged.dc.html'],
      ['TK4', 'colour-PB-TicketSignoffAllSigned.dc.html'],
      ['TK7', 'colour-PC-FileWithdrawn.dc.html'],
      ['TK8', 'colour-PC-HookCouldNotRun.dc.html'],
      ['TK8-said-no', null],
      ['TK9', 'colour-PC-CodeApproval.dc.html'],
      ['TK9-diff', null],
      ['TK10', 'colour-PC-CodeApprovalUpdating.dc.html'],
      ['TK10-gates-running', null],
      ['TK11', 'colour-PC-CodeApprovalNotes.dc.html'],
      ['TK13', 'colour-PC-CodeApprovalAfterMerge.dc.html'],
    ]);
  });

  test('each screen shows the state its artboard draws, a damaged, held or waiting one and a file changed while open under its alert', () => {
    for (const screen of TICKET_ARTIFACTS_SCREENS) {
      const tree = MarkupTree.parse(ticketArtifactsScreenMarkupOf(screen, 'light'));
      const text = MarkupTree.textOf(tree);
      for (const shown of TICKET_ARTIFACTS_SCREEN_STATES[screen.mark] ?? []) expect([screen.mark, shown, text.includes(shown)]).toEqual([screen.mark, shown, true]);
      const isAlerted = screen.mark.startsWith('TK6') || screen.mark.startsWith('TK8') || screen.mark === 'TK3';
      expect([screen.mark, MarkupTree.elementsIn(tree, MarkupTree.withRole('alert')).length]).toEqual([screen.mark, isAlerted ? 1 : 0]);
    }
  });

  test('a screen holds no colour of its own, its document names its theme, and both themes paint the same words', () => {
    for (const screen of TICKET_ARTIFACTS_SCREENS) {
      const texts = SCREEN_THEMES.map((theme) => {
        const markup = ticketArtifactsScreenMarkupOf(screen, theme);
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(markup)) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
        expect([screen.mark, ticketArtifactsScreenDocumentOf(screen, theme).includes(`<html lang="en" data-theme="${theme}">`)]).toEqual([screen.mark, true]);
        return MarkupTree.textOf(MarkupTree.parse(markup)).replace(/Theme: \w+/, '');
      });
      expect([screen.mark, texts[0] === texts[1]]).toEqual([screen.mark, true]);
    }
  });
});

describe('the ticket\'s form and the board\'s inbox, which no artboard draws', () => {
  test('the form shows the ticket\'s hook points, and the inbox opens over the board with what waits on User', () => {
    const texts = BOARD_PART_SCREENS.map((screen) => MarkupTree.textOf(MarkupTree.parse(boardPartScreenMarkupOf(screen, 'light'))));
    expect(texts.map((text) => [text.includes('After Approve the code'), text.includes('Staging smoke')])).toEqual([[true, true], [true, true], [false, false]]);
    const inboxesOf = (screen: (typeof BOARD_PART_SCREENS)[number]) => MarkupTree.elementsIn(
      MarkupTree.parse(boardPartScreenMarkupOf(screen, 'light')),
      MarkupTree.withRole('dialog', 'Waiting on User'),
    );
    const inboxes = BOARD_PART_SCREENS.map((screen) => inboxesOf(screen).length);
    expect(inboxes).toEqual([0, 0, 1]);
  });

  test('a screen holds no colour of its own, its document names its theme, and both themes paint the same words', () => {
    for (const screen of BOARD_PART_SCREENS) {
      const texts = SCREEN_THEMES.map((theme) => {
        const markup = boardPartScreenMarkupOf(screen, theme);
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(markup)) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
        expect([screen.title, boardPartScreenDocumentOf(screen, theme).includes(`<html lang="en" data-theme="${theme}">`)]).toEqual([screen.title, true]);
        return MarkupTree.textOf(MarkupTree.parse(markup)).replace(/Theme: \w+/, '');
      });
      expect([screen.title, texts[0] === texts[1]]).toEqual([screen.title, true]);
    }
  });
});
