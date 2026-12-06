/**
 * A ticket's state in the board store, `ticket-states/<number>.json`: its number, title, request, status and every other field the board
 * keeps of it, and none of its content. Read whole or listed as unreadable with its problem, never a throw; written in one fixed key order.
 */
import { readFileSync } from 'node:fs';

import type { HandedOverCode, TicketAtHookPoint }        from '../../domain/tracker-model/@types/HookPoint.ts';
import type { StoredRecordProblem }                      from '../../domain/tracker-model/@types/StoredRecordProblem.ts';
import type { Ticket, TicketFrontmatter }                from '../../domain/tracker-model/@types/Ticket.ts';
import type { TrackProposal }                            from '../../domain/tracker-model/@types/Track.ts';
import { AGENT_EFFORTS, AGENT_MODELS }                   from '../../domain/tracker-model/constants/AgentSettings.ts';
import { HOOK_POINT_ENTRIES, HOOK_POINT_NAMES }          from '../../domain/tracker-model/constants/HookPointVocabulary.ts';
import { TICKET_STATUSES }                               from '../../domain/tracker-model/constants/Statuses.ts';
import { TICKET_PRIORITIES, TICKET_SIZES, TICKET_TYPES } from '../../domain/tracker-model/constants/TicketFields.ts';
import { TRACK_KINDS, TRACK_MERGE_KINDS }                from '../../domain/tracker-model/constants/TrackFields.ts';
import { JsonRecordUtil }                                from '../../lib/json-record/JsonRecordUtil.ts';
import type { UnreadableTicketProblem }                  from '../../shared/@types/UnreadableTicketProblem.ts';
import { JsonTextUtil }                                  from '../../shared/utils/JsonTextUtil.ts';
import { utf8TextOf }                                    from '../Utf8Text.ts';
import { StoredValueUtil }                               from '../utils/StoredValueUtil.ts';
import { TICKET_STATE_FORMAT }                           from './constants/TicketStateFormat.ts';

export type TicketStateReading =
  | { verdict: 'read'; ticket: Ticket }
  | { verdict: 'unreadable'; problem: UnreadableTicketProblem };

type FieldReading<Value> = { value: Value } | { problem: StoredRecordProblem };

const TICKET_NUMBER_PATTERN = /^\d+$/;
const LOWEST_TASK_ID = 1;
const LOWEST_PIPELINE_VERSION = 1;

function textAt(document: Record<string, unknown>, field: string): FieldReading<string> {
  const value = StoredValueUtil.ownFieldOf(document, field);
  return typeof value === 'string' ? { value } : { problem: { code: 'not-a-text', field } };
}

function nullableTextAt(document: Record<string, unknown>, field: string): FieldReading<string | null> {
  const value = StoredValueUtil.ownFieldOf(document, field);
  return StoredValueUtil.valueIsTextOrNull(value) ? { value } : { problem: { code: 'not-a-text', field } };
}

function wordAt<Word extends string>(document: Record<string, unknown>, field: string, vocabulary: readonly Word[]): FieldReading<Word> {
  const value = StoredValueUtil.ownFieldOf(document, field);
  return StoredValueUtil.valueIsOneOf(value, vocabulary) ? { value } : {
    problem: {
      code: 'not-a-word-of', field, storedValue: value, vocabulary
    },
  };
}

function nullableWholeNumberAt(document: Record<string, unknown>, field: string, lowest: number): FieldReading<number | null> {
  const value = StoredValueUtil.ownFieldOf(document, field);
  if (value === null) return { value: null };
  return StoredValueUtil.wholeNumberIsAtLeast(value, lowest) ? { value } : { problem: { code: 'not-a-whole-number-of-at-least', field, lowest } };
}

function textListAt(document: Record<string, unknown>, field: string): FieldReading<string[]> {
  const value = StoredValueUtil.ownFieldOf(document, field);
  if (!Array.isArray(value)) return { problem: { code: 'not-a-list', field } };
  const notText = value.findIndex((item) => typeof item !== 'string');
  return notText === -1 ? { value: value as string[] } : { problem: { code: 'not-a-text', field: `${field}[${notText}]` } };
}

