/**
 * The moves of a ticket at Approve the code: its review started, a bring-up asked and abandoned, User's approval, which signs the code off
 * at the branch's commit with the notes of the review in one change and enters the hook point after Approve the code, and User's move by
 * hand past it. Where the ticket stands is `CodeApprovals.standingOf`, fed from the log of this pass; git readings come in as values.
 */
import type { Logged } from './@types/BoardChanges.ts';
import type {
  BringUpAbandonCause,
  CodeApprovalStanding,
  CodeBranchReading,
  CodeReviewStart
} from './@types/CodeApproval.ts';
import type { LogRecord, LogRecordFieldsOf }        from './@types/LogRecord.ts';
import type { ApprovalSignOffs }                    from './ApprovalSignOffs.ts';
import type { BoardRecords }                        from './BoardRecords.ts';
import { BoardRefusal }                             from './BoardRefusal.ts';
import { APPROVE_THE_CODE_STEP_KEY, CodeApprovals } from './CodeApprovals.ts';
import type { HookPointMoves }                      from './HookPointMoves.ts';
import type { Jobs }                                from './Jobs.ts';
import type { PlaybookCodeApproval }                from './Playbook.ts';
import type { TicketCommits }                       from './TicketCommits.ts';
import { FILE_NAME_OF_KEPT_BY_FORGE_FILE }          from './constants/PipelineDefaults.ts';

/** The notes of one review of the code, hashed and read before the change: the Board reads no file. */
export interface CodeApprovalNotes {
  version:   string;
  byteCount: number;
  content:   Uint8Array;
}

/** User's approval of the code: the branch's commit as forge's repository has it, its tree, and where the ticket lands. */
export interface CodeApproval {
  commit: string;
  tree:   string | null;
  target: string;
  notes:  CodeApprovalNotes;
}

/** What `code-bring-up-abandoned` names: where the branch goes back to, where it was left, and what is taken off or dropped. */
export interface AbandonedBringUp {
  jobId:           string;
  because:         BringUpAbandonCause;
  resetTo:         string;
  leftAt:          string;
  commitsTakenOff: number;
  droppedPaths:    readonly string[];
}

/** User's move by hand past Approve the code in this pass: its place in the log and its stamp, shown only. */
export interface CodeMoveByHandOfThisPass {
  position: number;
  at:       string;
}

/** The code a move by hand past Approve the code hands over: the branch's commit as forge's repository has it then, its tree and target. */
export interface CodeApprovalHandOver {
  commit: string;
  tree:   string | null;
  target: string;
}

/** Who moves a ticket past an approval by hand: User, the one person of a board. */
const MOVED_BY = 'USER';

/** One approval of the code of this pass: the commit it signed off and its place in the log, which is its readiness to land. */
export interface CodeApprovalOfThisPass {
  commit:   string;
  position: number;
}

const BRING_UP_JOB_KIND = 'bring-up';

/** The notes file of review `review`: forge's name with `*` read as the review's number. */
function notesFileNameOf(review: number): string {
  return FILE_NAME_OF_KEPT_BY_FORGE_FILE['code-approval-notes'].replace('*', String(review));
}

export class CodeApprovalMoves {
  constructor(
    private readonly records: BoardRecords,
    private readonly jobRules: Jobs,
    private readonly hookPointMoves: HookPointMoves,
    private readonly approvalSignOffs: ApprovalSignOffs,
    private readonly ticketCommits: TicketCommits,
  ) {}

  /** Approve the code holds the ticket: merge approval is on and the ticket lands on the main line. */
  appliesTo(ticketId: string): boolean {
    return this.approvalSignOffs.codeApprovalAppliesTo(ticketId);
  }

  /** The ticket reached Approve the code: it is queued under merge approval and waits at no hook point. */
  ticketIsAtApproveTheCode(ticketId: string): boolean {
    const ticket = this.records.ticketRecordById(ticketId);
    return ticket !== undefined && ticket.frontmatter.status === 'in-review' && this.records.linkedTaskRecordOf(ticket)?.mergeQueued === true
      && ticket.frontmatter.hookPoint === undefined && this.appliesTo(ticketId);
  }

