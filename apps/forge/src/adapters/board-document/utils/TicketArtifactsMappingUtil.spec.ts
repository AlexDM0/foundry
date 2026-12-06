/**
 * A ticket's artifacts and the installed storages, mapped into the contract key for key: every deliverer, each version's number and what its
 * run made it from, a markdown file's session and none for any other file, every hold and both reachabilities, and the pipeline the ticket
 * runs on with each hook point's hooks and where it stands.
 */
import { describe, expect, test } from 'bun:test';

import type { ArtifactSessionOfFile }                                 from '../../../domain/tracker-model/@types/ArtifactSession.ts';
import type { AgentHook }                                             from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { ArtifactVersionEntry, SignOffEntry }                    from '../../../domain/tracker-model/@types/TicketRecord.ts';
import { PipelineDefinitionUtil }                                     from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineRecordMappingUtil }                                  from './PipelineRecordMappingUtil.ts';
import { TicketArtifactsMappingUtil }                                 from './TicketArtifactsMappingUtil.ts';
import type { TicketArtifactListingEntryFacts, TicketArtifactsFacts } from './TicketArtifactsMappingUtil.ts';

const FIRST_VERSION = 'a'.repeat(64);
const SECOND_VERSION = 'b'.repeat(64);
const THIRD_VERSION = 'c'.repeat(64);
const FOURTH_VERSION = 'd'.repeat(64);
const FIFTH_VERSION = 'e'.repeat(64);

const BY_AGENT: ArtifactVersionEntry = {
  entry:       'artifact-version',
  fileName:    'spec.md',
  version:     FIRST_VERSION,
  byteCount:   120,
  at:          '2026-12-01T09:00:00.000Z',
  deliveredBy: {
    kind: 'agent', rowId: 'spec', runIdentity: 'run-1', jobId: 'J4'
  },
};
const BY_SCRIPT: ArtifactVersionEntry = {
  ...BY_AGENT, version: SECOND_VERSION, at: '2026-12-01T09:10:00.000Z', deliveredBy: { kind: 'script', rowId: 'spec', runIdentity: 'run-2' },
};
const BY_PERSON: ArtifactVersionEntry = {
  ...BY_AGENT, version: THIRD_VERSION, at: '2026-12-01T09:20:00.000Z', deliveredBy: { kind: 'person', rowId: 'spec', userId: 'USER' },
};
const BY_EDIT_SESSION: ArtifactVersionEntry = {
  ...BY_AGENT, version: FOURTH_VERSION, at: '2026-12-01T09:30:00.000Z', deliveredBy: { kind: 'edit-session', rowId: 'spec', jobId: 'J9' },
};
const KEPT_BY_FORGE: ArtifactVersionEntry = {
  entry:       'artifact-version',
  fileName:    'notes.txt',
  version:     FIFTH_VERSION,
  byteCount:   8,
  at:          '2026-12-01T09:40:00.000Z',
  deliveredBy: { kind: 'kept-by-forge', rowId: 'build' },
};
const SIGN_OFF: SignOffEntry = {
  entry:         'sign-off',
  subject:       { kind: 'artifact', fileName: 'spec.md' },
  version:       THIRD_VERSION,
  userId:        'USER',
  approvalRowId: 'approve-the-spec',
  at:            '2026-12-01T09:25:00.000Z',
};

const SPEC_SESSION: ArtifactSessionOfFile = {
  messages: [{
    messageId: 'M1', text: 'Name the example page.', from: 'person', state: 'sent', queuedAt: '2026-12-01T09:31:00.000Z', deliveryNumber: 1, agentTurn: 1,
  }],
  proposals:          [],
  proposalMode:       'auto-apply',
  readyAtNumber:      4,
  freshStart:         'compact',
  nextMessageNumber:  2,
  nextCommentNumber:  1,
  nextProposalNumber: 1,
};

