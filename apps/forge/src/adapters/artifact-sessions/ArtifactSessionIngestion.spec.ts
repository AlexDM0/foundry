/**
 * A ticket's session record read and written back: the bytes stay the same and no key is added, a broken file or one that names another
 * ticket is a `malformed` verdict, never a throw, and a file name that is an object's own key in JavaScript stays a key of the record.
 */
import { writeFileSync } from 'node:fs';
import { join }          from 'node:path';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { ArtifactSessionRecord }                     from '../../domain/tracker-model/@types/ArtifactSession.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { ArtifactSessionIngestion }                       from './ArtifactSessionIngestion.ts';
import { ArtifactSessionWriter }                          from './ArtifactSessionWriter.ts';

function recordWithEveryKey(): ArtifactSessionRecord {
  return {
    formatVersion: 1,
    ticketNumber:  '004',
    files:         {
      'spec.md': {
        messages: [{
          messageId:     'M1',
          commentNumber: 1,
          anchor:        {
            view:             'preview',
            versionNumber:    1,
            lines:            { from: 3, to: 3 },
            columns:          { from: 5, to: 10 },
            sectionPath:      ['Acceptance'],
            quote:            'basket',
            surroundingLines: { from: 1, to: 3 },
            diagram:          {
              lines: { from: 3, to: 3 }, diagramKind: 'flowchart', nodeId: 'A', nodeLabel: 'Basket'
            },
          },
          placement:      { from: 3, to: 3 },
          text:           'Name the total.',
          from:           'person',
          state:          'sent',
          queuedAt:       '2026-11-24T10:00:00.000Z',
          deliveryNumber: 1,
          agentTurn:      2,
        }, {
          messageId:  'M2',
          decisionId: 'E1',
          answer:     { question: 'Where does the basket keep its items?', choice: null, note: 'Ask the owner.' },
          orphaned:   true,
          text:       'Ask the owner.',
          from:       'board',
          state:      'queued',
          queuedAt:   '2026-11-24T10:06:00.000Z',
        }],
        proposals: [{
          proposalId: 'P1',
          jobId:      'J4',
          baseNumber: 1,
          edits:      [{
            fromLine: 3, toLine: 3, originalLines: ['A1. The basket shows.'], replacementLines: ['A1. The basket shows its total.']
          }],
          summary:          'Name the total',
          answersMessageId: 'M1',
          forSpecNumber:    1,
          state:            'applied',
          appliedNumber:    2,
          at:               '2026-11-24T10:05:00.000Z',
        }],
        proposalMode:       'auto-apply',
        readyAtNumber:      2,
        nextMessageNumber:  3,
        nextCommentNumber:  2,
        nextProposalNumber: 2,
      },
      'plan.md': {
        messages: [], proposals: [], proposalMode: 'ask-first', nextMessageNumber: 1, nextCommentNumber: 1, nextProposalNumber: 1
      },
    },
  };
}

const scratchFolders: string[] = [];

function scratchFolder(): string {
  const folder = createScratchDirectory('artifact-session-ingestion');
  scratchFolders.push(folder);
  return folder;
}

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

function readBack(text: string, numberInFileName = '004'): ReturnType<ArtifactSessionIngestion['read']> {
  const folder = scratchFolder();
  const filePath = join(folder, `${numberInFileName}.json`);
  writeFileSync(filePath, text);
  return new ArtifactSessionIngestion(filePath, numberInFileName).read();
}

describe('the session record', () => {
  test('a record with every optional key reads and writes back byte for byte', () => {
    const written = ArtifactSessionWriter.contentsOf(recordWithEveryKey());
    const reading = readBack(written);

    expect(reading).toEqual({ verdict: 'read', record: recordWithEveryKey() });
    expect(reading.verdict === 'read' ? ArtifactSessionWriter.contentsOf(reading.record) : '').toBe(written);
  });

  test('a record whose ticket number is not its file name is malformed', () => {
    expect(readBack(ArtifactSessionWriter.contentsOf(recordWithEveryKey()), '005')).toEqual({
      verdict: 'malformed',
      problem: {
        code: 'file-name-names-another-ticket', field: 'ticketNumber', numberInFileName: '005', storedNumber: '004'
      },
    });
  });

  test('a file named __proto__ stays a file of the record', () => {
    const record: ArtifactSessionRecord = { formatVersion: 1, ticketNumber: '004', files: {} };
    Object.defineProperty(record.files, '__proto__', {
      value:      { ...recordWithEveryKey().files['plan.md'] },
      enumerable: true,
    });
    const reading = readBack(ArtifactSessionWriter.contentsOf(record));

    expect(reading.verdict === 'read' && Object.hasOwn(reading.record.files, '__proto__')).toBe(true);
  });

  test('a missing file is malformed, never a throw', () => {
    const folder = scratchFolder();
    expect(new ArtifactSessionIngestion(join(folder, '004.json'), '004').read()).toEqual({ verdict: 'malformed', problem: { code: 'record-file-missing' } });
  });
});