  /** Where the ticket stands at Approve the code, from the log since it last reached it and the branch's readings handed in. */
  standingOf(ticketId: string, branchReading: CodeBranchReading): CodeApprovalStanding {
    const logRecords = this.logRecordsSoFar();
    const passStart = this.passStartOf(logRecords, ticketId);
    const approvals = this.approvalRecordsOf(logRecords, ticketId);
    const liveBringUp = this.jobRules.jobs().find((job) => job.kind === BRING_UP_JOB_KIND && job.ticketIds.includes(ticketId));
    return CodeApprovals.standingOf({
      ticketId,
      recordsOfThisPass:         logRecords.slice(Math.max(passStart, 0)),
      approvalsBeforeThisPass:   approvals.filter(({ position }) => position < passStart).length,
      approvedCommitsOfThisPass: approvals.filter(({ position }) => position > passStart).map(({ commit }) => commit),
      movedByHandAt:             this.moveByHandOfThisPassOf(ticketId)?.at ?? null,
      liveBringUpJobId:          liveBringUp?.id ?? null,
      branchReading,
    });
  }

  /** The approvals of the code made since the ticket last reached Approve the code, oldest first. */
  approvalsOfThisPassOf(ticketId: string): CodeApprovalOfThisPass[] {
    const logRecords = this.logRecordsSoFar();
    const passStart = this.passStartOf(logRecords, ticketId);
    return passStart === -1 ? [] : this.approvalRecordsOf(logRecords, ticketId).filter(({ position }) => position > passStart);
  }

  /** User's move by hand past Approve the code since the ticket last reached it, with its place in the log, its readiness to land; `null` for none. */
  moveByHandOfThisPassOf(ticketId: string): CodeMoveByHandOfThisPass | null {
    const logRecords = this.logRecordsSoFar();
    const passStart = this.passStartOf(logRecords, ticketId);
    if (passStart === -1) return null;
    const position = logRecords.findLastIndex((record) => record.kind === 'approval-moved-past' && record.ticketId === ticketId
      && record.fields.approval === APPROVE_THE_CODE_STEP_KEY);
    const record = logRecords[position];
    return position > passStart && record !== undefined ? { position, at: record.at } : null;
  }

  /** Where the ticket's newest bring-up started: the branch's commit User's ask named, which an abandon puts the branch back to. */
  bringUpStartOf(ticketId: string): string | null {
    const asked = this.logRecordsSoFar().findLast((record) => record.kind === 'code-bring-up-asked' && record.ticketId === ticketId);
    return asked?.kind === 'code-bring-up-asked' ? asked.fields.branchCommit : null;
  }

  /**
   * What the Playbook reads of a ticket at Approve the code: the review to start now, where the branch is not behind, a bring-up ended up to
   * date, or an abandoned one's branch is back where it started; and whether a bring-up User asked for still has no job.
   */
  playbookFactsOf(ticketId: string, branchReading: CodeBranchReading): PlaybookCodeApproval {
    const standing = this.standingOf(ticketId, branchReading);
    return {
      reviewToStart:  this.reviewToStartOf(ticketId, standing, branchReading),
      bringUpIsAsked: standing.stage === 'bringing-up' && standing.jobId === null,
      branchCommit:   branchReading.branchCommit,
      commitsBehind:  branchReading.commitsBehind,
    };
  }

