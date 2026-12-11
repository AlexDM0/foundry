/**
 * A ticket's artifacts page in a happy-dom document: the list by phase with each row's state, the alert of a file changed outside forge that
 * has Gaia open the ticket's folder and names it where Gaia could not, a held ticket's alert alone, a markdown file opened read only in a
 * sandboxed frame, and an HTML file run in the artifact frame, which gets the artifact only once its own frame says it is ready.
 */
import {
  act,
  cleanup,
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

import { PAGE_CONTRACT_VERSIONS }              from '../../../../src/shared/constants/PageContractVersions.ts';
import { ArtifactFramePolicyUtil }             from '../../../../src/shared/utils/ArtifactFramePolicyUtil.ts';
import { ARTIFACT_FRAME_PROTOCOL }             from '../../../shared/@types/ArtifactFrameMessages.ts';
import { BoardRouter, type ArtifactFileRoute } from '../../../shared/BoardRouter.ts';
import type { TicketFolderOpening }            from '../../api/TicketArtifactsClient.ts';
import { BoardClockContext, type BoardClock }  from '../../shared/BoardClock.ts';
import { boardRouteSurroundings }              from '../../testing/BoardRouteSurroundings.tsx';
import { clickSettled }                        from '../../testing/FakeControls.ts';
import {
  movingClockOf,
  pipelineBoardStateOf,
  pipelineViewServicesOf,
  recordReadsSettled
} from '../../testing/PipelineFixture.ts';
import {
  ARTIFACTS_TICKET_ID,
  fakeTicketArtifactsClient,
  HTML_ARTIFACT_TEXT,
  STORAGE_UNREACHABLE_REASON,
  withArtifactsTicket,
  type TicketArtifactsFixtureName
} from '../../testing/TicketArtifactsFixture.ts';
import {
  ARTIFACT_FRAME_SANDBOX,
  ARTIFACT_LOAD_WITNESS_GRACE_MILLISECONDS,
  ArtifactFrameAddressContext,
  LEFT_FRAME_NOTE
} from './ArtifactFrame.tsx';
import { TicketArtifactsReaderContext } from './TicketArtifactsReads.ts';
import { TicketArtifactsView }          from './TicketArtifactsView.tsx';

afterEach(() => {
  cleanup();
});

const FRAME_HEAD = { protocol: ARTIFACT_FRAME_PROTOCOL, protocolVersion: PAGE_CONTRACT_VERSIONS.gaiaArtifactFrame } as const;

async function answerFromFrame(frame: HTMLIFrameElement, data: unknown): Promise<void> {
  await act(async () => {
    window.dispatchEvent(new MessageEvent('message', { data, source: frame.contentWindow }));
    await Promise.resolve();
  });
}

async function loadFrame(frame: HTMLIFrameElement): Promise<void> {
  await act(async () => {
    frame.dispatchEvent(new Event('load'));
    await Promise.resolve();
  });
}

/** The frame says it is ready, also once from another window, and the page's messages to it are kept; its own page has loaded already. */
async function readyFrame(frame: HTMLIFrameElement): Promise<unknown[]> {
  const frameWindow = frame.contentWindow;
  if (frameWindow === null) throw new Error('the frame has no window');
  const received: unknown[] = [];
  frameWindow.postMessage = ((message: unknown) => received.push(message)) as typeof frameWindow.postMessage;
  const ready = { ...FRAME_HEAD, kind: 'ready' };
  await act(async () => {
    window.dispatchEvent(new MessageEvent('message', { data: ready, source: window }));
    await Promise.resolve();
  });
  await answerFromFrame(frame, ready);
  await answerFromFrame(frame, ready);
  return received;
}

interface ArtifactsRendering {
  readonly clock?:         BoardClock;
  readonly folderOpening?: TicketFolderOpening;
}

async function renderArtifacts(name: TicketArtifactsFixtureName, file: ArtifactFileRoute | null = null, rendering: ArtifactsRendering = {}) {
  const clock = rendering.clock ?? pipelineViewServicesOf().clock;
  const client = fakeTicketArtifactsClient(name, undefined, rendering.folderOpening ?? 'opened');
  const surroundings = boardRouteSurroundings();
  const board = withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft'));
  const route = BoardRouter.artifactsRouteOf(ARTIFACTS_TICKET_ID, file);
  render(surroundings.wrap(
    <BoardClockContext value={clock}>
      <TicketArtifactsReaderContext value={() => client}>
        <ArtifactFrameAddressContext value={null}>
          <TicketArtifactsView board={board} route={route} connection="live" boardStore={null as never} services={null as never} />
        </ArtifactFrameAddressContext>
      </TicketArtifactsReaderContext>
    </BoardClockContext>,
  ));
  await recordReadsSettled();
  await recordReadsSettled();
  return client;
}

function rowNamed(fileName: string): HTMLElement {
  const header = screen.getByRole('rowheader', { name: fileName });
  const row = header.closest('tr');
  if (row === null) throw new Error(`no row ${fileName}`);
  return row;
}

describe('a ticket\'s artifacts', () => {
  test('lists every file by phase under the ticket\'s head, with what each delivered and its sign-off', async () => {
    await renderArtifacts('building');
    expect(screen.getByRole('heading', { name: '#142 · Retry failed webhook deliveries' })).toBeDefined();
    const table = screen.getByRole('table', { name: 'Artifacts' });
    const headers = within(table).getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(['File', 'Delivered', 'Sign-off', 'Action', 'Ticket', 'Build', 'After the merge']);
    expect(rowNamed('spec.md').textContent).toContain('Version 2b7e · Spec, yesterday 15:40');
    expect(rowNamed('spec.md').textContent).toContain('Signed off by you at 2b7e · yesterday 16:10');
    expect(rowNamed('notes-risks.md').textContent).toContain('Also available');
    expect(rowNamed('meta.json').textContent).toContain('Kept by forge, today 08:41');
    expect(rowNamed('architecture-report.md').getAttribute('data-muted')).toBe('');
    expect(screen.getByText('Stored in: Files')).toBeDefined();
    expect(rowNamed('changelog-note.md').textContent).toContain('Not delivered yet · Changelog note');
  });

  test('heads the page with the step the ticket stands at over its phase, read from the ticket\'s own pipeline', async () => {
    await renderArtifacts('building');
    const head = screen.getByRole('heading', { name: '#142 · Retry failed webhook deliveries' }).closest('.board-artifacts-head-stack');
    expect(head?.textContent).toContain('Builder');
    expect(head?.textContent).toContain('Build phase');
    cleanup();
    await renderArtifacts('nothing-delivered');
    const writing = screen.getByRole('heading', { name: '#142 · Retry failed webhook deliveries' }).closest('.board-artifacts-head-stack');
    expect([writing?.textContent?.includes('Spec'), writing?.textContent?.includes('Ticket phase')]).toEqual([true, true]);
  });

  test('a ticket filed under an earlier version names a hook its passed hook point held, though the applied version dropped it', async () => {
    await renderArtifacts('filed-under-an-earlier-version');
    expect(rowNamed('security-report.md').textContent).toContain('Version 5e6f · Security scan, today 08:58');
  });

  test('opens a markdown file in the editor and previews an HTML one, each with a chevron after it, and folds out a file\'s earlier versions', async () => {
    await renderArtifacts('building');
    const open = within(rowNamed('spec.md')).getByRole('link', { name: 'Open spec.md' });
    expect(open.getAttribute('href')).toBe('#forge/example-tracker/documents/ticket/142/file/spec.md');
    expect(open.querySelector('svg')?.getAttribute('data-icon')).toBe('chevron-right');
    expect(within(rowNamed('illustration-retry-flow.html')).getByRole('link', { name: 'Preview illustration-retry-flow.html' })).toBeDefined();
    await clickSettled(within(rowNamed('spec.md')).getByRole('button', { name: '2 earlier versions' }));
    const earlier = screen.getByRole('list', { name: 'Earlier versions of spec.md' });
    expect(within(earlier).getAllByRole('link').map((link) => link.textContent)).toEqual(['8e44 · Spec, yesterday 15:10', '1a90 · Spec, yesterday 14:02']);
  });

  test('a file changed outside forge stands over the list as an alert that opens the ticket\'s folder through Gaia; its row says Damaged', async () => {
    const client = await renderArtifacts('file-damaged');
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('test-criteria.md no longer matches its record');
    await clickSettled(within(alert).getByRole('button', { name: 'Open the ticket\'s folder' }));
    expect(client.folderOpenings).toEqual([ARTIFACTS_TICKET_ID]);
    expect(within(alert).queryByRole('status')).toBeNull();
    expect(within(rowNamed('test-criteria.md')).getByText('Damaged')).toBeDefined();
    expect(within(rowNamed('test-criteria.md')).queryByRole('link')).toBeNull();
  });

  test('a held ticket shows its alert alone, with the forge\'s reason, and no list', async () => {
    await renderArtifacts('storage-unreachable');
    expect(screen.getByRole('alert').textContent).toContain(STORAGE_UNREACHABLE_REASON);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open the ticket\'s folder' })).toBeNull();
  });

  test('a folder Gaia could not open is named under the alert, so User can find it', async () => {
    await renderArtifacts('file-damaged', null, { folderOpening: 'not-opened' });
    const alert = screen.getByRole('alert');
    await clickSettled(within(alert).getByRole('button', { name: 'Open the ticket\'s folder' }));
    expect(within(alert).getByRole('status').textContent).toBe('Gaia could not open the folder. It is at /Users/example/storefront/.forge/tickets/142');
  });
});

