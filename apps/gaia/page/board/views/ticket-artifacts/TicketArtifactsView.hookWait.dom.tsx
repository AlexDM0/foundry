/**
 * A ticket that waits on User at a hook, on its artifacts page in a happy-dom document. What matters: the head reads the ask over the hook
 * and its phase, the alert says why, each move asks why before it sends its one command, forge's refusal shows in place beside the move, a
 * move forge does not take is not drawn, a list that cannot be read or still reads hides no move nor loses a why, and a no shows findings.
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

import { PAGE_CONTRACT_VERSIONS }                                  from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardTicketHookPointDocument }                       from '../../../@types/board/BoardJobDocuments.ts';
import type { GaiaTicketArtifactsDocument }                        from '../../../@types/board/TicketArtifactsDocuments.ts';
import { BoardRouter }                                             from '../../../shared/BoardRouter.ts';
import type { TicketArtifactsRead }                                from '../../api/TicketArtifactsClient.ts';
import { BoardClockContext }                                       from '../../shared/BoardClock.ts';
import { ControlSurroundingsContext }                              from '../../shared/commands/ControlAvailability.ts';
import { boardRouteSurroundings }                                  from '../../testing/BoardRouteSurroundings.tsx';
import { fakeControlSurroundingsOf, type FakeControlSurroundings } from '../../testing/FakeControlSurroundings.ts';
import { clickSettled }                                            from '../../testing/FakeControls.ts';
import {
  hookWaitArtifacts,
  hookWaitTicket,
  STAGING_SMOKE_FINDING,
  STAGING_SMOKE_SAID_NO,
  STAGING_SMOKE_WAIT,
  TEST_CRITERIA_COULD_NOT_RUN,
  TEST_CRITERIA_WAIT
} from '../../testing/HookWaitFixture.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, recordReadsSettled }    from '../../testing/PipelineFixture.ts';
import { ARTIFACTS_TICKET_ID, fakeTicketArtifactsClient, withArtifactsTicket } from '../../testing/TicketArtifactsFixture.ts';
import { ArtifactFrameAddressContext }                                         from './ArtifactFrame.tsx';
import { TicketArtifactsReaderContext }                                        from './TicketArtifactsReads.ts';
import { TicketArtifactsView }                                                 from './TicketArtifactsView.tsx';

const REFUSAL = 'Ticket #142 waits at no hook point, so it was not moved past: a hook that runs or passed is not moved past. Nothing was written.';

afterEach(() => {
  cleanup();
});

/** The head's line under the ask: the hook's name, then its phase. */
function placeLineTexts(): (string | null)[] {
  const placeLine = document.querySelector('.board-artifacts-head-stack .board-approval-head-line');
  return placeLine === null ? [] : [...placeLine.children].map((part) => part.textContent);
}

type ArtifactsAnswer = Promise<TicketArtifactsRead<GaiaTicketArtifactsDocument>>;

function answerOf(artifactsAreReachable: boolean, hookPoint: BoardTicketHookPointDocument = TEST_CRITERIA_WAIT): ArtifactsAnswer {
  return Promise.resolve(artifactsAreReachable ? { verdict: 'read', reading: hookWaitArtifacts(hookPoint) } : { verdict: 'unreachable' });
}

