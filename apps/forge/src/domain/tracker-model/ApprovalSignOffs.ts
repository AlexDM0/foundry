/**
 * User's sign-offs at the approval a ticket waits at: an approval step of its Ticket phase, Approve the code's files beside the code, or a
 * hook done by User. Each file of "You must sign off" is signed by itself at its current version, recorded in the ticket's record and the
 * log, and the approval passes once every file has a sign-off at its current version. The lists are read from the ticket's own version.
 */
import type { Logged }                                                 from './@types/BoardChanges.ts';
import type { LogRecord }                                              from './@types/LogRecord.ts';
import type { ApprovalEntry, HookId, PipelineDefinition }              from './@types/Pipeline.ts';
import type { SignOffEntry, SignOffSubject }                           from './@types/TicketRecord.ts';
import type { BoardRecords }                                           from './BoardRecords.ts';
import { BoardRefusal }                                                from './BoardRefusal.ts';
import { APPROVE_THE_CODE_STEP_KEY, CodeApprovals }                    from './CodeApprovals.ts';
import { signOffsOfTheWaitOf, type HookPointMoves }                    from './HookPointMoves.ts';
import type { TicketArtifactMoves }                                    from './TicketArtifactMoves.ts';
import { ApprovalWaitUtil, type ApprovalFile, type SignOffOfThisPass } from './utils/ApprovalWaitUtil.ts';
import { ArtifactStepUtil }                                            from './utils/ArtifactStepUtil.ts';
import { PipelineDefinitionUtil }                                      from './utils/PipelineDefinitionUtil.ts';
import { TicketDocumentVersionUtil }                                   from './utils/TicketDocumentVersionUtil.ts';

/** The approval steps a ticket waits at, by their row; a hook done by User is named by its hook id. */
export type SignOffApprovalRowId = 'approve-the-spec' | 'approve-the-plan-and-test-criteria' | 'approve-the-ticket' | typeof APPROVE_THE_CODE_STEP_KEY | HookId;

/** One sign-off User asks for: its subject, at the version User saw; `null` signs the current one. */
export interface RequestedSignOff {
  subject: SignOffSubject;
  version: string | null;
}

export interface ApprovalWait {
  approvalRowId: SignOffApprovalRowId;
  files:         readonly ApprovalFile[];
}

/** A ticket halted at a hook done by User, which waits for User's sign-off; `since` is shown only. */
export interface SignOffWait {
  ticketId: string;
  hookId:   HookId;
  hookName: string;
  since:    string;
}

export interface SignedOff extends Logged {
  approvalRowId: SignOffApprovalRowId;
  /** The approval passed with this change: every file has a sign-off at its current version. */
  passed:        boolean;
}

const TICKET_PHASE_APPROVALS = ['approve-the-spec', 'approve-the-plan-and-test-criteria', 'approve-the-ticket'] as const;

function mustSignOffOfStep(definition: Readonly<PipelineDefinition>, approvalRowId: SignOffApprovalRowId): readonly ApprovalEntry[] | null {
  switch (approvalRowId) {
    case 'approve-the-spec':                   return definition.ticketPhase.specApproval.mustSignOff;
    case 'approve-the-plan-and-test-criteria': return definition.ticketPhase.planApproval.mustSignOff;
    case 'approve-the-ticket':                 return definition.ticketPhase.ticketApproval.mustSignOff;
    case APPROVE_THE_CODE_STEP_KEY:            return definition.mergePhase.codeApproval.mustSignOff;
    default:                                   return null;
  }
}

export class ApprovalSignOffs {
  constructor(
    private readonly records: BoardRecords,
    private readonly hookPointMoves: HookPointMoves,
    private readonly artifactMoves: TicketArtifactMoves,
  ) {}

  /**
   * The approval the ticket waits at for a sign-off now: a hook done by User that is next at its hook point, Approve the code while the ticket
   * is queued under it, ticket review while it is ready for review, or a document of its spec-then-plan route called ready and not approved.
   */
  approvalOfTicket(ticketId: string): SignOffApprovalRowId | null {
    const ticket = this.records.requireTicket(ticketId);
    const waitingHook = this.signOffHookOfTheWait(ticketId);
    if (waitingHook !== null) return waitingHook;
    if (this.hookPointMoves.ticketIsAtAHookPoint(ticketId)) return null;
    const { status } = ticket.frontmatter;
    if (status === 'in-review' && this.records.linkedTaskRecordOf(ticket)?.mergeQueued === true && this.codeApprovalAppliesTo(ticketId)) return APPROVE_THE_CODE_STEP_KEY;
    const ticketPhase = this.records.ticketPhaseOf(ticketId);
    if (status === 'ready-for-review' && ticketPhase.route === 'single-ticket' && ticketPhase.ticketApproval.enabled) return 'approve-the-ticket';
    if (status !== 'draft' || ticketPhase.route !== 'spec-then-plan') return null;
    const documents = this.records.editedDocumentsOf(ticketId)?.documents ?? [];
    const awaiting = documents.find((document) => {
      const head = TicketDocumentVersionUtil.headOf(document);
      return document.reviewIsOn && head !== null && document.session.readyAtNumber === head.number && TicketDocumentVersionUtil.approvalAtHeadOf(document) === null;
    });
    if (awaiting === undefined) return null;
    return awaiting.kind === 'spec' ? 'approve-the-spec' : 'approve-the-plan-and-test-criteria';
  }

