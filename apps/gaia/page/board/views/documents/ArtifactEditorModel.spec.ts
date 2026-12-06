/**
 * A ticket's markdown artifact in the editor: the spec and the plan found as forge finds them, any other file by its name; a file at its
 * step edits with its agent and its sign-off, one past it reads only; the toggle compares with the version signed off and its notice
 * names who made the head; and the sign-off waits on an unsaved edit, the agent's edit and its open questions.
 */
import { describe, expect, test } from 'bun:test';

import { SENT_COMMAND_VERSION } from '../../testing/FakeControls.ts';
import {
  DOCUMENT_STATES,
  EDITED_SPECS,
  editedFileOf,
  TEST_CRITERIA_STATES
} from '../../testing/TicketDocumentsFixture.ts';
import { LineChangesUtil }                                                            from '../../utils/LineChangesUtil.ts';
import { ArtifactEditorModel, OPEN_PROPOSAL_LOCK_REASON, OPEN_QUESTIONS_LOCK_REASON } from './ArtifactEditorModel.ts';

const SPEC_ARTIFACTS = DOCUMENT_STATES.specWorking.artifacts.listing.verdict === 'listed' ? DOCUMENT_STATES.specWorking.artifacts.listing.artifacts : [];

describe('the file a route opens', () => {
  test('the spec is the first file its step delivers, any other file is named, and a plan not delivered still names its file', () => {
    expect(ArtifactEditorModel.fileNameOfRoute(SPEC_ARTIFACTS, { form: 'document', document: 'spec' })).toBe('spec.md');
    expect(ArtifactEditorModel.fileNameOfRoute(SPEC_ARTIFACTS, { form: 'document', document: 'plan' })).toBe('plan.md');
    expect(ArtifactEditorModel.fileNameOfRoute(SPEC_ARTIFACTS, { form: 'file', fileName: 'test-criteria.md' })).toBe('test-criteria.md');
  });

  test('a step whose first entry is a pattern names no file', () => {
    const [spec] = SPEC_ARTIFACTS;
    if (spec === undefined) throw new Error('no spec');
    const patterned = { ...spec, fileName: 'spec-*.md', deliversEntry: { fileName: 'spec-*.md', expects: { kind: 'exactly-one' as const } } };
    expect(ArtifactEditorModel.fileNameOfRoute([patterned], { form: 'document', document: 'spec' })).toBeNull();
  });

  test('only a markdown file with a version opens, never one forge keeps', () => {
    const [spec, plan] = SPEC_ARTIFACTS;
    if (spec === undefined || plan === undefined) throw new Error('no files');
    expect([spec, plan, { ...spec, fileName: 'flow.html' }, { ...spec, keptByForge: true }].map(ArtifactEditorModel.artifactCanBeEditedOf)).toEqual([true, false, false, false]);
  });
});

describe('the edited file', () => {
  test('the spec\'s session is the spec agent\'s, with Compact and Clear, and its questions name the spec', () => {
    expect(EDITED_SPECS.specWorking.place).toEqual({
      ticketId: '004', fileName: 'spec.md', document: 'spec', agentName: 'Spec agent'
    });
    expect([EDITED_SPECS.specWorking.resetsContext, EDITED_SPECS.specWorking.readOnly]).toEqual([true, false]);
  });

  test('a hook\'s file is the editing agent\'s, with no Compact or Clear, signed off by its approval', () => {
    const { artifact } = editedFileOf(TEST_CRITERIA_STATES.changed);
    expect(artifact.place).toEqual({
      ticketId: '004', fileName: 'test-criteria.md', document: null, agentName: 'Editing agent'
    });
    expect([artifact.resetsContext, artifact.headMadeByRow, artifact.signingApproval?.name]).toEqual([false, 'Test criteria', 'Approve the plan and test criteria']);
  });

  test('a file past its step opens read only', () => {
    const { artifact } = editedFileOf(DOCUMENT_STATES.specPastItsStep);
    expect(artifact.readOnly).toBe(true);
    expect(ArtifactEditorModel.barOf({ artifact, editing: false })).toMatchObject({
      state: { kind: 'read-only' }, signOff: null, changesSinceDigits: null, commentCount: 0
    });
  });
});

