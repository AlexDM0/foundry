/**
 * A ticket's opened spec and plan built by hand, for the specs that read them: the session record, the ticket's record with a version entry
 * per text and a sign-off per approval, and the texts the Board holds. Every version is named by the SHA-256 of its text, as the port
 * names it; the files are forge's defaults, `spec.md` and `plan.md`.
 */
import type {
  ArtifactSessionOfFile,
  ArtifactSessionRecord,
  DocumentMessage,
  DocumentProposal
} from '../domain/tracker-model/@types/ArtifactSession.ts';
import type { EditedDocuments, TicketDocumentKind }    from '../domain/tracker-model/@types/EditedDocument.ts';
import type { Job }                                    from '../domain/tracker-model/@types/Job.ts';
import type { TicketRecordEntry, TicketRecordReading } from '../domain/tracker-model/@types/TicketRecord.ts';
import { DocumentAgentJobUtil }                        from '../domain/tracker-model/utils/DocumentAgentJobUtil.ts';
import { EditedDocumentUtil }                          from '../domain/tracker-model/utils/EditedDocumentUtil.ts';
import { PipelineDefinitionUtil }                      from '../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { ArtifactVersionUtil }                         from '../shared/utils/ArtifactVersionUtil.ts';

export const DOCUMENT_FIXTURE_AT = '2026-11-24T10:00:00.000Z';

export const SNAPSHOT_COMMIT_FIXTURE = 'c0ffee0123456789abcdef0123456789abcdef01';

/** Each document's file, as forge's default pipeline delivers it. */
export const DOCUMENT_FILE_NAME_FIXTURES: Readonly<Record<TicketDocumentKind, string>> = { spec: 'spec.md', plan: 'plan.md' };

/** A document as the fixture writes it: its version texts in order, User's sign-offs by version number, and the parts of its session. */
export interface DocumentFixture {
  kind:           TicketDocumentKind;
  texts?:         readonly string[];
  /** The version numbers User signed off, each after every version. */
  approvals?:     readonly number[];
  /** Who wrote each version, the agent unless named. */
  authors?:       readonly ('person' | 'agent')[];
  messages?:      readonly DocumentMessage[];
  proposals?:     readonly DocumentProposal[];
  readyAtNumber?: number;
}

/** What a Board needs to hold a ticket's opened documents. */
export interface TicketDocumentsFixture {
  sessionRecord:       ArtifactSessionRecord;
  ticketRecordReading: TicketRecordReading;
  texts:               readonly { ticketId: string; version: string; text: string }[];
}

export function versionOfTextFixture(text: string): string {
  return ArtifactVersionUtil.versionOfText(text);
}

function sessionOf(fixture: DocumentFixture): ArtifactSessionOfFile {
  return {
    messages:           [...(fixture.messages ?? [])],
    proposals:          [...(fixture.proposals ?? [])],
    proposalMode:       'ask-first',
    ...(fixture.readyAtNumber === undefined ? {} : { readyAtNumber: fixture.readyAtNumber }),
    nextMessageNumber:  (fixture.messages?.length ?? 0) + 1,
    nextCommentNumber:  1,
    nextProposalNumber: (fixture.proposals?.length ?? 0) + 1,
  };
}

function entriesOf(fixture: DocumentFixture): TicketRecordEntry[] {
  const fileName = DOCUMENT_FILE_NAME_FIXTURES[fixture.kind];
  const rowId    = EditedDocumentUtil.ROW_OF_DOCUMENT[fixture.kind];
  const texts    = fixture.texts ?? [];
  const versionEntries = texts.map((text, index): TicketRecordEntry => ({
    entry:       'artifact-version',
    fileName,
    version:     versionOfTextFixture(text),
    byteCount:   new TextEncoder().encode(text).byteLength,
    at:          DOCUMENT_FIXTURE_AT,
    deliveredBy: fixture.authors?.[index] === 'person' ? { kind: 'person', rowId, userId: 'USER' } : {
      kind: 'agent', rowId, runIdentity: 'J4/1', jobId: 'J4'
    },
  }));
  const signOffs = (fixture.approvals ?? []).map((versionNumber): TicketRecordEntry => ({
    entry:         'sign-off',
    subject:       { kind: 'artifact', fileName },
    version:       versionOfTextFixture(texts[versionNumber - 1] ?? ''),
    userId:        'USER',
    approvalRowId: EditedDocumentUtil.APPROVAL_ROW_OF_DOCUMENT[fixture.kind],
    at:            DOCUMENT_FIXTURE_AT,
  }));
  return [...versionEntries, ...signOffs];
}

/** The ticket's opened documents; a kind not given opens with no version and an empty session. */
export function ticketDocumentsFixture(ticketId: string, documents: readonly DocumentFixture[]): TicketDocumentsFixture {
  const files = Object.fromEntries(documents.map((document) => [DOCUMENT_FILE_NAME_FIXTURES[document.kind], sessionOf(document)]));
  const texts = documents.flatMap((document) => (document.texts ?? []).map((text) => ({ ticketId, version: versionOfTextFixture(text), text })));
  return {
    sessionRecord:       { formatVersion: 1, ticketNumber: ticketId, files },
    ticketRecordReading: { verdict: 'read', record: { formatVersion: 1, ticketNumber: ticketId, entries: documents.flatMap(entriesOf) } },
    texts,
  };
}

/**
 * The ticket's spec and plan read straight from the fixture, as the pure readers take them: the Ticket phase forge proposes, each document's
 * review on unless named off.
 */
export function editedDocumentsFixture(ticketId: string, documents: readonly DocumentFixture[], reviewIsOff: readonly TicketDocumentKind[] = []): EditedDocuments {
  const fixture = ticketDocumentsFixture(ticketId, documents);
  const record = fixture.ticketRecordReading.verdict === 'read' ? fixture.ticketRecordReading.record : null;
  const textOfContentHash = Object.fromEntries(fixture.texts.map((text) => [text.version, text.text]));
  return EditedDocumentUtil.editedDocumentsOf({
    ticketId,
    sessionRecord: fixture.sessionRecord,
    recordOf:      () => record,
    textOfContentHash,
    ticketPhase:   PipelineDefinitionUtil.defaultDefinitionOf().ticketPhase,
    reviewIsOnOf:  (kind) => !reviewIsOff.includes(kind),
  }) ?? { ticketId, documents: [], textOfContentHash };
}

/** The empty record filing starts for each ticket, so a document move may queue its versions and sign-offs. */
export function emptyRecordReadingsOf(...ticketIds: readonly string[]): ReadonlyMap<string, TicketRecordReading> {
  return new Map(ticketIds.map((ticketNumber) => [ticketNumber, { verdict: 'read', record: { formatVersion: 1, ticketNumber, entries: [] } }]));
}

export function documentMessageFixture(messageId: string, overrides: Partial<DocumentMessage> = {}): DocumentMessage {
  return {
    messageId, text: `Example comment ${messageId}`, from: 'person', state: 'queued', queuedAt: DOCUMENT_FIXTURE_AT, ...overrides
  };
}

export function documentAgentJobFixture(ticketId: string, document: TicketDocumentKind, overrides: Partial<Job> = {}): Job {
  return {
    id:                 'J9',
    kind:               'document-agent',
    role:               DocumentAgentJobUtil.roleOf(document),
    ticketIds:          [ticketId],
    parentJobId:        null,
    attempt:            1,
    target:             null,
    state:              'running',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
    ...overrides,
  };
}
