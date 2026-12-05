/**
 * A ticket's record, `meta.json`, read from the bytes its storage holds: parsed, its format judged, every entry checked whole, and its seal
 * compared with the writer's text of what it holds. A key or an entry kind this build does not know damages the record.
 */
import type {
  TicketRecord,
  TicketRecordEntry,
  TicketRecordProblem,
  TicketRecordReading
} from '../../domain/tracker-model/@types/TicketRecord.ts';
import { RecordedCommitUtil }   from '../../domain/tracker-model/utils/RecordedCommitUtil.ts';
import { JsonRecordUtil }       from '../../lib/json-record/JsonRecordUtil.ts';
import { ArtifactVersionUtil }  from '../../shared/utils/ArtifactVersionUtil.ts';
import { utf8TextOf }           from '../Utf8Text.ts';
import { StoredValueUtil }      from '../utils/StoredValueUtil.ts';
import { TICKET_RECORD_FORMAT } from './constants/TicketRecordFormat.ts';
import { TicketRecordTextUtil } from './utils/TicketRecordTextUtil.ts';

export type TicketRecordIngestionReading = Extract<TicketRecordReading, { verdict: 'read' | 'damaged' | 'older-format' }>;

type FieldReading = { value: unknown } | { problem: TicketRecordProblem };

type FieldCheck = (value: unknown, field: string) => FieldReading;

const USER_IDS = ['USER'] as const;

/** The field of a problem with the record's own keys, which have no path above them. */
export const RECORD_ITSELF = '';

const LOWEST_ACCEPTANCE_ITEM = 1;

const LOWEST_REVIEW_ROUND = 1;

const LOWEST_ROUND = 1;

const LOWEST_REVIEW = 1;

const text: FieldCheck = (value, field) => (typeof value === 'string' ? { value } : { problem: { code: 'not-a-text', field } });

const version: FieldCheck = (value, field) => (ArtifactVersionUtil.versionIsWellFormed(value) ? { value } : { problem: { code: 'not-a-version', field } });

const commitName: FieldCheck = (value, field) => (RecordedCommitUtil.commitNameIsFull(value) ? { value } : { problem: { code: 'not-a-commit', field } });

function nullOr(check: FieldCheck): FieldCheck {
  return (value, field) => (value === null ? { value } : check(value, field));
}

function wholeNumberOfAtLeast(lowest: number): FieldCheck {
  return (value, field) => (StoredValueUtil.wholeNumberIsAtLeast(value, lowest) ? { value } : { problem: { code: 'not-a-whole-number-of-at-least', field, lowest } });
}

function wordOf(vocabulary: readonly string[]): FieldCheck {
  return (value, field) => (StoredValueUtil.valueIsOneOf(value, vocabulary) ? { value } : {
    problem: {
      code: 'not-a-word-of', field, storedValue: value, vocabulary
    }
  });
}

/** The object with exactly the keys of `checks`, each checked, built anew in their order. */
function objectOf(value: unknown, field: string, checks: Readonly<Record<string, FieldCheck>>): FieldReading {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const knownKeys = Object.keys(checks);
  const unknownKey = Object.keys(value).find((key) => !knownKeys.includes(key));
  if (unknownKey !== undefined) return {
    problem: {
      code: 'not-a-key-of', field, key: unknownKey, knownKeys
    }
  };
  const mapped: Record<string, unknown> = {};
  for (const [key, check] of Object.entries(checks)) {
    const storedValue = StoredValueUtil.ownFieldOf(value, key);
    if (storedValue === undefined) return { problem: { code: 'missing', field: `${field}.${key}` } };
    const reading = check(storedValue, `${field}.${key}`);
    if ('problem' in reading) return reading;
    mapped[key] = reading.value;
  }
  return { value: mapped };
}

/** An object whose `kind`-like key picks the checks of its other keys. */
function variantOf(discriminator: string, checksByKind: Readonly<Record<string, Readonly<Record<string, FieldCheck>>>>): FieldCheck {
  const kinds = Object.keys(checksByKind);
  return (value, field) => {
    if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
    const kind = StoredValueUtil.ownFieldOf(value, discriminator);
    if (kind === undefined) return { problem: { code: 'missing', field: `${field}.${discriminator}` } };
    if (!StoredValueUtil.valueIsOneOf(kind, kinds)) return {
      problem: {
        code: 'not-a-word-of', field: `${field}.${discriminator}`, storedValue: kind, vocabulary: kinds
      }
    };
    return objectOf(value, field, checksByKind[kind] ?? {});
  };
}