  /** What the approval asks the ticket for now, each file with its current version and the version signed off in this pass. */
  waitOf(ticketId: string, approvalRowId: SignOffApprovalRowId): ApprovalWait {
    const record = this.records.ticketRecordOf(ticketId);
    const state = this.hookPointMoves.hookPointOfTicket(ticketId);
    const files = ApprovalWaitUtil.filesOf({
      mustSignOff: this.mustSignOffOf(ticketId, approvalRowId),
      record,
      codeVersion: state?.handedOver?.commit ?? null,
      signOffs:    this.signOffsOfThisPassOf(ticketId, approvalRowId),
    });
    return { approvalRowId, files };
  }

  approvalHasPassed(ticketId: string, approvalRowId: SignOffApprovalRowId): boolean {
    return ApprovalWaitUtil.hasPassed(this.waitOf(ticketId, approvalRowId).files);
  }

  /**
   * User's sign-off of each named file at the approval the ticket waits at; `every-open-file` signs each file not signed off at its current
   * version. Refused for a held ticket, a file the approval does not ask for, and a version that is no longer the current one. A file already
   * signed off at its current version is signed again by nothing.
   */
  signOff(ticketId: string, requested: readonly RequestedSignOff[] | 'every-open-file', at: string): SignedOff {
    this.artifactMoves.requireUsableRecord(ticketId);
    const approvalRowId = this.approvalOfTicket(ticketId);
    if (approvalRowId === null) throw new BoardRefusal({ reason: 'no-approval-waits', ticketId });
    return this.signOffAt(ticketId, approvalRowId, requested, at);
  }

  /** The sign-off at a named approval, which the caller found the ticket waiting at; a file named twice is signed once. */
  signOffAt(ticketId: string, approvalRowId: SignOffApprovalRowId, requested: readonly RequestedSignOff[] | 'every-open-file', at: string): SignedOff {
    this.artifactMoves.requireUsableRecord(ticketId);
    const { files } = this.waitOf(ticketId, approvalRowId);
    const asked = requested === 'every-open-file'
      ? files.filter((file) => file.standing !== 'signed-off').map((file) => ({ subject: file.subject, version: file.currentVersion }))
      : requested;
    const toSign = asked.flatMap((signOff) => {
      const file = files.find((candidate) => ApprovalWaitUtil.subjectsAreOne(candidate.subject, signOff.subject));
      const loggedFile = ApprovalWaitUtil.loggedFileOf(signOff.subject);
      if (file === undefined) throw new BoardRefusal({
        reason: 'not-a-file-to-sign-off', ticketId, approval: approvalRowId, file: loggedFile
      });
      if (signOff.version !== null && signOff.version !== file.currentVersion) {
        throw new BoardRefusal({
          reason: 'sign-off-of-an-older-version', ticketId, approval: approvalRowId, file: loggedFile, version: signOff.version, currentVersion: file.currentVersion
        });
      }
      return file.standing === 'signed-off' ? [] : [file];
    }).filter((file, position, files) => files.findIndex((earlier) => ApprovalWaitUtil.subjectsAreOne(earlier.subject, file.subject)) === position);
    const logged = toSign.map((file) => this.recordSignOff(ticketId, approvalRowId, file.subject, file.currentVersion, at));
    return { approvalRowId, passed: toSign.length > 0 && this.approvalHasPassed(ticketId, approvalRowId), logged };
  }

  /** One sign-off: the record's entry and the log's record, written together. */
  recordSignOff(ticketId: string, approvalRowId: SignOffApprovalRowId, subject: SignOffSubject, version: string, at: string): LogRecord {
    const entry: SignOffEntry = {
      entry: 'sign-off', subject: { ...subject }, version, userId: 'USER', approvalRowId, at,
    };
    this.records.queueArtifactWrites(ticketId, [], [entry]);
    return this.records.logger.log({ kind: 'sign-off', ticketId, fields: { approval: approvalRowId, file: ApprovalWaitUtil.loggedFileOf(subject), version } }, at);
  }

