/**
 * The builder, reviewer, Airlock agent, effect reader and hook agent report schemas, each one draft-07 document: handed to the agent's
 * command line as written and checked by `reportVerdictOf`, so the two never disagree. No report carries a round, a rework count or a
 * release, and only a hook's agent reports a verdict, which is the hook's own.
 */
import type { ReviewFinding } from '../../domain/tracker-model/@types/ReviewRecord.ts';
import {
  REVIEW_CLAIM_RESULTS,
  REVIEW_FINDING_CLASSES,
  REVIEW_FINDING_EVIDENCE_KINDS,
  REVIEW_FINDING_SEVERITIES
} from '../../domain/tracker-model/constants/ReviewRecordVocabulary.ts';
import type { JsonSchema } from './ReportValidation.ts';

/** A reviewer report's finding: the stored `ReviewFinding` unchanged when fixed; when filed, the Hatch's ticket id or its request id. */
export type ReportedReviewFinding =
  | Extract<ReviewFinding, { outcome: 'fixed' }>
  | Omit<Extract<ReviewFinding, { outcome: 'filed' }>, 'filedTicketId'> & { filedTicketId: string | null; hatchRequestId: string | null };

const DRAFT_07 = 'http://json-schema.org/draft-07/schema#';

/** A SHA-1 commit id, or a SHA-256 one in a repository made with `--object-format=sha256`. */
const COMMIT_SHA: JsonSchema = { type: 'string', pattern: '^(?:[0-9a-f]{40}|[0-9a-f]{64})$' };

const SHORT_NOTE_CHARACTERS = 300;

const SHORT_NOTE: JsonSchema = { type: 'string', maxLength: SHORT_NOTE_CHARACTERS };

const TEXT: JsonSchema = { type: 'string' };

const NULLABLE_TEXT: JsonSchema = { type: ['string', 'null'] };

/** An Acceptance item's label, `A1`, never its text: verification matches a report's items to the ticket's labels exactly. */
const ACCEPTANCE_LABEL: JsonSchema = { type: 'string', pattern: '^A\\d+$' };

function closedObject(properties: Readonly<Record<string, JsonSchema>>, required: readonly string[] = Object.keys(properties)): JsonSchema {
  return {
    type: 'object', properties, required, additionalProperties: false
  };
}

function listOf(items: JsonSchema): JsonSchema {
  return { type: 'array', items };
}

/** A gate the agent could not run, for the network or a tool the machine lacks, named with why: never a claim, and Hephaestus still runs it. */
const GATES_NOT_RUN: JsonSchema = listOf(closedObject({ name: TEXT, reason: TEXT }));

/** Only a report whose agent could not run a gate names one, so every report reads without the field. */
const OPTIONAL_REPORT_PROPERTY = 'gatesNotRun';

function requiredPropertiesOf(properties: Readonly<Record<string, JsonSchema>>): string[] {
  return Object.keys(properties).filter((property) => property !== OPTIONAL_REPORT_PROPERTY);
}

const BUILDER_REPORT_PROPERTIES: Readonly<Record<string, JsonSchema>> = {
  role:       { const: 'builder' },
  outcome:    { enum: ['built', 'blocked', 'cannot-build', 'wound-down'] },
  headCommit: COMMIT_SHA,
  acceptance: listOf(closedObject({
    item:         ACCEPTANCE_LABEL,
    state:        { enum: ['met', 'waiver-proposed'] },
    evidence:     SHORT_NOTE,
    waiverReason: TEXT,
  }, ['item', 'state', 'evidence'])),
  alsoFixed:         listOf(closedObject({ summary: TEXT, files: listOf(TEXT), evidence: TEXT })),
  gates:             listOf(closedObject({ name: TEXT, commit: COMMIT_SHA })),
  blockedReason:     NULLABLE_TEXT,
  cannotBuildReason: NULLABLE_TEXT,
  gatesNotRun:       GATES_NOT_RUN,
};

const BLOCKED_NEEDS_ITS_REASON: JsonSchema = {
  if:   { properties: { outcome: { const: 'blocked' } } },
  then: { properties: { blockedReason: { type: 'string', minLength: 1 } } },
};

/**
 * `blocked` stays for a session that cannot continue at all, with a reason; a question is asked live, so there is no `blockedOn`. `gates`
 * claims each gate the agent ran green and the commit it passed on: never trusted, only held against HEAD before any gate runs. A report
 * carries no hand-over: forge needs none to work.
 */
export const BUILDER_REPORT_SCHEMA: JsonSchema = {
  $schema: DRAFT_07,
  title:   'builder report',
  ...closedObject(BUILDER_REPORT_PROPERTIES, requiredPropertiesOf(BUILDER_REPORT_PROPERTIES)),
  ...BLOCKED_NEEDS_ITS_REASON,
};

const FINDING_DESCRIPTION: Readonly<Record<string, JsonSchema>> = {
  class:    { enum: REVIEW_FINDING_CLASSES },
  severity: { enum: REVIEW_FINDING_SEVERITIES },
  file:     TEXT,
  summary:  TEXT,
  evidence: { enum: REVIEW_FINDING_EVIDENCE_KINDS },
};