const deliverer = variantOf('kind', {
  'agent': {
    kind: wordOf(['agent']), rowId: text, runIdentity: text, jobId: text
  },
  'script':        { kind: wordOf(['script']), rowId: text, runIdentity: text },
  'person':        { kind: wordOf(['person']), rowId: text, userId: wordOf(USER_IDS) },
  'edit-session':  { kind: wordOf(['edit-session']), rowId: text, jobId: text },
  'kept-by-forge': { kind: wordOf(['kept-by-forge']), rowId: text },
});

const signOffSubject = variantOf('kind', {
  artifact: { kind: wordOf(['artifact']), fileName: text },
  code:     { kind: wordOf(['code']) },
});

function runMaker(kind: string, rowId: FieldCheck, part?: FieldCheck): Readonly<Record<string, FieldCheck>> {
  return {
    kind:        wordOf([kind]),
    rowId,
    ...(part === undefined ? {} : { part }),
    runIdentity: text,
    round:       wholeNumberOfAtLeast(LOWEST_ROUND),
    jobId:       text,
  };
}

const commitMaker = variantOf('kind', {
  'step':     runMaker('step', wordOf(TICKET_RECORD_FORMAT.CODE_CHANGING_STEP_ROW_IDS)),
  'hook':     runMaker('hook', text),
  'bring-up': runMaker('bring-up', wordOf(['approve-the-code'])),
  'airlock':  runMaker('airlock', wordOf(['airlock-merge']), wordOf(TICKET_RECORD_FORMAT.AIRLOCK_MERGE_PARTS)),
  'person':   {
    kind: wordOf(['person']), rowId: text, review: nullOr(wholeNumberOfAtLeast(LOWEST_REVIEW)), userId: wordOf(USER_IDS)
  },
  'by-hand': { kind: wordOf(['by-hand']), move: wordOf(TICKET_RECORD_FORMAT.BY_HAND_MOVES), userId: wordOf(USER_IDS) },
});

const returnedWorkSource = variantOf('kind', {
  row:     { kind: wordOf(['row']), rowId: text },
  customs: { kind: wordOf(['customs']) },
});

const entry = variantOf('entry', {
  'artifact-version': {
    entry: wordOf(['artifact-version']), fileName: text, version, byteCount: wholeNumberOfAtLeast(0), at: text, deliveredBy: deliverer,
  },
  'artifact-withdrawn': {
    entry: wordOf(['artifact-withdrawn']), fileName: text, rowId: text, runIdentity: text, at: text,
  },
  'sign-off': {
    entry: wordOf(['sign-off']), subject: signOffSubject, version: text, userId: wordOf(USER_IDS), approvalRowId: text, at: text,
  },
  'waiver-granted': {
    entry:          wordOf(['waiver-granted']),
    acceptanceItem: wholeNumberOfAtLeast(LOWEST_ACCEPTANCE_ITEM),
    reason:         text,
    userId:         wordOf(USER_IDS),
    reviewRound:    wholeNumberOfAtLeast(LOWEST_REVIEW_ROUND),
    at:             text,
  },
  'commit-recorded': {
    entry:      wordOf(['commit-recorded']),
    moment:     wordOf(['start', 'end']),
    madeBy:     commitMaker,
    commit:     nullOr(commitName),
    returnedBy: nullOr(returnedWorkSource),
    at:         text,
  },
  'approval-moved-past': {
    entry: wordOf(['approval-moved-past']), approvalRowId: text, fileName: text, version, reason: text, userId: wordOf(USER_IDS), at: text,
  },
});

/** A move by hand names the commit it ended on, so it records an end only. */
function ruleProblemOf(checkedEntry: TicketRecordEntry, field: string): TicketRecordProblem | null {
  if (checkedEntry.entry !== 'commit-recorded' || checkedEntry.madeBy.kind !== 'by-hand' || checkedEntry.moment === 'end') return null;
  return {
    code: 'not-a-word-of', field: `${field}.moment`, storedValue: checkedEntry.moment, vocabulary: ['end']
  };
}