  private reviewToStartOf(ticketId: string, standing: CodeApprovalStanding, branchReading: CodeBranchReading): CodeReviewStart | null {
    if (standing.stage === 'choosing') return branchReading.commitsBehind === 0 ? 'up-to-date' : null;
    if (standing.stage !== 'bringing-up' && standing.stage !== 'bring-up-stalled') return null;
    if (this.jobRules.jobs().some((job) => job.kind === BRING_UP_JOB_KIND && job.ticketIds.includes(ticketId))) return null;
    const logRecords = this.logRecordsSoFar();
    const asked = logRecords.findLastIndex((record) => record.kind === 'code-bring-up-asked' && record.ticketId === ticketId);
    const sinceTheAsk = logRecords.slice(Math.max(asked, 0));
    const abandoned = sinceTheAsk.findLast((record) => record.kind === 'code-bring-up-abandoned' && record.ticketId === ticketId);
    if (abandoned?.kind === 'code-bring-up-abandoned') return branchReading.branchCommit === abandoned.fields.resetTo ? 'bring-up-abandoned' : null;
    const bringUpJobIds = new Set(sinceTheAsk.flatMap((record) => (record.kind === 'job-launched' && record.fields.kind === BRING_UP_JOB_KIND
      && record.fields.ticketIds.includes(ticketId) ? [record.jobId] : [])));
    const ended = sinceTheAsk.findLast((record) => record.kind === 'job-ended' && bringUpJobIds.has(record.jobId));
    return ended?.kind === 'job-ended' && ended.fields.outcome === 'brought-up-to-date' ? 'brought-up-to-date' : null;
  }

  /** The review of the code starts on the branch's commit: at once, as it is, after a bring-up, or after an abandoned one. */
  startReview(ticketId: string, how: CodeReviewStart, branchReading: CodeBranchReading, at: string): Logged {
    const standing = this.standingOf(ticketId, branchReading);
    if (branchReading.branchCommit === null) throw new BoardRefusal({ reason: 'code-branch-unreadable', ticketId });
    this.ticketCommits.recordCommitWhereUsable({
      ticketId,
      moment: 'start',
      madeBy: {
        kind: 'person', rowId: APPROVE_THE_CODE_STEP_KEY, review: standing.review, userId: 'USER'
      },
      commit:     branchReading.branchCommit,
      returnedBy: null,
    }, at);
    return {
      logged: [this.records.logger.log({
        kind:   'code-review-started',
        ticketId,
        fields: {
          review: standing.review, commit: branchReading.branchCommit, how, ...(branchReading.commitsBehind === null ? {} : { commitsBehind: branchReading.commitsBehind })
        },
      }, at)],
    };
  }

  /** User's "Review it as it is", while the ticket waits for User's choice; refused for a held ticket. */
  reviewAsItIs(ticketId: string, branchReading: CodeBranchReading, at: string): Logged {
    this.refuseOutside(ticketId, branchReading, ['choosing'], 'review-as-it-is');
    return this.startReview(ticketId, 'as-it-is', branchReading, at);
  }

  /**
   * User's "Bring up to date first", or "Run again" at a stall: the next pass launches the bring-up, which merges `mainLineCommit`. Refused
   * for a held ticket.
   */
  askBringUp(ticketId: string, branchReading: CodeBranchReading, mainLineCommit: string, at: string): Logged {
    const standing = this.refuseOutside(ticketId, branchReading, ['choosing', 'bring-up-stalled'], 'bring-up');
    if (branchReading.branchCommit === null) throw new BoardRefusal({ reason: 'code-branch-unreadable', ticketId });
    return {
      logged: [this.records.logger.log({
        kind:   'code-bring-up-asked',
        ticketId,
        fields: {
          review:       standing.review,
          branchCommit: branchReading.branchCommit,
          ...(branchReading.commitsBehind === null ? {} : { commitsBehind: branchReading.commitsBehind }),
          mainLineCommit,
        },
      }, at)],
    };
  }

  /**
   * The stalled bring-up's agent cannot go on: User's "Review it as it was before" abandons it, and the branch goes back after the hold.
   * Refused for a held ticket.
   */
  abandonStalledBringUp(ticketId: string, branchReading: CodeBranchReading, abandoned: Omit<AbandonedBringUp, 'jobId' | 'because'>, at: string): Logged {
    const standing = this.refuseOutside(ticketId, branchReading, ['bring-up-stalled'], 'bring-up-abandon');
    const jobId = standing.stage === 'bring-up-stalled' ? standing.jobId : '';
    return this.logBringUpAbandoned(ticketId, standing.review, { ...abandoned, jobId, because: 'review-as-it-was-before' }, at);
  }

