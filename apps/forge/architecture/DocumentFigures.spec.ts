/**
 * The documents' figures draw today's tickets: no SVG source under `docs/figures/` and no alt text of a figure in `README.md` or `docs/`
 * names a retired status or ticket kind, and each SVG source has its PNG beside it at the size `.readme-graphics/render-diagrams.py`
 * renders, so a redrawn source is rendered again in the same change. A figure with no SVG source is held only through its alt text.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';

import { describe, expect, test } from 'bun:test';

import { repositoryRootOfThisCheckout } from '../src/testing/ImportGraph.ts';

const RENDER_SCALE = 2;
const PNG_WIDTH_OFFSET_BYTES = 16;
const PNG_HEIGHT_OFFSET_BYTES = 20;
const FIGURE_ALT_TEXT = /!\[([^\]]*)\]\(([^)]*figures\/[^)]*\.png)\)/g;
const VIEW_BOX = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/;
const RETIRED_WORDS: readonly RegExp[] = [
  /\bpending\b/i,
  /\bgroup ticket\b/i,
  /\brelease ticket\b/i,
  /\bgroup branch\b/i,
  /\bits release\b/i,
  /\bgroup-(?:&lt;|<)name/i,
];

interface FigureText {
  readonly path: string;
  readonly text: string;
}

function retiredWordsIn(figureText: FigureText): string[] {
  return RETIRED_WORDS.filter((word) => word.test(figureText.text)).map((word) => `${figureText.path} says ${word.source}`);
}

function altTextsOf(path: string, text: string): FigureText[] {
  return [...text.matchAll(FIGURE_ALT_TEXT)].map((match) => ({ path: `${path} on ${match[2] ?? ''}`, text: match[1] ?? '' }));
}

function pngSizeOf(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(PNG_WIDTH_OFFSET_BYTES), height: view.getUint32(PNG_HEIGHT_OFFSET_BYTES) };
}

function renderedSizeMismatchOf(svgPath: string, svgText: string, pngBytes: Uint8Array): string | null {
  const viewBox = VIEW_BOX.exec(svgText);
  if (viewBox === null) return `${svgPath} has no viewBox`;
  const expected = { width: Number(viewBox[1]) * RENDER_SCALE, height: Number(viewBox[2]) * RENDER_SCALE };
  const actual = pngSizeOf(pngBytes);
  return actual.width === expected.width && actual.height === expected.height
    ? null
    : `${svgPath} renders ${expected.width}x${expected.height}, its PNG is ${actual.width}x${actual.height}`;
}

const PROGRAM_ROOT = repositoryRootOfThisCheckout();
const SVG_PATHS = [...new Bun.Glob('docs/figures/**/*.svg').scanSync({ cwd: PROGRAM_ROOT })].sort();
const DOCUMENT_PATHS = ['README.md', ...[...new Bun.Glob('docs/**/*.md').scanSync({ cwd: PROGRAM_ROOT })].sort()];
const readText = (path: string): string => readFileSync(join(PROGRAM_ROOT, path), 'utf8');

describe('the documents\' figures draw today\'s tickets', () => {
  test('the scan reads the figure sources and the figures\' alt texts', () => {
    expect(SVG_PATHS.length).toBeGreaterThan(0);
    expect(DOCUMENT_PATHS.flatMap((path) => altTextsOf(path, readText(path))).length).toBeGreaterThan(SVG_PATHS.length);
  });

  test('no figure source and no figure alt text names a retired status or ticket kind', () => {
    const figureTexts = [
      ...SVG_PATHS.map((path) => ({ path, text: readText(path) })),
      ...DOCUMENT_PATHS.flatMap((path) => altTextsOf(path, readText(path))),
    ];
    expect(figureTexts.flatMap(retiredWordsIn)).toEqual([]);
  });

  test('each figure source has its PNG beside it at the rendered size', () => {
    const mismatches = SVG_PATHS.map((path) => renderedSizeMismatchOf(path, readText(path), readFileSync(join(PROGRAM_ROOT, path.replace(/\.svg$/, '.png')))));
    expect(mismatches.filter((mismatch) => mismatch !== null)).toEqual([]);
  });

  test('planted figure texts naming a pending status, a group ticket and a release are each named', () => {
    const planted = [
      { path: 'Planted.svg', text: '<text>Status pending</text><text>on group-&lt;name&gt;</text>' },
      ...altTextsOf('docs/Planted.md', '![A group ticket and a reviewed #A waiting for its release.](../figures/planted/one.png)\n'),
      { path: 'Kept.svg', text: '<text>Status committed, on track-&lt;key&gt;</text>' },
    ];
    expect(planted.flatMap(retiredWordsIn)).toEqual([
      'Planted.svg says \\bpending\\b',
      'Planted.svg says \\bgroup-(?:&lt;|<)name',
      'docs/Planted.md on ../figures/planted/one.png says \\bgroup ticket\\b',
      'docs/Planted.md on ../figures/planted/one.png says \\bits release\\b',
    ]);
  });

  test('a planted PNG of another size than its source renders to is named', () => {
    const header = new Uint8Array(24);
    const view = new DataView(header.buffer);
    view.setUint32(PNG_WIDTH_OFFSET_BYTES, 2000);
    view.setUint32(PNG_HEIGHT_OFFSET_BYTES, 1100);
    expect(renderedSizeMismatchOf('Planted.svg', '<svg viewBox="0 0 680 374">', header)).toBe('Planted.svg renders 1360x748, its PNG is 2000x1100');
    expect(renderedSizeMismatchOf('Kept.svg', '<svg viewBox="0 0 1000 550">', header)).toBeNull();
  });
});
