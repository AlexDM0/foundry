/**
 * A ticket's spec and plan read from where they are kept: each version is a version entry of the document's file in the ticket's record,
 * numbered by its place among them; each approval a sign-off entry of the document's approval, or with that approval off the version its
 * agent called ready. A source whose record is read again on each access gives a live view, one with a fixed record a snapshot.
 */
import type { ArtifactSessionOfFile, ArtifactSessionRecord } from '../@types/ArtifactSession.ts';
import type {
  DocumentApproval,
  DocumentVersion,
  EditedDocument,
  EditedDocuments,
  TicketDocumentKind
} from '../@types/EditedDocument.ts';
import { TICKET_DOCUMENT_KINDS }                   from '../@types/EditedDocument.ts';
import type { ApprovalStep, StepKey, TicketPhase } from '../@types/Pipeline.ts';
import type { TicketRecord }                       from '../@types/TicketRecord.ts';
import { ApprovalWaitUtil }                        from './ApprovalWaitUtil.ts';
import { DeliversMatchingUtil }                    from './DeliversMatchingUtil.ts';

/** The approval that signs each document off in the spec-then-plan route. */
const APPROVAL_ROW_OF_DOCUMENT: Readonly<Record<TicketDocumentKind, StepKey>> = Object.freeze({
  spec: 'approve-the-spec',
  plan: 'approve-the-plan-and-test-criteria',
});

/** The step that delivers each document. */
const ROW_OF_DOCUMENT: Readonly<Record<TicketDocumentKind, StepKey>> = Object.freeze({ spec: 'spec', plan: 'plan' });

export interface EditedDocumentsSource {
  ticketId:          string;
  sessionRecord:     Readonly<ArtifactSessionRecord>;
  /** Asked on each access, so a view over a record a change appends to stays current. */
  recordOf:          () => Readonly<TicketRecord> | null;
  textOfContentHash: Readonly<Record<string, string>>;
  /** The ticket's own Ticket phase, which names the documents' files. */
  ticketPhase:       Readonly<TicketPhase>;
  reviewIsOnOf:      (kind: TicketDocumentKind) => boolean;
}

function emptySessionOfFile(): ArtifactSessionOfFile {
  return {
    messages: [], proposals: [], proposalMode: 'ask-first', nextMessageNumber: 1, nextCommentNumber: 1, nextProposalNumber: 1
  };
}

/** The file of the document: the first Delivers entry of its step; `null` for a step that delivers no file, or one by a pattern. */
function documentFileNameOf(ticketPhase: Readonly<TicketPhase>, kind: TicketDocumentKind): string | null {
  const entry = (kind === 'spec' ? ticketPhase.spec : ticketPhase.plan).delivers[0];
  return entry === undefined || entry.fileName.includes('*') ? null : entry.fileName;
}

function versionsOf(record: Readonly<TicketRecord> | null, fileName: string): DocumentVersion[] {
  const versions: DocumentVersion[] = [];
  for (const entry of record?.entries ?? []) {
    if (entry.entry !== 'artifact-version' || !DeliversMatchingUtil.namesAreOne(entry.fileName, fileName)) continue;
    const { deliveredBy } = entry;
    const jobId = deliveredBy.kind === 'agent' || deliveredBy.kind === 'edit-session' ? deliveredBy.jobId : undefined;
    versions.push({
      number: versions.length + 1, contentHash: entry.version, author: deliveredBy.kind === 'person' ? 'person' : 'agent', ...(jobId === undefined ? {} : { jobId }), at: entry.at,
    });
  }
  return versions;
}

/** The other files the document's approval must sign off have each a sign-off there at their current version in the record so far. */
function otherFilesAreSignedOff(record: Readonly<TicketRecord>, approval: Readonly<ApprovalStep>, approvalRowId: StepKey, fileName: string): boolean {
  const signOffs = record.entries.flatMap((entry) => (entry.entry === 'sign-off' && entry.approvalRowId === approvalRowId ? [entry] : []));
  const files = ApprovalWaitUtil.filesOf({
    mustSignOff: approval.mustSignOff, record, codeVersion: null, signOffs
  });
  return ApprovalWaitUtil.hasPassed(files.filter((file) => file.subject.kind !== 'artifact' || !DeliversMatchingUtil.namesAreOne(file.subject.fileName, fileName)));
}

/**
 * Each sign-off names the version it signed by the newest version entry with that content written before it. It approves the document only
 * once every other file of the approval is signed off at its current version; User's move by hand past the approval approves it at once.
 */
