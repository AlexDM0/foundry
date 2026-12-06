/**
 * The two lists of an approval and of a hook done by User: a file stands in one list or the other, so a pick from the other list moves it;
 * the constitution is never offered to sign off; the code is offered only where it exists; a name no menu offers changes nothing.
 */
import { describe, expect, test } from 'bun:test';

import { type SignOffLists, SignOffListsModel, type SignOffOffers } from './SignOffListsModel.ts';

const OFFERS: SignOffOffers = {
  before: [
    { fileName: 'constitution.md', source: 'Added by default' },
    { fileName: 'plan.md', source: 'Plan', expects: 'exactly-one' },
    { fileName: 'notes-*.md', source: 'Plan', expects: 'at-least-one' },
  ],
  after:         [{ fileName: 'review.md', source: 'Reviewer', expects: 'exactly-one' }],
  offersTheCode: true,
};

const LISTS: SignOffLists = {
  mustSignOff: [{ kind: 'delivered-file', fileName: 'plan.md' }],
  alsoSee:     [{ kind: 'delivered-file', fileName: 'notes-*.md' }],
  showMe:      'what-changed-since-signed-off',
};

describe('a list\'s menu', () => {
  test('marks its own entries added, the other list\'s to move here, and ends with the code where it exists', () => {
    expect(SignOffListsModel.menuOf('mustSignOff', LISTS, OFFERS).map((file) => [file.fileName, file.state])).toEqual([
      ['plan.md', 'added'],
      ['notes-*.md', { movesFrom: 'You also see' }],
      ['The code of the ticket', 'add'],
    ]);
  });

  test('offers the constitution only to be seen, and no code before it exists', () => {
    const names = SignOffListsModel.menuOf('alsoSee', LISTS, { ...OFFERS, offersTheCode: false }).map((file) => file.fileName);
    expect(names).toEqual(['constitution.md', 'plan.md', 'notes-*.md']);
  });
});

describe('a pick and a removal', () => {
  test('a pick of a file of the other list moves it, so it is never in both', () => {
    const after = SignOffListsModel.listsAfterPick(LISTS, 'mustSignOff', 'notes-*.md', OFFERS);
    expect([after.mustSignOff.map(SignOffListsModel.nameOfEntry), after.alsoSee]).toEqual([['plan.md', 'notes-*.md'], []]);
  });

  test('picks the code and the constitution as their own entries', () => {
    expect(SignOffListsModel.listsAfterPick(LISTS, 'mustSignOff', 'The code of the ticket', OFFERS).mustSignOff.at(-1)).toEqual({ kind: 'the-code' });
    expect(SignOffListsModel.listsAfterPick(LISTS, 'alsoSee', 'constitution.md', OFFERS).alsoSee.at(-1)).toEqual({ kind: 'constitution' });
  });

  test('a name the menu does not offer, or one already in the list, changes nothing', () => {
    expect(SignOffListsModel.listsAfterPick(LISTS, 'mustSignOff', 'review.md', OFFERS)).toBe(LISTS);
    expect(SignOffListsModel.listsAfterPick(LISTS, 'mustSignOff', 'constitution.md', OFFERS)).toBe(LISTS);
    expect(SignOffListsModel.listsAfterPick(LISTS, 'mustSignOff', 'plan.md', OFFERS)).toBe(LISTS);
  });

  test('a removal takes the entry out of its own list alone', () => {
    expect(SignOffListsModel.listsAfterRemove(LISTS, 'alsoSee', 'notes-*.md')).toEqual({ ...LISTS, alsoSee: [] });
  });
});

describe('an entry\'s row', () => {
  test('reads the code in words, a file over who delivers it with how many, and a file nothing delivers as such', () => {
    const entries = [{ kind: 'the-code' }, { kind: 'delivered-file', fileName: 'notes-*.md' }, { kind: 'delivered-file', fileName: 'gone.md' }] as const;
    expect(SignOffListsModel.listedEntriesOf(entries, OFFERS)).toEqual([
      {
        fileName: 'The code of the ticket', deliveredBy: '', sourceLine: 'The ticket\'s branch', isNoFile: true
      },
      { fileName: 'notes-*.md', deliveredBy: 'Plan', signOffNote: ' · at least one' },
      { fileName: 'gone.md', deliveredBy: '', sourceLine: 'Delivered by nothing on this route' },
    ]);
  });
});
