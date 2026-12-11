/**
 * The example ticket's artifacts on Example Storefront in each state its page draws: building, nothing delivered, a file changed outside
 * forge or withdrawn, filed under an earlier version whose passed hook point held a hook since dropped, and a held ticket; with the storages
 * installed on the machine. Stamps are of the pipeline fixture's day, before its clock. Test-only.
 */
import { PAGE_CONTRACT_VERSIONS }   from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardDocument }       from '../../@types/board/BoardDocument.ts';
import type { BoardHookDocument }   from '../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument } from '../../@types/board/BoardTicketDocuments.ts';
import type {
  BoardArtifactVersionDocument,
  BoardTicketArtifactDocument,
  BoardTicketFlowPositionDocument,
  GaiaArtifactStoragesDocument,
  GaiaTicketArtifactsDocument
} from '../../@types/board/TicketArtifactsDocuments.ts';
import type { TicketArtifactsClient, TicketArtifactsRead, TicketFolderOpening } from '../api/TicketArtifactsClient.ts';
import { exampleTicket }                                                        from './BoardStateFixture.ts';
import { EXAMPLE_HOOK_POINTS }                                                  from './ExampleHooksFixture.ts';
import { exampleTicketPipelineAt }                                              from './TicketPipelineFixture.ts';

export const ARTIFACTS_TICKET_ID = '142';

export const ARTIFACTS_TICKET_TITLE = 'Retry failed webhook deliveries';

export const ARTIFACTS_TICKET_FOLDER = '/Users/example/storefront/.forge/tickets/142';

const SHA_256_HEX_LENGTH = 64;

/** A version whose SHA-256 begins with the four digits a view shows. */
export function exampleArtifactVersion(digits: string, at: string, rowId: string, kind: 'agent' | 'person' = 'agent'): BoardArtifactVersionDocument {
  return {
    number:      1,
    version:     digits.padEnd(SHA_256_HEX_LENGTH, '0'),
    byteCount:   2048,
    at,
    deliveredBy: kind === 'person' ? { kind: 'person', rowId } : {
      kind: 'agent', rowId, runIdentity: `${rowId}-run`, jobId: 'J12'
    },
    madeFrom: null,
  };
}

/** Each version numbered by its place among the file's versions, as a forge numbers them. */
function artifact(changes: Partial<BoardTicketArtifactDocument> & Pick<BoardTicketArtifactDocument, 'fileName' | 'group'>): BoardTicketArtifactDocument {
  const earlierVersions = (changes.earlierVersions ?? []).map((version, index) => ({ ...version, number: index + 1 }));
  const currentVersion = changes.currentVersion === undefined || changes.currentVersion === null ? null : { ...changes.currentVersion, number: earlierVersions.length + 1 };
  return {
    deliveringRowId:  null,
    deliveringHookId: null,
    deliversEntry:    null,
    standing:         'not-delivered-yet',
    signOffs:         [],
    stepStanding:     'before-its-step',
    keptByForge:      false,
    lastWrittenAt:    null,
    session:          null,
    ...changes,
    earlierVersions,
    currentVersion,
  };
}

const YESTERDAY_AFTERNOON = '2026-11-11T15:40:00+00:00';

const SPEC_VERSION = exampleArtifactVersion('2b7e', YESTERDAY_AFTERNOON, 'spec');

const PLAN_VERSION = exampleArtifactVersion('4f1c', '2026-11-12T08:05:00+00:00', 'plan');

const TEST_CRITERIA_VERSION = exampleArtifactVersion('7d02', '2026-11-12T08:27:00+00:00', 'hook-1');

const META_WRITTEN_AT = '2026-11-12T08:41:00+00:00';

function signedOffAt(version: BoardArtifactVersionDocument, approvalRowId: string, at: string) {
  return [{ version: version.version, approvalRowId, at }];
}

/** The note Changelog note writes after the merge, which no run delivered yet. */
const CHANGELOG_NOTE_NOT_DELIVERED = artifact({
  fileName: 'changelog-note.md', group: 'after-the-merge', deliveringHookId: 'hook-4', deliversEntry: { fileName: 'changelog-note.md', expects: { kind: 'exactly-one' } },
});

