/**
 * A ticket at an approval on its page in a happy-dom document. What matters: each control sends its one command at the version shown, with
 * forge's refusal beside it; a file whose version moves while the page stands open says so; a withdrawn file offers no sign-off; every file
 * signed off leaves nothing to send; Preview and the changes fold open in place; and the findings go to the planner.
 */
import {
  act,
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
import type { ReactElement } from 'react';

import { PAGE_CONTRACT_VERSIONS }                                           from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                                        from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                                               from '../../../@types/board/BoardDocument.ts';
import { BoardRouter }                                                      from '../../../shared/BoardRouter.ts';
import { BoardClockContext }                                                from '../../shared/BoardClock.ts';
import { ControlSurroundingsContext }                                       from '../../shared/commands/ControlAvailability.ts';
import { boardRouteSurroundings }                                           from '../../testing/BoardRouteSurroundings.tsx';
import { fakeControlSurroundingsOf, type FakeControlSurroundings }          from '../../testing/FakeControlSurroundings.ts';
import { clickSettled }                                                     from '../../testing/FakeControls.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf, recordReadsSettled } from '../../testing/PipelineFixture.ts';
import {
  approvalTicketOf,
  TICKET_APPROVAL_FILE_TEXTS,
  TICKET_APPROVAL_VERSIONS,
  ticketApprovalArtifactsOf,
  type TicketApprovalFixtureName
} from '../../testing/TicketApprovalFixture.ts';
import { ARTIFACTS_TICKET_ID, fakeTicketArtifactsClient, withArtifactsTicket } from '../../testing/TicketArtifactsFixture.ts';
import { ArtifactFrameAddressContext }                                         from './ArtifactFrame.tsx';
import { TicketArtifactsReaderContext }                                        from './TicketArtifactsReads.ts';
import { TicketArtifactsView }                                                 from './TicketArtifactsView.tsx';

const OLDER_VERSION_REFUSAL = 'test-criteria.md of ticket #142 is at another version than the one signed off: look at the new version. Nothing was written.';

const COMMAND_VERSION = PAGE_CONTRACT_VERSIONS.gaiaBoardCommand;

function signOffCommandOf(file: string, version: string): BoardCommandDocument {
  return {
    boardCommandVersion: COMMAND_VERSION, kind: 'ticket-sign-off', ticketId: ARTIFACTS_TICKET_ID, signOffs: [{ file, version }],
  };
}

afterEach(() => {
  cleanup();
});

function boardOf(name: TicketApprovalFixtureName): BoardDocument {
  return withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft'), approvalTicketOf(name));
}

interface RenderedApproval {
  readonly controls:  FakeControlSurroundings;
  /** Each file read through the relay, as `<file name>@<version>`. */
  readonly fileReads: readonly string[];
  readonly showBoard: (name: TicketApprovalFixtureName) => Promise<void>;
}

async function renderApproval(name: TicketApprovalFixtureName): Promise<RenderedApproval> {
  const controls = fakeControlSurroundingsOf();
  let shownFixture = name;
  const encoder = new TextEncoder();
  const fileReads: string[] = [];
  const client = {
    ...fakeTicketArtifactsClient(),
    readArtifacts: () => Promise.resolve({ verdict: 'read' as const, reading: ticketApprovalArtifactsOf(shownFixture) }),
    readFile:      (_ticketId: string, fileName: string, version: string | null) => {
      fileReads.push(`${fileName}@${version ?? ''}`);
      const reading = encoder.encode(TICKET_APPROVAL_FILE_TEXTS[`${fileName}@${version ?? ''}`] ?? '');
      return Promise.resolve({ verdict: 'read' as const, reading });
    },
  };
  const pageOf = (board: BoardDocument): ReactElement => boardRouteSurroundings().wrap(
    <ControlSurroundingsContext.Provider value={controls.surroundings}>
      <BoardClockContext value={pipelineViewServicesOf().clock}>
        <TicketArtifactsReaderContext value={() => client}>
          <ArtifactFrameAddressContext value={null}>
            <TicketArtifactsView board={board} route={BoardRouter.artifactsRouteOf(ARTIFACTS_TICKET_ID)} connection="live" boardStore={null as never} services={null as never} />
          </ArtifactFrameAddressContext>
        </TicketArtifactsReaderContext>
      </BoardClockContext>
    </ControlSurroundingsContext.Provider>,
  );
  const rendered = render(pageOf(boardOf(name)));
  await recordReadsSettled();
  await recordReadsSettled();
  return {
    controls,
    fileReads,
    showBoard: async (next) => {
      shownFixture = next;
      rendered.rerender(pageOf(boardOf(next)));
      await recordReadsSettled();
      await recordReadsSettled();
    },
  };
}

function fileRowOf(fileName: string): HTMLElement {
  const row = screen.getAllByText(fileName).map((element) => element.closest('li')).find((element) => element !== null);
  if (row === undefined || row === null) throw new Error(`no row ${fileName}`);
  return row;
}

describe('a ticket at an approval', () => {
  test('heads with the ask over the approval, counts the files and lists each with its state', async () => {
    await renderApproval('waiting');
    expect(screen.getByRole('status').textContent).toBe('Waiting on you · 2h 0m');
    expect(screen.getByText('Approve the plan and test criteria')).toBeDefined();
    expect(screen.getByText('1 of 4 signed off')).toBeDefined();
    expect(fileRowOf('plan.md').textContent).toContain('Signed off by you at 4f1c · today 08:25');
    expect(within(fileRowOf('plan.md')).queryByRole('button', { name: 'Sign off plan.md' })).toBeNull();
    expect(fileRowOf('test-criteria.md').textContent).toContain('Signed off at 51ab · changed since');
  });

  test('says what the files to sign off were made from: the ticket\'s version, the other files the run read, and the main line', async () => {
    await renderApproval('waiting');
    expect(screen.getByText(/^Made from:/).textContent).toBe('Made from: ticket version 2b7e · plan.md version 4f1c · main at 3e1b77');
  });

  test('"Sign off" signs that file off at the version shown, and forge\'s refusal shows beside it', async () => {
    const { controls } = await renderApproval('waiting');
    await clickSettled(screen.getByRole('button', { name: 'Sign off illustration-1.html' }));
    controls.answerWith({ verdict: 'refused', refusal: OLDER_VERSION_REFUSAL });
    await clickSettled(screen.getByRole('button', { name: 'Sign off test-criteria.md' }));
    expect(controls.sent).toEqual([
      signOffCommandOf('illustration-1.html', TICKET_APPROVAL_VERSIONS.illustrationOne),
      signOffCommandOf('test-criteria.md', TICKET_APPROVAL_VERSIONS.criteriaAgain),
    ]);
    expect(within(fileRowOf('test-criteria.md')).getByText(OLDER_VERSION_REFUSAL)).toBeDefined();
  });

  test('"Sign off all" signs every file still open, each at the version shown', async () => {
    const { controls } = await renderApproval('waiting');
    await clickSettled(screen.getByRole('button', { name: 'Sign off all' }));
    expect(controls.sent.map((command) => (command.kind === 'ticket-sign-off' ? command.signOffs?.map((signOff) => signOff.file) : null))).toEqual([
      ['test-criteria.md', 'illustration-1.html', 'illustration-2.html'],
    ]);
  });

  test('a refused "Sign off all" shows forge\'s sentence beside it', async () => {
    const { controls } = await renderApproval('waiting');
    controls.answerWith({ verdict: 'refused', refusal: OLDER_VERSION_REFUSAL });
    await clickSettled(screen.getByRole('button', { name: 'Sign off all' }));
    expect(screen.getByText(OLDER_VERSION_REFUSAL)).toBeDefined();
  });

  test('Preview unfolds the file in place and Close folds it; the changes fold shows what changed since signed off', async () => {
    await renderApproval('waiting');
    expect(screen.getByRole('button', { name: 'Changes since 51ab: +2, ~1' }).getAttribute('aria-expanded')).toBe('true');
    expect(within(screen.getByRole('list', { name: 'Changes of test-criteria.md since 51ab' })).getAllByRole('listitem')).toHaveLength(3);
    await clickSettled(screen.getByRole('button', { name: 'Preview plan.md' }));
    expect(screen.getByRole('button', { name: 'Close plan.md' }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTitle('plan.md')).toBeDefined();
    await clickSettled(screen.getByRole('button', { name: 'Close plan.md' }));
    expect(screen.queryByTitle('plan.md')).toBeNull();
  });

  test('reads only the two versions of a file whose changes it shows, and nothing for a file with none', async () => {
    const { fileReads } = await renderApproval('waiting');
    const { criteriaFirst, criteriaAgain } = TICKET_APPROVAL_VERSIONS;
    expect([...new Set(fileReads)].sort()).toEqual([`test-criteria.md@${criteriaFirst}`, `test-criteria.md@${criteriaAgain}`].sort());
  });

  test('"Open" leads a markdown file to the editor with a chevron after it, and an HTML file has none', async () => {
    await renderApproval('waiting');
    const open = screen.getByRole('link', { name: 'Open test-criteria.md' });
    expect(open.getAttribute('href')).toContain('documents/ticket/142/file/test-criteria.md');
    expect(open.querySelector('svg')?.getAttribute('data-icon')).toBe('chevron-right');
    expect(screen.queryByRole('link', { name: 'Open illustration-1.html' })).toBeNull();
  });

  test('"Send findings to the planner" opens a field and sends the findings to the plan\'s maker', async () => {
    const { controls } = await renderApproval('waiting');
    await clickSettled(screen.getByRole('button', { name: 'Send findings to the planner' }));
    const group = screen.getByRole('group', { name: 'Send findings to the planner' });
    act(() => {
      fireEvent.change(within(group).getByRole('textbox', { name: 'Findings' }), { target: { value: ' The cap should be 15 minutes. ' } });
    });
    await clickSettled(within(group).getByRole('button', { name: 'Send findings' }));
    expect(controls.sent).toEqual([{
      boardCommandVersion: COMMAND_VERSION, kind: 'artifact-findings-send', ticketId: ARTIFACTS_TICKET_ID, fileName: 'plan.md', text: 'The cap should be 15 minutes.',
    }]);
  });

  test('a refused "Send findings" shows forge\'s sentence beside it and keeps the findings', async () => {
    const refusal = 'Ticket #142 waits at no approval, so the findings were not sent. Nothing was written.';
    const { controls } = await renderApproval('waiting');
    controls.answerWith({ verdict: 'refused', refusal });
    await clickSettled(screen.getByRole('button', { name: 'Send findings to the planner' }));
    const group = screen.getByRole('group', { name: 'Send findings to the planner' });
    act(() => {
      fireEvent.change(within(group).getByRole('textbox', { name: 'Findings' }), { target: { value: 'The cap should be 15 minutes.' } });
    });
    await clickSettled(within(group).getByRole('button', { name: 'Send findings' }));
    expect(within(group).getByText(refusal)).toBeDefined();
    expect((within(group).getByRole('textbox', { name: 'Findings' }) as HTMLTextAreaElement).value).toBe('The cap should be 15 minutes.');
  });
});

describe('a file whose version changed while the page stood open', () => {
  test('is not signed off: it says so under its row, which describes its sign-off, and the sign-off names the new version', async () => {
    const { controls, showBoard } = await renderApproval('waiting');
    expect(screen.queryByRole('alert')).toBeNull();
    await showBoard('changed-while-open');
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe('This file changed.Look at the new version.');
    const signOff = screen.getByRole('button', { name: 'Sign off test-criteria.md' });
    expect(signOff.getAttribute('aria-describedby')).toBe(alert.id);
    expect(fileRowOf('test-criteria.md').textContent).toContain('Version e4a7');
    await clickSettled(signOff);
    expect(controls.sent).toEqual([signOffCommandOf('test-criteria.md', TICKET_APPROVAL_VERSIONS.criteriaChangedWhileOpen)]);
  });

  test('"Sign off all" leaves it to its own sign-off', async () => {
    const { controls, showBoard } = await renderApproval('waiting');
    await showBoard('changed-while-open');
    await clickSettled(screen.getByRole('button', { name: 'Sign off all' }));
    expect(controls.sent.map((command) => (command.kind === 'ticket-sign-off' ? command.signOffs?.map((signOff) => signOff.file) : null))).toEqual([
      ['illustration-1.html', 'illustration-2.html'],
    ]);
  });
});

describe('every file signed off', () => {
  test('goes on to Build and leaves "Sign off all" with nothing to send', async () => {
    await renderApproval('every-file-signed');
    expect(screen.getByRole('status').textContent).toBe('Going on to Build');
    expect(screen.getByText('Every file is signed off')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Sign off all' }).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: /^Sign off .+\./u })).toBeNull();
  });
});

describe('a file that was withdrawn', () => {
  test('stays readable under its pattern with no Open and no Sign off, and is not counted', async () => {
    await renderApproval('file-withdrawn');
    expect(screen.getByText('1 of 3 signed off')).toBeDefined();
    const row = fileRowOf('illustration-2.html');
    expect(row.textContent).toContain('Withdrawn');
    expect(within(row).getByRole('button', { name: 'Preview illustration-2.html' })).toBeDefined();
    expect(within(row).queryByRole('button', { name: 'Sign off illustration-2.html' })).toBeNull();
    expect(screen.getByRole('button', { name: 'illustration-*.html 1 file · 1 withdrawn' })).toBeDefined();
  });
});