  /** The hold that abandons a bring-up names where its branch goes back to and what is taken off. */
  recordBringUpAbandoned(ticketId: string, abandoned: AbandonedBringUp, at: string): Logged {
    const { review } = this.standingOf(ticketId, { branchCommit: abandoned.leftAt, commitsBehind: null });
    return this.logBringUpAbandoned(ticketId, review, abandoned, at);
  }

  /**
   * User approves the code at the branch's commit, the notes of the review beside it, in one change, and the ticket enters the hook point
   * after Approve the code. The one control signs off with the code each file of the approval's list still open, at its current version; a
   * file signed by itself before stays as signed. Refused where the approval does not hold the ticket, for a held ticket, and before its
   * review started; a second approval at the same commit changes nothing.
   */
  approve(ticketId: string, approval: CodeApproval, at: string): Logged & { changed: boolean } {
    if (!this.appliesTo(ticketId)) throw new BoardRefusal({ reason: 'code-approval-off', ticketId });
    this.refuseAHeldTicket(ticketId);
    const standing = this.standingOf(ticketId, { branchCommit: approval.commit, commitsBehind: null });
    if (standing.stage === 'signed-off' && standing.signedCommit === approval.commit) return { logged: [], changed: false };
    if (standing.stage !== 'in-review') throw new BoardRefusal({ reason: 'code-review-not-started', ticketId, stage: standing.stage });
    const { files } = this.approvalSignOffs.waitOf(ticketId, APPROVE_THE_CODE_STEP_KEY);
    const filesAreOpen = files.some((file) => file.standing !== 'signed-off');
    const filesSignedOff = filesAreOpen ? this.approvalSignOffs.signOffAt(ticketId, APPROVE_THE_CODE_STEP_KEY, 'every-open-file', at).logged : [];
    const signedOff = this.approvalSignOffs.recordSignOff(ticketId, APPROVE_THE_CODE_STEP_KEY, { kind: 'code' }, approval.commit, at);
    const notesFileName = notesFileNameOf(standing.review);
    const { notes } = approval;
    // Forge makes the notes at Approve the code itself: they are at their step while this change writes their one version.
    this.records.recordStandingWhenQueued(ticketId, notesFileName, 'at-its-step');
    this.records.queueArtifactWrites(ticketId, [{ fileName: notesFileName, version: notes.version, content: notes.content }], [{
      entry:       'artifact-version',
      fileName:    notesFileName,
      version:     notes.version,
      byteCount:   notes.byteCount,
      at,
      deliveredBy: { kind: 'kept-by-forge', rowId: APPROVE_THE_CODE_STEP_KEY },
    }]);
    const handedOver = { commit: approval.commit, tree: approval.tree, target: approval.target };
    const entered = this.hookPointMoves.enterHookPoint(ticketId, { hookPoint: 'after-approve-the-code', entry: 'accepted', handedOver }, at);
    return { logged: [...filesSignedOff, signedOff, ...entered.logged], changed: true };
  }

  /**
   * User's move by hand past Approve the code, with why: it stands in for the approval in the candidacy and the order, and the ticket enters
   * the hook point after Approve the code with the branch's commit now. No review of the code is counted. Refused while a bring-up works on
   * the branch, and where the code is already approved or moved past in this pass.
   */
  moveByHand(ticketId: string, handedOver: CodeApprovalHandOver, reason: string, at: string): Logged {
    if (!this.ticketIsAtApproveTheCode(ticketId)) throw new BoardRefusal({ reason: 'no-approval-waits', ticketId });
    if (reason.trim() === '') throw new BoardRefusal({ reason: 'approval-move-without-reason', ticketId, approval: APPROVE_THE_CODE_STEP_KEY });
    const standing = this.standingOf(ticketId, { branchCommit: handedOver.commit, commitsBehind: null });
    if (standing.stage === 'signed-off' || standing.stage === 'moved-by-hand') throw new BoardRefusal({ reason: 'no-approval-waits', ticketId });
    if (standing.stage === 'bringing-up') throw new BoardRefusal({ reason: 'code-bring-up-running', ticketId });
    const moved = this.records.logger.log({
      kind:   'approval-moved-past',
      ticketId,
      fields: {
        approval: APPROVE_THE_CODE_STEP_KEY, by: MOVED_BY, reason, commit: handedOver.commit
      },
    }, at);
    this.ticketCommits.endOpenPersonRuns(ticketId, handedOver.commit, at);
    const entered = this.hookPointMoves.enterHookPoint(ticketId, { hookPoint: 'after-approve-the-code', entry: 'accepted', handedOver }, at);
    return { logged: [moved, ...entered.logged] };
  }