/** Spec, plan, the plan's illustration and notes, the test criteria and the builder's report, none delivered, `meta.json` written at filing. */
const NOTHING_DELIVERED: readonly BoardTicketArtifactDocument[] = [
  artifact({
    fileName: 'spec.md', group: 'ticket', deliveringRowId: 'spec', deliversEntry: { fileName: 'spec.md', expects: { kind: 'exactly-one' } }, stepStanding: 'at-its-step',
  }),
  artifact({
    fileName: 'meta.json', group: 'ticket', standing: 'delivered', keptByForge: true, stepStanding: null, lastWrittenAt: '2026-11-12T08:02:00+00:00',
  }),
  artifact({
    fileName: 'plan.md', group: 'ticket', deliveringRowId: 'plan', deliversEntry: { fileName: 'plan.md', expects: { kind: 'exactly-one' } }
  }),
  artifact({
    fileName: 'illustration-*.html', group: 'ticket', deliveringRowId: 'plan', deliversEntry: { fileName: 'illustration-*.html', expects: { kind: 'any-number', atMost: null } }
  }),
  artifact({
    fileName: 'notes-*.md', group: 'ticket', deliveringRowId: 'plan', deliversEntry: { fileName: 'notes-*.md', expects: { kind: 'at-least-one', atMost: 5 } }
  }),
  artifact({
    fileName: 'test-criteria.md', group: 'ticket', deliveringHookId: 'hook-1', deliversEntry: { fileName: 'test-criteria.md', expects: { kind: 'exactly-one' } }
  }),
  artifact({
    fileName: 'architecture-report.md', group: 'build', deliveringRowId: 'builder', deliversEntry: { fileName: 'architecture-report.md', expects: { kind: 'exactly-one' } }
  }),
  CHANGELOG_NOTE_NOT_DELIVERED,
];

/** The example ticket in its build: the ticket's files delivered and signed off, the builder's report not yet. */
const BUILDING: readonly BoardTicketArtifactDocument[] = [
  artifact({
    fileName:        'spec.md',
    group:           'ticket',
    deliveringRowId: 'spec',
    deliversEntry:   { fileName: 'spec.md', expects: { kind: 'exactly-one' } },
    standing:        'delivered',
    currentVersion:  SPEC_VERSION,
    earlierVersions: [exampleArtifactVersion('1a90', '2026-11-11T14:02:00+00:00', 'spec'), exampleArtifactVersion('8e44', '2026-11-11T15:10:00+00:00', 'spec')],
    signOffs:        signedOffAt(SPEC_VERSION, 'approve-the-spec', '2026-11-11T16:10:00+00:00'),
    stepStanding:    'past-its-step',
  }),
  artifact({
    fileName: 'meta.json', group: 'ticket', standing: 'delivered', keptByForge: true, stepStanding: null, lastWrittenAt: META_WRITTEN_AT,
  }),
  artifact({
    fileName:        'plan.md',
    group:           'ticket',
    deliveringRowId: 'plan',
    deliversEntry:   { fileName: 'plan.md', expects: { kind: 'exactly-one' } },
    standing:        'delivered',
    currentVersion:  PLAN_VERSION,
    signOffs:        signedOffAt(PLAN_VERSION, 'approve-the-plan-and-test-criteria', '2026-11-12T08:25:00+00:00'),
    stepStanding:    'past-its-step',
  }),
  artifact({
    fileName:        'illustration-retry-flow.html',
    group:           'ticket',
    deliveringRowId: 'plan',
    deliversEntry:   { fileName: 'illustration-*.html', expects: { kind: 'any-number', atMost: null } },
    standing:        'delivered',
    currentVersion:  exampleArtifactVersion('c3a1', '2026-11-12T08:05:00+00:00', 'plan'),
    stepStanding:    'past-its-step',
  }),
  artifact({
    fileName:        'notes-risks.md',
    group:           'ticket',
    deliveringRowId: 'plan',
    deliversEntry:   { fileName: 'notes-*.md', expects: { kind: 'at-least-one', atMost: 5 } },
    standing:        'delivered',
    currentVersion:  exampleArtifactVersion('91bd', '2026-11-12T08:05:00+00:00', 'plan'),
    stepStanding:    'past-its-step',
  }),
  artifact({
    fileName:         'test-criteria.md',
    group:            'ticket',
    deliveringHookId: 'hook-1',
    deliversEntry:    { fileName: 'test-criteria.md', expects: { kind: 'exactly-one' } },
    standing:         'delivered',
    currentVersion:   TEST_CRITERIA_VERSION,
    signOffs:         signedOffAt(TEST_CRITERIA_VERSION, 'approve-the-plan-and-test-criteria', '2026-11-12T08:29:00+00:00'),
    stepStanding:     'past-its-step',
  }),
  artifact({
    fileName:        'architecture-report.md',
    group:           'build',
    deliveringRowId: 'builder',
    deliversEntry:   { fileName: 'architecture-report.md', expects: { kind: 'exactly-one' } },
    stepStanding:    'at-its-step',
  }),
  CHANGELOG_NOTE_NOT_DELIVERED,
];

