/**
 * The form of "Add a repository" (`docs/design/screens.md`, "Add a repository"): the project name that follows the folder's name, when
 * "Add and start" can be sent, what the form says of a chosen folder's repository, the command it sends, and when the forge program is
 * missing.
 */
import { describe, expect, test } from 'bun:test';

import { FLEET_EMPTY }       from '../../testing/fixtures/fleet-empty.ts';
import { AddRepositoryForm } from './AddRepositoryForm.ts';

const READY = { forgeProgramIsMissing: false, addIsOnItsWay: false };

describe('the add-a-repository form', () => {
  test('names the project after the folder until User types a name, and again after User clears it', () => {
    const chosen = AddRepositoryForm.formAfterFolder(AddRepositoryForm.EMPTY_FORM, '/Users/alexexample/development/example-storefront/');
    expect(chosen.project).toBe('example-storefront');
    const typed = AddRepositoryForm.formAfterProject(chosen, 'Example Storefront');
    expect(AddRepositoryForm.formAfterFolder(typed, '/Users/alexexample/development/invoice-service').project).toBe('Example Storefront');
    const cleared = AddRepositoryForm.formAfterProject(typed, '');
    expect(cleared.project).toBe('');
    expect(AddRepositoryForm.formAfterFolder(cleared, '/Users/alexexample/development/invoice-service').project).toBe('invoice-service');
  });

  test('can send "Add and start" only with a folder, a name and a forge program, and not while an add is on its way', () => {
    const filled = AddRepositoryForm.formAfterFolder(AddRepositoryForm.EMPTY_FORM, '~/development/example-storefront');
    expect(AddRepositoryForm.addAndStartCanBeSent(filled, READY)).toBe(true);
    expect(AddRepositoryForm.addAndStartCanBeSent(AddRepositoryForm.EMPTY_FORM, READY)).toBe(false);
    expect(AddRepositoryForm.addAndStartCanBeSent(AddRepositoryForm.formAfterProject(filled, '  '), READY)).toBe(false);
    expect(AddRepositoryForm.addAndStartCanBeSent(filled, { ...READY, forgeProgramIsMissing: true })).toBe(false);
    expect(AddRepositoryForm.addAndStartCanBeSent(filled, { ...READY, addIsOnItsWay: true })).toBe(false);
  });

  test('says nothing of a typed folder\'s repository, and of a chosen folder that is its own repository', () => {
    const typed = AddRepositoryForm.formAfterFolder(AddRepositoryForm.EMPTY_FORM, '~/development/example-storefront');
    expect(AddRepositoryForm.repositoryNoteOf(typed)).toBeNull();
    const storefront = '/Users/alexexample/development/example-storefront';
    const ownRepository = AddRepositoryForm.formAfterFolder(AddRepositoryForm.EMPTY_FORM, `${storefront}/`, AddRepositoryForm.folderRepositoryOf(storefront));
    expect(AddRepositoryForm.repositoryNoteOf(ownRepository)).toBeNull();
    expect(AddRepositoryForm.addAndStartCanBeSent(ownRepository, READY)).toBe(true);
  });

  test('names the larger repository a chosen folder lies in, such as a home folder kept in git, and still lets it be added', () => {
    const insideHome = AddRepositoryForm.formAfterFolder(
      AddRepositoryForm.EMPTY_FORM, '/Users/alexexample/development/example-storefront', AddRepositoryForm.folderRepositoryOf('/Users/alexexample'),
    );
    expect(AddRepositoryForm.repositoryNoteOf(insideHome)).toEqual({ kind: 'inside-repository', repositoryRoot: '/Users/alexexample' });
    expect(AddRepositoryForm.addAndStartCanBeSent(insideHome, READY)).toBe(true);
  });

  test('warns of a chosen folder no repository holds and holds "Add and start" until another folder is chosen or typed', () => {
    const plainFolder = '/Users/alexexample/development/example-plain-folder';
    const inNone = AddRepositoryForm.formAfterFolder(AddRepositoryForm.EMPTY_FORM, plainFolder, AddRepositoryForm.folderRepositoryOf(null));
    expect(AddRepositoryForm.repositoryNoteOf(inNone)).toEqual({ kind: 'no-repository' });
    expect(AddRepositoryForm.addAndStartCanBeSent(inNone, READY)).toBe(false);
    expect(AddRepositoryForm.addAndStartCanBeSent(AddRepositoryForm.formAfterProject(inNone, 'Example Plain Folder'), READY)).toBe(false);
    expect(AddRepositoryForm.addAndStartCanBeSent(AddRepositoryForm.formAfterFolder(inNone, '~/development/example-storefront'), READY)).toBe(true);
  });

  test('sends forge-add with the folder as the root and the name, both trimmed', () => {
    const form = AddRepositoryForm.formAfterProject(AddRepositoryForm.formAfterFolder(AddRepositoryForm.EMPTY_FORM, ' ~/development/wiki '), ' Research Wiki ');
    expect(AddRepositoryForm.addCommandOf(form)).toEqual({ kind: 'forge-add', root: '~/development/wiki', project: 'Research Wiki' });
  });

  test('finds the forge program missing only when neither the settings nor Gaia know one', () => {
    expect(AddRepositoryForm.forgeProgramIsMissingIn(FLEET_EMPTY)).toBe(true);
    const chosen = { ...FLEET_EMPTY, settings: { ...FLEET_EMPTY.settings, forgeProgramPath: '/Users/alexexample/.bun/bin/forge' } };
    expect(AddRepositoryForm.forgeProgramIsMissingIn(chosen)).toBe(false);
    const found = { ...FLEET_EMPTY, gaia: { ...FLEET_EMPTY.gaia, forgeProgramInUse: '/Users/alexexample/.bun/bin/forge' } };
    expect(AddRepositoryForm.forgeProgramIsMissingIn(found)).toBe(false);
  });
});
