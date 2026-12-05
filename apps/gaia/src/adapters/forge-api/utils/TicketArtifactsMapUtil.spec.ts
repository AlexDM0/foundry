/**
 * A ticket's artifacts and the installed storages, checked against their shapes, mapped into Gaia's model and out to the page key for key:
 * every deliverer, numbered versions with what each was made from and sign-offs, a markdown file's session with every key and a hook's
 * offer, a hook named as a file's deliverer, the ticket's pipeline and current step, every held verdict and an unreachable storage.
 */
import { describe, expect, test }                                           from 'bun:test';
import type { ForgeArtifactStoragesDocument, ForgeTicketArtifactsDocument } from 'forge-contracts/TicketArtifactsDocuments';

import { DocumentShapeUtil }                               from '../../../lib/json-value/DocumentShapeUtil.ts';
import { TicketArtifactsDocumentMapUtil }                  from '../../page-api/TicketArtifactsDocumentMapUtil.ts';
import { ARTIFACT_STORAGES_SHAPE, TICKET_ARTIFACTS_SHAPE } from '../constants/TicketArtifactsShapes.ts';
import { TICKET_PIPELINE_DOCUMENT }                        from '../testing/TicketPipelineFixture.ts';
import { TicketArtifactsMapUtil }                          from './TicketArtifactsMapUtil.ts';

const FIRST_VERSION = 'a'.repeat(64);
const SECOND_VERSION = 'b'.repeat(64);
const THIRD_VERSION = 'c'.repeat(64);
const FOURTH_VERSION = 'd'.repeat(64);
const FIFTH_VERSION = 'e'.repeat(64);

