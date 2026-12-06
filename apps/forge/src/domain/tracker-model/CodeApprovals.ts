/**
 * Where a ticket at Approve the code stands, as a pure function of the values handed in: the records of this pass, its approvals of the
 * code, a move by hand, the live bring-up and the branch's git readings. Nothing of it is stored.
 */
import type { CodeApprovalStanding, CodeAskedAgain, CodeBranchReading } from './@types/CodeApproval.ts';
import type { JobEnding, JobKind, JobOutcome }                          from './@types/Job.ts';
import type { LogRecord }                                               from './@types/LogRecord.ts';
import type { StepKey }                                                 from './@types/Pipeline.ts';
import type { SignOffEntry }                                            from './@types/TicketRecord.ts';
import type { TicketLine }                                              from './@types/Track.ts';

/** The row an approval of the code signs off at; a code sign-off at a sign-off hook names the hook instead, and is no approval of the code. */
export const APPROVE_THE_CODE_STEP_KEY = 'approve-the-code' satisfies StepKey;

const BRING_UP_JOB_KIND = 'bring-up' satisfies JobKind;

/** A bring-up that ended with one of these goes on to its review, after its reset where it was abandoned; any other ending stalls it. */
const BRING_UP_ENDINGS_THAT_GO_ON: readonly JobOutcome[] = ['brought-up-to-date', 'bring-up-abandoned'];

/** `recordsOfThisPass` starts at the record that brought the ticket to Approve the code, an ask again included. */
export interface CodeApprovalStandingInput {
  ticketId:                  string;
  recordsOfThisPass:         readonly LogRecord[];
  /** The ticket's approvals of the code made before this pass. */
  approvalsBeforeThisPass:   number;
  /** The commits of the approvals of the code made in this pass, oldest first. */
  approvedCommitsOfThisPass: readonly string[];
  /** When the ticket was moved by hand past Approve the code in this pass with no approval after it; `null` otherwise. */
  movedByHandAt:             string | null;
  liveBringUpJobId:          string | null;
  branchReading:             CodeBranchReading;
}

/** The ticket's approvals of the code, in the record's order: its code sign-offs at Approve the code's row. */
function approvalsOfTheCodeOf(signOffs: readonly SignOffEntry[]): SignOffEntry[] {
  return signOffs.filter((signOff) => signOff.subject.kind === 'code' && signOff.approvalRowId === APPROVE_THE_CODE_STEP_KEY);
}

function bringUpEndingOf(record: Extract<LogRecord, { kind: 'job-ended' }>): JobEnding | null {
  const { outcome, cause, commit } = record.fields;
  if (outcome === 'refreshed') return null;
  return { outcome, ...(cause === undefined ? {} : { cause }), ...(commit === undefined ? {} : { commit }) };
}

/** The stage the records of this pass leave, read in log order: each record of the approval moves the ticket on from the stage before it. */
function stageOfTheRecords(input: CodeApprovalStandingInput, review: number): CodeApprovalStanding {
  const { ticketId, branchReading } = input;
  const choosing: CodeApprovalStanding = {
    stage: 'choosing', review, commitsBehind: branchReading.commitsBehind, branchCommit: branchReading.branchCommit
  };
  const bringUpJobIds = new Set<string>();
  let askedAgain: CodeAskedAgain | null = null;
  let standing: CodeApprovalStanding = choosing;
  for (const record of input.recordsOfThisPass) {
    if (record.kind === 'job-launched' && record.fields.kind === BRING_UP_JOB_KIND && record.fields.ticketIds.includes(ticketId)) {
      bringUpJobIds.add(record.jobId);
      standing = { stage: 'bringing-up', review, jobId: record.jobId };
    }
    if (record.kind === 'job-ended' && bringUpJobIds.has(record.jobId)) {
      const ending = bringUpEndingOf(record);
      standing = ending === null || BRING_UP_ENDINGS_THAT_GO_ON.includes(ending.outcome)
        ? { stage: 'bringing-up', review, jobId: record.jobId }
        : {
          stage: 'bring-up-stalled', review, jobId: record.jobId, ending
        };
    }
    if (!('ticketId' in record) || record.ticketId !== ticketId) continue;
    if (record.kind === 'code-asked-again') {
      const { because, signedCommit, putBeforeUser } = record.fields;
      askedAgain = { because, signedCommit, putBeforeUser };
      standing = choosing;
    }
    if (record.kind === 'code-bring-up-asked') standing = { stage: 'bringing-up', review, jobId: null };
    if (record.kind === 'code-review-started') {
      standing = {
        stage: 'in-review', review, startedAt: record.at, startedHow: record.fields.how, askedAgain
      };
    }
  }
  return standing;
}

/**
 * An approval of the code in this pass signs the code off at its newest commit; a move by hand stands in for it. A live bring-up is
 * `bringing-up` whatever the records say, since its launch may not be logged yet.
 */
function standingOf(input: CodeApprovalStandingInput): CodeApprovalStanding {
  const approvals = input.approvalsBeforeThisPass + input.approvedCommitsOfThisPass.length;
  const signedCommit = input.approvedCommitsOfThisPass.at(-1);
  if (signedCommit !== undefined) return { stage: 'signed-off', review: approvals, signedCommit };
  if (input.movedByHandAt !== null) return { stage: 'moved-by-hand', review: approvals, movedAt: input.movedByHandAt };
  const openReview = approvals + 1;
  if (input.liveBringUpJobId !== null) return { stage: 'bringing-up', review: openReview, jobId: input.liveBringUpJobId };
  return stageOfTheRecords(input, openReview);
}

/** Approve the code holds the landings on the main line while merge approval is on: a ticket of the main line, or a track's merge to main. */
function approvalAppliesToLine(mergeApprovalIsOn: boolean, line: Readonly<TicketLine>): boolean {
  return mergeApprovalIsOn && (line.kind === 'main-line' || line.merge === 'merge-to-main');
}

export const CodeApprovals = Object.freeze({
  approvalAppliesToLine,
  approvalsOfTheCodeOf,
  standingOf,
});
