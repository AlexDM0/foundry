/**
 * What a hook's Reads ask of the ticket's files: the ticket's record only where an entry names `meta.json`, never by a name a delivered
 * file could match, and the notes of the reviews of the code by their stored name.
 */
import { describe, expect, test } from 'bun:test';

import type { ContextEntry } from '../@types/Pipeline.ts';
import { HookReadsUtil }     from './HookReadsUtil.ts';

const READS: readonly ContextEntry[] = [
  { kind: 'delivered-file', fileName: 'plan.md' },
  { kind: 'constitution' },
  { kind: 'kept-by-forge', file: 'meta.json' },
];

describe('the Reads of a hook', () => {
  test('ask for the ticket\'s record where an entry names `meta.json`', () => {
    expect(HookReadsUtil.keptRecordNamesOf(READS)).toEqual(['meta.json']);
  });

  test('ask for no record where no entry names it', () => {
    expect(HookReadsUtil.keptRecordNamesOf([{ kind: 'delivered-file', fileName: 'meta.json' }])).toEqual([]);
  });

  test('name the delivered files by their names, and never the record among them', () => {
    expect(HookReadsUtil.storedFileNamesOf(READS)).toEqual(['plan.md']);
  });
});
