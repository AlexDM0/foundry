/**
 * A ticket's failed passes as a log reading: its jobs ended `failed` or `does-not-hold` since it was last started from `committed` or
 * unheld. An interruption, resume, `replaced`, `stopped`, usage limit or a hook's run is never one, nor is a review that does not hold
 * after a build that was built: its own reviewer fixes it, or the builder takes it back when its branch could not be brought up to date.
 */
import type { LoggedJobKind, LoggedJobOutcome } from '../@types/Job.ts';
import type { LogRecord, LogRecordKind }        from '../@types/LogRecord.ts';

const FAILED_PASS_OUTCOMES: readonly LoggedJobOutcome[] = ['failed', 'does-not-hold'];

/** The records that move a ticket's status, which say whether a later start comes from review. */
const STATUS_MOVE_KINDS: readonly LogRecordKind[] = [
  'ticket-filed',
  'ticket-committed',
  'ticket-reopened',
  'ticket-started',
  'ticket-finished',
  'ticket-approved',
  'ticket-delivered',
  'ticket-abandoned',
];

function outcomeIsAFailedPass(outcome: LoggedJobOutcome): boolean {
  return FAILED_PASS_OUTCOMES.includes(outcome);
}

/** A start from `in-review` is rework, which keeps the count; a start from anywhere else begins it again. */
function failedPassesOf(ticketId: string, logRecords: readonly LogRecord[]): number {
  const jobKindsOfTheTicket = new Map<string, LoggedJobKind>();
  let failedPasses          = 0;
  let ticketIsInReview      = false;
  let newestBuildWasBuilt   = false;
  for (const record of logRecords) {
    if (record.kind === 'tracker-cleared') failedPasses = 0;
    if (record.kind === 'job-launched' && record.fields.ticketIds.includes(ticketId)) jobKindsOfTheTicket.set(record.jobId, record.fields.kind);
    const endedJobKind = record.kind === 'job-ended' ? jobKindsOfTheTicket.get(record.jobId) : undefined;
    if (record.kind === 'job-ended' && endedJobKind !== undefined) {
      const reviewDidNotHoldAfterABuiltBuild = endedJobKind === 'review' && record.fields.outcome === 'does-not-hold' && newestBuildWasBuilt;
      if (outcomeIsAFailedPass(record.fields.outcome) && !reviewDidNotHoldAfterABuiltBuild) failedPasses += 1;
      if (endedJobKind === 'build') newestBuildWasBuilt = record.fields.outcome === 'built';
    }
    if (!('ticketId' in record) || record.ticketId !== ticketId) continue;
    if (record.kind === 'ticket-unheld') {
      failedPasses        = 0;
      newestBuildWasBuilt = false;
    }
    if (record.kind === 'ticket-started' && !ticketIsInReview) failedPasses = 0;
    if (STATUS_MOVE_KINDS.includes(record.kind)) ticketIsInReview = record.kind === 'ticket-finished';
  }
  return failedPasses;
}

export const FailedPassUtil = {
  outcomeIsAFailedPass,
  failedPassesOf,
} as const;
