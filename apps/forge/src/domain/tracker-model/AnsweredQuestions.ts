/**
 * A ticket's answered questions, read from the log: each question an agent asked, as an `agent-question` decision or a question incident,
 * that named the ticket when it opened, with User's answer as the log keeps it, oldest answer first. The asking job's kind is read from its
 * launch in the log, by the job its opening named; an older log names none, so its kind is known only while that job is on the board.
 */
import type { DecisionKind }                from './@types/Decision.ts';
import type { IncidentKind }                from './@types/Incident.ts';
import type { Job, JobKind, LoggedJobKind } from './@types/Job.ts';
import type { LogRecord }                   from './@types/LogRecord.ts';
import { JOB_KINDS }                        from './constants/JobStates.ts';

export interface AnsweredQuestion {
  /** The decision or the incident the question was asked in. */
  askedIn:        string;
  question:       string;
  answer:         string;
  askedByJobKind: JobKind | null;
  answeredAt:     string;
}

type AskingJob = Pick<Job, 'kind' | 'answeredRequestIds'>;

/** Forge's own decisions, a waiver or a refused landing among them, are no agent's question, and neither is an incident that asks nothing. */
const AGENT_QUESTION_DECISION_KIND: DecisionKind = 'agent-question';

const QUESTION_INCIDENT_KINDS: ReadonlySet<IncidentKind> = new Set(['system-question', 'malformed-ticket']);

const CURRENT_JOB_KINDS: ReadonlySet<string> = new Set(JOB_KINDS);

/** A retired kind's launch names no job a question of this release asked. */
function jobKindIsCurrent(kind: LoggedJobKind): kind is JobKind {
  return CURRENT_JOB_KINDS.has(kind);
}

function jobOnTheBoardAnsweredKindOf(jobs: readonly Readonly<AskingJob>[], requestId: string | undefined): JobKind | null {
  if (requestId === undefined) return null;
  return jobs.find((job) => job.answeredRequestIds.includes(requestId))?.kind ?? null;
}

export function answeredQuestionsByTicketOf(logRecords: readonly LogRecord[], jobs: readonly Readonly<AskingJob>[]): ReadonlyMap<string, readonly AnsweredQuestion[]> {
  const ticketIdsOfDecision = new Map<string, readonly string[]>();
  const ticketIdsOfIncident = new Map<string, readonly string[]>();
  const kindOfLaunchedJob = new Map<string, JobKind>();
  const askingJobKindOfQuestion = new Map<string, JobKind>();
  const noteAskingJob = (askedIn: string, jobId: string | undefined): void => {
    const kind = jobId === undefined ? undefined : kindOfLaunchedJob.get(jobId);
    if (kind !== undefined) askingJobKindOfQuestion.set(askedIn, kind);
  };
  const answeredByTicket = new Map<string, AnsweredQuestion[]>();
  const keep = (ticketIds: readonly string[], answered: AnsweredQuestion): void => {
    for (const ticketId of ticketIds) answeredByTicket.set(ticketId, [...(answeredByTicket.get(ticketId) ?? []), answered]);
  };
  for (const record of logRecords) {
    switch (record.kind) {
      case 'job-launched':
        if (jobKindIsCurrent(record.fields.kind)) kindOfLaunchedJob.set(record.jobId, record.fields.kind);
        break;
      case 'decision-opened':
        if (record.fields.kind !== AGENT_QUESTION_DECISION_KIND) break;
        ticketIdsOfDecision.set(record.decisionId, record.fields.ticketIds);
        noteAskingJob(record.decisionId, record.fields.jobId);
        break;
      case 'incident-opened':
        if (!QUESTION_INCIDENT_KINDS.has(record.fields.kind)) break;
        ticketIdsOfIncident.set(record.incidentId, record.fields.ticketIds);
        noteAskingJob(record.incidentId, record.fields.jobId);
        break;
      case 'decision-answered':
      case 'incident-answered': {
        const askedIn = record.kind === 'decision-answered' ? record.decisionId : record.incidentId;
        const ticketIds = (record.kind === 'decision-answered' ? ticketIdsOfDecision : ticketIdsOfIncident).get(askedIn) ?? [];
        const askedByJobKind = askingJobKindOfQuestion.get(askedIn) ?? jobOnTheBoardAnsweredKindOf(jobs, record.fields.requestId);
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