/** A hook version 2 ran after the build, which version 3, applied since, no longer holds. */
export const SECURITY_SCAN_HOOK: BoardHookDocument = {
  hookId:       'hook-6',
  name:         'Security scan',
  workDoneBy:   'script',
  command:      'bun run scan:security',
  reads:        [],
  codeAccess:   'snapshot',
  delivers:     [{ fileName: 'security-report.md', expects: { kind: 'exactly-one' } }],
  network:      { kind: 'does-not-reach' },
  boundMinutes: 5,
  secrets:      [],
  whenItSaysNo: { kind: 'never-blocks' },
};

/** The version the earlier ticket was filed under and passed its build's hook point with. */
const EARLIER_VERSION = 2;

/** The example ticket in review, filed under version 2: Security scan ran after its build and delivered its report. */
const FILED_UNDER_AN_EARLIER_VERSION: readonly BoardTicketArtifactDocument[] = [
  ...BUILDING.filter((file) => file.fileName !== 'changelog-note.md'),
  artifact({
    fileName:         'security-report.md',
    group:            'build',
    deliveringHookId: SECURITY_SCAN_HOOK.hookId,
    deliversEntry:    { fileName: 'security-report.md', expects: { kind: 'exactly-one' } },
    standing:         'delivered',
    currentVersion:   exampleArtifactVersion('5e6f', '2026-11-12T08:58:00+00:00', SECURITY_SCAN_HOOK.hookId),
    stepStanding:     'past-its-step',
  }),
];

function listed(artifacts: readonly BoardTicketArtifactDocument[], currentStep: BoardTicketFlowPositionDocument = 'builder'): GaiaTicketArtifactsDocument {
  return {
    ticketArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts,
    ticketId:               ARTIFACTS_TICKET_ID,
    storageAdapterId:       'files',
    folder:                 ARTIFACTS_TICKET_FOLDER,
    currentStep,
    pipeline:               exampleTicketPipelineAt(currentStep),
    listing:                { verdict: 'listed', artifacts },
  };
}

export type TicketArtifactsFixtureName =
  | 'building'
  | 'nothing-delivered'
  | 'file-damaged'
  | 'file-withdrawn'
  | 'filed-under-an-earlier-version'
  | 'meta-damaged'
  | 'storage-unreachable';

export const META_DAMAGED_REASON = 'meta.json of ticket 142 was changed outside forge after its last entry.';

export const STORAGE_UNREACHABLE_REASON = 'The storage Files cannot reach /Users/example/storefront/.forge/tickets: the folder is gone.';

/** The list a ticket's page reads in each state. */
export function ticketArtifactsOf(name: TicketArtifactsFixtureName): GaiaTicketArtifactsDocument {
  switch (name) {
    case 'nothing-delivered':
      return listed(NOTHING_DELIVERED, 'spec');
    case 'filed-under-an-earlier-version':
      return {
        ...listed(FILED_UNDER_AN_EARLIER_VERSION, 'reviewer'),
        pipeline: exampleTicketPipelineAt('reviewer', { ...EXAMPLE_HOOK_POINTS, 'after-the-build': [SECURITY_SCAN_HOOK] }, EARLIER_VERSION),
      };
    case 'file-damaged':
      return listed(BUILDING.map((file) => (file.fileName === 'test-criteria.md' ? { ...file, standing: 'damaged' } : file)));
    case 'file-withdrawn':
      return listed(BUILDING.map((file) => (file.fileName === 'notes-risks.md' ? { ...file, standing: 'withdrawn' } : file)));
    case 'meta-damaged':
      return { ...listed([]), listing: { verdict: 'held', record: { verdict: 'damaged', reason: META_DAMAGED_REASON } } };
    case 'storage-unreachable':
      return { ...listed([]), folder: null, listing: { verdict: 'held', record: { verdict: 'unreachable', reason: STORAGE_UNREACHABLE_REASON } } };
    default:
      return listed(BUILDING);
  }
}