function trackProposalAt(document: Record<string, unknown>, field: string): FieldReading<TrackProposal> {
  const value = StoredValueUtil.ownFieldOf(document, field);
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const knownKeys = ['epicKey', 'title', 'kind', 'reason'];
  const unknownKey = Object.keys(value).find((key) => !knownKeys.includes(key));
  if (unknownKey !== undefined) return {
    problem: {
      code: 'not-a-key-of', field, key: unknownKey, knownKeys
    },
  };
  const epicKey = StoredValueUtil.ownFieldOf(value, 'epicKey');
  if (typeof epicKey !== 'string') return { problem: { code: 'not-a-text', field: `${field}.epicKey` } };
  const title = StoredValueUtil.ownFieldOf(value, 'title');
  if (typeof title !== 'string') return { problem: { code: 'not-a-text', field: `${field}.title` } };
  const kind = StoredValueUtil.ownFieldOf(value, 'kind');
  if (!StoredValueUtil.valueIsOneOf(kind, TRACK_KINDS)) {
    return {
      problem: {
        code: 'not-a-word-of', field: `${field}.kind`, storedValue: kind, vocabulary: TRACK_KINDS
      },
    };
  }
  const reason = StoredValueUtil.ownFieldOf(value, 'reason');
  if (reason !== undefined && typeof reason !== 'string') return { problem: { code: 'not-a-text', field: `${field}.reason` } };
  return {
    value: {
      epicKey, title, kind, ...(reason === undefined ? {} : { reason }),
    },
  };
}

/** An object whose keys are exactly `keys`, each named under `field` when one is unknown or missing. */
function objectWithKeysAt(value: unknown, field: string, keys: readonly string[]): FieldReading<Record<string, unknown>> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const unknownKey = Object.keys(value).find((key) => !keys.includes(key));
  if (unknownKey !== undefined) return {
    problem: {
      code: 'not-a-key-of', field, key: unknownKey, knownKeys: keys
    },
  };
  const missingKey = keys.find((key) => StoredValueUtil.ownFieldOf(value, key) === undefined);
  return missingKey === undefined ? { value } : { problem: { code: 'missing', field: `${field}.${missingKey}` } };
}

/** A problem of a value inside the stored object, named by its path from the document. */
function nestedProblemOf(problem: StoredRecordProblem, field: string): { problem: StoredRecordProblem } {
  return { problem: { ...problem, field } as StoredRecordProblem };
}

function handedOverAt(document: Record<string, unknown>, field: string): FieldReading<HandedOverCode | null> {
  const value = StoredValueUtil.ownFieldOf(document, 'handedOver');
  if (value === null) return { value: null };
  const handedOver = objectWithKeysAt(value, field, TICKET_STATE_FORMAT.HANDED_OVER_KEYS);
  if ('problem' in handedOver) return handedOver;
  const commit = nullableTextAt(handedOver.value, 'commit');
  if ('problem' in commit) return nestedProblemOf(commit.problem, `${field}.commit`);
  const tree = nullableTextAt(handedOver.value, 'tree');
  if ('problem' in tree) return nestedProblemOf(tree.problem, `${field}.tree`);
  const target = textAt(handedOver.value, 'target');
  if ('problem' in target) return nestedProblemOf(target.problem, `${field}.target`);
  return { value: { commit: commit.value, tree: tree.value, target: target.value } };
}

function hookPointAt(document: Record<string, unknown>, field: string): FieldReading<TicketAtHookPoint> {
  const stored = objectWithKeysAt(StoredValueUtil.ownFieldOf(document, field), field, TICKET_STATE_FORMAT.HOOK_POINT_KEYS);
  if ('problem' in stored) return stored;
  const state = stored.value;
  const hookPoint = wordAt(state, 'hookPoint', HOOK_POINT_NAMES);
  if ('problem' in hookPoint) return nestedProblemOf(hookPoint.problem, `${field}.hookPoint`);
  const entry = wordAt(state, 'entry', HOOK_POINT_ENTRIES);
  if ('problem' in entry) return nestedProblemOf(entry.problem, `${field}.entry`);
  const pipelineVersion = nullableWholeNumberAt(state, 'pipelineVersion', LOWEST_PIPELINE_VERSION);
  if ('problem' in pipelineVersion) return nestedProblemOf(pipelineVersion.problem, `${field}.pipelineVersion`);
  const enteredAt = textAt(state, 'enteredAt');
  if ('problem' in enteredAt) return nestedProblemOf(enteredAt.problem, `${field}.enteredAt`);
  const handedOver = handedOverAt(state, `${field}.handedOver`);
  if ('problem' in handedOver) return handedOver;
  return {
    value: {
      hookPoint: hookPoint.value, entry: entry.value, pipelineVersion: pipelineVersion.value, enteredAt: enteredAt.value, handedOver: handedOver.value,
    },
  };
}

