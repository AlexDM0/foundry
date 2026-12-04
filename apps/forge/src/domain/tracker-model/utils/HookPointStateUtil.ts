/**
 * The rules of a ticket at a hook point, computed and never stored: which version a hook point reads its list from and whether it is
 * dormant, which hook point a document or the queue's entry is, whether a waiting ticket may leave, and the move each path's exit makes.
 */
import type { TicketDocumentKind }            from '../@types/EditedDocument.ts';
import type { HookPointEntry, HookPointName } from '../@types/HookPoint.ts';
import type { LogRecord }                     from '../@types/LogRecord.ts';
import type { HookId, PipelineVersionRecord } from '../@types/Pipeline.ts';
import { TICKET_PHASE_HOOK_POINTS }           from '../constants/HookPointVocabulary.ts';
import { PipelineRunOrderUtil }               from './PipelineRunOrderUtil.ts';

/**
 * The move made when a ticket leaves, by the path it entered by: `commit-or-before-review` follows its own version's ticket review switch,
 * `approve-document-head` the document's review switch, and `into-review-then-queue` queues only where the review phase is off.
 */
export type HookPointExit =
  | 'none'
  | 'commit'
  | 'commit-or-before-review'
  | 'before-review'
  | 'approve-document-head'
  | 'into-review-then-queue'
  | 'queue';

const EXIT_OF_ENTRY: Readonly<Record<HookPointEntry, HookPointExit>> = {
  'submitted':         'commit-or-before-review',
  'readied-by-user':   'commit',
  'finder-abandoned':  'before-review',
  'document-ready':    'approve-document-head',
  'committed':         'none',
  'reopened':          'none',
  'track-merge-filed': 'none',
  'built':             'into-review-then-queue',
  'reviewed':          'queue',
  'regated':           'queue',
  'requeued':          'queue',
  'accepted':          'none',
  'track-queued':      'none',
  'released':          'none',
  'delivered-by-hand': 'none',
};

function exitOf(entry: HookPointEntry): HookPointExit {
  return EXIT_OF_ENTRY[entry];
}

function readsTheTicketsOwnVersion(hookPoint: HookPointName): boolean {
  return (TICKET_PHASE_HOOK_POINTS as readonly HookPointName[]).includes(hookPoint);
}

/** A ticket in its Ticket phase finishes its own route, so those hook points read its own version; every later one the applied version. */
function versionAtHookPoint(
  hookPoint: HookPointName, ownVersion: Readonly<PipelineVersionRecord> | null, appliedVersion: Readonly<PipelineVersionRecord> | null,
): Readonly<PipelineVersionRecord> | null {
  return readsTheTicketsOwnVersion(hookPoint) ? ownVersion : appliedVersion;
}

/** With no version there is no list to run: such a hook point is passed by as a dormant one is. */
function hookPointIsDormantIn(version: Readonly<PipelineVersionRecord> | null, hookPoint: HookPointName): boolean {
  return version === null || PipelineRunOrderUtil.hookPointIsDormant(version.definition, hookPoint);
}

/** The hooks the version lists at the hook point, in their order; none where no version was applied or the hook point is dormant in it. */
function hooksAtHookPointOf(version: Readonly<PipelineVersionRecord> | null, hookPoint: HookPointName): readonly HookId[] {
  if (version === null || hookPointIsDormantIn(version, hookPoint)) return [];
  return version.definition.hookPoints[hookPoint].map((hook) => hook.hookId);
}

function hooksHavePassed(enteredWith: readonly HookId[], passed: readonly HookId[]): boolean {
  return enteredWith.every((hookId) => passed.includes(hookId));
}

function hookPointOfDocument(document: TicketDocumentKind): HookPointName {
  return document === 'spec' ? 'after-the-spec-or-ticket-step' : 'after-the-plan';
}

function documentAtHookPoint(hookPoint: HookPointName): TicketDocumentKind {
  return hookPoint === 'after-the-plan' ? 'plan' : 'spec';
}

/** The hook point the queue is the exit of: the one after the review, or after the build while the review phase is off. */
function hookPointBeforeApproveTheCode(reviewIsSet: boolean): HookPointName {
  return reviewIsSet ? 'after-the-review' : 'after-the-build';
}

/** The version the ticket's newest `hook-point-entered` of the hook point names; `'never'` where it never waited there. */
function newestEnteredVersionOf(logRecords: readonly LogRecord[], ticketId: string, hookPoint: HookPointName): number | null | 'never' {
  const entered = logRecords.findLast((record) => record.kind === 'hook-point-entered' && record.ticketId === ticketId && record.fields.hookPoint === hookPoint);
  if (entered?.kind !== 'hook-point-entered') return 'never';
  return entered.fields.pipelineVersion ?? null;
}

/** A value for every hook point, in run order. */
function byHookPoint<Value>(valueOf: (hookPoint: HookPointName) => Value): Readonly<Record<HookPointName, Value>> {
  return {
    'after-the-spec-or-ticket-step': valueOf('after-the-spec-or-ticket-step'),
    'after-the-plan':                valueOf('after-the-plan'),
    'after-the-ticket':              valueOf('after-the-ticket'),
    'after-the-build':               valueOf('after-the-build'),
    'after-the-review':              valueOf('after-the-review'),
    'after-approve-the-code':        valueOf('after-approve-the-code'),
    'after-the-merge':               valueOf('after-the-merge'),
  };
}

export const HookPointStateUtil = Object.freeze({
  byHookPoint,
  documentAtHookPoint,
  exitOf,
  hookPointBeforeApproveTheCode,
  hookPointIsDormantIn,
  hookPointOfDocument,
  hooksAtHookPointOf,
  hooksHavePassed,
  newestEnteredVersionOf,
  readsTheTicketsOwnVersion,
  versionAtHookPoint,
});