  /**
   * The code goes before User again as the next review: an agent changed it at the merge past the threshold, or the branch moved after the
   * sign-off. The record starts a new pass at Approve the code; the ticket stays queued, so it keeps its place. Only an approval of the code
   * in this pass is ever asked again: a ticket moved by hand has no signed code for a change to break.
   */
  askAgain(ticketId: string, asked: Omit<LogRecordFieldsOf<'code-asked-again'>, 'review'>, at: string): Logged {
    if (this.approvalsOfThisPassOf(ticketId).length === 0) return { logged: [] };
    const review = this.approvalRecordsOf(this.logRecordsSoFar(), ticketId).length + 1;
    return { logged: [this.records.logger.log({ kind: 'code-asked-again', ticketId, fields: { review, ...asked } }, at)] };
  }

  private refuseOutside(
    ticketId: string, branchReading: CodeBranchReading, stages: readonly CodeApprovalStanding['stage'][], move: 'bring-up' | 'review-as-it-is' | 'bring-up-abandon',
  ): CodeApprovalStanding {
    if (!this.ticketIsAtApproveTheCode(ticketId)) throw new BoardRefusal({ reason: 'code-approval-off', ticketId });
    this.refuseAHeldTicket(ticketId);
    const standing = this.standingOf(ticketId, branchReading);
    if (!stages.includes(standing.stage)) throw new BoardRefusal({
      reason: 'code-bring-up-not-offered', ticketId, move, stage: standing.stage
    });
    return standing;
  }

  /** A ticket whose record cannot be used or reached is held: User's moves at Approve the code wait, as a sign-off of its files does. */
  private refuseAHeldTicket(ticketId: string): void {
    const reading = this.records.ticketRecordReadings.get(ticketId);
    if (reading !== undefined && reading.verdict !== 'read') throw new BoardRefusal({ reason: 'ticket-record-unusable', ticketId, verdict: reading.verdict });
  }

  private logBringUpAbandoned(ticketId: string, review: number, abandoned: AbandonedBringUp, at: string): Logged {
    return {
      logged: [this.records.logger.log({
        kind:   'code-bring-up-abandoned',
        ticketId,
        fields: {
          review,
          jobId:           abandoned.jobId,
          because:         abandoned.because,
          resetTo:         abandoned.resetTo,
          leftAt:          abandoned.leftAt,
          commitsTakenOff: abandoned.commitsTakenOff,
          droppedPaths:    [...abandoned.droppedPaths],
        },
      }, at)],
    };
  }

  /** Where this pass started: the ticket's newest queue or ask again; `-1` for a ticket never queued. */
  private passStartOf(logRecords: readonly LogRecord[], ticketId: string): number {
    return logRecords.findLastIndex((record) => (record.kind === 'merge-queued' || record.kind === 'code-asked-again') && record.ticketId === ticketId);
  }

  /** Every approval of the code of the ticket, as its `sign-off` record logged it, with its place in the log. */
  private approvalRecordsOf(logRecords: readonly LogRecord[], ticketId: string): CodeApprovalOfThisPass[] {
    return logRecords.flatMap((record, position) => (record.kind === 'sign-off' && record.ticketId === ticketId && record.fields.file === null
      && record.fields.approval === APPROVE_THE_CODE_STEP_KEY ? [{ commit: record.fields.version, position }] : []));
  }

  private logRecordsSoFar(): readonly LogRecord[] {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords];
  }
}
