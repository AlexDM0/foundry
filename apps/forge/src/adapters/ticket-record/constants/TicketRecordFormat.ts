/** The stored shape of `meta.json`: its format version and the one order of every object's keys, which the seal is computed over. */
import type {
  AirlockMergePart,
  ArtifactDeliverer,
  ByHandMove,
  CodeChangingStepRowId,
  CommitMaker,
  ReturnedWorkSource,
  SignOffSubject,
  TicketRecordEntry
} from '../../../domain/tracker-model/@types/TicketRecord.ts';
import { TICKET_RECORD_FORMAT_VERSION } from '../../../domain/tracker-model/@types/TicketRecord.ts';

export const TICKET_RECORD_FORMAT = {
  VERSION:            TICKET_RECORD_FORMAT_VERSION,
  RECORD_KEYS:        ['formatVersion', 'ticketNumber', 'entries', 'seal'],
  ENTRY_KEYS_BY_KIND: {
    'artifact-version':    ['entry', 'fileName', 'version', 'byteCount', 'at', 'deliveredBy'],
    'artifact-withdrawn':  ['entry', 'fileName', 'rowId', 'runIdentity', 'at'],
    'sign-off':            ['entry', 'subject', 'version', 'userId', 'approvalRowId', 'at'],
    'waiver-granted':      ['entry', 'acceptanceItem', 'reason', 'userId', 'reviewRound', 'at'],
    'commit-recorded':     ['entry', 'moment', 'madeBy', 'commit', 'returnedBy', 'at'],
    'approval-moved-past': ['entry', 'approvalRowId', 'fileName', 'version', 'reason', 'userId', 'at'],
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
  MAKER_KEYS_BY_KIND: {
    'step':     ['kind', 'rowId', 'runIdentity', 'round', 'jobId'],
    'hook':     ['kind', 'rowId', 'runIdentity', 'round', 'jobId'],
    'bring-up': ['kind', 'rowId', 'runIdentity', 'round', 'jobId'],
    'airlock':  ['kind', 'rowId', 'part', 'runIdentity', 'round', 'jobId'],
    'person':   ['kind', 'rowId', 'review', 'userId'],
    'by-hand':  ['kind', 'move', 'userId'],
  } satisfies Readonly<Record<CommitMaker['kind'], readonly string[]>>,
  RETURNED_BY_KEYS_BY_KIND: {
    row:     ['kind', 'rowId'],
    customs: ['kind'],
  } satisfies Readonly<Record<ReturnedWorkSource['kind'], readonly string[]>>,
  CODE_CHANGING_STEP_ROW_IDS: [
    'builder',
    'merge-main-into-the-tree-in-build',
    'builder-fixes-the-merge',
    'merge-main-into-the-tree-in-review',
    'reviewer',
    're-review',
  ] satisfies readonly CodeChangingStepRowId[],
  AIRLOCK_MERGE_PARTS: ['merge-main-in', 'agent-change', 'conflict-re-review', 'landing'] satisfies readonly AirlockMergePart[],
  BY_HAND_MOVES:       ['abandoned', 'delivered-by-hand'] satisfies readonly ByHandMove[],
} as const;