const DELIVERED_SPEC: TicketArtifactListingEntryFacts = {
  fileName:        'spec.md',
  group:           'ticket',
  deliveringRowId: 'spec',
  deliversEntry:   { fileName: 'spec.md', expects: { kind: 'at-least-one', atMost: 3 } },
  standing:        'delivered',
  currentVersion:  BY_EDIT_SESSION,
  earlierVersions: [BY_AGENT, BY_SCRIPT, BY_PERSON],
  signOffs:        [SIGN_OFF],
  stepStanding:    'past-its-step',
  keptByForge:     false,
  lastWrittenAt:   '2026-12-01T09:30:00.000Z',
  session:         {
    session: SPEC_SESSION, agentJobId: 'J9', textOfVersion: () => null, currentNumber: 4
  },
};
const KEPT_NOTES: TicketArtifactListingEntryFacts = {
  fileName:        'notes.txt',
  group:           'build',
  deliveringRowId: null,
  deliversEntry:   null,
  standing:        'withdrawn',
  currentVersion:  null,
  earlierVersions: [KEPT_BY_FORGE],
  signOffs:        [],
  stepStanding:    null,
  keptByForge:     true,
  lastWrittenAt:   null,
  session:         null,
};

const DEFINITION = PipelineDefinitionUtil.defaultDefinitionOf();

const SCAN_HOOK: AgentHook = {
  hookId:       'hook-1',
  name:         'Example scan',
  workDoneBy:   'agent',
  model:        'sonnet',
  effort:       'medium',
  context:      [],
  codeAccess:   'snapshot',
  delivers:     [{ fileName: 'scan.md', expects: { kind: 'exactly-one' } }],
  network:      { kind: 'does-not-reach' },
  boundTurns:   20,
  whenItSaysNo: { kind: 'never-blocks' },
};

const MADE_FROM = { files: [{ fileName: 'ticket.md', version: FIRST_VERSION }], mainCommit: '3e1b77'.padEnd(40, '0') };

/** The facts beside a listing: a ticket at the builder, filed under version 2, past a hook point whose list held the scan. */
const PIPELINE_FACTS: Omit<TicketArtifactsFacts, 'listing' | 'folder'> = {
  ticketId:         '003',
  storageAdapterId: 'files',
  currentStep:      'builder',
  pipeline:         {
    filedUnderVersion: 2,
    phases:            {
      ticketPhase: DEFINITION.ticketPhase, buildPhase: DEFINITION.buildPhase, reviewPhase: DEFINITION.reviewPhase, mergePhase: DEFINITION.mergePhase
    },
    hookPoints: [
      {
        hookPoint: 'after-the-spec-or-ticket-step', standing: 'passed', pipelineVersion: 2, hooks: [SCAN_HOOK]
      },
      {
        hookPoint: 'after-the-build', standing: 'ahead', pipelineVersion: 3, hooks: []
      },
    ],
  },
  madeFromOfVersion: (entry) => (entry.version === FIRST_VERSION ? MADE_FROM : null),
};

describe('a ticket\'s pipeline', () => {
  test('maps the phases as the record does, each hook point with its standing, its version and its hooks, and the current step', () => {
    const document = TicketArtifactsMappingUtil.ticketArtifactsOf({ ...PIPELINE_FACTS, folder: null, listing: { verdict: 'listed', entries: [] } });
    expect(document.currentStep).toBe('builder');
    expect(document.pipeline).toEqual({
      filedUnderVersion: 2,
      ...PipelineRecordMappingUtil.phasesOf(DEFINITION),
      hookPoints:        [
        {
          hookPoint: 'after-the-spec-or-ticket-step', standing: 'passed', pipelineVersion: 2, hooks: [PipelineRecordMappingUtil.hookOf(SCAN_HOOK)]
        },
        {
          hookPoint: 'after-the-build', standing: 'ahead', pipelineVersion: 3, hooks: []
        },
      ],
    });
  });
});