const LISTED: ForgeTicketArtifactsDocument = {
  ticketId:         '003',
  storageAdapterId: 'files',
  folder:           '/example/tickets/003',
  currentStep:      'builder',
  pipeline:         TICKET_PIPELINE_DOCUMENT,
  listing:          {
    verdict:   'listed',
    artifacts: [
      {
        fileName:        'spec.md',
        group:           'ticket',
        deliveringRowId: 'spec',
        deliversEntry:   { fileName: 'spec.md', expects: { kind: 'at-least-one', atMost: 3 } },
        standing:        'delivered',
        currentVersion:  {
          number:      4,
          version:     FOURTH_VERSION,
          byteCount:   120,
          at:          '2026-12-01T09:30:00.000Z',
          deliveredBy: { kind: 'edit-session', rowId: 'spec', jobId: 'J9' },
          madeFrom:    null,
        },
        earlierVersions: [
          {
            number:      1,
            version:     FIRST_VERSION,
            byteCount:   120,
            at:          '2026-12-01T09:00:00.000Z',
            deliveredBy: {
              kind: 'agent', rowId: 'spec', runIdentity: 'run-1', jobId: 'J4'
            },
            madeFrom: { files: [{ fileName: 'ticket.md', version: FIFTH_VERSION }], mainCommit: '3e1b77'.padEnd(40, '0') },
          },
          {
            number:      2,
            version:     SECOND_VERSION,
            byteCount:   120,
            at:          '2026-12-01T09:10:00.000Z',
            deliveredBy: { kind: 'script', rowId: 'spec', runIdentity: 'run-2' },
            madeFrom:    { files: [], mainCommit: null },
          },
          {
            number:      3,
            version:     THIRD_VERSION,
            byteCount:   120,
            at:          '2026-12-01T09:20:00.000Z',
            deliveredBy: { kind: 'person', rowId: 'spec', userId: 'USER' },
            madeFrom:    null,
          },
        ],
        signOffs:      [{ version: THIRD_VERSION, approvalRowId: 'approve-the-spec', at: '2026-12-01T09:25:00.000Z' }],
        stepStanding:  'past-its-step',
        keptByForge:   false,
        lastWrittenAt: '2026-12-01T09:30:00.000Z',
        session:       {
          proposalMode:  'auto-apply',
          readyAtNumber: 4,
          freshStart:    'compact',
          agentJobId:    'J9',
          messages:      [{
            messageId:     'M1',
            commentNumber: 1,
            decisionId:    'E1',
            answer:        { question: 'Which theme?', choice: 'Dark', note: 'Keep the example tokens.' },
            anchor:        {
              view:             'preview',
              versionNumber:    3,
              lines:            { from: 4, to: 4 },
              columns:          { from: 1, to: 9 },
              sectionPath:      ['Example spec'],
              quote:            'The theme',
              surroundingLines: { from: 2, to: 6 },
              diagram:          {
                lines: { from: 4, to: 4 }, diagramKind: 'flowchart', nodeId: 'theme', nodeLabel: 'Theme'
              },
            },
            placement:      { from: 5, to: 5 },
            orphaned:       false,
            text:           'Name the theme.',
            from:           'person',
            state:          'sent',
            queuedAt:       '2026-12-01T09:31:00.000Z',
            deliveryNumber: 1,
            agentTurn:      2,
          }],
          proposals: [
            {
              proposalId: 'P1',
              jobId:      'J9',
              baseNumber: 3,
              edits:      [{
                fromLine: 4, toLine: 4, originalLines: ['The theme.'], replacementLines: ['The dark theme.']
              }],
              summary:          'Names the theme.',
              answersMessageId: 'M1',
              forSpecNumber:    null,
              state:            'proposed',
              appliedNumber:    null,
              offer:            null,
              at:               '2026-12-01T09:32:00.000Z',
              headLines:        { from: 5, to: 5 },
            },
            {
              proposalId:       'P2',
              jobId:            'J9',
              baseNumber:       4,
              edits:            [],
              summary:          'The hook made a new version from changed inputs.',
              answersMessageId: null,
              forSpecNumber:    2,
              state:            'proposed',
              appliedNumber:    null,
              offer:            {
                version:     FIFTH_VERSION,
                byteCount:   64,
                deliveredBy: {
                  kind: 'agent', rowId: 'hook-1', runIdentity: 'run-3', jobId: 'J11'
                }
              },
              at:        '2026-12-01T09:33:00.000Z',
              headLines: null,
            },
          ],
        },
      },
      {
        fileName:        'notes.txt',
        group:           'build',
        deliveringRowId: null,
        deliversEntry:   null,
        standing:        'withdrawn',
        currentVersion:  null,
        earlierVersions: [{
          number: 1, version: FIFTH_VERSION, byteCount: 8, at: '2026-12-01T09:40:00.000Z', deliveredBy: { kind: 'kept-by-forge', rowId: 'build' }, madeFrom: null,
        }],
        signOffs:      [],
        stepStanding:  null,
        keptByForge:   true,
        lastWrittenAt: null,
        session:       null,
      },
      {
        fileName:        'scan.md',
        group:           'build',
        deliveringRowId: 'hook-1',
        deliversEntry:   { fileName: 'scan.md', expects: { kind: 'exactly-one' } },
        standing:        'not-delivered-yet',
        currentVersion:  null,
        earlierVersions: [],
        signOffs:        [],
        stepStanding:    'before-its-step',
        keptByForge:     false,
        lastWrittenAt:   null,
        session:         null,
      },
    ],
  },
};

function heldWith(record: Extract<ForgeTicketArtifactsDocument['listing'], { verdict: 'held' }>['record']): ForgeTicketArtifactsDocument {
  return {
    ticketId: '003', storageAdapterId: 'files', folder: null, currentStep: 'builder', pipeline: TICKET_PIPELINE_DOCUMENT, listing: { verdict: 'held', record },
  };
}

/** What the page receives: forge's document less the person's user id, which Gaia does not carry. */
function pageDocumentOf(document: ForgeTicketArtifactsDocument): unknown {
  const { ticketArtifactsVersion, ...pageDocument } = TicketArtifactsDocumentMapUtil.ticketArtifactsDocumentOf(TicketArtifactsMapUtil.ticketArtifactsOf(document));
  expect(ticketArtifactsVersion).toBe(1);
  return pageDocument;
}

/** The page names a hook that delivers a file in a field of its own, beside a row's key, which it leaves `null` for a hook's file. */
function withHookDeliverersApart(document: ForgeTicketArtifactsDocument): unknown {
  if (document.listing.verdict !== 'listed') return document;
  const artifacts = document.listing.artifacts.map(({ deliveringRowId, ...artifact }) => {
    const isAHook = deliveringRowId?.startsWith('hook-') ?? false;
    return { ...artifact, deliveringRowId: isAHook ? null : deliveringRowId, deliveringHookId: isAHook ? deliveringRowId : null };
  });
  return { ...document, listing: { verdict: 'listed', artifacts } };
}

