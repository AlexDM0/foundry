/**
 * A ticket at Approve the code on its page in a happy-dom document. What matters: how to begin only where the branch is behind, no bar
 * before the review, one control that approves, never disabled, asking once for each fact to confirm, a stall run again or gone back from,
 * and a code asked again with the agent's change and the whole change one press away.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { PAGE_CONTRACT_VERSIONS }            from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }         from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardTicketDocument }          from '../../../@types/board/BoardTicketDocuments.ts';
import type { GaiaTicketCodeChangeDocument } from '../../../@types/board/TicketCodeChangeDocuments.ts';
import { BoardRouter }                       from '../../../shared/BoardRouter.ts';
import type { TicketArtifactsRead }          from '../../api/TicketArtifactsClient.ts';
import { BoardClockContext }                 from '../../shared/BoardClock.ts';
import { ControlSurroundingsContext }        from '../../shared/commands/ControlAvailability.ts';
import { boardRouteSurroundings }            from '../../testing/BoardRouteSurroundings.tsx';
import {
  AIRLOCK_FIX_ENDED_JOB,
  BRING_UP_JOB,
  CODE_APPROVAL_COMMITS,
  codeApprovalApprovalOf,
  codeApprovalArtifactsOf,
  codeApprovalTicketOf,
  codeChangeOf,
  type CodeApprovalFixtureName
} from '../../testing/CodeApprovalFixture.ts';
import { fakeControlSurroundingsOf, type FakeControlSurroundings }             from '../../testing/FakeControlSurroundings.ts';
import { clickSettled }                                                        from '../../testing/FakeControls.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, recordReadsSettled }    from '../../testing/PipelineFixture.ts';
import { ARTIFACTS_TICKET_ID, fakeTicketArtifactsClient, withArtifactsTicket } from '../../testing/TicketArtifactsFixture.ts';
import { ArtifactFrameAddressContext }                                         from './ArtifactFrame.tsx';
import { TicketArtifactsReaderContext }                                        from './TicketArtifactsReads.ts';
import { TicketArtifactsView }                                                 from './TicketArtifactsView.tsx';

const COMMAND_VERSION = PAGE_CONTRACT_VERSIONS.gaiaBoardCommand;

const NEEDS_A_CONFIRM_REFUSAL = 'The code of #142 was not approved: confirm each fact and send it again. Nothing was written.';

afterEach(() => {
  cleanup();
});

async function renderCodeApproval(
  name: CodeApprovalFixtureName,
  codeChangeRead: TicketArtifactsRead<GaiaTicketCodeChangeDocument> = { verdict: 'read', reading: codeChangeOf(name) },
  ticketChanges: Partial<BoardTicketDocument> = {},
): Promise<FakeControlSurroundings> {
  const controls = fakeControlSurroundingsOf();
  const client = {
    ...fakeTicketArtifactsClient(),
    readArtifacts:  () => Promise.resolve({ verdict: 'read' as const, reading: codeApprovalArtifactsOf(name) }),
    readCodeChange: () => Promise.resolve(codeChangeRead),
  };
  const pipelineBoard = pipelineBoardStateOf('view-mode-with-draft');
  const ticket = codeApprovalTicketOf(name, ticketChanges);
  const board = withArtifactsTicket({ ...pipelineBoard, jobs: [...pipelineBoard.jobs, BRING_UP_JOB], endedJobs: [AIRLOCK_FIX_ENDED_JOB] }, ticket);
  render(boardRouteSurroundings().wrap(
    <ControlSurroundingsContext.Provider value={controls.surroundings}>
      <BoardClockContext value={pipelineViewServicesOf().clock}>
        <TicketArtifactsReaderContext value={() => client}>
          <ArtifactFrameAddressContext value={null}>
            <TicketArtifactsView board={board} route={BoardRouter.artifactsRouteOf(ARTIFACTS_TICKET_ID)} connection="live" boardStore={null as never} services={null as never} />
          </ArtifactFrameAddressContext>
        </TicketArtifactsReaderContext>
      </BoardClockContext>
    </ControlSurroundingsContext.Provider>,
  ));
  await recordReadsSettled();
  await recordReadsSettled();
  return controls;
}

function approveCommandOf(notes: string, confirmed: Extract<BoardCommandDocument, { kind: 'code-approve' }>['confirmed']): BoardCommandDocument {
  return {
    boardCommandVersion: COMMAND_VERSION, kind: 'code-approve', ticketId: ARTIFACTS_TICKET_ID, notes, confirmed,
  };
}

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>('button', { name });
}

describe('a ticket at Approve the code, before its review', () => {
  test('a branch behind the main line says how far, offers how to begin, and shows no approval bar', async () => {
    const controls = await renderCodeApproval('behind');
    expect(screen.getByRole('status').textContent).toBe('Waiting on you · 20m');
    expect(screen.getByText('Merge phase')).toBeDefined();
    expect(screen.getByRole('group', { name: 'How the review begins' }).textContent).toContain('This branch is 3 commits behind main.');
    expect(screen.queryByRole('button', { name: 'Approve the code' })).toBeNull();
    expect(screen.queryByPlaceholderText(/What you changed yourself/)).toBeNull();
    await clickSettled(button('Bring up to date first'));
    await clickSettled(button('Review it as it is'));
    expect(controls.sent).toEqual([
      { boardCommandVersion: COMMAND_VERSION, kind: 'code-bring-up', ticketId: ARTIFACTS_TICKET_ID },
      { boardCommandVersion: COMMAND_VERSION, kind: 'code-review-as-it-is', ticketId: ARTIFACTS_TICKET_ID },
    ]);
  });

  test('forge\'s refusal of "Bring up to date first" shows beside it, and nothing else is sent', async () => {
    const controls = await renderCodeApproval('behind');
    const refusal = 'The branch of #142 was not brought up to date: forge\'s worktree of it holds uncommitted changes. Nothing was written.';
    controls.answerWith({ verdict: 'refused', refusal, forgeRefusal: { code: 'code-bring-up-with-uncommitted-changes', fields: { paths: ['README.md'] } }, });
    await clickSettled(button('Bring up to date first'));
    expect(within(screen.getByRole('group', { name: 'How the review begins' })).getByRole('status').textContent).toBe(refusal);
    expect(controls.sent).toEqual([{ boardCommandVersion: COMMAND_VERSION, kind: 'code-bring-up', ticketId: ARTIFACTS_TICKET_ID }]);
  });

  test('a branch being brought up to date names the agent at work, shows only the build\'s gates and no approval bar', async () => {
    await renderCodeApproval('bringing-up');
    expect(screen.getByRole('status').textContent).toBe('Being brought up to date');
    expect(screen.getByRole('group', { name: 'Being brought up to date' }).textContent).toContain('The Reviewer is merging main');
    expect(screen.getByText('Build gates passed')).toBeDefined();
    expect(screen.queryByText('Review gates passed')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Approve the code' })).toBeNull();
    const gates = screen.getByRole('list', { name: 'Review gates' });
    expect(within(gates).getAllByRole('listitem').map((gate) => [gate.textContent, gate.getAttribute('data-standing')])).toEqual([
      ['typecheckWaiting', 'waiting'], ['testWaiting', 'waiting'],
    ]);
  });

  test('a bring-up\'s gates stand as forge reads them, one passed and the next running', async () => {
    await renderCodeApproval('bringing-up-gating');
    const gates = screen.getByRole('list', { name: 'Review gates' });
    expect(within(gates).getAllByRole('listitem').map((gate) => gate.getAttribute('data-standing'))).toEqual(['passed', 'running']);
    expect(screen.queryByText('Then the review gates run again.')).toBeNull();
  });

  test('"Open the diff" shows the change as text, file by file, and folds it away again', async () => {
    await renderCodeApproval('behind');
    expect(screen.queryByRole('region', { name: 'The diff' })).toBeNull();
    await clickSettled(button('Open the diff'));
    const diff = screen.getByRole('region', { name: 'The diff' });
    expect(within(diff).getAllByRole('region').map((file) => file.getAttribute('aria-label'))).toEqual(['src/webhooks/RetrySchedule.ts', 'src/webhooks/DeliveryWorker.ts']);
    expect(diff.querySelectorAll('[data-sign="removed"]').length).toBe(1);
    expect(diff.textContent).toContain('+    await this.sendWithRetries(delivery);');
    expect(button('Close the diff').getAttribute('aria-expanded')).toBe('true');
    await clickSettled(button('Close the diff'));
    expect(screen.queryByRole('region', { name: 'The diff' })).toBeNull();
  });

  test('"Open the diff" on a branch that is gone says so', async () => {
    await renderCodeApproval('behind', { verdict: 'read', reading: { ...codeChangeOf('behind'), reading: { verdict: 'no-branch' } } });
    await clickSettled(button('Open the diff'));
    expect(screen.getByText('The ticket\'s branch is gone, so its change cannot be read.')).toBeDefined();
  });

  test('"Open the diff" on a change Gaia cannot read names the change, not the artifacts', async () => {
    await renderCodeApproval('behind', { verdict: 'unreadable' });
    await clickSettled(button('Open the diff'));
    expect(screen.getByText('Gaia cannot read this ticket\'s change. Reload the page to read it again.')).toBeDefined();
  });

  test('a stalled bring-up runs again, or goes back once User confirms dropping the uncommitted changes forge names', async () => {
    const controls = await renderCodeApproval('stalled');
    expect(screen.getByRole('alert').textContent).toContain('Could not bring up to date');
    await clickSettled(button('Run again'));
    const forgeRefusal = { code: 'code-bring-up-abandon-needs-a-confirm', fields: { paths: ['src/webhooks/RetrySchedule.ts'] } };
    controls.answerWith({ verdict: 'refused', refusal: NEEDS_A_CONFIRM_REFUSAL, forgeRefusal });
    await clickSettled(button('Review it as it was before'));
    expect(screen.getByRole('group', { name: 'Confirm going back' }).textContent).toContain('src/webhooks/RetrySchedule.ts');
    await clickSettled(button('Drop them and go back'));
    expect(controls.sent).toEqual([
      { boardCommandVersion: COMMAND_VERSION, kind: 'code-bring-up', ticketId: ARTIFACTS_TICKET_ID },
      {
        boardCommandVersion: COMMAND_VERSION, kind: 'code-bring-up-abandon', ticketId: ARTIFACTS_TICKET_ID, confirmed: []
      },
      {
        boardCommandVersion: COMMAND_VERSION, kind: 'code-bring-up-abandon', ticketId: ARTIFACTS_TICKET_ID, confirmed: ['drops-uncommitted-changes']
      },
    ]);
  });
});

describe('a ticket at Approve the code, in its review', () => {
  test('an up to date branch shows no block and its gates in one line, the commit gated before User\'s own', async () => {
    await renderCodeApproval('notes-written');
    expect(screen.queryByRole('group', { name: 'How the review begins' })).toBeNull();
    expect(screen.getByText(/Up to date with/).textContent).toBe('Up to date with main · review gates passed at 3f8e20');
    expect(screen.getByText('5 commits')).toBeDefined();
    expect(screen.getByText('4 files changed +165 −15')).toBeDefined();
  });

  test('"Approve the code" sends the notes as written, and the field is optional', async () => {
    const controls = await renderCodeApproval('notes-written');
    expect(screen.getByText('Optional')).toBeDefined();
    expect(screen.getByText('code-approval-notes-1.md')).toBeDefined();
    fireEvent.change(screen.getByPlaceholderText(/What you changed yourself/), { target: { value: 'Shortened the first delay.' } });
    await clickSettled(button('Approve the code'));
    expect(controls.sent).toEqual([approveCommandOf('Shortened the first delay.', [])]);
  });

  test('"Approve the code" is the one control that signs the files still open, each keeping only its own "Sign off" beside it', async () => {
    const approval = codeApprovalApprovalOf();
    const specToSignOff = {
      subject: { kind: 'artifact', fileName: 'spec.md' }, currentVersion: '2b7e', signedVersion: null, standing: 'to-sign-off'
    } as const;
    const ticketChanges = { approval: { ...approval, files: [...approval.files, specToSignOff] } };
    const controls = await renderCodeApproval('notes-written', { verdict: 'read', reading: codeChangeOf('notes-written') }, ticketChanges);
    expect(within(screen.getByRole('list', { name: 'Files to sign off' })).getByRole('button', { name: 'Sign off spec.md' })).toBeDefined();
    expect(screen.queryByRole('button', { name: /Sign off all/ })).toBeNull();
    await clickSettled(button('Approve the code'));
    expect(controls.sent).toEqual([approveCommandOf('', [])]);
  });

  test('approving with uncommitted changes and a commit off the review\'s start asks once, naming both, and never disables the control', async () => {
    const controls = await renderCodeApproval('to-confirm');
    expect(button('Approve the code').disabled).toBe(false);
    await clickSettled(button('Approve the code'));
    const confirm = screen.getByRole('group', { name: 'Confirm the approval' });
    expect(confirm.textContent).toContain('not part of what is signed off: src/webhooks/RetrySchedule.ts');
    expect(confirm.textContent).toContain('does not descend from 3f8e20, where the review started.');
    expect(controls.sent).toEqual([]);
    await clickSettled(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(controls.sent).toEqual([]);
    await clickSettled(button('Approve the code'));
    await clickSettled(button('Approve anyway'));
    expect(controls.sent).toEqual([approveCommandOf('', ['uncommitted-changes', 'not-descending-from-the-review-start'])]);
  });

  test('a confirm forge asks for that the board did not show opens the same question, and the answer sends it again', async () => {
    const controls = await renderCodeApproval('notes-written');
    controls.answerWith({
      verdict:      'refused',
      refusal:      NEEDS_A_CONFIRM_REFUSAL,
      forgeRefusal: {
        code:   'code-approval-needs-a-confirm',
        fields: {
          ticketId: ARTIFACTS_TICKET_ID, uncommittedPaths: ['README.md'], worktree: '/example/worktree', reviewStart: null, commit: CODE_APPROVAL_COMMITS.built
        }
      },
    });
    await clickSettled(button('Approve the code'));
    expect(screen.getByRole('group', { name: 'Confirm the approval' }).textContent).toContain('README.md');
    await clickSettled(button('Approve anyway'));
    expect(controls.sent).toEqual([approveCommandOf('', []), approveCommandOf('', ['uncommitted-changes'])]);
  });

  test('a second fact forge names after the first is confirmed sends both confirmed, never only the newer', async () => {
    const controls = await renderCodeApproval('notes-written');
    const refusalNaming = (uncommittedPaths: readonly string[], reviewStart: string | null) => ({
      verdict:      'refused' as const,
      refusal:      NEEDS_A_CONFIRM_REFUSAL,
      forgeRefusal: {
        code:   'code-approval-needs-a-confirm',
        fields: {
          ticketId: ARTIFACTS_TICKET_ID, uncommittedPaths, worktree: '/example/worktree', reviewStart, commit: CODE_APPROVAL_COMMITS.built
        }
      },
    });
    controls.answerWith(refusalNaming(['README.md'], null));
    await clickSettled(button('Approve the code'));
    controls.answerWith(refusalNaming([], CODE_APPROVAL_COMMITS.gated));
    await clickSettled(button('Approve anyway'));
    expect(screen.getByRole('group', { name: 'Confirm the approval' }).textContent).toContain('where the review started.');
    await clickSettled(button('Approve anyway'));
    expect(controls.sent).toEqual([
      approveCommandOf('', []),
      approveCommandOf('', ['uncommitted-changes']),
      approveCommandOf('', ['uncommitted-changes', 'not-descending-from-the-review-start']),
    ]);
  });

  test('a fresh press after a refusal that ended the approval confirms nothing User did not see again', async () => {
    const controls = await renderCodeApproval('notes-written');
    controls.answerWith({
      verdict:      'refused',
      refusal:      NEEDS_A_CONFIRM_REFUSAL,
      forgeRefusal: {
        code:   'code-approval-needs-a-confirm',
        fields: {
          ticketId: ARTIFACTS_TICKET_ID, uncommittedPaths: ['README.md'], worktree: '/example/worktree', reviewStart: null, commit: CODE_APPROVAL_COMMITS.built
        }
      },
    });
    await clickSettled(button('Approve the code'));
    controls.answerWith({ verdict: 'refused', refusal: 'The code of #142 was not approved: the ticket moved on. Nothing was written.' });
    await clickSettled(button('Approve anyway'));
    await clickSettled(button('Approve the code'));
    expect(controls.sent).toEqual([approveCommandOf('', []), approveCommandOf('', ['uncommitted-changes']), approveCommandOf('', [])]);
  });

  test('an abandoned bring-up says why, where the branch went back to, and the paths it dropped', async () => {
    await renderCodeApproval('abandoned');
    const notice = screen.getByRole('note', { name: 'Could not bring up to date' });
    expect(notice.textContent).toContain('Could not bring up to date: its gates stayed red past their count.');
    expect(notice.textContent).toContain('The branch went back to 5c2a91');
    expect(within(notice).getByRole('list', { name: 'Dropped paths' }).textContent).toBe('src/webhooks/DeliveryQueue.ts');
  });

  test('a code asked again shows why and the agent\'s change since the sign-off, with the whole change one press away', async () => {
    await renderCodeApproval('asked-again');
    expect(screen.getByText('Review 2')).toBeDefined();
    expect(screen.getByText(/Main changed after you approved/).textContent).toContain('800 lines, over this board\'s limit of 300');
    expect(screen.getByText(/Signed off at/).textContent).toBe('Signed off at e07b44 in review 1 · changed since');
    expect(button('2 commits, 2 files').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('2 files changed by the agent +612 −188')).toBeDefined();
    expect(screen.queryByRole('group', { name: 'The whole change' })).toBeNull();
    await clickSettled(button('Show the whole change: 5 commits, 4 files'));
    expect(screen.getByRole('group', { name: 'The whole change' })).toBeDefined();
    expect(within(screen.getByRole('list', { name: 'Also available' })).getByText('code-approval-notes-1.md')).toBeDefined();
    expect(screen.getByText('You approved the code')).toBeDefined();
    const sinceSignOff = within(screen.getByRole('list', { name: 'Commits of The change since your sign-off' }));
    expect(sinceSignOff.getAllByRole('listitem').map((commit) => commit.textContent)).toEqual([
      'c4e5f6Merge main into frg-142-retry-webhooksAirlock merge', 'b6d102Resolve the conflict in the delivery workerReviewer',
    ]);
  });

  test('names who in the ticket\'s runs made each commit: the Builder, the Reviewer and you at your review', async () => {
    await renderCodeApproval('notes-written');
    const commits = within(screen.getByRole('list', { name: 'Commits of The change' })).getAllByRole('listitem');
    expect(commits.map((commit) => commit.lastElementChild?.textContent)).toEqual(['Builder', 'Builder', 'Reviewer', 'You', 'You']);
  });
});
