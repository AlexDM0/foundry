/**
 * Reads a ticket's spec and plan, in Gaia's `BoardTicketDocuments`, from its artifacts as a forge serves them: each document is the first
 * file the spec or plan step delivers, with its versions, User's sign-offs, its edit session and its current text. A document a ticket
 * writes no file for yet reads as unwritten.
 */
import type { BoardDocumentStanding, BoardTicketDocumentKind }                   from '../../../shared/@types/board/BoardVocabulary.ts';
import type { BoardArtifactVersion, BoardTicketArtifact, BoardTicketArtifacts }  from '../../../shared/@types/board/TicketArtifacts.ts';
import type { BoardDocumentApproval, BoardDocumentVersion, BoardTicketDocument } from '../../../shared/@types/board/TicketDocuments.ts';
import type { BoardTicketDocuments }                                             from '../../../shared/@types/board/TicketDocuments.ts';

const DOCUMENT_KINDS: readonly BoardTicketDocumentKind[] = ['spec', 'plan'];

const WILDCARD = '*';

/** The text of a file's current version, `null` while it has none or it could not be read. */
export type CurrentTextOf = (fileName: string) => string | null;

/** The spec's or the plan's file: the first one its step delivers that names a file, not a pattern. */
function fileOfDocument(artifacts: readonly BoardTicketArtifact[], kind: BoardTicketDocumentKind): BoardTicketArtifact | null {
  return artifacts.find((artifact) => artifact.deliveringRowId === kind && !artifact.fileName.includes(WILDCARD)) ?? null;
}

function versionsOf(artifact: BoardTicketArtifact): readonly BoardArtifactVersion[] {
  return [...artifact.earlierVersions, ...(artifact.currentVersion === null ? [] : [artifact.currentVersion])];
}

function documentVersionOf(version: BoardArtifactVersion): BoardDocumentVersion {
  const { deliveredBy } = version;
  return {
    number:      version.number,
    contentHash: version.version,
    author:      deliveredBy.kind === 'person' ? 'person' : 'agent',
    jobId:       deliveredBy.kind === 'agent' || deliveredBy.kind === 'edit-session' ? deliveredBy.jobId : null,
    at:          version.at,
  };
}

/** Each sign-off names the newest version with the content it signed. */
function approvalsOf(artifact: BoardTicketArtifact, versions: readonly BoardDocumentVersion[]): BoardDocumentApproval[] {
  return artifact.signOffs.flatMap((signOff) => {
    const signed = versions.findLast((version) => version.contentHash === signOff.version);
    return signed === undefined ? [] : [{
      number: signed.number, contentHash: signed.contentHash, by: 'person' as const, at: signOff.at, onSpecNumber: null, onSpecContentHash: null
    }];
  });
}

function standingOf(head: BoardDocumentVersion | null, approvals: readonly BoardDocumentApproval[], readyAtNumber: number | null): BoardDocumentStanding {
  if (head === null) return 'unwritten';
  if (approvals.some((approval) => approval.number === head.number)) return 'approved';
  if (approvals.length > 0) return 'changed-since-approval';
  return readyAtNumber === head.number ? 'awaiting-review' : 'drafting';
}

function unwrittenDocumentOf(kind: BoardTicketDocumentKind): BoardTicketDocument {
  return {
    document:        kind,
    fileName:        '',
    standing:        'unwritten',
    reviewer:        'person',
    holdsAcceptance: kind === 'spec',
    editable:        false,
    proposalMode:    'ask-first',
    head:            null,
    markdown:        '',
    versions:        [],
    approvals:       [],
    messages:        [],
    proposals:       [],
    agentJobId:      null,
  };
}

/** User signs every document off through its approval; a file past its step is read only. */
function documentOf(kind: BoardTicketDocumentKind, artifact: BoardTicketArtifact | null, currentTextOf: CurrentTextOf): BoardTicketDocument {
  if (artifact === null) return unwrittenDocumentOf(kind);
  const versions = versionsOf(artifact).map(documentVersionOf);
  const head = versions.at(-1) ?? null;
  const approvals = approvalsOf(artifact, versions);
  const { session } = artifact;
  return {
    document:        kind,
    fileName:        artifact.fileName,
    standing:        standingOf(artifact.currentVersion === null ? null : head, approvals, session?.readyAtNumber ?? null),
    reviewer:        'person',
    holdsAcceptance: kind === 'spec',
    editable:        artifact.stepStanding === 'at-its-step',
    proposalMode:    session?.proposalMode ?? 'ask-first',
    head:            artifact.currentVersion === null ? null : head,
    markdown:        artifact.currentVersion === null ? '' : currentTextOf(artifact.fileName) ?? '',
    versions,
    approvals,
    messages:        session?.messages ?? [],
    proposals:       session?.proposals ?? [],
    agentJobId:      session?.agentJobId ?? null,
  };
}

/** The files whose current text the documents show. */
function documentFileNamesOf(ticketArtifacts: BoardTicketArtifacts): readonly string[] {
  if (ticketArtifacts.listing.verdict !== 'listed') return [];
  const { artifacts } = ticketArtifacts.listing;
  return DOCUMENT_KINDS.flatMap((kind) => {
    const artifact = fileOfDocument(artifacts, kind);
    return artifact === null || artifact.currentVersion === null ? [] : [artifact.fileName];
  });
}

/** A held ticket's documents read as unwritten: its record cannot be used. */
function ticketDocumentsOf(ticketArtifacts: BoardTicketArtifacts, currentTextOf: CurrentTextOf): BoardTicketDocuments {
  const artifacts = ticketArtifacts.listing.verdict === 'listed' ? ticketArtifacts.listing.artifacts : [];
  return {
    ticketId:  ticketArtifacts.ticketId,
    documents: DOCUMENT_KINDS.map((kind) => documentOf(kind, fileOfDocument(artifacts, kind), currentTextOf)),
  };
}

export const TicketDocumentsMapUtil = { ticketDocumentsOf, documentFileNamesOf } as const;
