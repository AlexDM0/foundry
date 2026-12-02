/**
 * The fake sessions of a scratch board that lands a ticket: a builder commits a line to `fake-agent-work.md` in its working folder and
 * reports `built`; a reviewer reports every Acceptance item holding. It claims no gate: only Hephaestus's own gates pass.
 */
import { BUILDER_REPORT_SCHEMA, REVIEWER_REPORT_SCHEMA }                        from '../adapters/reports/ReportSchemas.ts';
import type { JsonSchema }                                                      from '../adapters/reports/ReportValidation.ts';
import { TicketAcceptanceUtil }                                                 from '../adapters/tickets/utils/TicketAcceptanceUtil.ts';
import type { AgentLaunchRequest }                                              from '../lib/agent-launch/AgentLaunchRequest.ts';
import { JOB_ID_VARIABLE }                                                      from '../shared/Environment.ts';
import { FAKE_HEAD_PLACEHOLDER, fakeStartedLineSelectorOf, type FakeAgentStep } from './FakeAgentAdapter.ts';

export const FAKE_WORK_FILE_NAME = 'fake-agent-work.md';

export const FAKE_COMMIT_AUTHOR = { name: 'Alex Example', email: 'alex@example.com' } as const;

type ReportingRole = 'builder' | 'reviewer';

const REPORTING_ROLE_OF_SCHEMA: ReadonlyMap<JsonSchema, ReportingRole> = new Map([
  [BUILDER_REPORT_SCHEMA, 'builder'],
  [REVIEWER_REPORT_SCHEMA, 'reviewer'],
]);

export interface FakeReportingSessions {
  /** The steps of a session whose report schema a reporting role answers; `null` for any other, which plays the adapter's own steps. */
  stepsOf(request: AgentLaunchRequest): readonly FakeAgentStep[] | null;
}

function shellQuoted(text: string): string {
  return `'${text.replaceAll('\'', '\'\\\'\'')}'`;
}

function jobIdOf(request: AgentLaunchRequest): string {
  return request.environment[JOB_ID_VARIABLE] ?? request.sessionId;
}

/** Appends a line naming the job in the working directory when it exists, stages that file alone, and commits it. */
function workCommandOf(request: AgentLaunchRequest): string {
  const jobId = jobIdOf(request);
  const line = shellQuoted(`Work of job ${jobId}.`);
  const quotedFolder = shellQuoted(request.workingDirectory);
  const workFile = `${quotedFolder}/${FAKE_WORK_FILE_NAME}`;
  const appendLines = [`if [ -d ${quotedFolder} ]; then printf '%s\\n' ${line} >> ${workFile} && git add -- ${workFile}; fi`];
  const author = `-c user.name=${shellQuoted(FAKE_COMMIT_AUTHOR.name)} -c user.email=${shellQuoted(FAKE_COMMIT_AUTHOR.email)}`;
  const commit = `git ${author} commit -q -m ${shellQuoted(`Do the work of job ${jobId}`)}`;
  return [...appendLines, commit].join('; ');
}

function builderReportOf(acceptanceLabels: readonly string[]): Record<string, unknown> {
  return {
    role:              'builder',
    outcome:           'built',
    headCommit:        FAKE_HEAD_PLACEHOLDER,
    acceptance:        acceptanceLabels.map((item) => ({ item, state: 'met', evidence: `The fake agent met ${item}.` })),
    alsoFixed:         [],
    gates:             [],
    handoff:           `The fake agent appended a line to ${FAKE_WORK_FILE_NAME} in its working folder.`,
    blockedReason:     null,
    cannotBuildReason: null,
  };
}

export function reviewerReportOf(acceptanceLabels: readonly string[]): Record<string, unknown> {
  return {
    role:       'reviewer',
    headCommit: FAKE_HEAD_PLACEHOLDER,
    claims:     acceptanceLabels.map((item) => ({
      item, result: 'holds', handoffContradicted: false, note: `The fake agent holds ${item}.`
    })),
    findings:   [],
    reviewText: 'The fake agent found nothing to change.',
  };
}

function resultLineOf(report: Readonly<Record<string, unknown>>): string {
  return JSON.stringify({
    type: 'result', subtype: 'success', is_error: false, structured_output: report, permission_denials: []
  });
}

function assistantTurnLineOf(jobId: string): string {
  return JSON.stringify({ type: 'assistant', parent_tool_use_id: null, message: { id: `msg_fake_${jobId}`, content: [] } });
}

interface TicketFacts {
  readonly acceptanceLabels: readonly string[];
}

/**
 * The labels a session's first message names under its ticket's `## Acceptance`. A resumed session is told no ticket, so it uses what its
 * first launch read, kept by session for as long as this process runs.
 */
export function fakeReportingSessions(): FakeReportingSessions {
  const ticketFactsBySession = new Map<string, TicketFacts>();
  const ticketFactsOf = (request: AgentLaunchRequest): TicketFacts => {
    const acceptanceLabels = TicketAcceptanceUtil.acceptanceItemsOf(request.firstMessage).map(({ label }) => label);
    if (acceptanceLabels.length === 0) return ticketFactsBySession.get(request.sessionId) ?? { acceptanceLabels: [] };
    const ticketFacts = { acceptanceLabels };
    ticketFactsBySession.set(request.sessionId, ticketFacts);
    return ticketFacts;
  };
  return {
    stepsOf(request) {
      const role = request.reportSchema === null ? undefined : REPORTING_ROLE_OF_SCHEMA.get(request.reportSchema as JsonSchema);
      if (role === undefined) return null;
      const { acceptanceLabels } = ticketFactsOf(request);
      const isReviewer = role === 'reviewer';
      const report = isReviewer ? reviewerReportOf(acceptanceLabels) : builderReportOf(acceptanceLabels);
      return [
        { kind: 'print', line: fakeStartedLineSelectorOf(request.sessionId) },
        { kind: 'await-line' },
        ...isReviewer ? [] : [{ kind: 'shell', command: workCommandOf(request) } as const],
        { kind: 'print', line: assistantTurnLineOf(jobIdOf(request)) },
        { kind: 'print', line: resultLineOf(report) },
        { kind: 'await-line' },
      ];
    },
  };
}
