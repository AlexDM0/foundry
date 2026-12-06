/**
 * A ticket at an approval as its page words it. What matters: each file's version, sign-off or changes; a pattern's fold; a withdrawn file;
 * a file that moved while the screen stood open; "Sign off all" at the versions shown; the history in order; what the files were made from;
 * lists and names from the pipeline the ticket runs on, though a later version differs; and Approve the code left to its own page.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardTicketApprovalDocument }                              from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardTicketArtifactDocument, BoardTicketPipelineDocument } from '../../../@types/board/TicketArtifactsDocuments.ts';
import { BoardRouter }                                                   from '../../../shared/BoardRouter.ts';
import { EXAMPLE_BOARD_LIMITS }                                          from '../../testing/PageLimitsFixture.ts';
import { PIPELINE_FIXTURE_NOW }                                          from '../../testing/PipelineFixture.ts';
import {
  TICKET_APPROVAL_VERSIONS,
  ticketApprovalArtifactsOf,
  ticketApprovalOf,
  type TicketApprovalFixtureName
} from '../../testing/TicketApprovalFixture.ts';
import { ARTIFACTS_TICKET_ID } from '../../testing/TicketArtifactsFixture.ts';
import { TimeUtil }            from '../../utils/TimeUtil.ts';
import {
  TicketApprovalModel,
  type ApprovalEntryModel,
  type ApprovalFileRowModel,
  type ApprovalPageModel,
  type ApprovalWordPart
} from './TicketApprovalModel.ts';

const SLICES = TimeUtil.timestampSlicesOf({ limits: EXAMPLE_BOARD_LIMITS });

function modelOf(
  name: TicketApprovalFixtureName,
  shownVersions: Readonly<Record<string, string>> = {},
  approval: BoardTicketApprovalDocument = ticketApprovalOf(name),
  pipeline: BoardTicketPipelineDocument = ticketApprovalArtifactsOf(name).pipeline,
  changedArtifact: (artifact: BoardTicketArtifactDocument) => BoardTicketArtifactDocument = (artifact) => artifact,
): ApprovalPageModel | null {
  const { listing } = ticketApprovalArtifactsOf(name);
  return TicketApprovalModel.approvalModelOf(approval, {
    now:       PIPELINE_FIXTURE_NOW,
    slices:    SLICES,
    ticketId:  ARTIFACTS_TICKET_ID,
    artifacts: listing.verdict === 'listed' ? listing.artifacts.map(changedArtifact) : [],
    pipeline,
    hookPoint: null,
    shownVersions,
  });
}

function shownModelOf(name: TicketApprovalFixtureName, shownVersions: Readonly<Record<string, string>> = {}): ApprovalPageModel {
  const model = modelOf(name, shownVersions);
  if (model === null) throw new Error('the approval was not shown');
  return model;
}

function wordsOf(parts: readonly ApprovalWordPart[] | null): string | null {
  return parts === null ? null : parts.map((part) => part.text).join('');
}

function rowsOf(entries: readonly ApprovalEntryModel[]): ApprovalFileRowModel[] {
  return entries.flatMap((entry) => (entry.kind === 'file' ? [entry.row] : entry.rows));
}

function rowOf(model: ApprovalPageModel, key: string): ApprovalFileRowModel {
  const row = rowsOf([...model.mustSignOff, ...model.alsoAvailable]).find((candidate) => candidate.key === key);
  if (row === undefined) throw new Error(`no row ${key}`);
  return row;
}

describe('a ticket at Approve the plan and test criteria', () => {
  test('heads with the ask and its age, the approval over its phase, and counts the files signed off', () => {
    const model = shownModelOf('waiting');
    expect([model.tagText, model.approvalName, model.phaseName, model.signedCountText]).toEqual([
      'Waiting on you · 2h 0m', 'Approve the plan and test criteria', 'Ticket phase', '1 of 4 signed off',
    ]);
  });

  test('words a file signed off, one asked again with its changes, and one to sign off, each with what it offers', () => {
    const model = shownModelOf('waiting');
    const plan = rowOf(model, 'plan.md');
    const criteria = rowOf(model, 'test-criteria.md');
    const illustration = rowOf(model, 'illustration-1.html');
    expect([plan.mark, wordsOf(plan.versionLine), wordsOf(plan.signedLine), plan.signOff]).toEqual(['signed-off', null, 'Signed off by you at 4f1c · today 08:25', null]);
    expect([criteria.mark, wordsOf(criteria.versionLine), wordsOf(criteria.signedLine), criteria.changes?.signedDigits]).toEqual([
      'open', 'Version 7d02 · delivered by Test criteria, today 08:27', 'Signed off at 51ab · changed since', '51ab',
    ]);
    expect(criteria.open).toEqual(BoardRouter.artifactEditorRouteOf(ARTIFACTS_TICKET_ID, 'test-criteria.md'));
    expect(criteria.signOff).toEqual({ file: 'test-criteria.md', version: TICKET_APPROVAL_VERSIONS.criteriaAgain });
    expect([illustration.showing, illustration.open, wordsOf(illustration.versionLine)]).toEqual(['html', null, 'Version c3e8 · delivered by Plan, today 06:05']);
  });

  test('folds the files of one pattern under it at the place of the first, and lists also available apart', () => {
    const model = shownModelOf('waiting');
    expect(model.mustSignOff.map((entry) => (entry.kind === 'file' ? entry.row.key : `${entry.pattern} ${entry.countText}`))).toEqual([
      'plan.md', 'test-criteria.md', 'illustration-*.html 2 files',
    ]);
    expect(model.alsoAvailable.map((entry) => (entry.kind === 'file' ? entry.row.key : `${entry.pattern} ${entry.countText}`))).toEqual(['notes-*.md 1 file']);
    expect(rowOf(model, 'notes-risks.md').signOff).toBeNull();
  });

  test('"Sign off all" names each open file at the version shown, and the findings go to the planner', () => {
    const model = shownModelOf('waiting');
    expect(model.signOffAll?.map((signOff) => signOff.file)).toEqual(['test-criteria.md', 'illustration-1.html', 'illustration-2.html']);
    expect(model.findings).toEqual({ label: 'Send findings to the planner', fileName: 'plan.md' });
  });

  test('keeps every sign-off, edit and new version of the ticket\'s files in the order they happened', () => {
    expect(shownModelOf('waiting').history.map((entry) => [wordsOf(entry.title), wordsOf(entry.line), entry.whenText])).toEqual([
      ['You signed off spec.md', 'At version 2b7e · Approve the spec', 'Yesterday 16:10'],
      ['You signed off test-criteria.md', 'At version 51ab', 'Today 07:50'],
      ['You edited plan.md', 'New version 4f1c', 'Today 08:20'],
      ['You signed off plan.md', 'At version 4f1c', 'Today 08:25'],
      ['Test criteria ran again', 'New version 7d02 of test-criteria.md; asked again', 'Today 08:27'],
    ]);
  });
});

describe('what the files were made from, and the ticket\'s own version', () => {
  test('names the ticket\'s own document and every other file the run read at their versions, and the main line\'s commit', () => {
    expect(wordsOf(shownModelOf('waiting').madeFrom)).toBe('Made from: ticket version 2b7e · plan.md version 4f1c · main at 3e1b77');
  });

  test('leads with the ticket\'s version wherever the run read it', () => {
    const planReadFirst = (artifact: BoardTicketArtifactDocument): BoardTicketArtifactDocument => {
      const madeFrom = artifact.currentVersion?.madeFrom ?? null;
      if (artifact.currentVersion === null || madeFrom === null) return artifact;
      return { ...artifact, currentVersion: { ...artifact.currentVersion, madeFrom: { ...madeFrom, files: [...madeFrom.files].reverse() } } };
    };
    const model = modelOf('waiting', {}, ticketApprovalOf('waiting'), ticketApprovalArtifactsOf('waiting').pipeline, planReadFirst);
    expect(wordsOf(model?.madeFrom ?? null)).toBe('Made from: ticket version 2b7e · plan.md version 4f1c · main at 3e1b77');
  });

  test('says nothing where no file to sign off was made by a run', () => {
    const approval = ticketApprovalOf('waiting');
    const planOnly = { ...approval, files: approval.files.filter((file) => file.subject.kind === 'artifact' && file.subject.fileName === 'plan.md') };
    expect(modelOf('waiting', {}, planOnly)?.madeFrom).toBeNull();
  });

  test('reads "Also available" and the approval\'s name from the pipeline the ticket runs on, not from the version applied since', () => {
    const own = ticketApprovalArtifactsOf('waiting').pipeline;
    const filedUnder: BoardTicketPipelineDocument = {
      ...own,
      filedUnderVersion: 2,
      ticketPhase:       { ...own.ticketPhase, planApproval: { ...own.ticketPhase.planApproval, name: 'Sign off the plan', alsoSee: [] } },
    };
    const model = modelOf('waiting', {}, ticketApprovalOf('waiting'), filedUnder);
    expect([model?.approvalName, model?.alsoAvailable]).toEqual(['Sign off the plan', []]);
  });
});

describe('a file whose version changed while the screen stood open', () => {
  test('is not signed off: it says so, shows the new version, and its sign-off names the new version', () => {
    const criteria = rowOf(shownModelOf('changed-while-open', { 'test-criteria.md': TICKET_APPROVAL_VERSIONS.criteriaAgain }), 'test-criteria.md');
    expect([criteria.changedWhileOpen, wordsOf(criteria.versionLine), criteria.signOff?.version]).toEqual([
      true, 'Version e4a7 · delivered by Test criteria, today 09:28', TICKET_APPROVAL_VERSIONS.criteriaChangedWhileOpen,
    ]);
  });

  test('is left out of "Sign off all", which signs only the files User saw as they are', () => {
    const model = shownModelOf('changed-while-open', { 'test-criteria.md': TICKET_APPROVAL_VERSIONS.criteriaAgain });
    expect(model.signOffAll?.map((signOff) => signOff.file)).toEqual(['illustration-1.html', 'illustration-2.html']);
  });

  test('leaves "Sign off all" nothing to send, and says why, where each file still open changed', () => {
    const approval = ticketApprovalOf('changed-while-open');
    const othersSigned = {
      ...approval,
      files: approval.files.map((file) => (file.subject.kind === 'artifact' && file.subject.fileName === 'test-criteria.md'
        ? file
        : { ...file, standing: 'signed-off' as const, signedVersion: file.currentVersion })),
    };
    const model = modelOf('changed-while-open', { 'test-criteria.md': TICKET_APPROVAL_VERSIONS.criteriaAgain }, othersSigned);
    expect([model?.signOffAll, model?.signOffAllReason]).toEqual([null, 'Each file still open changed: look at it and sign it off by itself']);
  });

  test('says nothing of a version first shown as it is', () => {
    const criteria = rowOf(shownModelOf('changed-while-open', { 'test-criteria.md': TICKET_APPROVAL_VERSIONS.criteriaChangedWhileOpen }), 'test-criteria.md');
    expect(criteria.changedWhileOpen).toBe(false);
  });
});

describe('every file signed off', () => {
  test('goes on to Build, counts every file, offers no sign-off and leaves "Sign off all" nothing to send', () => {
    const model = shownModelOf('every-file-signed');
    expect([model.tagText, model.signedCountText, model.everyFileSigned, model.signOffAll, model.signOffAllReason]).toEqual([
      'Going on to Build', '4 of 4 signed off', true, null, 'Every file is signed off',
    ]);
    expect(rowsOf(model.mustSignOff).map((row) => row.signOff)).toEqual([null, null, null, null]);
  });
});

describe('a file that was withdrawn', () => {
  test('stays under its pattern as withdrawn, readable but neither opened, signed nor counted', () => {
    const model = shownModelOf('file-withdrawn');
    const withdrawn = rowOf(model, 'illustration-2.html');
    expect(model.signedCountText).toBe('1 of 3 signed off');
    expect(model.mustSignOff.flatMap((entry) => (entry.kind === 'pattern' ? [entry.countText] : []))).toEqual(['1 file · 1 withdrawn']);
    expect([withdrawn.isWithdrawn, withdrawn.open, withdrawn.signOff, withdrawn.showing, wordsOf(withdrawn.withdrawnLine)]).toEqual([
      true, null, null, 'html', 'Plan\'s delivery of today 09:20 no longer holds it · version 0b5d stays readable',
    ]);
    expect(model.signOffAll?.map((signOff) => signOff.file)).toEqual(['test-criteria.md', 'illustration-1.html']);
    expect(model.history.map((entry) => wordsOf(entry.line))).toContain('illustration-2.html withdrawn; version 0b5d kept');
  });

  test('names a hook that delivers the file by its name, not as forge', () => {
    const byHook = (artifact: BoardTicketArtifactDocument): BoardTicketArtifactDocument => (artifact.fileName === 'illustration-2.html'
      ? { ...artifact, deliveringRowId: null, deliveringHookId: 'hook-1' }
      : artifact);
    const model = modelOf('file-withdrawn', {}, ticketApprovalOf('file-withdrawn'), ticketApprovalArtifactsOf('file-withdrawn').pipeline, byHook);
    const withdrawn = model === null ? null : rowOf(model, 'illustration-2.html');
    expect(wordsOf(withdrawn?.withdrawnLine ?? null)).toStartWith('Test criteria\'s delivery of');
  });
});

describe('the approvals this page does not show', () => {
  test('Approve the code has its own page', () => {
    expect(modelOf('waiting', {}, { ...ticketApprovalOf('waiting'), approvalRowId: 'approve-the-code' })).toBeNull();
  });

  test('a hook done by User signing off the code shows the code\'s row, signed at the commit shown', () => {
    const approval: BoardTicketApprovalDocument = {
      approvalRowId:   'hook-9',
      waitingSince:    '2026-11-12T09:00:00+00:00',
      movePastOffered: false,
      files:           [{
        subject: { kind: 'code' }, currentVersion: '5c2a91e0', signedVersion: null, standing: 'to-sign-off'
      }],
    };
    const model = modelOf('waiting', {}, approval);
    const code = model === null ? null : rowOf(model, 'the-code');
    expect([code?.title, wordsOf(code?.versionLine ?? null), code?.signOff, code?.showing]).toEqual([
      'The code of the ticket', 'At 5c2a91', { file: null, version: '5c2a91e0' }, null,
    ]);
  });
});