describe('the bar', () => {
  test('names the file, its version\'s four digits and when it was saved, and signs the spec off at its head', () => {
    const bar = ArtifactEditorModel.barOf({ artifact: EDITED_SPECS.specWorking, editing: false });
    expect([bar.fileName, bar.versionDigits, bar.state, bar.commentCount]).toEqual(['spec.md', '5e04', { kind: 'text', text: 'Saved 13:05' }, 2]);
    expect(bar.signOff).toEqual({
      label:   'Sign off spec.md',
      command: {
        ...SENT_COMMAND_VERSION, kind: 'ticket-sign-off', ticketId: '004', signOffs: [{ file: 'spec.md', version: EDITED_SPECS.specWorking.head?.version ?? null }],
      },
      lockReason:        null,
      openQuestionsText: null,
    });
  });

  test('the sign-off waits on an unsaved edit, then on the agent\'s edit, then on its open questions', () => {
    expect(ArtifactEditorModel.barOf({ artifact: EDITED_SPECS.specWorking, editing: true }).signOff).toMatchObject({ command: null, lockReason: 'Your edit is not saved yet.' });
    expect(ArtifactEditorModel.barOf({ artifact: EDITED_SPECS.specIdle, editing: false }).signOff).toMatchObject({ command: null, lockReason: OPEN_PROPOSAL_LOCK_REASON });
    expect(ArtifactEditorModel.barOf({ artifact: EDITED_SPECS.specWorking, editing: false, openQuestionCount: 1 }).signOff)
      .toMatchObject({ command: null, lockReason: OPEN_QUESTIONS_LOCK_REASON, openQuestionsText: '1 question open' });
  });

  test('a file no approval of the ticket\'s own pipeline asks User to sign off has no sign-off', () => {
    const { pipeline } = DOCUMENT_STATES.specWorking.artifacts;
    const withoutSpecApproval = { ...pipeline, ticketPhase: { ...pipeline.ticketPhase, specApproval: { ...pipeline.ticketPhase.specApproval, enabled: false } } };
    const { artifact } = editedFileOf(DOCUMENT_STATES.specWorking, withoutSpecApproval);
    expect(ArtifactEditorModel.barOf({ artifact, editing: false }).signOff).toBeNull();
  });

  test('a hook\'s file takes its name and its approval from the ticket\'s own pipeline, and with none read has neither', () => {
    const { pipeline } = TEST_CRITERIA_STATES.changed.artifacts;
    const renamed = { ...pipeline, hookPoints: pipeline.hookPoints.map((list) => ({ ...list, hooks: list.hooks.map((hook) => ({ ...hook, name: 'Acceptance tests' })) })) };
    expect(editedFileOf(TEST_CRITERIA_STATES.changed, renamed).artifact.headMadeByRow).toBe('Acceptance tests');
    expect(editedFileOf(TEST_CRITERIA_STATES.changed, null).artifact).toMatchObject({ headMadeByRow: null, signingApproval: null });
  });

  test('a hook\'s file changed since its sign-off offers the changes since the version signed off, and its sign-off', () => {
    const { artifact } = editedFileOf(TEST_CRITERIA_STATES.changed);
    const bar = ArtifactEditorModel.barOf({ artifact, editing: false });
    expect([bar.versionDigits, bar.changesSinceDigits, bar.signOff?.label]).toEqual(['7d02', '51ab', 'Sign off test-criteria.md']);
    expect(ArtifactEditorModel.changesShownAtFirstOf(artifact)).toBe(true);
  });
});

describe('the changes notice', () => {
  test('names the hook that ran again and the counts of its changes', () => {
    const { artifact, signedOffText } = editedFileOf(TEST_CRITERIA_STATES.changed);
    const changes = LineChangesUtil.changesOf(signedOffText ?? '', artifact.markdown);
    expect(ArtifactEditorModel.changesNoticeOf(artifact, changes)).toBe('Test criteria ran again · +2, ~1');
  });

  test('names no row where User or the editing agent made the head', () => {
    const { artifact } = editedFileOf(TEST_CRITERIA_STATES.changed);
    expect(ArtifactEditorModel.changesNoticeOf({ ...artifact, headMadeByRow: null }, [])).toBe('Changed since you signed off');
  });
});
