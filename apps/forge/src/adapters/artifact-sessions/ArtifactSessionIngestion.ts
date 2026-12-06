/**
 * A ticket's session record read into the model: a file that cannot be read or parsed, that breaks its shape, or that names another ticket
 * than its file name is a `malformed` verdict with its problem, never a throw. Only the current format is read.
 */
import type {
  ArtifactSessionOfFile,
  ArtifactSessionRecord,
  CommentAnchor,
  DiagramAnchor,
  DocumentAnswer,
  DocumentMessage,
  DocumentProposal,
  OfferedVersion,
  LineEdit,
  LineRange
} from '../../domain/tracker-model/@types/ArtifactSession.ts';
import { ARTIFACT_SESSION_FORMAT_VERSION } from '../../domain/tracker-model/@types/ArtifactSession.ts';
import { JsonRecordUtil }                  from '../../lib/json-record/JsonRecordUtil.ts';
import { storedFileTextOf }                from '../StoredFileText.ts';
import { StoredValueUtil }                 from '../utils/StoredValueUtil.ts';
import type { ArtifactSessionProblem }     from './@types/ArtifactSessionProblem.ts';

export type ArtifactSessionReading =
  | { verdict: 'read'; record: ArtifactSessionRecord }
  | { verdict: 'malformed'; problem: ArtifactSessionProblem };

const RECORD_ROOT = 'the record';

/** Thrown inside the parse only, and read back as the verdict's problem. */
class RecordShapeProblem extends Error {
  constructor(readonly problem: ArtifactSessionProblem) {
    super(problem.code);
  }
}

function problem(found: ArtifactSessionProblem): never {
  throw new RecordShapeProblem(found);
}

function objectAt(value: unknown, where: string): Record<string, unknown> {
  return JsonRecordUtil.recordOf(value) ?? problem(where === RECORD_ROOT ? { code: 'record-not-an-object' } : { code: 'field-not-an-object', field: where });
}

function textAt(value: unknown, where: string): string {
  return typeof value === 'string' ? value : problem({ code: 'field-not-text', field: where });
}

function countAt(value: unknown, where: string): number {
  return StoredValueUtil.wholeNumberIsAtLeast(value, 0) ? value : problem({ code: 'field-not-a-whole-number', field: where });
}

function listAt(value: unknown, where: string): unknown[] {
  return Array.isArray(value) ? value : problem({ code: 'field-not-a-list', field: where });
}

function oneOf<Value extends string>(value: unknown, allowed: readonly Value[], where: string): Value {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) return value as Value;
  return problem({ code: 'field-not-one-of', field: where, allowedValues: allowed });
}

/** An optional key: absent stays absent, so the record writes back as it was read. */
function optional<Value>(fields: Record<string, unknown>, key: string, read: (value: unknown) => Value): Partial<Record<string, Value>> {
  return Object.hasOwn(fields, key) ? { [key]: read(fields[key]) } : {};
}

function rangeAt(value: unknown, where: string): LineRange {
  const range = objectAt(value, where);
  return { from: countAt(range['from'], `${where}.from`), to: countAt(range['to'], `${where}.to`) };
}

function diagramAt(value: unknown, where: string): DiagramAnchor {
  const fields = objectAt(value, where);
  return {
    lines:       rangeAt(fields['lines'], `${where}.lines`),
    diagramKind: textAt(fields['diagramKind'], `${where}.diagramKind`),
    nodeId:      textAt(fields['nodeId'], `${where}.nodeId`),
    nodeLabel:   textAt(fields['nodeLabel'], `${where}.nodeLabel`),
  };
}

function anchorAt(value: unknown, where: string): CommentAnchor {
  const fields = objectAt(value, where);
  return {
    view:             oneOf(fields['view'], ['preview', 'code'], `${where}.view`),
    versionNumber:    countAt(fields['versionNumber'], `${where}.versionNumber`),
    lines:            rangeAt(fields['lines'], `${where}.lines`),
    ...optional(fields, 'columns', (columns) => rangeAt(columns, `${where}.columns`)),
    sectionPath:      listAt(fields['sectionPath'], `${where}.sectionPath`).map((heading, index) => textAt(heading, `${where}.sectionPath[${index}]`)),
    ...optional(fields, 'quote', (quote) => textAt(quote, `${where}.quote`)),
    surroundingLines: rangeAt(fields['surroundingLines'], `${where}.surroundingLines`),
    ...optional(fields, 'diagram', (diagram) => diagramAt(diagram, `${where}.diagram`)),
  };
}

