/**
 * A ticket's documents as `GET /api/v1/tickets/{ticketId}/documents` serves them, and the board document's summary of them: the spec and
 * plan from the ticket's record and session, what each version was made from in the log, the review switches, the live agents, the newest
 * effect readings and the constitution numbers, which git counts once per constitution and commit.
 */
import type { BoardTicketDocumentsSummaryDocument } from 'forge-contracts/BoardPageDocuments';
import type { ForgeTicketDocumentsDocument }        from 'forge-contracts/TicketDocumentsDocument';

import { TicketDocumentsMappingUtil, type TicketDocumentFacts, type VersionMadeFrom } from '../../adapters/board-document/utils/TicketDocumentsMappingUtil.ts';
import type {
  DocumentVersion,
  EditedDocument,
  EditedDocuments,
  TicketDocumentKind
} from '../../domain/tracker-model/@types/EditedDocument.ts';
import { TICKET_DOCUMENT_KINDS }                  from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { Job, JobRole }                      from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                         from '../../domain/tracker-model/@types/LogRecord.ts';
import type { AppliedPipeline }                   from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Ticket, TicketFrontmatter }         from '../../domain/tracker-model/@types/Ticket.ts';
import { TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP } from '../../domain/tracker-model/constants/Statuses.ts';
import { AppliedPipelineUtil }                    from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { TicketDocumentReadinessUtil }            from '../../domain/tracker-model/utils/TicketDocumentReadinessUtil.ts';
import { GitProcess }                             from '../../lib/git/GitProcess.ts';
import type { EffectReading }                     from '../../shared/@types/EffectReading.ts';
import { OperationRefusal }                       from '../../shared/OperationRefusal.ts';
import { InstructionFiles }                       from './InstructionFiles.ts';

/** How many commits changed a constitution up to a commit, the "constitution v3" a version or an approval was made on. */
export interface ConstitutionNumbers {
  /** `null` when git cannot count them, as for a commit the repository does not hold. */
  numberOf: (constitutionPath: string, commit: string) => number | null;
}

export interface TicketDocumentsSource {
  ticket:                  Readonly<Ticket>;
  /** `null` for a ticket whose documents are not opened. */
  documents:               Readonly<EditedDocuments> | null;
  /** The log, whose hand-overs say what each version was made from. */
  logRecords:              readonly LogRecord[];
  pipeline:                Readonly<AppliedPipeline> | null;
  /** The tracked constitution whose commits number its versions; `null` for the installed default, which no commit changes. */
  trackedConstitutionPath: string | null;
  /** The unsettled jobs, the live document agents among them. */
  jobs:                    readonly Readonly<Job>[];
  effectReadings:          readonly EffectReading[];
  constitutionNumbers:     ConstitutionNumbers;
}

const DOCUMENT_AGENT_ROLE_OF_DOCUMENT: Readonly<Record<TicketDocumentKind, JobRole>> = { spec: 'spec-agent', plan: 'plan-agent' };

/** A number counted once stays true for its commit, so only a count git gave is kept; a failed one is asked again. */
function constitutionNumbersIn(projectDirectory: string): ConstitutionNumbers {
  const numberOfPathAndCommit = new Map<string, number>();
  return {
    numberOf: (constitutionPath, commit) => {
      const key = `${constitutionPath}\n${commit}`;
      const counted = numberOfPathAndCommit.get(key);
      if (counted !== undefined) return counted;
      const { repositoryRoot, repositoryPath } = InstructionFiles.projectFileOf(projectDirectory, constitutionPath);
      const countRun = GitProcess.run(repositoryRoot, ['rev-list', '--count', '--end-of-options', commit, '--', repositoryPath]);
      if (!GitProcess.succeeded(countRun)) return null;
      const count = Number(countRun.standardOutput.trim());
      if (!Number.isSafeInteger(count)) return null;
      numberOfPathAndCommit.set(key, count);
      return count;
    },
  };
}


function documentFactsOf(source: Pick<TicketDocumentsSource, 'ticket' | 'pipeline' | 'jobs'>, document: TicketDocumentKind): TicketDocumentFacts {
  const { ticket, pipeline } = source;
  const reviewIsOn = AppliedPipelineUtil.documentReviewIsOn(pipeline, document);
  const ticketId = ticket.frontmatter.id;
  const agentJob = source.jobs.find((job) => job.kind === 'document-agent' && job.role === DOCUMENT_AGENT_ROLE_OF_DOCUMENT[document] && job.ticketIds.includes(ticketId));
  return {
    reviewer:   reviewIsOn ? 'person' : 'pipeline',
    editable:   reviewIsOn && TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP.includes(ticket.frontmatter.status),
    agentJobId: agentJob?.id ?? null,
  };
}

