/**
 * An agent's question across its job, its decision or incident and its ticket: an answer written as option letters,
 * the job's way back once answered, a question outliving its job held on its ticket, and an escalation carrying exactly the agent's words.
 * An answer is kept in the log alone: nothing is written into the ticket.
 */
import type { CommentAnchor, DocumentAnswer } from './@types/ArtifactSession.ts';
import type { DecisionAnswered }              from './@types/BoardChanges.ts';
import type {
  Decision,
  DecisionAnswer,
  DecisionAnswerForm,
  DecisionQuestion
} from './@types/Decision.ts';
import type { TicketDocumentKind }                     from './@types/EditedDocument.ts';
import type { Incident }                               from './@types/Incident.ts';
import type { Job, JobOutcome }                        from './@types/Job.ts';
import type { LogRecord }                              from './@types/LogRecord.ts';
import type { ArtifactSessions }                       from './ArtifactSessions.ts';
import type { BoardRecords }                           from './BoardRecords.ts';
import { BoardRefusal }                                from './BoardRefusal.ts';
import type { Decisions }                              from './Decisions.ts';
import type { IncidentEscalation }                     from './Incidents.ts';
import type { Jobs }                                   from './Jobs.ts';
import type { TicketDocuments }                        from './TicketDocuments.ts';
import type { TicketSettings }                         from './TicketSettings.ts';
import { AWAITING_ANSWER_HOLD_PREFIX, QUESTIONS_FACT } from './constants/DecisionAndIncidentVocabulary.ts';
import { DocumentAgentJobUtil }                        from './utils/DocumentAgentJobUtil.ts';
import { OptionConsequencesUtil }                      from './utils/OptionConsequencesUtil.ts';

const FIRST_OPTION_LETTER_CODE = 'a'.charCodeAt(0);
const MULTI_SELECT_SEPARATOR   = ', ';
const NOTE_SEPARATOR           = '\n\n';

/** The job outcomes that leave a question open on the ticket: the session is gone, and the next agent takes the answer. */
const OUTCOMES_THAT_REBIND_QUESTIONS: readonly JobOutcome[] = ['replaced', 'stopped'];

const TICKET_JOB_KINDS: readonly Job['kind'][] = ['build', 'review'];

function awaitingAnswerHoldOf(decisionId: string): string {
  return `${AWAITING_ANSWER_HOLD_PREFIX} (${decisionId})`;
}

function questionShapeIsWellFormed(value: unknown): value is DecisionQuestion {
  if (typeof value !== 'object' || value === null) return false;
  const question = value as Record<string, unknown>;
  return typeof question['question'] === 'string' && typeof question['header'] === 'string' && typeof question['multiSelect'] === 'boolean'
    && Array.isArray(question['options'])
    && question['options'].every((option: unknown) => typeof option === 'object' && option !== null
      && typeof (option as Record<string, unknown>)['label'] === 'string' && typeof (option as Record<string, unknown>)['description'] === 'string'
      && typeof (option as Record<string, unknown>)['isRecommended'] === 'boolean'
      && OptionConsequencesUtil.factsAreWellFormed(option as Record<string, unknown>));
}

/** The agent's questions an incident carries, or `null` for one no question opened. */
function questionsOfIncident(incident: Pick<Incident, 'facts'>): DecisionQuestion[] | null {
  if (!Object.hasOwn(incident.facts, QUESTIONS_FACT)) return null;
  try {
    const parsed: unknown = JSON.parse(incident.facts[QUESTIONS_FACT] ?? '');
    return Array.isArray(parsed) && parsed.length > 0 && parsed.every(questionShapeIsWellFormed) ? parsed : null;
  } catch {
    return null;
  }
}

/** The answer of the question in parts: the option whose label leads it, then the note after the blank line; else free text alone. */
function documentAnswerOf(question: Readonly<DecisionQuestion>, answerText: string): DocumentAnswer {
  const choice = question.options
    .map((option) => option.label)
    .filter((label) => answerText === label || answerText.startsWith(`${label}${NOTE_SEPARATOR}`))
    .toSorted((a, b) => b.length - a.length)[0] ?? null;
  const note = (choice === null ? answerText : answerText.slice(choice.length)).trim();
  return { question: question.question, choice, note: note === '' ? null : note };
}

function chosenLabelsOf(decision: Readonly<Decision>, question: Readonly<DecisionQuestion>, questionIndex: number, choice: string): string {
  const letters = [...choice];
  const questionNumber = questionIndex + 1;
  if (letters.length !== 1 && !question.multiSelect) {
    throw new BoardRefusal({
      reason: 'decision-single-choice', decisionId: decision.id, questionNumber, choice
    });
  }
  const labels = letters.map((letter) => question.options[letter.charCodeAt(0) - FIRST_OPTION_LETTER_CODE]?.label);
  if (letters.length === 0 || new Set(letters).size !== letters.length || labels.some((label) => label === undefined)) {
    throw new BoardRefusal({
      reason: 'decision-option-unknown', decisionId: decision.id, questionNumber, choice, optionCount: question.options.length
    });
  }
  return labels.join(MULTI_SELECT_SEPARATOR);
}

