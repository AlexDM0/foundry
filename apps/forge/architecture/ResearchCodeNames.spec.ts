/**
 * A util the research documents name must exist under that name: each `<Name>Util.<member>` in forge's `docs/research/` and the workspace
 * root's `docs/research/` is a member of forge's exported util of that name, and each `<Name>Util.ts` is one of forge's files, so a rename
 * or removal corrects the research in the same change. A `.spec.ts` path is the spec citations' check, not this one.
 */
import { readFileSync }   from 'node:fs';
import { basename, join } from 'node:path';

import { describe, expect, test } from 'bun:test';

import { repositoryRootOfThisCheckout } from '../src/testing/ImportGraph.ts';
import { workspaceRootOfProgram }       from '../src/testing/RepositorySources.ts';

const UTIL_NAME = /(?<![\w.-])([A-Z]\w*Util)\.([A-Za-z]\w*)(?![\w-]|\.\w)/g;
const FILE_EXTENSIONS = new Set(['ts', 'tsx']);
const RESEARCH_DOCUMENTS_GLOB = 'docs/research/**/*.{md,html}';
const SOURCE_GLOB = '{src,cli,talos}/**/*Util.ts';
const WORKSPACE_LABEL = '<workspace>/';

interface ResearchDocument {
  readonly path: string;
  readonly text: string;
}

interface UtilSource {
  readonly name: string;
  readonly text: string;
}

interface NamedUtil {
  readonly util:   string;
  readonly member: string | null;
}

function namedUtilsOf(text: string): NamedUtil[] {
  return [...text.matchAll(UTIL_NAME)].map((match) => {
    const member = match[2] ?? '';
    return { util: match[1] ?? '', member: FILE_EXTENSIONS.has(member) ? null : member };
  });
}

function utilDeclaresMember(source: UtilSource, member: string): boolean {
  const exportStart = source.text.indexOf(`export const ${source.name} `);
  return exportStart !== -1 && new RegExp(`\\b${member}\\b`).test(source.text.slice(exportStart));
}

function unknownNamesOf(document: ResearchDocument, sourcesByName: ReadonlyMap<string, UtilSource>): string[] {
  return [...new Set(namedUtilsOf(document.text).flatMap(({ util, member }) => {
    const source = sourcesByName.get(util);
    if (source === undefined) return [`${document.path} names ${util}${member === null ? '.ts' : `.${member}`}`];
    if (member !== null && !utilDeclaresMember(source, member)) return [`${document.path} names ${util}.${member}`];
    return [];
  }))];
}

function researchDocumentsIn(root: string, label: string): ResearchDocument[] {
  return [...new Bun.Glob(RESEARCH_DOCUMENTS_GLOB).scanSync({ cwd: root })].sort()
    .map((path) => ({ path: `${label}${path}`, text: readFileSync(join(root, path), 'utf8') }));
}

function utilSourcesOf(programRoot: string): Map<string, UtilSource> {
  return new Map([...new Bun.Glob(SOURCE_GLOB).scanSync({ cwd: programRoot })]
    .filter((path) => !path.includes('/testing/'))
    .map((path) => {
      const name = basename(path, '.ts');
      return [name, { name, text: readFileSync(join(programRoot, path), 'utf8') }];
    }));
}

const PROGRAM_ROOT = repositoryRootOfThisCheckout();
const DOCUMENTS = [...researchDocumentsIn(PROGRAM_ROOT, ''), ...researchDocumentsIn(workspaceRootOfProgram(PROGRAM_ROOT), WORKSPACE_LABEL)];
const SOURCES_BY_NAME = utilSourcesOf(PROGRAM_ROOT);

describe('the research documents name only utils that exist', () => {
  test('the scan reads util names in forge\'s research and in the workspace root\'s', () => {
    const namingDocuments = DOCUMENTS.filter((document) => namedUtilsOf(document.text).length > 0);
    expect(namingDocuments.some((document) => !document.path.startsWith(WORKSPACE_LABEL))).toBe(true);
    expect(namingDocuments.some((document) => document.path.startsWith(WORKSPACE_LABEL))).toBe(true);
  });

  test('every util member and util file a research document names is one of forge\'s', () => {
    expect(DOCUMENTS.flatMap((document) => unknownNamesOf(document, SOURCES_BY_NAME))).toEqual([]);
  });

  test('a planted research text naming a removed util, a missing member and a missing file is named for each', () => {
    const sources = new Map([['PipelineDefinitionUtil', { name: 'PipelineDefinitionUtil', text: 'export const PipelineDefinitionUtil = Object.freeze({ contentHashOf });' }]]);
    const planted = {
      path: 'docs/research/Planted.md',
      text: '`PipelineUtil.contentHashOf`, `PipelineDefinitionUtil.contentHashOf`, `PipelineDefinitionUtil.versionOf` and `GoneUtil.ts`.\n',
    };
    expect(unknownNamesOf(planted, sources)).toEqual([
      'docs/research/Planted.md names PipelineUtil.contentHashOf',
      'docs/research/Planted.md names PipelineDefinitionUtil.versionOf',
      'docs/research/Planted.md names GoneUtil.ts',
    ]);
  });

  test('a spec path and a longer name are no util name, while a util file in a path is one', () => {
    expect(namedUtilsOf('`HashUtil.spec.ts`, `NotAUtility.x`, `src/lib/HashUtil.ts`')).toEqual([{ util: 'HashUtil', member: null }]);
  });
});
