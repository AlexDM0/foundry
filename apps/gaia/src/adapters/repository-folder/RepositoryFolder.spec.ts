/**
 * The repository that holds a folder, read from `.git` entries under a scratch folder that stands as the ceiling, since the scratch root
 * itself lies inside this repository's checkout.
 */
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join }                                   from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import { createScratchDirectory, removeScratchPath } from '../../testing/ScratchRoot.ts';
import { RepositoryFolder }                          from './RepositoryFolder.ts';

let scratchFolder = '';

beforeEach(() => {
  scratchFolder = realpathSync(createScratchDirectory('repository-folder'));
});

afterEach(() => {
  removeScratchPath(scratchFolder);
});

describe('the repository that holds a folder', () => {
  test('is the folder itself when it holds a .git folder', () => {
    const repository = join(scratchFolder, 'example-storefront');
    mkdirSync(join(repository, '.git'), { recursive: true });
    expect(RepositoryFolder.repositoryRootOf(repository, scratchFolder)).toBe(repository);
  });

  test('is the nearest folder above it with a .git entry, a worktree\'s .git file included', () => {
    const repository = join(scratchFolder, 'example-home');
    const project = join(repository, 'development', 'example-project');
    mkdirSync(project, { recursive: true });
    writeFileSync(join(repository, '.git'), 'gitdir: /example/main/.git/worktrees/example-home\n');
    expect(RepositoryFolder.repositoryRootOf(project, scratchFolder)).toBe(repository);
  });

  test('is none when no folder up to the ceiling holds a .git entry, or the folder is gone', () => {
    const plainFolder = join(scratchFolder, 'example-plain-folder');
    mkdirSync(plainFolder);
    expect(RepositoryFolder.repositoryRootOf(plainFolder, scratchFolder)).toBeNull();
    expect(RepositoryFolder.repositoryRootOf(join(scratchFolder, 'example-gone-folder'), scratchFolder)).toBeNull();
  });
});

describe('a folder on this machine', () => {
  test('exists as a folder, not as a file or when gone', () => {
    const file = join(scratchFolder, 'example-file');
    writeFileSync(file, '');
    expect(RepositoryFolder.folderExists(scratchFolder)).toBe(true);
    expect(RepositoryFolder.folderExists(file)).toBe(false);
    expect(RepositoryFolder.folderExists(join(scratchFolder, 'example-gone-folder'))).toBe(false);
  });
});
