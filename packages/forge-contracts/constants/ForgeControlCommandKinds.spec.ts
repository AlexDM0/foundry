/**
 * The list of every kind a client may send against the contract's five command unions: it names each kind once and nothing else, which a
 * record keyed by every kind holds at compile time, and it cannot be changed at run time.
 */
import { describe, expect, test } from 'bun:test';

import { FORGE_CONTROL_COMMAND_KINDS, type ForgeClientCommandKind } from './ForgeControlCommandKinds.ts';

/** One key per kind of the five unions: a kind added to any of them, or a key that is no kind, fails the typecheck. */
const EVERY_CLIENT_COMMAND_KIND = {
  'hephaestus-pause':                  true,
  'hephaestus-unpause':                true,
  'interrupted-work-resume':           true,
  'hephaestus-stop':                   true,
  'hephaestus-restart':                true,
  'talos-restart':                     true,
  'concurrency-set':                   true,
  'job-stop-all':                      true,
  'machine-agent-limit-set':           true,
  'machine-agent-program-set':         true,
  'agent-look-again':                  true,
  'chart-range-set':                   true,
  'code-approve':                      true,
  'code-bring-up':                     true,
  'code-bring-up-abandon':             true,
  'code-review-as-it-is':              true,
  'decision-answer':                   true,
  'gate-profile-start':                true,
  'gate-profile-stop':                 true,
  'intake-close':                      true,
  'intake-start':                      true,
  'job-fresh':                         true,
  'job-message':                       true,
  'job-stop':                          true,
  'pipeline-agent-set':                true,
  'pipeline-agent-advise':             true,
  'pipeline-apply':                    true,
  'pipeline-apply-cancel':             true,
  'pipeline-assistant-set':            true,
  'pipeline-check':                    true,
  'pipeline-constitution-edit':        true,
  'pipeline-draft-discard':            true,
  'pipeline-draft-edit':               true,
  'pipeline-draft-undo':               true,
  'pipeline-setup-agent':              true,
  'pipeline-setup-answer':             true,
  'pipeline-setup-billing':            true,
  'pipeline-setup-resume':             true,
  'pipeline-setup-start':              true,
  'pipeline-setup-start-over':         true,
  'pipeline-setup-step':               true,
  'pipeline-document-agent-start':     true,
  'pipeline-document-agent-message':   true,
  'pipeline-document-agent-writes':    true,
  'pipeline-document-agent-proposal':  true,
  'pipeline-tools-set':                true,
  'pipeline-update-start':             true,
  'pipeline-edit':                     true,
  'pipeline-edit-check':               true,
  'pipeline-update':                   true,
  'pipeline-discard':                  true,
  'pipeline-rollback':                 true,
  'pipeline-dialog-leave':             true,
  'pipeline-dialog-drop':              true,
  'ticket-approval-move-past':         true,
  'ticket-deliver-by-hand':            true,
  'ticket-hold':                       true,
  'ticket-hook-move-past':             true,
  'ticket-hook-run-again':             true,
  'ticket-hook-red-accept':            true,
  'ticket-network':                    true,
  'ticket-park':                       true,
  'ticket-priority':                   true,
  'ticket-ready':                      true,
  'ticket-sign-off':                   true,
  'ticket-track-set':                  true,
  'ticket-unhold':                     true,
  'track-bring-main-in':               true,
  'track-kind-set':                    true,
  'track-kind-switch-cancel':          true,
  'track-merge-to-main':               true,
  'tracker-clear':                     true,
  'ticket-document-approve':           true,
  'artifact-session-save':             true,
  'artifact-session-comment':          true,
  'artifact-session-comment-withdraw': true,
  'artifact-session-proposal-apply':   true,
  'artifact-session-proposal-discard': true,
  'artifact-session-mode-set':         true,
  'artifact-session-turn-stop':        true,
  'artifact-session-compact':          true,
  'artifact-session-clear':            true,
  'artifact-findings-send':            true,
} as const satisfies Record<ForgeClientCommandKind, true>;

describe('every kind a client may send', () => {
  test('names each kind of the control, the board, the ticket document and the edit session commands exactly once, and nothing else', () => {
    expect(new Set(FORGE_CONTROL_COMMAND_KINDS).size).toBe(FORGE_CONTROL_COMMAND_KINDS.length);
    expect<string[]>([...FORGE_CONTROL_COMMAND_KINDS].sort()).toEqual(Object.keys(EVERY_CLIENT_COMMAND_KIND).sort());
  });

  test('is frozen', () => {
    expect(Object.isFrozen(FORGE_CONTROL_COMMAND_KINDS)).toBe(true);
  });
});