export class AgentQuestions {
  constructor(
    private readonly records: BoardRecords,
    private readonly jobRules: Jobs,
    private readonly decisionRules: Decisions,
    private readonly ticketSettings: TicketSettings,
    private readonly ticketDocuments: TicketDocuments,
    private readonly artifactSessions: ArtifactSessions,
  ) {}

  /** One answer per question; free text, or a note beside the letters, only for a decision asking one question. */
  answersOf(decisionId: string, form: DecisionAnswerForm): string[] {
    const decision = this.decisionRules.decisionById(decisionId);
    if (decision === undefined) return form.form === 'text' ? [form.text] : [...form.choices];
    const note = form.form === 'text' ? form.text : form.note?.trim() ?? '';
    if (decision.questions.length > 1 && (form.form === 'text' || note !== '')) {
      throw new BoardRefusal({ reason: 'decision-has-several-questions', decisionId, questionCount: decision.questions.length });
    }
    if (form.form === 'text') return [form.text];
    if (form.choices.length !== decision.questions.length) {
      throw new BoardRefusal({
        reason: 'decision-answer-count', decisionId, answerCount: form.choices.length, questionCount: decision.questions.length
      });
    }
    const labels = decision.questions.map((question, i) => chosenLabelsOf(decision, question, i, form.choices[i] ?? ''));
    return note === '' ? labels : labels.map((label) => `${label}${NOTE_SEPARATOR}${note}`);
  }

  /**
   * A job waiting on this answer alone runs again, Talos taking the answer to its session; a question that outlived its job lifts the ticket's
   * `awaiting answer` hold, and the next agent of its step is told the answer from the log.
   */
  afterAnswer(decision: Readonly<Decision>, answer: DecisionAnswer, at: string): LogRecord[] {
    if (decision.document !== undefined && decision.anchor !== undefined) return this.queueDocumentAnswer(decision, decision.document, decision.anchor, answer, at);
    const askingFile = this.askingFileOf(decision);
    if (askingFile !== null) return this.queueFileAnswer(decision, askingFile, answer, at);
    const job = decision.jobId === null ? undefined : this.jobRules.jobById(decision.jobId);
    if (job !== undefined) {
      return job.state === 'waiting-for-answer' && !this.jobIsStillAsking(job.id) ? [...this.jobRules.moveJob(job.id, 'running', at).logged] : [];
    }
    if (decision.jobId !== null || decision.kind !== 'agent-question' || decision.requestId === null) return [];
    return decision.ticketIds.flatMap((ticketId) => {
      const ticket = this.records.ticketRecordById(ticketId);
      if (ticket?.frontmatter.hold !== awaitingAnswerHoldOf(decision.id)) return [];
      return [...this.ticketSettings.unholdTicket(ticketId, at).logged];
    });
  }

  /** The first answer wins; the answered request joins its live job's `answeredRequestIds`, so a replay of it opens nothing. */
  answerDecision(decisionId: string, answers: readonly string[], at: string): DecisionAnswered {
    const answered                    = this.decisionRules.answerDecision(decisionId, answers, at);
    const { jobId, requestId }        = answered.decision;
    if (jobId !== null && requestId !== null && this.jobRules.jobById(jobId) !== undefined) this.jobRules.addAnsweredRequestId(jobId, requestId);
    return { ...answered, logged: [...answered.logged, ...this.afterAnswer(answered.decision, answered.answer, at)] };
  }

  /**
   * A spec or plan agent's question is answered on its document: the answer goes to the document's agent as its next message, on the lines
   * the question was asked on, whichever job of that document is live then.
   */
  private queueDocumentAnswer(
    decision: Readonly<Decision>, document: TicketDocumentKind, anchor: CommentAnchor, answer: DecisionAnswer, at: string
  ): LogRecord[] {
    const [ticketId] = decision.ticketIds;
    if (ticketId === undefined) return [];
    const answerTextOf = (question: Readonly<DecisionQuestion>): string => (Object.hasOwn(answer, question.question) ? answer[question.question] ?? '' : '');
    const text = decision.questions.map((question) => `${question.question}\n${answerTextOf(question)}`).join('\n\n');
    const [asked] = decision.questions;
    const parts = asked === undefined ? null : documentAnswerOf(asked, answerTextOf(asked));
    return [...this.ticketDocuments.queueAnswer(ticketId, document, { decisionId: decision.id, answer: parts }, anchor, text, at).logged];
  }

