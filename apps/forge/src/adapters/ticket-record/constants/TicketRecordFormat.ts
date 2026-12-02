/** The stored shape of `meta.json`: its format version and the one order of every object's keys, which the seal is computed over. */
import type { ArtifactDeliverer, SignOffSubject, TicketRecordEntry } from '../../../domain/tracker-model/@types/TicketRecord.ts';

export const TICKET_RECORD_FORMAT = {
  VERSION:            1,
  RECORD_KEYS:        ['formatVersion', 'ticketNumber', 'entries', 'seal'],
  ENTRY_KEYS_BY_KIND: {
    'artifact-version':   ['entry', 'fileName', 'version', 'byteCount', 'at', 'deliveredBy'],
    'artifact-withdrawn': ['entry', 'fileName', 'rowId', 'runIdentity', 'at'],
    'sign-off':           ['entry', 'subject', 'version', 'userId', 'approvalRowId', 'at'],
    'waiver-granted':     ['entry', 'acceptanceItem', 'reason', 'userId', 'reviewRound', 'at'],
  } satisfies Readonly<Record<TicketRecordEntry['entry'], readonly string[]>>,
  DELIVERER_KEYS_BY_KIND: {
    'agent':         ['kind', 'rowId', 'runIdentity', 'jobId'],
    'script':        ['kind', 'rowId', 'runIdentity'],
    'person':        ['kind', 'rowId', 'userId'],
    'edit-session':  ['kind', 'rowId', 'jobId'],
    'kept-by-forge': ['kind', 'rowId'],
  } satisfies Readonly<Record<ArtifactDeliverer['kind'], readonly string[]>>,
  SUBJECT_KEYS_BY_KIND: {
    artifact: ['kind', 'fileName'],
    code:     ['kind'],
  } satisfies Readonly<Record<SignOffSubject['kind'], readonly string[]>>,
} as const;