const FIXED_FINDING = closedObject({ ...FINDING_DESCRIPTION, outcome: { const: 'fixed' }, commit: COMMIT_SHA });

/** A filed finding names the ticket the Hatch answered with, or the request id `queued` printed: at least one of the two. */
const FILED_FINDING: JsonSchema = {
  ...closedObject({
    ...FINDING_DESCRIPTION, outcome: { const: 'filed' }, filedTicketId: NULLABLE_TEXT, hatchRequestId: NULLABLE_TEXT
  }),
  anyOf: [
    { properties: { filedTicketId: TEXT }, required: ['filedTicketId'] },
    { properties: { hatchRequestId: TEXT }, required: ['hatchRequestId'] },
  ],
};

const REVIEWER_REPORT_PROPERTIES: Readonly<Record<string, JsonSchema>> = {
  role:        { const: 'reviewer' },
  headCommit:  COMMIT_SHA,
  claims:      listOf(closedObject({ item: ACCEPTANCE_LABEL, result: { enum: REVIEW_CLAIM_RESULTS }, note: SHORT_NOTE })),
  findings:    listOf({ oneOf: [FIXED_FINDING, FILED_FINDING] }),
  gatesNotRun: GATES_NOT_RUN,
};

/**
 * There is no `file-ticket` outcome: a reviewer files its own out-of-scope findings through the Hatch. A report asks for no account of the
 * review: what forge acts on is the claims and the findings.
 */
export const REVIEWER_REPORT_SCHEMA: JsonSchema = {
  $schema: DRAFT_07,
  title:   'reviewer report',
  ...closedObject(REVIEWER_REPORT_PROPERTIES, requiredPropertiesOf(REVIEWER_REPORT_PROPERTIES)),
};

const AIRLOCK_AGENT_REPORT_PROPERTIES: Readonly<Record<string, JsonSchema>> = {
  role:          { enum: ['builder', 'reviewer'] },
  outcome:       { enum: ['resolved', 'cannot-resolve'] },
  headCommit:    COMMIT_SHA,
  resolvedFiles: listOf(TEXT),
  notes:         TEXT,
  reportKind:    { enum: ['malformed-ticket', 'system-blocker', null] },
  gatesNotRun:   GATES_NOT_RUN,
};

/** A builder's or reviewer's report from the Airlock, on a conflict or a red merged tree: `reportKind` is non-null only with `cannot-resolve`. */
export const AIRLOCK_AGENT_REPORT_SCHEMA: JsonSchema = {
  $schema: DRAFT_07,
  title:   'airlock agent report',
  ...closedObject(AIRLOCK_AGENT_REPORT_PROPERTIES, requiredPropertiesOf(AIRLOCK_AGENT_REPORT_PROPERTIES)),
  if:      { properties: { outcome: { const: 'resolved' } } },
  then:    { properties: { reportKind: { const: null } } },
};

/** A line or reference number; that it is at least 1 is Hephaestus's check, which the schema type has no keyword for. */
const LINE_NUMBER: JsonSchema = { type: 'integer' };

/**
 * An effect reader's report: each sentence of the document it resolved, numbered as its marks read, and each place in the tree such a
 * sentence names. A path it cannot place is `unresolved`, with the candidates it found; Hephaestus checks every path against the tree.
 */
export const EFFECT_READING_REPORT_SCHEMA: JsonSchema = {
  $schema: DRAFT_07,
  title:   'effect reading report',
  ...closedObject({
    references: listOf(closedObject({ reference: LINE_NUMBER, lines: closedObject({ from: LINE_NUMBER, to: LINE_NUMBER }), quote: TEXT })),
    entries:    listOf(closedObject({
      reference: LINE_NUMBER, path: TEXT, change: { enum: ['adds', 'changes', 'removes', 'unresolved'] }, detail: TEXT, candidates: listOf(TEXT)
    })),
  }),
};

/** A finding of a hook's agent: one sentence a later agent can act on. */
const HOOK_FINDING: JsonSchema = { type: 'string', minLength: 1 };

const HOOK_AGENT_REPORT_PROPERTIES: Readonly<Record<string, JsonSchema>> = {
  verdict:     { enum: ['yes', 'no'] },
  findings:    listOf(HOOK_FINDING),
  gatesNotRun: GATES_NOT_RUN,
};

/** A hook's agent says yes or no; a no names at least one finding, since the work it returns is told what to change. */
export const HOOK_AGENT_REPORT_SCHEMA: JsonSchema = {
  $schema: DRAFT_07,
  title:   'hook agent report',
  ...closedObject(HOOK_AGENT_REPORT_PROPERTIES, requiredPropertiesOf(HOOK_AGENT_REPORT_PROPERTIES)),
  if:      { properties: { verdict: { const: 'no' } } },
  then:    { properties: { findings: { type: 'array', minItems: 1 } } },
};