function textOrNullAt(value: unknown, where: string): string | null {
  return value === null ? null : textAt(value, where);
}

function answerAt(value: unknown, where: string): DocumentAnswer {
  const fields = objectAt(value, where);
  return {
    question: textAt(fields['question'], `${where}.question`),
    choice:   textOrNullAt(fields['choice'], `${where}.choice`),
    note:     textOrNullAt(fields['note'], `${where}.note`),
  };
}

function messageAt(value: unknown, where: string): DocumentMessage {
  const fields = objectAt(value, where);
  return {
    messageId: textAt(fields['messageId'], `${where}.messageId`),
    ...optional(fields, 'commentNumber', (number) => countAt(number, `${where}.commentNumber`)),
    ...optional(fields, 'decisionId', (decisionId) => textAt(decisionId, `${where}.decisionId`)),
    ...optional(fields, 'answer', (answer) => answerAt(answer, `${where}.answer`)),
    ...optional(fields, 'anchor', (anchor) => anchorAt(anchor, `${where}.anchor`)),
    ...optional(fields, 'placement', (placement) => rangeAt(placement, `${where}.placement`)),
    ...optional(fields, 'orphaned', (orphaned) => (orphaned === true ? true as const : problem({ code: 'field-not-true', field: `${where}.orphaned` }))),
    text:      textAt(fields['text'], `${where}.text`),
    from:      oneOf(fields['from'], ['person', 'board'], `${where}.from`),
    state:     oneOf(fields['state'], ['queued', 'sent', 'applied', 'withdrawn'], `${where}.state`),
    queuedAt:  textAt(fields['queuedAt'], `${where}.queuedAt`),
    ...optional(fields, 'deliveryNumber', (number) => countAt(number, `${where}.deliveryNumber`)),
    ...optional(fields, 'agentTurn', (number) => countAt(number, `${where}.agentTurn`)),
  };
}

function linesAt(value: unknown, where: string): string[] {
  return listAt(value, where).map((line, index) => textAt(line, `${where}[${index}]`));
}

function editAt(value: unknown, where: string): LineEdit {
  const fields = objectAt(value, where);
  return {
    fromLine:         countAt(fields['fromLine'], `${where}.fromLine`),
    toLine:           countAt(fields['toLine'], `${where}.toLine`),
    originalLines:    linesAt(fields['originalLines'], `${where}.originalLines`),
    replacementLines: linesAt(fields['replacementLines'], `${where}.replacementLines`),
  };
}

function offerAt(value: unknown, where: string): OfferedVersion {
  const fields = objectAt(value, where);
  const delivered = objectAt(fields['deliveredBy'], `${where}.deliveredBy`);
  const kind = oneOf(delivered['kind'], ['agent', 'script'], `${where}.deliveredBy.kind`);
  const rowId = textAt(delivered['rowId'], `${where}.deliveredBy.rowId`);
  const runIdentity = textAt(delivered['runIdentity'], `${where}.deliveredBy.runIdentity`);
  return {
    version:     textAt(fields['version'], `${where}.version`),
    byteCount:   countAt(fields['byteCount'], `${where}.byteCount`),
    deliveredBy: kind === 'agent' ? {
      kind, rowId, runIdentity, jobId: textAt(delivered['jobId'], `${where}.deliveredBy.jobId`)
    } : { kind, rowId, runIdentity },
  };
}

