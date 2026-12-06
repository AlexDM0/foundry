/**
 * Edit mode's model: which draft it shows while the board and an edit's answer race, the revision an edit names, the head's tag, when
 * "Update pipeline" and "Discard changes" act, and how "Discard N changes?" counts.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardPipelineDraftDocument, BoardPipelineDraftStandingDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { exampleRecordDefinition }                                             from '../../../testing/PipelineFixture.ts';
import { EditModeModel }                                                       from './EditModeModel.ts';

function draftAt(revision: number, changeCount: number): BoardPipelineDraftDocument {
  return {
    purpose:           'edit',
    baseVersionNumber: 3,
    revision,
    changeCount,
    differs:           changeCount > 0,
    definition:        exampleRecordDefinition(),
    changes:           [],
    artifactChanges:   [],
    leftDialogs:       [],
    updateRequest:     null,
    artifactAgent:     null,
  };
}

function standingAt(revision: number, changeCount: number): BoardPipelineDraftStandingDocument {
  const {
    definition, changes, artifactChanges, leftDialogs, updateRequest, artifactAgent, ...summary
  } = draftAt(revision, changeCount);
  return { readingVerdict: 'readable', draft: summary };
}

const ABSENT: BoardPipelineDraftStandingDocument = { readingVerdict: 'absent' };

describe('the draft edit mode shows', () => {
  test('with no draft it shows the applied version\'s copy, and an edit names revision 0', () => {
    const shown = EditModeModel.shownDraftOf(ABSENT, null);
    expect(shown).toEqual({ state: 'none' });
    expect(EditModeModel.revisionOf(shown)).toBe(0);
  });

  test('a draft the board names is read by its revision', () => {
    expect(EditModeModel.shownDraftOf(standingAt(4, 4), null)).toEqual({ state: 'to-read', revision: 4 });
  });

  test('a draft an edit left wins while the board has not caught up with it, and at the board\'s own revision needs no read', () => {
    expect(EditModeModel.shownDraftOf(ABSENT, draftAt(1, 1))).toEqual({ state: 'shown', draft: draftAt(1, 1) });
    expect(EditModeModel.shownDraftOf(standingAt(4, 4), draftAt(5, 5))).toEqual({ state: 'shown', draft: draftAt(5, 5) });
    expect(EditModeModel.shownDraftOf(standingAt(5, 5), draftAt(5, 5))).toEqual({ state: 'shown', draft: draftAt(5, 5) });
    expect(EditModeModel.shownDraftOf(standingAt(6, 6), draftAt(5, 5))).toEqual({ state: 'to-read', revision: 6 });
    expect(EditModeModel.revisionOf({ state: 'shown', draft: draftAt(5, 5) })).toBe(5);
  });

  test('a draft an edit left stands while the board only lags behind it', () => {
    const left = EditModeModel.draftLeftOf(draftAt(1, 1), ABSENT, 3);
    expect(EditModeModel.leftDraftAfterBoard(left, ABSENT, 3)).toBe(left);
    const caughtUp = EditModeModel.leftDraftAfterBoard(left, standingAt(1, 1), 3);
    expect(caughtUp).toEqual({ ...left, highestBoardRevision: 1 });
    expect(EditModeModel.leftDraftAfterBoard(caughtUp, standingAt(1, 1), 3)).toBe(caughtUp);
    expect(EditModeModel.leftDraftAfterBoard(EditModeModel.draftLeftOf(draftAt(5, 5), standingAt(4, 4), 3), standingAt(4, 4), 3)?.draft).toEqual(draftAt(5, 5));
  });

  test('the board drops a draft an edit left once it contradicts it', () => {
    const leftOnAnOpenDraft = EditModeModel.draftLeftOf(draftAt(5, 5), standingAt(4, 4), 3);
    expect(EditModeModel.leftDraftAfterBoard(leftOnAnOpenDraft, ABSENT, 3)).toBeNull();
    expect(EditModeModel.leftDraftAfterBoard(leftOnAnOpenDraft, standingAt(1, 1), 3)).toBeNull();
    expect(EditModeModel.leftDraftAfterBoard(leftOnAnOpenDraft, standingAt(6, 6), 3)).toBeNull();
    expect(EditModeModel.leftDraftAfterBoard(leftOnAnOpenDraft, standingAt(4, 4), 4)).toBeNull();
    expect(EditModeModel.leftDraftAfterBoard(leftOnAnOpenDraft, { readingVerdict: 'older' }, 3)).toBeNull();
    const fromAnotherVersion: BoardPipelineDraftStandingDocument = { readingVerdict: 'readable', draft: { ...draftAt(4, 4), baseVersionNumber: 2 } };
    expect(EditModeModel.leftDraftAfterBoard(leftOnAnOpenDraft, fromAnotherVersion, 3)).toBeNull();
    const caughtUp = EditModeModel.leftDraftAfterBoard(EditModeModel.draftLeftOf(draftAt(1, 1), ABSENT, 3), standingAt(1, 1), 3);
    expect(EditModeModel.leftDraftAfterBoard(caughtUp, ABSENT, 3)).toBeNull();
  });

  test('a stored draft that cannot be read says why', () => {
    expect(EditModeModel.shownDraftOf({ readingVerdict: 'older' }, null)).toEqual({ state: 'unreadable', reason: 'it is in an older format' });
    const malformed: BoardPipelineDraftStandingDocument = { readingVerdict: 'malformed', reason: 'revision is missing' };
    expect(EditModeModel.shownDraftOf(malformed, null)).toEqual({ state: 'unreadable', reason: 'revision is missing' });
  });

  test('the tag names the version the draft copies, or the applied one before a draft opens', () => {
    expect(EditModeModel.draftTagOf({ state: 'none' }, 3)).toBe('Draft · from version 3');
    expect(EditModeModel.draftTagOf({ state: 'shown', draft: { ...draftAt(1, 1), baseVersionNumber: 2 } }, 3)).toBe('Draft · from version 2');
  });
});

describe('the footer\'s buttons', () => {
  test('both act only while the draft differs, and Update not while an edit or an update is on its way', () => {
    expect(EditModeModel.primaryButtonsOf({ state: 'none' }, false)).toEqual({
      updateIsEnabled: false, discardIsEnabled: false, changeCount: 0, nothingChanged: true,
    });
    expect(EditModeModel.primaryButtonsOf({ state: 'shown', draft: draftAt(2, 0) }, false)).toEqual({
      updateIsEnabled: false, discardIsEnabled: false, changeCount: 0, nothingChanged: true,
    });
    expect(EditModeModel.primaryButtonsOf({ state: 'shown', draft: draftAt(4, 4) }, false)).toEqual({
      updateIsEnabled: true, discardIsEnabled: true, changeCount: 4, nothingChanged: false,
    });
    expect(EditModeModel.primaryButtonsOf({ state: 'shown', draft: draftAt(4, 4) }, true).updateIsEnabled).toBe(false);
  });

  test('while the draft is read neither acts nor says nothing changed; a draft that cannot be read can only be discarded', () => {
    expect(EditModeModel.primaryButtonsOf({ state: 'to-read', revision: 4 }, false)).toEqual({
      updateIsEnabled: false, discardIsEnabled: false, changeCount: 0, nothingChanged: false,
    });
    expect(EditModeModel.primaryButtonsOf({ state: 'unreadable', reason: 'revision is missing' }, false)).toEqual({
      updateIsEnabled: false, discardIsEnabled: true, changeCount: 0, nothingChanged: false,
    });
  });

  test('the discard counts the draft\'s changes, one change one saved dialog or direct action', () => {
    expect(EditModeModel.discardQuestionOf(4)).toBe('Discard 4 changes?');
    expect(EditModeModel.discardQuestionOf(1)).toBe('Discard 1 change?');
    expect(EditModeModel.discardQuestionOf(0)).toBe('Discard the draft?');
  });
});

describe('an update waiting for its board artifacts\' commit', () => {
  const waiting = {
    through: 'api', state: 'waiting', reason: null, blockingFiles: [], gitFailure: null,
  } as const;

  test('holds "Update pipeline" while it waits or is held, and not once it is refused', () => {
    const shownWith = (updateRequest: BoardPipelineDraftDocument['updateRequest']) => ({ state: 'shown', draft: { ...draftAt(4, 4), updateRequest } } as const);
    expect(EditModeModel.primaryButtonsOf(shownWith(waiting), false).updateIsEnabled).toBe(false);
    expect(EditModeModel.primaryButtonsOf(shownWith({ ...waiting, state: 'held', reason: 'dirty-checkout' }), false).updateIsEnabled).toBe(false);
    expect(EditModeModel.primaryButtonsOf(shownWith({ ...waiting, state: 'refused', reason: 'git-failed' }), false).updateIsEnabled).toBe(true);
  });

  test('keeps the version it waits on until a draft shows no waiting update, so a later applied version means it landed', () => {
    const shownWith = (updateRequest: BoardPipelineDraftDocument['updateRequest']) => ({ state: 'shown', draft: { ...draftAt(4, 4), updateRequest } } as const);
    expect(EditModeModel.versionAnUpdateWaitsOnOf(shownWith(waiting), 3, null)).toBe(3);
    expect(EditModeModel.versionAnUpdateWaitsOnOf({ state: 'none' }, 4, 3)).toBe(3);
    expect(EditModeModel.versionAnUpdateWaitsOnOf(shownWith({ ...waiting, state: 'refused', reason: 'git-failed' }), 3, 3)).toBeNull();
    expect(EditModeModel.versionAnUpdateWaitsOnOf({ state: 'none' }, 3, null)).toBeNull();
  });

  test('says in the footer why it waits, with the files that hold it, and git\'s own text of a refusal', () => {
    expect(EditModeModel.updateRequestLineOf(null)).toBeNull();
    expect(EditModeModel.updateRequestLineOf(waiting)).toBe('The update is on its way: the main line commits the board artifacts first.');
    expect(EditModeModel.updateRequestLineOf({
      ...waiting, state: 'held', reason: 'dirty-checkout', blockingFiles: ['src/app.ts']
    }))
      .toBe('The update waits: the main checkout has changes not committed (src/app.ts).');
    expect(EditModeModel.updateRequestLineOf({
      ...waiting, state: 'refused', reason: 'git-failed', gitFailure: 'fatal: Unable to create index.lock'
    }))
      .toBe('Not updated: fatal: Unable to create index.lock.');
  });
});

describe('the edits', () => {
  test('the three approvals that can be switched off have their switch\'s name; Approve the code and every other row none', () => {
    expect(EditModeModel.approvalSwitchOf('approve-the-spec')).toEqual({ stepKey: 'approve-the-spec', switchName: 'Ask for approval of the spec' });
    expect(EditModeModel.approvalSwitchOf('approve-the-ticket')?.switchName).toBe('Ask for approval of the ticket');
    expect(EditModeModel.approvalSwitchOf('approve-the-plan-and-test-criteria')?.switchName).toBe('Ask for approval of the plan and test criteria');
    expect(EditModeModel.approvalSwitchOf('approve-the-code')).toBeNull();
    expect(EditModeModel.approvalSwitchOf('build-gates')).toBeNull();
    expect(EditModeModel.approvalSwitchOf('toString')).toBeNull();
  });

  test('one direct action is one command carrying one edit and the revision it was made on', () => {
    const edit = { kind: 'set-review-phase', enabled: false } as const;
    expect(EditModeModel.editCommandOf(4, [edit])).toMatchObject({ kind: 'pipeline-edit', revision: 4, edits: [edit] });
    expect(EditModeModel.updateCommand).toMatchObject({ kind: 'pipeline-update' });
    expect(EditModeModel.discardCommand).toMatchObject({ kind: 'pipeline-discard' });
  });
});

describe('the footer\'s failure line', () => {
  test('a refused update drawn at its row names the row; any other refusal is the forge\'s sentence', () => {
    const definition = exampleRecordDefinition();
    expect(EditModeModel.rowNameOf({ row: { kind: 'hook', hookId: 'hook-4' }, field: null }, definition)).toBe('Changelog note');
    expect(EditModeModel.rowNameOf({ row: { kind: 'step', stepKey: 'approve-the-code' }, field: null }, definition)).toBe('Approve the code');
    expect(EditModeModel.rowNameOf({ row: { kind: 'gate', gateId: 'gate-1' }, field: null }, definition)).toBeNull();
    expect(EditModeModel.footerFailureOf('update', 'No.', 'Changelog note')).toBe('Not updated: 1 problem, at Changelog note');
    expect(EditModeModel.footerFailureOf('update', 'No.', null)).toBe('Not updated: No.');
    expect(EditModeModel.footerFailureOf('edit', 'No.', null)).toBe('Not changed: No.');
    expect(EditModeModel.footerFailureOf('edit', null, null)).toBeNull();
  });
});
