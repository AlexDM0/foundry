/**
 * A hook's file that Approve the code must sign off: it stays at its step, so User can still change it, until that approval signed its
 * current version, and only where the approval holds the ticket's landing; once signed it is past its step.
 */
import { describe, expect, test } from 'bun:test';

import type { TicketRecordEntry } from './@types/TicketRecord.ts';
import {
  agentHookOf,
  HOOK_RUN_AT,
  hookRunWorldOf,
  versionWithHooks
} from './testing/HookRunWorld.ts';

const HOOK_FILE = 'review-notes.md';

/** A ticket in review whose hook after the build made `review-notes.md`, which Approve the code must sign off. */
function standingOfTheHookFile(options: { mergeApprovalIsOn: boolean; signedOff: boolean }): string {
  const version = versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { delivers: [{ fileName: HOOK_FILE, expects: { kind: 'exactly-one' } }] })] });
  version.definition.mergePhase.codeApproval.mustSignOff = [{ kind: 'delivered-file', fileName: HOOK_FILE }];
  const entries: TicketRecordEntry[] = [{
    entry:       'artifact-version',
    fileName:    HOOK_FILE,
    version:     'hook one',
    byteCount:   5,
    at:          HOOK_RUN_AT,
    deliveredBy: {
      kind: 'agent', rowId: 'hook-1', runIdentity: 'J7/1', jobId: 'J7'
    },
  }];
  if (options.signedOff) {
    entries.push({
      entry: 'sign-off', approvalRowId: 'approve-the-code', subject: { kind: 'artifact', fileName: HOOK_FILE }, version: 'hook one', userId: 'USER', at: HOOK_RUN_AT,
    });
  }
  const world = hookRunWorldOf({
    version,
    ticket:               { status: 'in-review', branch: 'forge/001' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries } }]]),
  });
  world.board.setApproval('merge', options.mergeApprovalIsOn, HOOK_RUN_AT);
  return world.board.standingOfTicketFile('001', HOOK_FILE).standing;
}

describe('a hook\'s file signed off at Approve the code', () => {
  test('stays at its step while Approve the code has not signed its current version', () => {
    expect(standingOfTheHookFile({ mergeApprovalIsOn: true, signedOff: false })).toBe('at-its-step');
  });

  test('is past its step once Approve the code signed its current version', () => {
    expect(standingOfTheHookFile({ mergeApprovalIsOn: true, signedOff: true })).toBe('past-its-step');
  });

  test('is past its step where merge approval is off, since no approval of the code holds the ticket', () => {
    expect(standingOfTheHookFile({ mergeApprovalIsOn: false, signedOff: false })).toBe('past-its-step');
  });
});