  /** Each ticket halted at a hook done by User: what waits on User there, since the ticket entered its hook point. */
  signOffWaitsOf(): SignOffWait[] {
    return this.records.ticketRecords.flatMap((ticket): SignOffWait[] => {
      const ticketId = ticket.frontmatter.id;
      const hookId = this.signOffHookOfTheWait(ticketId);
      const state = ticket.frontmatter.hookPoint;
      if (hookId === null || state === undefined) return [];
      const version = this.records.pipelineVersionsSoFar().find((candidate) => candidate.versionNumber === state.pipelineVersion) ?? null;
      const hookName = version === null ? hookId : PipelineDefinitionUtil.placedHookAtAHookPointOf(version.definition, hookId)?.hook.name ?? hookId;
      return [{
        ticketId, hookId, hookName, since: state.enteredAt
      }];
    });
  }

  /** Approve the code holds the landings on the main line while merge approval is on: a ticket of the main line, or a track's merge to main. */
  codeApprovalAppliesTo(ticketId: string): boolean {
    return CodeApprovals.approvalAppliesToLine(this.records.mergeApprovalIsOn(), this.records.lineOfTicket(this.records.requireTicket(ticketId)));
  }

  private signOffHookOfTheWait(ticketId: string): HookId | null {
    const state = this.hookPointMoves.hookPointOfTicket(ticketId);
    const next = this.hookPointMoves.pendingHooksOf(ticketId)[0];
    if (state === null || next === undefined) return null;
    const version = this.records.pipelineVersionsSoFar().find((candidate) => candidate.versionNumber === state.pipelineVersion) ?? null;
    const placed = version === null ? null : PipelineDefinitionUtil.placedHookAtAHookPointOf(version.definition, next);
    return placed?.hook.workDoneBy === 'you' ? next : null;
  }

  /** A hook's lists from the version its wait entered with; a step's from the ticket's own version. */
  private mustSignOffOf(ticketId: string, approvalRowId: SignOffApprovalRowId): readonly ApprovalEntry[] {
    const state = this.hookPointMoves.hookPointOfTicket(ticketId);
    const waitVersion = this.records.pipelineVersionsSoFar().find((candidate) => candidate.versionNumber === state?.pipelineVersion) ?? null;
    const hookId = ArtifactStepUtil.rowIsAHook(approvalRowId) ? approvalRowId : null;
    const placed = waitVersion === null || hookId === null ? null : PipelineDefinitionUtil.placedHookAtAHookPointOf(waitVersion.definition, hookId);
    if (placed?.hook.workDoneBy === 'you') return placed.hook.mustSignOff;
    const definition = this.records.pipelineVersionOfTicket(ticketId)?.definition ?? this.records.appliedPipeline()?.definition ?? PipelineDefinitionUtil.defaultDefinitionOf();
    return mustSignOffOfStep(definition, approvalRowId) ?? [];
  }

  /**
   * The sign-offs that count: at a step of the Ticket phase every one the record holds, since the ticket meets it once; at a hook those of
   * its present wait, and at Approve the code those since the ticket last reached it, since an approval is asked each time it is reached.
   */
  private signOffsOfThisPassOf(ticketId: string, approvalRowId: SignOffApprovalRowId): SignOffOfThisPass[] {
    if ((TICKET_PHASE_APPROVALS as readonly string[]).includes(approvalRowId)) {
      return (this.records.ticketRecordOf(ticketId)?.entries ?? [])
        .flatMap((entry) => (entry.entry === 'sign-off' && entry.approvalRowId === approvalRowId ? [{ subject: entry.subject, version: entry.version }] : []));
    }
    const logRecords = [...this.records.storedLogRecords, ...this.records.loggedRecords];
    if (ArtifactStepUtil.rowIsAHook(approvalRowId)) return signOffsOfTheWaitOf(logRecords, ticketId, approvalRowId);
    const passStart = logRecords.findLastIndex((record) => (record.kind === 'merge-queued' || record.kind === 'code-asked-again') && record.ticketId === ticketId);
    return logRecords.slice(passStart + 1).flatMap((record) => (record.kind === 'sign-off' && record.ticketId === ticketId && record.fields.approval === approvalRowId
      ? [{ subject: ApprovalWaitUtil.subjectOfLoggedFile(record.fields.file), version: record.fields.version }]
      : []));
  }

}