describe('an opened file', () => {
  test('a markdown file is read at its current version and drawn read only in a sandboxed frame', async () => {
    const client = await renderArtifacts('building', { fileName: 'spec.md', version: null });
    expect(client.fileReads).toEqual(['spec.md']);
    expect(screen.getByText('The current version · Spec, yesterday 15:40')).toBeDefined();
    const frame = screen.getByTitle('spec.md');
    expect([frame.tagName, frame.getAttribute('sandbox')?.includes('allow-scripts')]).toEqual(['IFRAME', false]);
    expect(frame.getAttribute('srcdoc')).toContain('<h1>Spec</h1>');
  });

  test('an HTML file runs in the artifact frame, which gets it with a token once its own window says it is ready, hidden until it loads', async () => {
    await renderArtifacts('building', { fileName: 'illustration-retry-flow.html', version: null });
    const frame = screen.getByTitle('illustration-retry-flow.html') as HTMLIFrameElement;
    expect([frame.getAttribute('sandbox'), frame.getAttribute('csp')]).toEqual([ARTIFACT_FRAME_SANDBOX, ArtifactFramePolicyUtil.embeddedPolicyFor(window.location.origin)]);
    const received = await readyFrame(frame);
    expect(received).toEqual([{
      ...FRAME_HEAD, kind: 'show', html: HTML_ARTIFACT_TEXT, loadToken: expect.any(String)
    }]);
    expect([frame.style.visibility, frame.getAttribute('aria-busy')]).toEqual(['hidden', 'true']);
  });

  test('the frame is shown once the artifact\'s own load answers with its token, and not for a guessed one', async () => {
    await renderArtifacts('building', { fileName: 'illustration-retry-flow.html', version: null });
    const frame = screen.getByTitle('illustration-retry-flow.html') as HTMLIFrameElement;
    const [request] = await readyFrame(frame) as [{ readonly loadToken: string }];
    await answerFromFrame(frame, { ...FRAME_HEAD, kind: 'loaded', loadToken: 'guessed' });
    expect(frame.style.visibility).toBe('hidden');
    await loadFrame(frame);
    await answerFromFrame(frame, { ...FRAME_HEAD, kind: 'loaded', loadToken: request.loadToken });
    expect([frame.style.visibility, frame.getAttribute('aria-busy')]).toEqual(['', 'false']);
  });

  test('a frame that loads past the artifact\'s own load navigated away, so the page takes it down and says so', async () => {
    await renderArtifacts('building', { fileName: 'illustration-retry-flow.html', version: null });
    const frame = screen.getByTitle('illustration-retry-flow.html') as HTMLIFrameElement;
    const [request] = await readyFrame(frame) as [{ readonly loadToken: string }];
    await loadFrame(frame);
    await answerFromFrame(frame, { ...FRAME_HEAD, kind: 'loaded', loadToken: request.loadToken });
    expect(screen.getByTitle('illustration-retry-flow.html')).toBe(frame);
    await loadFrame(frame);
    expect([screen.queryByTitle('illustration-retry-flow.html'), screen.getByText(LEFT_FRAME_NOTE).getAttribute('role')]).toEqual([null, 'status']);
  });

  test('a second load no witness follows within the grace time is a navigation made while the artifact was written, and is taken down', async () => {
    const movingClock = movingClockOf();
    await renderArtifacts('building', { fileName: 'illustration-retry-flow.html', version: null }, { clock: movingClock.clock });
    const frame = screen.getByTitle('illustration-retry-flow.html') as HTMLIFrameElement;
    await readyFrame(frame);
    await loadFrame(frame);
    await act(async () => {
      await movingClock.moveBy(ARTIFACT_LOAD_WITNESS_GRACE_MILLISECONDS - 1);
    });
    expect(screen.getByTitle('illustration-retry-flow.html')).toBe(frame);
    await act(async () => {
      await movingClock.moveBy(1);
    });
    expect([screen.queryByTitle('illustration-retry-flow.html'), screen.getByText(LEFT_FRAME_NOTE).getAttribute('role')]).toEqual([null, 'status']);
  });

  test('an earlier version is read at that version; a file the list does not name says so', async () => {
    const client = await renderArtifacts('building', { fileName: 'spec.md', version: '1a90'.padEnd(64, '0') });
    expect(client.fileReads).toEqual(['spec.md@1a90']);
    expect(screen.getByText('An earlier version · Spec, yesterday 14:02')).toBeDefined();
    cleanup();
    await renderArtifacts('building', { fileName: 'absent.md', version: null });
    expect(screen.getByRole('status').textContent).toBe('This file is not among the ticket\'s artifacts at that version.');
  });
});