/** Each optional field read only when its key is there, so a ticket without it is stored and read back without it. */
function optionalFieldsOf(document: Record<string, unknown>): FieldReading<Partial<TicketFrontmatter>> {
  const fields: Partial<TicketFrontmatter> = {};
  const present = (key: string): boolean => StoredValueUtil.ownFieldOf(document, key) !== undefined;
  const words = [
    ['priority', TICKET_PRIORITIES], ['size', TICKET_SIZES], ['model', AGENT_MODELS], ['effort', AGENT_EFFORTS], ['trackMerge', TRACK_MERGE_KINDS],
  ] as const;
  for (const [key, vocabulary] of words) {
    if (!present(key)) continue;
    const word = wordAt<string>(document, key, vocabulary);
    if ('problem' in word) return word;
    Object.assign(fields, { [key]: word.value });
  }
  for (const key of ['hold', 'branch', 'reason', 'introducedBy', 'foundInReview', 'filedByJob'] as const) {
    if (!present(key)) continue;
    const text = textAt(document, key);
    if ('problem' in text) return text;
    fields[key] = text.value;
  }
  for (const key of ['dependsOn', 'epics', 'network'] as const) {
    if (!present(key)) continue;
    const list = textListAt(document, key);
    if ('problem' in list) return list;
    fields[key] = list.value;
  }
  if (present('trackProposal')) {
    const proposal = trackProposalAt(document, 'trackProposal');
    if ('problem' in proposal) return proposal;
    fields.trackProposal = proposal.value;
  }
  if (present('hookPoint')) {
    const hookPoint = hookPointAt(document, 'hookPoint');
    if ('problem' in hookPoint) return hookPoint;
    fields.hookPoint = hookPoint.value;
  }
  return { value: fields };
}

function ticketOfDocument(document: Record<string, unknown>, numberInFileName: string): TicketStateReading {
  const unreadable = (problem: UnreadableTicketProblem): TicketStateReading => ({ verdict: 'unreadable', problem });
  const formatVersion = StoredValueUtil.ownFieldOf(document, 'formatVersion');
  if (StoredValueUtil.valueIsAWholeNumber(formatVersion) && formatVersion < TICKET_STATE_FORMAT.VERSION) {
    return unreadable({ code: 'older-format', field: 'formatVersion', storedVersion: formatVersion });
  }
  if (formatVersion !== TICKET_STATE_FORMAT.VERSION) {
    const readVersion: number = TICKET_STATE_FORMAT.VERSION;
    return unreadable({
      code: 'format-version-not-read', field: 'formatVersion', storedValue: formatVersion, readVersion
    });
  }
  const knownKeys: readonly string[] = [...TICKET_STATE_FORMAT.REQUIRED_KEYS, ...TICKET_STATE_FORMAT.OPTIONAL_KEYS];
  const retiredKeys: readonly string[] = TICKET_STATE_FORMAT.RETIRED_KEYS;
  const unknownKey = Object.keys(document).find((key) => !knownKeys.includes(key) && !retiredKeys.includes(key));
  if (unknownKey !== undefined) return unreadable({
    code: 'not-a-key-of', field: 'ticket', key: unknownKey, knownKeys
  });
  const missingKey = TICKET_STATE_FORMAT.REQUIRED_KEYS.find((key) => StoredValueUtil.ownFieldOf(document, key) === undefined);
  if (missingKey !== undefined) return unreadable({ code: 'missing', field: missingKey });

  const ticketNumber = textAt(document, 'ticketNumber');
  if ('problem' in ticketNumber) return unreadable(ticketNumber.problem);
  if (!TICKET_NUMBER_PATTERN.test(ticketNumber.value)) {
    return unreadable({
      code: 'not-a-word-of', field: 'ticketNumber', storedValue: ticketNumber.value, vocabulary: ['a ticket number of digits']
    });
  }
  if (ticketNumber.value !== numberInFileName) {
    return unreadable({
      code: 'names-another-ticket', field: 'ticketNumber', numberInFileName, storedTicketNumber: ticketNumber.value
    });
  }
  const readings = {
    title:           textAt(document, 'title'),
    request:         textAt(document, 'request'),
    type:            wordAt(document, 'type', TICKET_TYPES),
    status:          wordAt(document, 'status', TICKET_STATUSES),
    filed:           textAt(document, 'filed'),
    updated:         textAt(document, 'updated'),
    started:         nullableTextAt(document, 'started'),
    finished:        nullableTextAt(document, 'finished'),
    delivered:       nullableTextAt(document, 'delivered'),
    abandonedAt:     nullableTextAt(document, 'abandonedAt'),
    task:            nullableWholeNumberAt(document, 'task', LOWEST_TASK_ID),
    pipelineVersion: nullableWholeNumberAt(document, 'pipelineVersion', LOWEST_PIPELINE_VERSION),
  };
  for (const reading of Object.values(readings)) {
    if ('problem' in reading) return unreadable(reading.problem);
  }
  const optional = optionalFieldsOf(document);
  if ('problem' in optional) return unreadable(optional.problem);
  const valueOf = <Value>(reading: FieldReading<Value>): Value => ('value' in reading ? reading.value : (undefined as never));
  const frontmatter: TicketFrontmatter = {
    id:              ticketNumber.value,
    title:           valueOf(readings.title),
    type:            valueOf(readings.type),
    status:          valueOf(readings.status),
    filed:           valueOf(readings.filed),
    updated:         valueOf(readings.updated),
    started:         valueOf(readings.started),
    finished:        valueOf(readings.finished),
    delivered:       valueOf(readings.delivered),
    abandonedAt:     valueOf(readings.abandonedAt),
    task:            valueOf(readings.task),
    pipelineVersion: valueOf(readings.pipelineVersion),
    ...optional.value,
  };
  return { verdict: 'read', ticket: { frontmatter, request: valueOf(readings.request) } };
}

