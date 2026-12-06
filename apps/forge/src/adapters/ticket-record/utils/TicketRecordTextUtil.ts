/**
 * The writer's text of a ticket's record, with every key in one fixed order, so a record read and written back is byte for byte as it was,
 * and its seal: the version of that text without the seal.
 */
import type { TicketRecord, TicketRecordEntry } from '../../../domain/tracker-model/@types/TicketRecord.ts';
import { ArtifactVersionUtil }                  from '../../../shared/utils/ArtifactVersionUtil.ts';
import { JsonTextUtil }                         from '../../../shared/utils/JsonTextUtil.ts';
import { TICKET_RECORD_FORMAT }                 from '../constants/TicketRecordFormat.ts';

function inKeyOrder(value: object, keys: readonly string[]): Record<string, unknown> {
  const fields = value as Readonly<Record<string, unknown>>;
  return Object.fromEntries(keys.filter((key) => Object.hasOwn(fields, key)).map((key) => [key, fields[key]]));
}

function canonicalEntryOf(entry: TicketRecordEntry): Record<string, unknown> {
  const ordered = inKeyOrder(entry, TICKET_RECORD_FORMAT.ENTRY_KEYS_BY_KIND[entry.entry]);
  if (entry.entry === 'artifact-version') ordered['deliveredBy'] = inKeyOrder(entry.deliveredBy, TICKET_RECORD_FORMAT.DELIVERER_KEYS_BY_KIND[entry.deliveredBy.kind]);
  if (entry.entry === 'sign-off') ordered['subject'] = inKeyOrder(entry.subject, TICKET_RECORD_FORMAT.SUBJECT_KEYS_BY_KIND[entry.subject.kind]);
  if (entry.entry === 'commit-recorded') {
    ordered['madeBy'] = inKeyOrder(entry.madeBy, TICKET_RECORD_FORMAT.MAKER_KEYS_BY_KIND[entry.madeBy.kind]);
    ordered['returnedBy'] = entry.returnedBy === null ? null : inKeyOrder(entry.returnedBy, TICKET_RECORD_FORMAT.RETURNED_BY_KEYS_BY_KIND[entry.returnedBy.kind]);
  }
  return ordered;
}

function unsealedDocumentOf(record: TicketRecord): Record<string, unknown> {
  return { formatVersion: record.formatVersion, ticketNumber: record.ticketNumber, entries: record.entries.map(canonicalEntryOf) };
}

function sealOf(record: TicketRecord): string {
  return ArtifactVersionUtil.versionOfText(JsonTextUtil.storedFileTextOf(unsealedDocumentOf(record)));
}

function storedTextOf(record: TicketRecord): string {
  return JsonTextUtil.storedFileTextOf({ ...unsealedDocumentOf(record), seal: sealOf(record) });
}

export const TicketRecordTextUtil = {
  canonicalEntryOf,
  sealOf,
  storedTextOf,
} as const;