/** Files, in use and reachable; a team database a plug-in installed; and an archive store this machine cannot reach. */
export const ARTIFACT_STORAGES_FIXTURE: GaiaArtifactStoragesDocument = {
  ticketArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts,
  storages:               [
    {
      adapterId: 'files', adapterName: 'Files', description: 'On this machine, in .forge/tickets/', reachability: { verdict: 'reachable' },
    },
    {
      adapterId: 'team-database', adapterName: 'Team database', description: 'Our shared Postgres, run by the platform team', reachability: { verdict: 'reachable' },
    },
    {
      adapterId:    'archive-store',
      adapterName:  'Archive store',
      description:  'The company archive',
      reachability: { verdict: 'unreachable', reason: 'Not reachable from this machine' },
    },
  ],
  boardChoice: { adapterId: 'files' },
};

/** Files alone, as a machine with no plug-in installs. */
export const FILES_ONLY_STORAGES_FIXTURE: GaiaArtifactStoragesDocument = {
  ...ARTIFACT_STORAGES_FIXTURE,
  storages: ARTIFACT_STORAGES_FIXTURE.storages.slice(0, 1),
};

export const MARKDOWN_ARTIFACT_TEXT = '# Spec\n\nRetry a failed webhook delivery up to five times.\n';

export const HTML_ARTIFACT_TEXT = '<!doctype html><h1>Retry flow</h1><script>document.body.dataset.ran = "yes";</script>';

/** The example ticket as the board holds it, in its build. */
export function artifactsTicket(changes: Partial<BoardTicketDocument> = {}): BoardTicketDocument {
  return exampleTicket({
    id: ARTIFACTS_TICKET_ID, title: ARTIFACTS_TICKET_TITLE, status: 'in-progress', ...changes,
  });
}

/** The board with the example ticket among its tickets. */
export function withArtifactsTicket(board: BoardDocument, ticket: BoardTicketDocument = artifactsTicket()): BoardDocument {
  return { ...board, page: { ...board.page, tickets: [...board.page.tickets.filter((candidate) => candidate.id !== ticket.id), ticket] } };
}

/**
 * A stand-in for the relay's reads: the named list, each file's text by its name, the storages and no branch; it notes every file read and
 * every ticket whose folder it was asked to open, each answered with `folderOpening`.
 */
export function fakeTicketArtifactsClient(
  name: TicketArtifactsFixtureName = 'building',
  storages: GaiaArtifactStoragesDocument = ARTIFACT_STORAGES_FIXTURE,
  folderOpening: TicketFolderOpening = 'opened',
): TicketArtifactsClient & { readonly fileReads: string[]; readonly folderOpenings: string[] } {
  const fileReads: string[] = [];
  const folderOpenings: string[] = [];
  const encoder = new TextEncoder();
  const read = <Reading>(reading: Reading): Promise<TicketArtifactsRead<Reading>> => Promise.resolve({ verdict: 'read', reading });
  return {
    fileReads,
    folderOpenings,
    readArtifacts: () => read(ticketArtifactsOf(name)),
    readFile:      (_ticketId, fileName, version) => {
      fileReads.push(version === null ? fileName : `${fileName}@${version.slice(0, 4)}`);
      return read(encoder.encode(fileName.endsWith('.html') ? HTML_ARTIFACT_TEXT : MARKDOWN_ARTIFACT_TEXT));
    },
    readStorages:   () => read(storages),
    readCodeChange: (ticketId) => read({
      ticketCodeChangeVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketCodeChange, ticketId, branch: `ticket-${ticketId}`, target: 'main', reading: { verdict: 'no-branch' },
    }),
    openFolder: (ticketId) => {
      folderOpenings.push(ticketId);
      return Promise.resolve(folderOpening);
    },
  };
}
