/**
 * Forge reaches a storage of tickets' artifacts only through its side of the port: only `TicketArtifacts.ts` calls a storage, only the listed
 * files import the port, and only the files storage's layout and the read copies name a folder inside a ticket's. Lists are exact both ways;
 * comments and specs are not scanned, testing folders only for the port's import.
 */
import { describe, expect, test } from 'bun:test';

import { repositoryRootOfThisCheckout }                                       from '../src/testing/ImportGraph.ts';
import { memoisedPerSource, programTypeScriptSources, type RepositorySource } from '../src/testing/RepositorySources.ts';

type StorageForm = 'storage-call' | 'port-import' | 'ticket-folder-name';

interface BoundaryReport {
  /** `<path>: <form>: <trimmed line>`, one per scanned occurrence outside the files allowed that form. */
  readonly violations:       readonly string[];
  /** `<form>: <path>`, one per allowed file where the form no longer stands. */
  readonly unusedAllowances: readonly string[];
}

const STORAGE_ONLY_METHODS = 'writeArtifactVersion|listArtifacts|readArtifactVersion|readStoredTicketRecord|writeTicketRecord|removeTicket|storedLocationOf|reachability';

const STORAGE_FORM_PATTERNS: Readonly<Record<StorageForm, RegExp>> = {
  'storage-call':       new RegExp(`\\.(?:${STORAGE_ONLY_METHODS})\\(`),
  // An import spread over several lines is matched on its `from` line.
  'port-import':        /\bfrom\s+['"][^'"]*\/TicketArtifactStorage\.ts['"]/,
  'ticket-folder-name': /(['"`])(?:artifacts|read-copies)\1/,
};

const STORAGE_FORMS = Object.keys(STORAGE_FORM_PATTERNS) as StorageForm[];

/** The files each form may stand in, sorted. */
const ALLOWED_FILES: Readonly<Record<StorageForm, readonly string[]>> = {
  'storage-call': ['src/services/artifact-storage/TicketArtifacts.ts'],
  'port-import':  [
    'src/services/artifact-storage/FilesTicketArtifactStorage.ts',
    'src/services/artifact-storage/InstalledArtifactStorages.ts',
    'src/services/artifact-storage/TicketArtifacts.ts',
    'src/testing/InMemoryTicketArtifactStorage.ts',
  ],
  'ticket-folder-name': ['src/services/artifact-storage/FilesTicketArtifactLayout.ts', 'src/services/artifact-storage/ReadCopyFolders.ts'],
};

function isSpec(path: string): boolean {
  return /\.spec\.tsx?$|\.dom\.tsx$/.test(path);
}

function isTestSupport(path: string): boolean {
  return path.startsWith('testing/') || path.includes('/testing/');
}

/** The port's import is held in test support too, so no helper reaches a storage around the in-memory one. */
function isScannedFor(form: StorageForm, path: string): boolean {
  return !isSpec(path) && (form === 'port-import' || !isTestSupport(path));
}

function isCommentLine(line: string): boolean {
  return ['//', '/*', '*', '#!'].some((marker) => line.startsWith(marker));
}

const formLinesOfSource = memoisedPerSource((source): readonly { form: StorageForm; line: string }[] => source.text.split('\n')
  .map((line) => line.trim())
  .filter((line) => !isCommentLine(line))
  .flatMap((line) => STORAGE_FORMS.filter((form) => STORAGE_FORM_PATTERNS[form].test(line)).map((form) => ({ form, line }))));

function boundaryReportOf(sources: readonly RepositorySource[], allowedFiles: Readonly<Record<StorageForm, readonly string[]>>): BoundaryReport {
  const violations: string[] = [];
  const formsFound = new Set<string>();
  for (const source of sources) {
    for (const { form, line } of formLinesOfSource(source)) {
      if (!isScannedFor(form, source.path)) continue;
      formsFound.add(`${form}: ${source.path}`);
      if (!allowedFiles[form].includes(source.path)) violations.push(`${source.path}: ${form}: ${line}`);
    }
  }
  const unusedAllowances = STORAGE_FORMS.flatMap((form) => allowedFiles[form].map((path) => `${form}: ${path}`)).filter((allowance) => !formsFound.has(allowance));
  return { violations, unusedAllowances };
}

const SOURCES = programTypeScriptSources(repositoryRootOfThisCheckout());

function violationsOfPlanted(path: string, plantedLine: string): readonly string[] {
  return boundaryReportOf([{ path, text: `${plantedLine}\n` }], { 'storage-call': [], 'port-import': [], 'ticket-folder-name': [] }).violations;
}

describe('the scan saw the tree', () => {
  test('it reads the storage\'s folder and the in-memory storage', () => {
    const paths = SOURCES.map((source) => source.path);
    expect(paths).toEqual(expect.arrayContaining([...new Set(Object.values(ALLOWED_FILES).flat())]));
    expect(paths.filter((path) => !isSpec(path)).length).toBeGreaterThan(400);
  });

  test('every scanned line naming a form stands in a file allowed it, and every allowed file still holds its form', () => {
    expect(boundaryReportOf(SOURCES, ALLOWED_FILES)).toEqual({ violations: [], unusedAllowances: [] });
  });

  test('each list is sorted', () => {
    for (const files of Object.values(ALLOWED_FILES)) expect(files).toEqual([...files].sort());
  });
});

describe('the lists are exact both ways', () => {
  test('a file taken off a list leaves its lines violations', () => {
    const report = boundaryReportOf(SOURCES, { ...ALLOWED_FILES, 'storage-call': [] });
    expect(report.unusedAllowances).toEqual([]);
    expect(report.violations.length).toBeGreaterThan(0);
    expect(report.violations.every((violation) => violation.startsWith('src/services/artifact-storage/TicketArtifacts.ts: storage-call: '))).toBe(true);
  });

  test('a file on a list that does not hold its form is named', () => {
    const plantedAllowance = 'src/services/artifact-storage/Planted.ts';
    const widenedFiles = { ...ALLOWED_FILES, 'ticket-folder-name': [...ALLOWED_FILES['ticket-folder-name'], plantedAllowance] };
    expect(boundaryReportOf(SOURCES, widenedFiles)).toEqual({ violations: [], unusedAllowances: [`ticket-folder-name: ${plantedAllowance}`] });
  });
});

describe('the test names each form, planted in memory', () => {
  const plantedPath = 'src/services/hephaestus/Planted.ts';

  const plantedForms: readonly (readonly [string, string, StorageForm])[] = [
    ['a version written', 'await storage.writeArtifactVersion(write);', 'storage-call'],
    ['a listing', 'const listing = await storage.listArtifacts(ticketNumber);', 'storage-call'],
    ['a version read', 'const stored = await storage.readArtifactVersion(address);', 'storage-call'],
    ['a record read', 'const stored = await installedArtifactStoragesFor(workspace)[0].readStoredTicketRecord(ticketNumber);', 'storage-call'],
    ['a record written', 'await storage.writeTicketRecord({ ticketNumber, content });', 'storage-call'],
    ['a ticket removed', 'await storage.removeTicket(ticketNumber);', 'storage-call'],
    ['a location asked', 'const folder = storage.storedLocationOf(ticketNumber);', 'storage-call'],
    ['the reachability asked', 'const answer = await storage.reachability();', 'storage-call'],
    ['the port imported', 'import type { TicketArtifactStorage } from \'../artifact-storage/TicketArtifactStorage.ts\';', 'port-import'],
    ['the from line of the port\'s import', '} from "../../services/artifact-storage/TicketArtifactStorage.ts";', 'port-import'],
    ['the versions\' folder named', 'const folder = join(ticketFolder, \'artifacts\');', 'ticket-folder-name'],
    ['the read copies\' folder named', 'const folder = `read-copies`;', 'ticket-folder-name'],
  ];

  test.each(plantedForms)('%s', (_formName, plantedLine, expectedForm) => {
    expect(violationsOfPlanted(plantedPath, plantedLine)).toEqual([`${plantedPath}: ${expectedForm}: ${plantedLine}`]);
  });

  test('every form is planted above', () => {
    expect([...new Set(plantedForms.map(([, , form]) => form))].sort()).toEqual([...STORAGE_FORMS].sort());
  });

  test('forge\'s side, a word in prose, a comment and a spec pass', () => {
    for (const plantedLine of [
      'const reading = await ticketArtifacts.readTicketRecord(ticketNumber);',
      'const location = ticketArtifacts.locationOf(ticketNumber);',
      'const advice = `List the ticket\'s artifacts`;',
      'import { createTicketArtifacts } from \'../artifact-storage/TicketArtifacts.ts\';',
    ]) {
      expect(violationsOfPlanted(plantedPath, plantedLine)).toEqual([]);
    }
    expect(violationsOfPlanted(plantedPath, '// await storage.removeTicket(ticketNumber);')).toEqual([]);
    expect(violationsOfPlanted('src/services/hephaestus/Planted.spec.ts', 'await storage.removeTicket(ticketNumber);')).toEqual([]);
  });

  test('test support may call a storage but not import the port outside its list', () => {
    expect(violationsOfPlanted('src/testing/Planted.ts', 'await storage.removeTicket(ticketNumber);')).toEqual([]);
    const plantedImport = 'import type { TicketArtifactStorage } from \'../services/artifact-storage/TicketArtifactStorage.ts\';';
    expect(violationsOfPlanted('src/testing/Planted.ts', plantedImport)).toEqual([`src/testing/Planted.ts: port-import: ${plantedImport}`]);
  });
});