/**
 * What a version was made from: the hand-over of the run that wrote it, read from the newest hand-over of its job that stored the file; a
 * version a person made was made from the version before it.
 */
function madeFromOf(source: Pick<TicketDocumentsSource, 'documents' | 'logRecords'>, document: Readonly<EditedDocument>, version: Readonly<DocumentVersion>): VersionMadeFrom {
  const madeBy = document.versions.filter((candidate) => candidate.number <= version.number).findLast((candidate) => candidate.author === 'agent');
  const handOver = madeBy?.jobId === undefined ? undefined : source.logRecords.findLast((record) => (
    record.kind === 'artifact-handed-over' && record.fields.jobId === madeBy.jobId && record.fields.stored.includes(document.fileName)
  ));
  if (handOver?.kind !== 'artifact-handed-over') return { constitutionCommit: null, onSpec: null };
  const spec = source.documents?.documents.find((candidate) => candidate.kind === 'spec');
  const specRead = spec === undefined ? undefined : handOver.fields.madeFrom.files.find((file) => file.fileName === spec.fileName);
  const specVersion = specRead === undefined ? undefined : spec?.versions.findLast((candidate) => candidate.contentHash === specRead.version);
  return {
    constitutionCommit: handOver.fields.madeFrom.mainCommit,
    onSpec:             specVersion === undefined ? null : { number: specVersion.number, contentHash: specVersion.contentHash },
  };
}

/** Refuses `ticket-has-no-documents` for a ticket whose documents are not opened. */
function ticketDocumentsOf(source: TicketDocumentsSource): ForgeTicketDocumentsDocument {
  const { documents, ticket } = source;
  if (documents === null) {
    throw new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: { reason: 'ticket-has-no-documents', ticketId: ticket.frontmatter.id } });
  }
  const constitutionPath = source.trackedConstitutionPath;
  return TicketDocumentsMappingUtil.ticketDocumentsOf({
    documents,
    madeFromOf:           (document, version) => madeFromOf(source, document, version),
    factsOf:              (document) => documentFactsOf(source, document),
    effectReadings:       source.effectReadings,
    constitutionNumberOf: (commit) => (constitutionPath === null ? null : source.constitutionNumbers.numberOf(constitutionPath, commit)),
  });
}

/** A committed ticket waits for its build while the readiness rule finds a gap in its documents, the rule Hephaestus holds it by. */
function buildIsHeld(ticket: Readonly<TicketFrontmatter>, documents: Readonly<EditedDocuments>): boolean {
  if (ticket.status !== 'committed') return false;
  const builderReadsThePlan = AppliedPipelineUtil.documentReadingRuleOf('builder', 'plan') !== 'never';
  return TicketDocumentReadinessUtil.documentGapsOf(documents, builderReadsThePlan).length > 0;
}

/** `null` for a ticket whose documents are not opened, which the board document then carries no summary for. */
function documentsSummaryOf(
  ticket: Readonly<TicketFrontmatter>,
  documents: Readonly<EditedDocuments> | null,
): BoardTicketDocumentsSummaryDocument | null {
  if (documents === null) return null;
  return TicketDocumentsMappingUtil.documentsSummaryOf(documents, buildIsHeld(ticket, documents));
}

/** What a ticket's served documents are built from, but the effect readings, which announce themselves. */
export interface TicketDocumentsFingerprintSource {
  everyEditedDocuments: readonly Readonly<EditedDocuments>[];
  tickets:              readonly Readonly<Ticket>[];
  pipeline:             Readonly<AppliedPipeline> | null;
  jobs:                 readonly Readonly<Job>[];
}

/**
 * Each ticket's documents as a text that changes whenever what the endpoint serves does, keyed by ticket, so a publish can tell which
 * tickets' documents moved: the versions, approvals and session, and per document whether it is editable, who reviews it and its live
 * agent, which follow the ticket's status, the pipeline's review switch and the jobs.
 */
function fingerprintsOf(source: TicketDocumentsFingerprintSource): ReadonlyMap<string, string> {
  return new Map(source.everyEditedDocuments.map((editedDocuments) => {
    const { ticketId } = editedDocuments;
    const ticket = source.tickets.find((candidate) => candidate.frontmatter.id === ticketId);
    const servedFacts = ticket === undefined
      ? null
      : TICKET_DOCUMENT_KINDS.map((document) => documentFactsOf({ ticket, pipeline: source.pipeline, jobs: source.jobs }, document));
    return [ticketId, JSON.stringify({ documents: editedDocuments.documents, status: ticket?.frontmatter.status ?? null, servedFacts })];
  }));
}

export const TicketDocumentsAssembly = Object.freeze({
  constitutionNumbersIn, ticketDocumentsOf, documentsSummaryOf, fingerprintsOf
});