async function renderWait(
  hookPoint: BoardTicketHookPointDocument = TEST_CRITERIA_WAIT,
  artifactsAreReachable = true,
  readArtifacts: () => ArtifactsAnswer = () => answerOf(artifactsAreReachable, hookPoint),
): Promise<FakeControlSurroundings> {
  const controls = fakeControlSurroundingsOf();
  const client = { ...fakeTicketArtifactsClient(), readArtifacts };
  const board = withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft'), hookWaitTicket(hookPoint));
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

function typeWhy(group: HTMLElement, why: string): void {
  fireEvent.change(within(group).getByRole('textbox', { name: 'Why' }), { target: { value: why } });
}

describe('a ticket whose hook could not run', () => {
  test('reads the ask over the hook and its phase, says why over the list, and its file reads not delivered', async () => {
    await renderWait();
    expect(screen.getByRole('status').textContent).toBe('Waiting on you');
    expect(placeLineTexts()).toEqual(['Test criteria', 'Ticket phase']);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Test criteria could not run');
    expect(alert.textContent).toContain('It ended without delivering test-criteria.md. Nothing runs it again by itself');
    const row = screen.getByRole('rowheader', { name: 'test-criteria.md' }).closest('tr');
    expect(row?.textContent).toContain('Not delivered');
    expect(row?.textContent).not.toContain('Not delivered yet');
  });

  test('"Run Test criteria again" asks why, then sends the hook\'s run again with it', async () => {
    const controls = await renderWait();
    await clickSettled(screen.getByRole('button', { name: 'Run Test criteria again' }));
    const group = screen.getByRole('group', { name: 'Run Test criteria again' });
    const confirm = within(group).getByRole('button', { name: 'Run again' });
    expect(confirm.hasAttribute('disabled')).toBe(true);
    typeWhy(group, '  The model was down.  ');
    await clickSettled(confirm);
    expect(controls.sent).toEqual([{
      boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'ticket-hook-run-again', ticketId: ARTIFACTS_TICKET_ID, hookId: 'hook-1', reason: 'The model was down.',
    }]);
    expect(screen.queryByRole('group', { name: 'Run Test criteria again' })).toBeNull();
  });

  test('"Move past Test criteria" sends its move with why, and shows forge\'s refusal in place with the row still open', async () => {
    const controls = await renderWait();
    controls.answerWith({ verdict: 'refused', refusal: REFUSAL });
    await clickSettled(screen.getByRole('button', { name: 'Move past Test criteria' }));
    const group = screen.getByRole('group', { name: 'Move past Test criteria' });
    typeWhy(group, 'The criteria are in the plan.');
    await clickSettled(within(group).getByRole('button', { name: 'Move past' }));
    expect(controls.sent.map((command) => command.kind)).toEqual(['ticket-hook-move-past']);
    expect(within(group).getByText(REFUSAL)).toBeDefined();
  });

  test('"Run Test criteria again" shows forge\'s refusal in place with the row still open', async () => {
    const controls = await renderWait();
    controls.answerWith({ verdict: 'refused', refusal: REFUSAL });
    await clickSettled(screen.getByRole('button', { name: 'Run Test criteria again' }));
    const group = screen.getByRole('group', { name: 'Run Test criteria again' });
    typeWhy(group, 'The model was down.');
    await clickSettled(within(group).getByRole('button', { name: 'Run again' }));
    expect(controls.sent.map((command) => command.kind)).toEqual(['ticket-hook-run-again']);
    expect(within(group).getByText(REFUSAL)).toBeDefined();
  });

  test('keeps the alert and its moves when the list of artifacts cannot be read', async () => {
    const controls = await renderWait(TEST_CRITERIA_WAIT, false);
    expect(screen.getByRole('alert').textContent).toContain('Test criteria could not run');
    await clickSettled(screen.getByRole('button', { name: 'Move past Test criteria' }));
    const group = screen.getByRole('group', { name: 'Move past Test criteria' });
    typeWhy(group, 'The criteria are in the plan.');
    await clickSettled(within(group).getByRole('button', { name: 'Move past' }));
    expect(controls.sent.map((command) => command.kind)).toEqual(['ticket-hook-move-past']);
  });

  test('keeps the why being typed while the list of artifacts finishes its read', async () => {
    let answerTheRead: (answer: TicketArtifactsRead<GaiaTicketArtifactsDocument>) => void = () => undefined;
    const pendingRead: ArtifactsAnswer = new Promise((resolve) => {
      answerTheRead = resolve;
    });
    await renderWait(TEST_CRITERIA_WAIT, true, () => pendingRead);
    expect(screen.getByText('Reading the artifacts…')).toBeDefined();
    await clickSettled(screen.getByRole('button', { name: 'Move past Test criteria' }));
    typeWhy(screen.getByRole('group', { name: 'Move past Test criteria' }), 'The criteria are in the plan.');
    answerTheRead({ verdict: 'read', reading: hookWaitArtifacts() });
    await recordReadsSettled();
    expect(screen.getByRole('rowheader', { name: 'test-criteria.md' })).toBeDefined();
    const group = screen.getByRole('group', { name: 'Move past Test criteria' });
    expect(within(group).getByRole<HTMLInputElement>('textbox', { name: 'Why' }).value).toBe('The criteria are in the plan.');
  });

  test('Cancel closes the question and sends nothing', async () => {
    const controls = await renderWait();
    await clickSettled(screen.getByRole('button', { name: 'Move past Test criteria' }));
    await clickSettled(within(screen.getByRole('group', { name: 'Move past Test criteria' })).getByRole('button', { name: 'Cancel' }));
    expect([screen.queryByRole('group', { name: 'Move past Test criteria' }), controls.sent]).toEqual([null, []]);
  });

  test('draws only the moves forge takes now', async () => {
    await renderWait({ ...TEST_CRITERIA_WAIT, hooks: [{ ...TEST_CRITERIA_COULD_NOT_RUN, offers: ['ticket-hook-move-past'] }] });
    expect(screen.queryByRole('button', { name: 'Run Test criteria again' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Move past Test criteria' })).toBeDefined();
  });
});

describe('a ticket whose hook said no and halts', () => {
  test('shows the no\'s findings in the merge phase, with its run again and the red\'s accept and no move past', async () => {
    await renderWait(STAGING_SMOKE_WAIT);
    expect(placeLineTexts()).toEqual(['Staging smoke', 'Merge phase']);
    expect(screen.getByRole('alert').textContent).toContain('Staging smoke said no');
    expect(within(screen.getByRole('list', { name: 'Findings of Staging smoke' })).getByText(STAGING_SMOKE_FINDING)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Run Staging smoke again' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Accept the red' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Move past Staging smoke' })).toBeNull();
  });

  test('"Accept the red", where forge offers it, sends the accept with why', async () => {
    const controls = await renderWait(STAGING_SMOKE_WAIT);
    await clickSettled(screen.getByRole('button', { name: 'Accept the red' }));
    const group = screen.getByRole('group', { name: 'Accept the red' });
    typeWhy(group, 'The 502 is staging\'s own outage.');
    await clickSettled(within(group).getByRole('button', { name: 'Accept the red' }));
    expect(controls.sent).toEqual([{
      boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand,
      kind:                'ticket-hook-red-accept',
      ticketId:            ARTIFACTS_TICKET_ID,
      hookId:              STAGING_SMOKE_SAID_NO.hook.hookId,
      reason:              'The 502 is staging\'s own outage.',
    }]);
  });
});
