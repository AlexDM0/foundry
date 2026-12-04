/**
 * The artifact kinds through the control service: a worker's hand-over answers what it stored, what is missing, empty, too large or
 * ignored, withdraws what it no longer holds and logs what the run made its files from; User's edit stores a version at the file's step
 * only.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }                                               from '../../domain/tracker-model/@types/Job.ts';
import type { TicketStatus }                                      from '../../domain/tracker-model/@types/Ticket.ts';
import type { TicketRecordEntry }                                 from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { HandedOverArtifact }                                from '../../domain/tracker-model/TicketArtifactMoves.ts';
import type { HandedOverFolder }                                  from '../../shared/@types/ArtifactHandOver.ts';
import type { ControlCommand }                                    from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }                                       from '../../shared/OperationRefusal.ts';
import { ArtifactVersionUtil }                                    from '../../shared/utils/ArtifactVersionUtil.ts';
import { boardWithAppliedVersions }                               from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, refusalDetailOf, ticketFixture } from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                                 from '../../testing/EchoedControlContext.ts';
import { ticketDocumentsFixture }                                 from '../../testing/TicketDocumentFixtures.ts';
import type { BoardTransaction }                                  from '../tracker/BoardTransaction.ts';
import type { ArtifactHandedOver }                                from './ArtifactControls.ts';
import { ControlService }                                         from './ControlService.ts';

const AT = '2026-12-02T10:00:00.000Z';
const TICKET_ID = '001';

function jobOf(overrides: Partial<Job> & Pick<Job, 'id'>): Job {
  return {
    kind:               'build',
    role:               'builder',
    ticketIds:          [TICKET_ID],
    parentJobId:        null,
    attempt:            1,
    target:             'main',
    state:              'running',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
    ...overrides,
  };
}

const BUILDER_JOB = jobOf({ id: 'J1', childInstance: 2 });

function fileOf(fileName: string, text: string): HandedOverArtifact {
  const content = new TextEncoder().encode(text);
  return {
    fileName, version: ArtifactVersionUtil.versionOf(content), byteCount: content.byteLength, content
  };
}

/** A listed folder whose reader records which files it was asked to read. */
function folderOf(files: readonly HandedOverArtifact[], tooLarge: HandedOverFolder['tooLarge'] = [], fileNamesRead: string[] = []): HandedOverFolder {
  return {
    listed:     files.map((file) => ({ fileName: file.fileName, byteCount: file.byteCount })),
    tooLarge,
    unreadable: [],
    read:       (fileNames) => {
      fileNamesRead.push(...fileNames);
      return { files: files.filter((file) => fileNames.includes(file.fileName)), unreadable: [] };
    },
  };
}

/** A board whose builder delivers summary.md and risks.md, each exactly one, and any number of notes-*.md. */
function changeOf(status: TicketStatus, entries: TicketRecordEntry[] = [], jobs: Job[] = [BUILDER_JOB]): BoardTransaction {
  const version = pipelineVersionFixture();
  version.definition.buildPhase.builder.delivers = [
    { fileName: 'summary.md', expects: { kind: 'exactly-one' } },
    { fileName: 'risks.md', expects: { kind: 'exactly-one' } },
    { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } },
  ];
  const { board } = boardWithAppliedVersions([version], {
    tickets:              [ticketFixture({ id: TICKET_ID, status, pipelineVersion: 1 })],
    ticketRecordReadings: new Map([[TICKET_ID, { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries } }]]),
    jobs,
  });
  return { board, at: AT } as unknown as BoardTransaction;
}

function handOver(change: BoardTransaction, folder: HandedOverFolder, jobId = BUILDER_JOB.id): ArtifactHandedOver {
  const command: ControlCommand = { kind: 'artifact-hand-over', jobId };
  return ControlService.apply(command, change, { ...ECHOED_CONTROL_CONTEXT, handedOverFolder: folder }).result as ArtifactHandedOver;
}

