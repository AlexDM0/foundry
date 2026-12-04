/** The words of a hook point and of the paths into and out of one, which the log's sentences and the refusals share. */
import type { HookPointEntry, HookPointLeaving, HookPointName } from '../../domain/tracker-model/@types/HookPoint.ts';
import type { HookPointGuardedMove }                            from '../../domain/tracker-model/BoardRefusal.ts';

const HOOK_POINT_TEXT: Readonly<Record<HookPointName, string>> = {
  'after-the-spec-or-ticket-step': 'after the spec or ticket step',
  'after-the-plan':                'after the plan',
  'after-the-ticket':              'after the ticket',
  'after-the-build':               'after the build',
  'after-the-review':              'after the review',
  'after-approve-the-code':        'after Approve the code',
  'after-the-merge':               'after the merge',
};

const ENTRY_TEXT: Readonly<Record<HookPointEntry, string>> = {
  'submitted':         'its filer submitted it',
  'readied-by-user':   'User readied it',
  'finder-abandoned':  'the ticket that found it was abandoned',
  'document-ready':    'its agent called its document ready',
  'committed':         'it was committed',
  'reopened':          'User reopened it',
  'track-merge-filed': 'its track filed it',
  'built':             'its build ended',
  'reviewed':          'its review ended',
  'regated':           'its stale green was gated green again',
  'requeued':          'its green was found current again',
  'accepted':          'User accepted its merge',
  'track-queued':      'it was queued on its track',
  'released':          'it landed',
  'delivered-by-hand': 'User delivered it by hand',
};

const LEAVING_TEXT: Readonly<Record<HookPointLeaving, string>> = {
  'passed':      'its hooks passed',
  'returned':    'a hook said no and returned the work',
  'abandoned':   'User abandoned it',
  'reopened':    'User reopened it',
  'unreadied':   'User put it back into draft',
  'moved-back':  'it went back before User\'s review',
  'set-by-hand': 'User set its status by hand',
};

const GUARDED_MOVE_TEXT: Readonly<Record<HookPointGuardedMove, string>> = {
  'launch-job':       'no job of it was launched',
  'run-job':          'its job was not run',
  'queue-for-merge':  'it was not queued to merge',
  'move-status':      'its status was not changed',
  'approve-document': 'its document was not approved',
  'claim':            'it was not claimed',
  'merge-update':     'its branch was not updated',
  'enter-hook-point': 'it did not enter another',
};

function hookPointTextOf(hookPoint: HookPointName): string {
  return HOOK_POINT_TEXT[hookPoint];
}

function entryTextOf(entry: HookPointEntry): string {
  return ENTRY_TEXT[entry];
}

function leavingTextOf(how: HookPointLeaving): string {
  return LEAVING_TEXT[how];
}

function guardedMoveTextOf(move: HookPointGuardedMove): string {
  return GUARDED_MOVE_TEXT[move];
}

export const HookPointPhraseUtil = Object.freeze({
  entryTextOf,
  guardedMoveTextOf,
  hookPointTextOf,
  leavingTextOf,
});