/** The state from its stored bytes; `numberInFileName` is the number the file is named for, which the record must hold. */
function readingOfBytes(bytes: Uint8Array, numberInFileName: string): TicketStateReading {
  const text = utf8TextOf(bytes);
  if (text === null) return { verdict: 'unreadable', problem: { code: 'not-utf8-text' } };
  const parsed = StoredValueUtil.parsedJsonOf(text);
  if (parsed.verdict === 'unparseable') return { verdict: 'unreadable', problem: parsed.problem };
  if (!JsonRecordUtil.valueIsAPlainObject(parsed.value)) return { verdict: 'unreadable', problem: { code: 'not-a-json-object' } };
  return ticketOfDocument(parsed.value, numberInFileName);
}

function read(filePath: string, numberInFileName: string): TicketStateReading {
  let bytes: Uint8Array;
  try {
    bytes = readFileSync(filePath);
  } catch (problem) {
    return { verdict: 'unreadable', problem: { code: 'bytes-unreadable', systemError: String(problem) } };
  }
  return readingOfBytes(bytes, numberInFileName);
}

/** The state in its fixed key order, whatever order the model built it in. */
function storedHookPointOf(state: Readonly<TicketAtHookPoint>): Record<string, unknown> {
  const { handedOver } = state;
  return {
    hookPoint:       state.hookPoint,
    entry:           state.entry,
    pipelineVersion: state.pipelineVersion,
    enteredAt:       state.enteredAt,
    handedOver:      handedOver === null ? null : { commit: handedOver.commit, tree: handedOver.tree, target: handedOver.target },
  };
}

/** The writer's text: every key in its fixed order, an optional key only when the ticket holds it, a `null` written as `null`. */
function contentsOf(ticket: Readonly<Ticket>): string {
  const { frontmatter } = ticket;
  const { id, ...fields } = frontmatter;
  const values: Record<string, unknown> = {
    ...fields, ticketNumber: id, request: ticket.request, formatVersion: TICKET_STATE_FORMAT.VERSION
  };
  values['pipelineVersion'] = frontmatter.pipelineVersion ?? null;
  if (frontmatter.hookPoint !== undefined) values['hookPoint'] = storedHookPointOf(frontmatter.hookPoint);
  const document: Record<string, unknown> = {};
  for (const key of [...TICKET_STATE_FORMAT.REQUIRED_KEYS, ...TICKET_STATE_FORMAT.OPTIONAL_KEYS]) {
    const value = values[key];
    if (value !== undefined) document[key] = value;
  }
  return JsonTextUtil.storedFileTextOf(document);
}

export const TicketStateFile = Object.freeze({ contentsOf, read, readingOfBytes });