function approvalsOf(
  record: Readonly<TicketRecord> | null,
  document: { kind: TicketDocumentKind; fileName: string; approval: Readonly<ApprovalStep> },
  reviewIsOn: boolean,
  session: Readonly<ArtifactSessionOfFile>,
): DocumentApproval[] {
  const { kind, fileName, approval } = document;
  const versions = versionsOf(record, fileName);
  if (!reviewIsOn) {
    const ready = versions.find((version) => version.number === session.readyAtNumber);
    return ready === undefined ? [] : [{
      number: ready.number, contentHash: ready.contentHash, by: 'pipeline', at: ready.at
    }];
  }
  const approvals: DocumentApproval[] = [];
  const entries = record?.entries ?? [];
  let versionsSoFar = 0;
  let awaitingTheOtherFiles: DocumentApproval | null = null;
  entries.forEach((entry, i) => {
    if (entry.entry === 'artifact-version' && DeliversMatchingUtil.namesAreOne(entry.fileName, fileName)) versionsSoFar += 1;
    const signsTheDocument = entry.entry === 'sign-off' && entry.subject.kind === 'artifact' && entry.approvalRowId === APPROVAL_ROW_OF_DOCUMENT[kind]
      && DeliversMatchingUtil.namesAreOne(entry.subject.fileName, fileName);
    const movesPastTheApproval = entry.entry === 'approval-moved-past' && entry.approvalRowId === APPROVAL_ROW_OF_DOCUMENT[kind]
      && DeliversMatchingUtil.namesAreOne(entry.fileName, fileName);
    if (movesPastTheApproval) {
      const moved = versions.slice(0, versionsSoFar).findLast((version) => version.contentHash === entry.version);
      awaitingTheOtherFiles = null;
      if (moved !== undefined) approvals.push({
        number: moved.number, contentHash: moved.contentHash, by: 'person', at: entry.at
      });
      return;
    }
    if (signsTheDocument) {
      const signed = versions.slice(0, versionsSoFar).findLast((version) => version.contentHash === entry.version);
      awaitingTheOtherFiles = signed === undefined ? null : {
        number: signed.number, contentHash: signed.contentHash, by: 'person', at: entry.at
      };
    }
    if (awaitingTheOtherFiles === null || record === null) return;
    if (!otherFilesAreSignedOff({ ...record, entries: entries.slice(0, i + 1) }, approval, APPROVAL_ROW_OF_DOCUMENT[kind], fileName)) return;
    approvals.push(awaitingTheOtherFiles);
    awaitingTheOtherFiles = null;
  });
  return approvals;
}

function sessionOfFileIn(sessionRecord: Readonly<ArtifactSessionRecord>, fileName: string): ArtifactSessionOfFile {
  return Object.hasOwn(sessionRecord.files, fileName) ? sessionRecord.files[fileName] ?? emptySessionOfFile() : emptySessionOfFile();
}

/**
 * The documents whose step names a file, each view reading its versions, approvals and session afresh on every access; `undefined` while
 * the session record holds only other files' sessions, which open no document.
 */
function editedDocumentsOf(source: EditedDocumentsSource): EditedDocuments | undefined {
  if (source.sessionRecord.documentsOpened === false) return undefined;
  const documents = TICKET_DOCUMENT_KINDS.flatMap((kind): EditedDocument[] => {
    const fileName = documentFileNameOf(source.ticketPhase, kind);
    if (fileName === null) return [];
    const reviewIsOn = source.reviewIsOnOf(kind);
    return [{
      kind,
      fileName,
      reviewIsOn,
      get session() {
        return sessionOfFileIn(source.sessionRecord, fileName);
      },
      get versions() {
        return versionsOf(source.recordOf(), fileName);
      },
      get approvals() {
        const approval = kind === 'spec' ? source.ticketPhase.specApproval : source.ticketPhase.planApproval;
        return approvalsOf(source.recordOf(), { kind, fileName, approval }, reviewIsOn, sessionOfFileIn(source.sessionRecord, fileName));
      },
    }];
  });
  return { ticketId: source.ticketId, documents, textOfContentHash: source.textOfContentHash };
}

function documentOfKind(editedDocuments: Readonly<EditedDocuments>, kind: TicketDocumentKind): Readonly<EditedDocument> | null {
  return editedDocuments.documents.find((document) => document.kind === kind) ?? null;
}

export const EditedDocumentUtil = Object.freeze({
  APPROVAL_ROW_OF_DOCUMENT,
  ROW_OF_DOCUMENT,
  emptySessionOfFile,
  documentFileNameOf,
  documentOfKind,
  editedDocumentsOf,
  sessionOfFileIn,
  versionsOfFile: versionsOf,
});
