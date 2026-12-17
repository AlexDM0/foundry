/**
 * A ticket's failed tries as a log reading: its jobs ended `failed` or `does-not-hold` since it was last started from `committed` or
 * unheld. An interruption, resume, `replaced`, `stopped`, usage limit or a hook's run is never one, nor is a review that does not hold
 * after a build that was built: its own reviewer fixes it, or the builder takes it back when its branch could not be brought up to date.
 */
import type { LoggedJobKind, LoggedJobOutcome } from '../@types/Job.ts';
import type { LogRecord, LogRecordKind }        from '../@types/LogRecord.ts';

const FAILED_TRY_OUTCOMES: readonly LoggedJobOutcome[] = ['failed', 'does-not-hold'];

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

function outcomeIsAFailedTry(outcome: LoggedJobOutcome): boolean {
  return FAILED_TRY_OUTCOMES.includes(outcome);
}

/** A start from `in-review` is rework, which keeps the count; a start from anywhere else begins it again. */
function failedTriesOf(ticketId: string, logRecords: readonly LogRecord[]): number {
  const jobKindsOfTheTicket = new Map<string, LoggedJobKind>();
  let failedTries           = 0;
  let ticketIsInReview      = false;
  let newestBuildWasBuilt   = false;
  for (const record of logRecords) {
    if (record.kind === 'tracker-cleared') failedTries = 0;
    if (record.kind === 'job-launched' && record.fields.ticketIds.includes(ticketId)) jobKindsOfTheTicket.set(record.jobId, record.fields.kind);
    const endedJobKind = record.kind === 'job-ended' ? jobKindsOfTheTicket.get(record.jobId) : undefined;
    if (record.kind === 'job-ended' && endedJobKind !== undefined) {
      const reviewDidNotHoldAfterABuiltBuild = endedJobKind === 'review' && record.fields.outcome === 'does-not-hold' && newestBuildWasBuilt;
      if (outcomeIsAFailedTry(record.fields.outcome) && !reviewDidNotHoldAfterABuiltBuild) failedTries += 1;
      if (endedJobKind === 'build') newestBuildWasBuilt = record.fields.outcome === 'built';
    }
    if (!('ticketId' in record) || record.ticketId !== ticketId) continue;
    if (record.kind === 'ticket-unheld') {
      failedTries         = 0;
      newestBuildWasBuilt = false;
    }
    if (record.kind === 'ticket-started' && !ticketIsInReview) failedTries = 0;
    if (STATUS_MOVE_KINDS.includes(record.kind)) ticketIsInReview = record.kind === 'ticket-finished';
  }
  return failedTries;
}

export const FailedTryUtil = {
  outcomeIsAFailedTry,
  failedTriesOf,
} as const;
