/**
 * The two lists of an approval and of a hook done by User, pure: each entry's name and source line, what each list's menu offers with a
 * file of the other list marked to move here, and the lists after a pick or a removal. A file is in one list or the other, never both.
 */
import type { BoardDeliversExpectationDocument, BoardShowMeDocument, BoardSignOffHookEntryDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { CONSTITUTION_FILE_NAME }                                                                    from '../constants/ArtifactFileNames.ts';
import type { EarlierArtifact, ListedArtifact }                                                      from './ArtifactListControl.tsx';

export type SignOffListName = 'mustSignOff' | 'alsoSee';

export interface SignOffLists {
  readonly mustSignOff: readonly BoardSignOffHookEntryDocument[];
  readonly alsoSee:     readonly BoardSignOffHookEntryDocument[];
  readonly showMe:      BoardShowMeDocument;
}

/** A file a list's menu may name, with who delivers it and, for a Delivers entry, how many it expects. */
export interface OfferedFile {
  readonly fileName: string;
  readonly source:   string;
  readonly expects?: BoardDeliversExpectationDocument['kind'];
}

/** What both menus offer: the files delivered before, those delivered after, and whether the code of the ticket exists by then. */
export interface SignOffOffers {
  readonly before:        readonly OfferedFile[];
  readonly after:         readonly OfferedFile[];
  readonly offersTheCode: boolean;
}

export const LIST_NAMES: Readonly<Record<SignOffListName, string>> = {
  mustSignOff: 'You must sign off',
  alsoSee:     'You also see',
};

export const SHOW_ME_WORDS: Readonly<Record<BoardShowMeDocument, string>> = {
  'what-changed-since-signed-off': 'What changed since the version you signed off',
  'the-whole-artifact':            'The whole artifact',
};

export const THE_CODE_OF_THE_TICKET = 'The code of the ticket';

/** Approve the code's fixed row of "You also see". */
export const NOTES_OF_EARLIER_REVIEWS = 'Notes of earlier reviews';

const THE_CODE_SOURCE = 'The ticket\'s branch';

const DELIVERED_BY_NOTHING = 'Delivered by nothing on this route';

const SIGN_OFF_NOTES: Readonly<Record<BoardDeliversExpectationDocument['kind'], string | null>> = {
  'exactly-one':  null,
  'at-least-one': ' · at least one',
  'any-number':   ' · any number',
};

function otherListOf(list: SignOffListName): SignOffListName {
  return list === 'mustSignOff' ? 'alsoSee' : 'mustSignOff';
}

function nameOfEntry(entry: BoardSignOffHookEntryDocument): string {
  if (entry.kind === 'the-code') return THE_CODE_OF_THE_TICKET;
  return entry.kind === 'constitution' ? CONSTITUTION_FILE_NAME : entry.fileName;
}

function entryOfName(name: string): BoardSignOffHookEntryDocument {
  if (name === THE_CODE_OF_THE_TICKET) return { kind: 'the-code' };
  return name === CONSTITUTION_FILE_NAME ? { kind: 'constitution' } : { kind: 'delivered-file', fileName: name };
}

function namesOf(entries: readonly BoardSignOffHookEntryDocument[]): string[] {
  return entries.map(nameOfEntry);
}

/** Each entry's row: the code in words, a file as a chip over who delivers it, with " · at least one" or " · any number". */
function listedEntriesOf(entries: readonly BoardSignOffHookEntryDocument[], offers: SignOffOffers): ListedArtifact[] {
  return entries.map((entry): ListedArtifact => {
    const fileName = nameOfEntry(entry);
    if (entry.kind === 'the-code') return {
      fileName, deliveredBy: '', sourceLine: THE_CODE_SOURCE, isNoFile: true
    };
    const offered = [...offers.before, ...offers.after].find((file) => file.fileName === fileName);
    if (offered === undefined) return { fileName, deliveredBy: '', sourceLine: DELIVERED_BY_NOTHING };
    if (entry.kind === 'constitution') return { fileName, deliveredBy: '', sourceLine: offered.source };
    const signOffNote = offered.expects === undefined ? null : SIGN_OFF_NOTES[offered.expects];
    return { fileName, deliveredBy: offered.source, ...(signOffNote === null ? {} : { signOffNote }) };
  });
}

/**
 * What a list's menu offers first: every file delivered before, then the code where it exists; an entry of this list is added, one of
 * the other list moves here. The constitution is only ever seen, since the forge refuses it to be signed off.
 */
function menuOf(list: SignOffListName, lists: SignOffLists, offers: SignOffOffers): EarlierArtifact[] {
  const ownNames = namesOf(lists[list]);
  const otherList = otherListOf(list);
  const otherNames = namesOf(lists[otherList]);
  const files = [
    ...offers.before.filter((file) => list === 'alsoSee' || file.fileName !== CONSTITUTION_FILE_NAME),
    ...(offers.offersTheCode ? [{ fileName: THE_CODE_OF_THE_TICKET, source: THE_CODE_SOURCE }] : []),
  ];
  return files.map((file): EarlierArtifact => {
    if (ownNames.includes(file.fileName)) return { fileName: file.fileName, source: file.source, state: 'added' };
    if (otherNames.includes(file.fileName)) return { fileName: file.fileName, source: file.source, state: { movesFrom: LIST_NAMES[otherList] } };
    return { fileName: file.fileName, source: file.source, state: 'add' };
  });
}

/** The lists once a name the menu offers is picked into `list`, out of the other list where it stood; any other name changes nothing. */
function listsAfterPick(lists: SignOffLists, list: SignOffListName, name: string, offers: SignOffOffers): SignOffLists {
  const offered = menuOf(list, lists, offers).find((file) => file.fileName === name);
  if (offered === undefined || offered.state === 'added') return lists;
  const otherList = otherListOf(list);
  const picked = [...lists[list], entryOfName(name)];
  const left = lists[otherList].filter((entry) => nameOfEntry(entry) !== name);
  return list === 'mustSignOff' ? { ...lists, mustSignOff: picked, alsoSee: left } : { ...lists, mustSignOff: left, alsoSee: picked };
}

function listsAfterRemove(lists: SignOffLists, list: SignOffListName, name: string): SignOffLists {
  const left = lists[list].filter((entry) => nameOfEntry(entry) !== name);
  return list === 'mustSignOff' ? { ...lists, mustSignOff: left } : { ...lists, alsoSee: left };
}

export const SignOffListsModel = Object.freeze({
  nameOfEntry,
  listedEntriesOf,
  menuOf,
  listsAfterPick,
  listsAfterRemove,
});