describe('a ticket\'s artifacts', () => {
  test('a list with every deliverer, numbered versions, sign-offs and a session fits its shape and reaches the page key for key', () => {
    expect(DocumentShapeUtil.invalidKeysOf(LISTED, TICKET_ARTIFACTS_SHAPE)).toEqual([]);
    const withoutUserId = JSON.parse(JSON.stringify(LISTED).replace(',"userId":"USER"', '')) as ForgeTicketArtifactsDocument;
    expect(pageDocumentOf(LISTED)).toEqual(withHookDeliverersApart(withoutUserId));
  });

  test('each held verdict fits its shape and reaches the page as forge sent it', () => {
    const heldDocuments = [
      heldWith({ verdict: 'absent' }),
      heldWith({ verdict: 'damaged', reason: 'its seal does not match what it holds, so it was changed by hand' }),
      heldWith({ verdict: 'older-format', formatVersion: 0 }),
      heldWith({ verdict: 'unreachable', reason: 'the disk is not mounted' }),
    ];
    for (const held of heldDocuments) {
      expect(DocumentShapeUtil.invalidKeysOf(held, TICKET_ARTIFACTS_SHAPE)).toEqual([]);
      expect(pageDocumentOf(held)).toEqual(held);
    }
  });

  test('a session\'s fresh start or an offer\'s maker this Gaia does not know does not fit the shape', () => {
    const unknownFreshStart = JSON.parse(JSON.stringify(LISTED).replace('"freshStart":"compact"', '"freshStart":"reset"')) as unknown;
    expect(DocumentShapeUtil.invalidKeysOf(unknownFreshStart, TICKET_ARTIFACTS_SHAPE)).not.toEqual([]);
    const unknownMaker = JSON.parse(JSON.stringify(LISTED).replace('"kind":"agent","rowId":"hook-1"', '"kind":"robot","rowId":"hook-1"')) as unknown;
    expect(DocumentShapeUtil.invalidKeysOf(unknownMaker, TICKET_ARTIFACTS_SHAPE)).not.toEqual([]);
  });

  test('a current step or a hook point\'s standing this Gaia does not know does not fit the shape', () => {
    expect(DocumentShapeUtil.invalidKeysOf({ ...LISTED, currentStep: 'somewhere-else' }, TICKET_ARTIFACTS_SHAPE)).not.toEqual([]);
    const unknownStanding = JSON.parse(JSON.stringify(LISTED).replace('"standing":"ahead"', '"standing":"skipped"')) as unknown;
    expect(DocumentShapeUtil.invalidKeysOf(unknownStanding, TICKET_ARTIFACTS_SHAPE)).not.toEqual([]);
  });

  test('a deliverer or a held verdict this Gaia does not know does not fit the shape', () => {
    const unknownDeliverer = JSON.parse(JSON.stringify(LISTED).replace('"kind":"edit-session"', '"kind":"robot"')) as unknown;
    expect(DocumentShapeUtil.invalidKeysOf(unknownDeliverer, TICKET_ARTIFACTS_SHAPE)).not.toEqual([]);
    expect(DocumentShapeUtil.invalidKeysOf({ ...heldWith({ verdict: 'absent' }), listing: { verdict: 'held', record: { verdict: 'lost' } } }, TICKET_ARTIFACTS_SHAPE))
      .not.toEqual([]);
  });
});

describe('the installed storages', () => {
  test('a reachable and an unreachable storage fit their shape and reach the page key for key', () => {
    const storages: ForgeArtifactStoragesDocument = {
      storages: [
        {
          adapterId: 'files', adapterName: 'Files', description: 'On this machine.', reachability: { verdict: 'reachable' }
        },
        {
          adapterId: 'shared', adapterName: 'Shared', description: 'On a share.', reachability: { verdict: 'unreachable', reason: 'the share is offline' }
        },
      ],
      boardChoice: { adapterId: 'files' },
    };
    expect(DocumentShapeUtil.invalidKeysOf(storages, ARTIFACT_STORAGES_SHAPE)).toEqual([]);
    const { ticketArtifactsVersion, ...pageDocument } = TicketArtifactsDocumentMapUtil.artifactStoragesDocumentOf(TicketArtifactsMapUtil.artifactStoragesOf(storages));
    expect(ticketArtifactsVersion).toBe(1);
    expect<unknown>(pageDocument).toEqual(storages);
  });
});