describe('a hand-over', () => {
  test('stores the two files that match, names the third missing and ignores a working file', () => {
    const change = changeOf('in-progress');
    const { handOver: answer, changed } = handOver(change, folderOf([fileOf('summary.md', 'Done.'), fileOf('notes-a.md', 'A note.'), fileOf('scratch.txt', 'Mine.')]));
    expect(changed).toBe(true);
    expect(answer).toMatchObject({
      stored: ['notes-a.md', 'summary.md'], missing: ['risks.md'], ignored: ['scratch.txt'], empty: [], tooLarge: [], withdrawn: [],
    });
    const [queued] = change.board.queuedArtifactWrites().tickets;
    expect(queued?.entries[0]).toMatchObject({
      entry:       'artifact-version',
      deliveredBy: {
        kind: 'agent', rowId: 'builder', jobId: 'J1', runIdentity: 'J1/2'
      }
    });
  });

  test('is logged as the run\'s hand-over, made from the ticket\'s files before its step at their versions and the commit its run started from', () => {
    const ticketText = '## Acceptance\n\nA1. Example.\n';
    const ticketVersion = ArtifactVersionUtil.versionOf(new TextEncoder().encode(ticketText));
    const change = changeOf('in-progress', [{
      entry: 'artifact-version', fileName: 'ticket.md', version: ticketVersion, byteCount: 28, at: AT, deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' }
    }]);
    const folder = { ...folderOf([fileOf('summary.md', 'Done.')]), runStartCommit: 'c0ffee0123456789abcdef0123456789abcdef01' };

    const { logged } = handOver(change, folder);

    expect(logged).toEqual([{
      at:       AT,
      kind:     'artifact-handed-over',
      ticketId: TICKET_ID,
      fields:   {
        jobId:       'J1',
        runIdentity: 'J1/2',
        rowId:       'builder',
        stored:      ['summary.md'],
        withdrawn:   [],
        madeFrom:    { files: [{ fileName: 'ticket.md', version: ticketVersion }], mainCommit: 'c0ffee0123456789abcdef0123456789abcdef01' },
      },
    }]);
  });

  test('reads only the files that match an entry, never a working file', () => {
    const fileNamesRead: string[] = [];
    const folder = folderOf([fileOf('summary.md', 'Done.'), fileOf('build.log', 'A long log.')], [{ fileName: 'core.dump', byteCount: 70_000_000 }], fileNamesRead);
    const { handOver: answer } = handOver(changeOf('in-progress'), folder);
    expect(fileNamesRead).toEqual(['summary.md']);
    expect(answer).toMatchObject({ stored: ['summary.md'], ignored: ['build.log', 'core.dump'], tooLarge: [] });
  });

  test('names an empty file, and a too large file in place of its missing entry', () => {
    const { handOver: answer } = handOver(changeOf('in-progress'), folderOf([fileOf('summary.md', '')], [{ fileName: 'risks.md', byteCount: 70_000_000 }]));
    expect(answer.empty).toEqual(['summary.md']);
    expect(answer.tooLarge).toEqual([{ fileName: 'risks.md', byteCount: 70_000_000 }]);
    expect(answer.missing).toEqual([]);
  });

  test('a later hand-over without a file withdraws it, and unchanged bytes store nothing new', () => {
    const summary = fileOf('summary.md', 'Done.');
    const entries: TicketRecordEntry[] = [summary, fileOf('notes-a.md', 'A note.')].map((file) => ({
      entry:       'artifact-version',
      fileName:    file.fileName,
      version:     file.version,
      byteCount:   file.byteCount,
      at:          AT,
      deliveredBy: {
        kind: 'agent', rowId: 'builder', runIdentity: 'J1/1', jobId: 'J1'
      },
    }));
    const { handOver: answer } = handOver(changeOf('in-progress', entries), folderOf([summary, fileOf('risks.md', 'A risk.')]));
    expect(answer).toMatchObject({
      stored: ['risks.md'], unchanged: ['summary.md'], withdrawn: ['notes-a.md'], missing: []
    });
  });

  test('is refused with no job folder, for a role with no step of its own, and for a file past its step', () => {
    const refusalOf = (run: () => unknown): unknown => {
      try {
        run();
      } catch (thrown) {
        return thrown instanceof OperationRefusal ? thrown.detail : thrown;
      }
      return null;
    };
    const change = changeOf('in-progress');
    expect(refusalOf(() => ControlService.apply({ kind: 'artifact-hand-over', jobId: 'J1' }, change, ECHOED_CONTROL_CONTEXT))).toEqual({ kind: 'hand-over-without-job' });
    const assistant = jobOf({
      id: 'J2', kind: 'assistant', role: 'assistant', ticketIds: [TICKET_ID]
    });
    expect(refusalOf(() => handOver(changeOf('in-progress', [], [assistant]), folderOf([]), 'J2'))).toEqual({ kind: 'hand-over-without-job' });
    const pastItsStep = refusalDetailOf(() => handOver(changeOf('in-review'), folderOf([fileOf('summary.md', 'Done.')])));
    expect(pastItsStep).toMatchObject({ reason: 'artifact-not-at-its-step', fileName: 'summary.md', standing: 'past-its-step' });
  });
});