function proposalAt(value: unknown, where: string): DocumentProposal {
  const fields = objectAt(value, where);
  return {
    proposalId: textAt(fields['proposalId'], `${where}.proposalId`),
    jobId:      textAt(fields['jobId'], `${where}.jobId`),
    baseNumber: fields['baseNumber'] === null ? null : countAt(fields['baseNumber'], `${where}.baseNumber`),
    edits:      listAt(fields['edits'], `${where}.edits`).map((edit, index) => editAt(edit, `${where}.edits[${index}]`)),
    summary:    textAt(fields['summary'], `${where}.summary`),
    ...optional(fields, 'answersMessageId', (messageId) => textAt(messageId, `${where}.answersMessageId`)),
    ...optional(fields, 'forSpecNumber', (number) => countAt(number, `${where}.forSpecNumber`)),
    state:      oneOf(fields['state'], ['proposed', 'applied', 'discarded', 'conflicted'], `${where}.state`),
    ...optional(fields, 'appliedNumber', (number) => countAt(number, `${where}.appliedNumber`)),
    ...optional(fields, 'offer', (offer) => offerAt(offer, `${where}.offer`)),
    at:         textAt(fields['at'], `${where}.at`),
  };
}

function sessionOfFileAt(value: unknown, where: string): ArtifactSessionOfFile {
  const fields = objectAt(value, where);
  const listOf = <Item>(key: string, read: (item: unknown, itemWhere: string) => Item): Item[] => listAt(fields[key], `${where}.${key}`)
    .map((item, index) => read(item, `${where}.${key}[${index}]`));
  return {
    messages:           listOf('messages', messageAt),
    proposals:          listOf('proposals', proposalAt),
    proposalMode:       oneOf(fields['proposalMode'], ['ask-first', 'auto-apply'], `${where}.proposalMode`),
    ...optional(fields, 'readyAtNumber', (number) => countAt(number, `${where}.readyAtNumber`)),
    ...optional(fields, 'freshStart', (start) => oneOf(start, ['compact', 'clear'], `${where}.freshStart`)),
    nextMessageNumber:  countAt(fields['nextMessageNumber'], `${where}.nextMessageNumber`),
    nextCommentNumber:  countAt(fields['nextCommentNumber'], `${where}.nextCommentNumber`),
    nextProposalNumber: countAt(fields['nextProposalNumber'], `${where}.nextProposalNumber`),
  };
}

function recordOf(value: unknown, numberInFileName: string): ArtifactSessionRecord {
  const fields = objectAt(value, RECORD_ROOT);
  if (fields['formatVersion'] !== ARTIFACT_SESSION_FORMAT_VERSION) {
    problem({ code: 'record-version-differs', field: 'formatVersion', expectedVersion: ARTIFACT_SESSION_FORMAT_VERSION });
  }
  const ticketNumber = textAt(fields['ticketNumber'], 'ticketNumber');
  if (ticketNumber !== numberInFileName) problem({
    code: 'file-name-names-another-ticket', field: 'ticketNumber', numberInFileName, storedNumber: ticketNumber
  });
  const storedFiles = objectAt(fields['files'], 'files');
  // Built from entries, so a file name such as `__proto__` stays an own key.
  const files = Object.fromEntries(Object.entries(storedFiles).map(([fileName, session]) => [fileName, sessionOfFileAt(session, `files[${JSON.stringify(fileName)}]`)]));
  const documentsOpened = optional(fields, 'documentsOpened', (opened) => (opened === false ? false as const : problem({ code: 'field-not-false', field: 'documentsOpened' })));
  return {
    formatVersion: ARTIFACT_SESSION_FORMAT_VERSION, ticketNumber, ...documentsOpened, files
  };
}

function parsedRecordOf(text: string, numberInFileName: string): ArtifactSessionReading {
  const parsed = StoredValueUtil.parsedJsonOf(text);
  if (parsed.verdict === 'unparseable') return { verdict: 'malformed', problem: parsed.problem };
  try {
    return { verdict: 'read', record: recordOf(parsed.value, numberInFileName) };
  } catch (error) {
    if (error instanceof RecordShapeProblem) return { verdict: 'malformed', problem: error.problem };
    throw error;
  }
}

export class ArtifactSessionIngestion {
  constructor(private readonly recordFilePath: string, private readonly numberInFileName: string) {}

  read(): ArtifactSessionReading {
    const stored = storedFileTextOf(this.recordFilePath);
    if (stored.verdict === 'absent') return { verdict: 'malformed', problem: { code: 'record-file-missing' } };
    if (stored.verdict === 'unreadable') return { verdict: 'malformed', problem: stored.problem };
    return parsedRecordOf(stored.text, this.numberInFileName);
  }
}