function entriesOf(value: unknown): { entries: TicketRecordEntry[] } | { problem: TicketRecordProblem } {
  if (!Array.isArray(value)) return { problem: { code: 'not-a-list', field: 'entries' } };
  const entries: TicketRecordEntry[] = [];
  for (const [index, storedEntry] of value.entries()) {
    const field = `entries[${index}]`;
    const reading = entry(storedEntry, field);
    if ('problem' in reading) return reading;
    const checkedEntry = reading.value as TicketRecordEntry;
    const ruleProblem = ruleProblemOf(checkedEntry, field);
    if (ruleProblem !== null) return { problem: ruleProblem };
    entries.push(checkedEntry);
  }
  return { entries };
}

function damaged(problem: TicketRecordProblem): TicketRecordIngestionReading {
  return { verdict: 'damaged', problem };
}

function readingOfDocument(document: Record<string, unknown>, expectedTicketNumber: string): TicketRecordIngestionReading {
  const formatVersion = StoredValueUtil.ownFieldOf(document, 'formatVersion');
  if (formatVersion === undefined) return damaged({ code: 'missing', field: 'formatVersion' });
  if (StoredValueUtil.valueIsAWholeNumber(formatVersion) && formatVersion < TICKET_RECORD_FORMAT.VERSION) return { verdict: 'older-format', formatVersion };
  if (formatVersion !== TICKET_RECORD_FORMAT.VERSION) {
    return damaged({
      code: 'format-version-not-read', field: 'formatVersion', storedValue: formatVersion, readVersion: TICKET_RECORD_FORMAT.VERSION
    });
  }

  const knownKeys: readonly string[] = TICKET_RECORD_FORMAT.RECORD_KEYS;
  const unknownKey = Object.keys(document).find((key) => !knownKeys.includes(key));
  if (unknownKey !== undefined) return damaged({
    code: 'not-a-key-of', field: RECORD_ITSELF, key: unknownKey, knownKeys
  });
  const missingKey = knownKeys.find((key) => StoredValueUtil.ownFieldOf(document, key) === undefined);
  if (missingKey !== undefined) return damaged({ code: 'missing', field: missingKey });

  const ticketNumber = StoredValueUtil.ownFieldOf(document, 'ticketNumber');
  if (typeof ticketNumber !== 'string') return damaged({ code: 'not-a-text', field: 'ticketNumber' });
  if (ticketNumber !== expectedTicketNumber) return damaged({ code: 'names-another-ticket', storedTicketNumber: ticketNumber });
  const entries = entriesOf(StoredValueUtil.ownFieldOf(document, 'entries'));
  if ('problem' in entries) return damaged(entries.problem);
  const seal = StoredValueUtil.ownFieldOf(document, 'seal');
  if (!ArtifactVersionUtil.versionIsWellFormed(seal)) return damaged({ code: 'not-a-version', field: 'seal' });

  const record: TicketRecord = { formatVersion: TICKET_RECORD_FORMAT.VERSION, ticketNumber, entries: entries.entries };
  if (TicketRecordTextUtil.sealOf(record) !== seal) return damaged({ code: 'seal-differs' });
  return { verdict: 'read', record };
}

export class TicketRecordIngestion {
  constructor(private readonly storedBytes: Uint8Array, private readonly expectedTicketNumber: string) {}

  /** Never throws: a record that cannot be read, parsed or trusted whole is `damaged`, and none of its entries is handed out. */
  read(): TicketRecordIngestionReading {
    const storedText = utf8TextOf(this.storedBytes);
    if (storedText === null) return damaged({ code: 'not-utf8-text' });
    const parsedJson = StoredValueUtil.parsedJsonOf(storedText);
    if (parsedJson.verdict === 'unparseable') return damaged(parsedJson.problem);
    if (!JsonRecordUtil.valueIsAPlainObject(parsedJson.value)) return damaged({ code: 'not-a-json-object' });
    return readingOfDocument(parsedJson.value, this.expectedTicketNumber);
  }
}