describe('a document agent\'s hand-over', () => {
  test('stores its step\'s other files and leaves its document, which its session writes, neither stored nor withdrawn', () => {
    const version = pipelineVersionFixture();
    version.definition.ticketPhase.route = 'spec-then-plan';
    version.definition.ticketPhase.spec.delivers = [
      { fileName: 'spec.md', expects: { kind: 'exactly-one' } }, { fileName: 'diagram.html', expects: { kind: 'exactly-one' } },
    ];
    const specVersion = ArtifactVersionUtil.versionOf(new TextEncoder().encode('## Acceptance\n'));
    const specAgent = jobOf({
      id: 'J9', kind: 'document-agent', role: 'spec-agent', target: null
    });
    const { board } = boardWithAppliedVersions([version], {
      tickets:              [ticketFixture({ id: TICKET_ID, status: 'draft', pipelineVersion: 1 })],
      ticketRecordReadings: new Map([[TICKET_ID, {
        verdict: 'read',
        record:  {
          formatVersion: 1,
          ticketNumber:  TICKET_ID,
          entries:       [{
            entry:       'artifact-version',
            fileName:    'spec.md',
            version:     specVersion,
            byteCount:   14,
            at:          AT,
            deliveredBy: {
              kind: 'agent', rowId: 'spec', runIdentity: 'J9/1', jobId: 'J9'
            }
          }],
        },
      }]]),
      ticketDocuments: [ticketDocumentsFixture(TICKET_ID, [])],
      jobs:            [specAgent],
    });
    const change = { board, at: AT } as unknown as BoardTransaction;

    const { handOver: answer } = handOver(change, folderOf([fileOf('diagram.html', '<p>Basket</p>'), fileOf('spec.md', 'Not the spec.')]), 'J9');

    expect(answer).toMatchObject({
      stored: ['diagram.html'], ignored: ['spec.md'], withdrawn: [], missing: []
    });
  });
});

describe('an artifact edit', () => {
  test('stores User\'s text as a version stamped at the file\'s step', () => {
    const change = changeOf('in-progress');
    const command: ControlCommand = {
      kind: 'artifact-edit', ticketReference: '1', fileName: 'summary.md', text: 'By hand.\n'
    };
    const first = ControlService.apply(command, change, ECHOED_CONTROL_CONTEXT);
    expect(first.outcome).toBe('done');
    expect(change.board.queuedArtifactWrites().tickets[0]?.entries[0]).toMatchObject({
      entry: 'artifact-version', fileName: 'summary.md', version: ArtifactVersionUtil.versionOfText('By hand.\n'), deliveredBy: { kind: 'person', rowId: 'builder' },
    });
  });

  test('is refused before the file\'s step', () => {
    expect(refusalDetailOf(() => ControlService.apply({
      kind: 'artifact-edit', ticketReference: '1', fileName: 'summary.md', text: 'Early.\n'
    }, changeOf('draft'), ECHOED_CONTROL_CONTEXT)))
      .toMatchObject({ reason: 'artifact-not-at-its-step', standing: 'before-its-step' });
  });
});