describe('a listed ticket', () => {
  test('maps each entry with its numbered versions by every deliverer, its sign-offs, its Delivers entry and its session, key for key', () => {
    const listing = { verdict: 'listed', entries: [DELIVERED_SPEC, KEPT_NOTES] } as const;
    const document = TicketArtifactsMappingUtil.ticketArtifactsOf({ ...PIPELINE_FACTS, folder: '/example/tickets/003', listing });
    expect(document).toEqual({
      ticketId:         '003',
      storageAdapterId: 'files',
      folder:           '/example/tickets/003',
      currentStep:      document.currentStep,
      pipeline:         document.pipeline,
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
              number: 4, version: FOURTH_VERSION, byteCount: 120, at: '2026-12-01T09:30:00.000Z', deliveredBy: { kind: 'edit-session', rowId: 'spec', jobId: 'J9' }, madeFrom: null,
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
                madeFrom: MADE_FROM,
              },
              {
                number:      2,
                version:     SECOND_VERSION,
                byteCount:   120,
                at:          '2026-12-01T09:10:00.000Z',
                deliveredBy: { kind: 'script', rowId: 'spec', runIdentity: 'run-2' },
                madeFrom:    null,
              },
              {
                number: 3, version: THIRD_VERSION, byteCount: 120, at: '2026-12-01T09:20:00.000Z', deliveredBy: { kind: 'person', rowId: 'spec', userId: 'USER' }, madeFrom: null,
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
                messageId:      'M1',
                commentNumber:  null,
                decisionId:     null,
                answer:         null,
                anchor:         null,
                placement:      null,
                orphaned:       false,
                text:           'Name the example page.',
                from:           'person',
                state:          'sent',
                queuedAt:       '2026-12-01T09:31:00.000Z',
                deliveryNumber: 1,
                agentTurn:      1,
              }],
              proposals: [],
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
        ],
      },
    });
  });

  test('maps a Delivers entry that expects exactly one with no bound', () => {
    const exactlyOne: TicketArtifactListingEntryFacts = { ...DELIVERED_SPEC, deliversEntry: { fileName: 'spec.md', expects: { kind: 'exactly-one' } } };
    const document = TicketArtifactsMappingUtil.ticketArtifactsOf({ ...PIPELINE_FACTS, folder: null, listing: { verdict: 'listed', entries: [exactlyOne] } });
    expect(document.listing.verdict === 'listed' ? document.listing.artifacts[0]?.deliversEntry : null).toEqual({ fileName: 'spec.md', expects: { kind: 'exactly-one' } });
    expect(document.folder).toBeNull();
  });
});

describe('a held ticket', () => {
  test('maps each verdict of a record that cannot be used, a damaged one with forge\'s sentence', () => {
    expect(TicketArtifactsMappingUtil.heldRecordOf({ verdict: 'absent' })).toEqual({ verdict: 'absent' });
    expect(TicketArtifactsMappingUtil.heldRecordOf({ verdict: 'damaged', problem: { code: 'seal-differs' } }))
      .toEqual({ verdict: 'damaged', reason: 'its seal does not match what it holds, so it was changed by hand' });
    expect(TicketArtifactsMappingUtil.heldRecordOf({ verdict: 'older-format', formatVersion: 0 })).toEqual({ verdict: 'older-format', formatVersion: 0 });
    expect(TicketArtifactsMappingUtil.heldRecordOf({ verdict: 'unreachable', reason: 'the disk is not mounted' }))
      .toEqual({ verdict: 'unreachable', reason: 'the disk is not mounted' });
  });

  test('is listed as held with its record in place of the files', () => {
    const listing = { verdict: 'held', reading: { verdict: 'absent' } } as const;
    const document = TicketArtifactsMappingUtil.ticketArtifactsOf({ ...PIPELINE_FACTS, folder: '/example/tickets/003', listing });
    expect(document.listing).toEqual({ verdict: 'held', record: { verdict: 'absent' } });
  });
});

describe('the installed storages', () => {
  test('map each storage with its reachability, and the board\'s choice or none', () => {
    const storages = [
      {
        adapterId: 'files', adapterName: 'Files', description: 'On this machine.', reachability: { verdict: 'reachable' }
      },
      {
        adapterId: 'shared', adapterName: 'Shared', description: 'On a share.', reachability: { verdict: 'unreachable', reason: 'the share is offline' }
      },
    ] as const;
    expect(TicketArtifactsMappingUtil.artifactStoragesOf(storages, 'files')).toEqual({
      storages: [
        {
          adapterId: 'files', adapterName: 'Files', description: 'On this machine.', reachability: { verdict: 'reachable' }
        },
        {
          adapterId: 'shared', adapterName: 'Shared', description: 'On a share.', reachability: { verdict: 'unreachable', reason: 'the share is offline' }
        },
      ],
      boardChoice: { adapterId: 'files' },
    });
    expect(TicketArtifactsMappingUtil.artifactStoragesOf([], null)).toEqual({ storages: [], boardChoice: null });
  });
});
