/**
 * A ticket's answered questions, read from the log: each question of a decision or incident that named the ticket when it opened, with
 * User's answer as the log keeps it, oldest answer first. The log names no asking job, so its kind is known only while that job is on the board.
 */
import type { Job, JobKind } from './@types/Job.ts';
import type { LogRecord }    from './@types/LogRecord.ts';

export interface AnsweredQuestion {
  /** The decision or the incident the question was asked in. */
  askedIn:        string;
  question:       string;
  answer:         string;
  askedByJobKind: JobKind | null;
  answeredAt:     string;
}

type AskingJob = Pick<Job, 'kind' | 'answeredRequestIds'>;

function askedByJobKindOf(jobs: readonly Readonly<AskingJob>[], requestId: string | undefined): JobKind | null {
  if (requestId === undefined) return null;
  return jobs.find((job) => job.answeredRequestIds.includes(requestId))?.kind ?? null;
}

export function answeredQuestionsByTicketOf(logRecords: readonly LogRecord[], jobs: readonly Readonly<AskingJob>[]): ReadonlyMap<string, readonly AnsweredQuestion[]> {
  const ticketIdsOfDecision = new Map<string, readonly string[]>();
  const ticketIdsOfIncident = new Map<string, readonly string[]>();
  const answeredByTicket = new Map<string, AnsweredQuestion[]>();
  const keep = (ticketIds: readonly string[], answered: AnsweredQuestion): void => {
    for (const ticketId of ticketIds) answeredByTicket.set(ticketId, [...(answeredByTicket.get(ticketId) ?? []), answered]);
  };
  for (const record of logRecords) {
    switch (record.kind) {
      case 'decision-opened':
        ticketIdsOfDecision.set(record.decisionId, record.fields.ticketIds);
        break;
      case 'incident-opened':
        ticketIdsOfIncident.set(record.incidentId, record.fields.ticketIds);
        break;
      case 'decision-answered':
      case 'incident-answered': {
        const askedIn = record.kind === 'decision-answered' ? record.decisionId : record.incidentId;
        const ticketIds = (record.kind === 'decision-answered' ? ticketIdsOfDecision : ticketIdsOfIncident).get(askedIn) ?? [];
        const askedByJobKind = askedByJobKindOf(jobs, record.fields.requestId);
        for (const [question, answer] of Object.entries(record.fields.answer)) {
          keep(ticketIds, {
            askedIn, question, answer, askedByJobKind, answeredAt: record.at
          });
        }
        break;
      }
      default:
        break;
    }
  }
  return answeredByTicket;
}