  /** The file whose agent asked the question, from its job's launch, where that is a file of the ticket that is no spec or plan. */
  private askingFileOf(decision: Readonly<Decision>): string | null {
    if (decision.kind !== 'agent-question' || decision.jobId === null) return null;
    const { jobId } = decision;
    const launch = [...this.records.storedLogRecords, ...this.records.loggedRecords].findLast((record) => record.kind === 'job-launched' && record.jobId === jobId);
    if (launch?.kind !== 'job-launched' || launch.fields.fileName === undefined || launch.fields.kind !== 'document-agent') return null;
    const asker = { kind: launch.fields.kind, role: launch.fields.role };
    return DocumentAgentJobUtil.isDocumentAgent(asker) && DocumentAgentJobUtil.documentOf(asker) === null ? launch.fields.fileName : null;
  }

  /** The question of the agent of a file is answered in the file's session, as its next message, whichever agent of the file is live then. */
  private queueFileAnswer(decision: Readonly<Decision>, fileName: string, answer: DecisionAnswer, at: string): LogRecord[] {
    const [ticketId] = decision.ticketIds;
    const [asked] = decision.questions;
    if (ticketId === undefined || asked === undefined) return [];
    const answerText = Object.hasOwn(answer, asked.question) ? answer[asked.question] ?? '' : '';
    const answered = { decisionId: decision.id, answer: documentAnswerOf(asked, answerText) };
    return [...this.artifactSessions.queueAnswer(ticketId, fileName, answered, `${asked.question}\n${answerText}`, at).logged];
  }

  /** A ticket job that ended `replaced` or `stopped` leaves its open questions on its ticket, held `awaiting answer (E<n>)`. */
  rebindQuestionsOfEndedJob(job: Readonly<Job>, at: string): LogRecord[] {
    if (!TICKET_JOB_KINDS.includes(job.kind) || job.outcome === undefined || !OUTCOMES_THAT_REBIND_QUESTIONS.includes(job.outcome)) return [];
    const openQuestions = (this.records.progress.decisions ?? []).filter((decision) => decision.jobId === job.id && decision.kind === 'agent-question');
    return openQuestions.flatMap((decision) => {
      this.decisionRules.rebindToTickets(decision.id);
      return decision.ticketIds.flatMap((ticketId) => {
        const ticket = this.records.ticketRecordById(ticketId);
        if (ticket?.frontmatter.hold !== undefined) return [];
        return [...this.ticketSettings.holdTicket(ticketId, awaitingAnswerHoldOf(decision.id), at).logged];
      });
    });
  }

  /**
   * The board's answer to a closed question incident: its waiting job takes it as it takes a decision's answer, running again once nothing
   * else it asked is open; an answer no job waits on reaches the next agent of the ticket from the log.
   */
  answerIncident(incident: Readonly<Incident>, text: string, at: string): LogRecord[] {
    const questions = questionsOfIncident(incident);
    const answer: DecisionAnswer = questions === null ? { [`Incident ${incident.id}`]: text } : Object.fromEntries(questions.map((question) => [question.question, text]));
    const requestId = this.records.incidentRequestIdOf(incident);
    const fields = { answer, ...(requestId === null ? {} : { requestId }) };
    const logged: LogRecord[] = [this.records.logger.log({ kind: 'incident-answered', incidentId: incident.id, fields }, at)];
    const job = incident.jobId === null ? undefined : this.jobRules.jobById(incident.jobId);
    if (job !== undefined && requestId !== null) {
      this.jobRules.addAnsweredRequestId(job.id, requestId);
      if (job.state === 'waiting-for-answer' && !this.jobIsStillAsking(job.id)) logged.push(...this.jobRules.moveJob(job.id, 'running', at).logged);
    }
    return logged;
  }

  /** An open decision of the job, or an open question incident of it, still waits on an answer. */
  jobIsStillAsking(jobId: string): boolean {
    return this.records.progress.decisions?.some((open) => open.jobId === jobId) === true
      || this.records.progress.incidents?.some((open) => open.jobId === jobId && questionsOfIncident(open) !== null) === true;
  }

  /** The agent's questions a question incident carries, for a `parked` decision that keeps them in front of User. */
  questionsOf(incident: Readonly<Incident>): DecisionQuestion[] | null {
    return questionsOfIncident(incident);
  }

  /** What an escalation of a question incident puts to User: exactly the agent's questions, or `null` for an incident no question opened. */
  escalationOf(incident: Readonly<Incident>): IncidentEscalation | null {
    const questions = questionsOfIncident(incident);
    if (questions === null) return null;
    const job = incident.jobId === null ? undefined : this.jobRules.jobById(incident.jobId);
    return { askedBy: job?.role ?? 'hephaestus', questions, context: '' };
  }
}
