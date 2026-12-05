/**
 * The catalogue of installed files. The cases that matter: the session instructions, the reference and forge's defaults in the
 * git-ignored tracker directory, where the SessionStart hook, the skills and Hephaestus read them, and the install manifest beside what
 * it versions; and every path absolute under the root it was given, since `init` and `update` print them.
 */
import {
  isAbsolute,
  join,
  relative,
  sep
} from 'node:path';

import { expect, test }  from 'bun:test';
import { PRODUCT_NAMES } from '../src/shared/constants/ProductNames.ts';

import { installedFilePathsIn } from './InstalledFiles.ts';

const EXAMPLE_ROOT = join(sep, 'scratch', 'example-repository');

test('the session instructions, the reference and the default constitution sit in the tracker directory, the six defaults in its agents', () => {
  const paths = installedFilePathsIn(EXAMPLE_ROOT);
  expect(relative(EXAMPLE_ROOT, paths.sessionInstructions)).toBe(join(PRODUCT_NAMES.DATA_FOLDER, 'session-instructions.md'));
  expect(relative(EXAMPLE_ROOT, paths.reference)).toBe(join(PRODUCT_NAMES.DATA_FOLDER, 'reference.md'));
  expect(relative(EXAMPLE_ROOT, paths.constitutionDefault)).toBe(join(PRODUCT_NAMES.DATA_FOLDER, 'default-constitution.md'));
  const defaults = [
    paths.specInstructions,
    paths.ticketInstructions,
    paths.planInstructions,
    paths.builderInstructions,
    paths.reviewerInstructions,
    paths.reReviewInstructions,
  ].map((path) => relative(EXAMPLE_ROOT, path));
  expect(defaults).toEqual(['spec-writer', 'ticket-writer', 'planner', 'builder', 'reviewer', 're-reviewer']
    .map((fileName) => join(PRODUCT_NAMES.DATA_FOLDER, 'agents', `${fileName}.md`)));
});

test('the install manifest sits in the tracker directory, beside what it versions', () => {
  expect(installedFilePathsIn(EXAMPLE_ROOT).installManifest).toBe(join(EXAMPLE_ROOT, PRODUCT_NAMES.DATA_FOLDER, 'version.json'));
});

test('every path is absolute and under the root it was given', () => {
  const installedFilePaths = Object.values(installedFilePathsIn(EXAMPLE_ROOT));
  expect(installedFilePaths).toHaveLength(10);
  for (const installedFilePath of installedFilePaths) {
    expect(isAbsolute(installedFilePath), installedFilePath).toBe(true);
    expect(installedFilePath).toStartWith(`${EXAMPLE_ROOT}${sep}`);
  }
});
