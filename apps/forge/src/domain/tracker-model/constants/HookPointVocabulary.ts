/** The hook point vocabularies as runtime tuples, in the order a ticket meets the hook points and the paths into them. */
import type { HookPointEntry, HookPointLeaving, HookPointName } from '../@types/HookPoint.ts';

export const HOOK_POINT_NAMES = [
  'after-the-spec-or-ticket-step',
  'after-the-plan',
  'after-the-ticket',
  'after-the-build',
  'after-the-review',
  'after-approve-the-code',
  'after-the-merge',
] as const satisfies readonly HookPointName[];

export const HOOK_POINT_ENTRIES = [
  'submitted',
  'readied-by-user',
  'finder-abandoned',
  'document-ready',
  'committed',
  'reopened',
  'track-merge-filed',
  'built',
  'reviewed',
  'regated',
  'requeued',
  'accepted',
  'track-queued',
  'released',
  'delivered-by-hand',
] as const satisfies readonly HookPointEntry[];

export const HOOK_POINT_LEAVINGS = ['passed', 'returned', 'abandoned', 'reopened', 'unreadied', 'moved-back', 'set-by-hand'] as const satisfies readonly HookPointLeaving[];

/** The hook points of the Ticket phase, which read the ticket's own version: a ticket in its Ticket phase finishes its own route. */
export const TICKET_PHASE_HOOK_POINTS = ['after-the-spec-or-ticket-step', 'after-the-plan'] as const satisfies readonly HookPointName[];
