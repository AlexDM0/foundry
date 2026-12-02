/**
 * A ticket's line from the command line: `ticket add --new-track` keeps a proposal on the draft and makes no epic until the ticket is
 * readied, `--track` and `ticket track --on` put the track epic first in `epics`, `--main-line` takes it out, and a started ticket, a usage
 * with no choice or two, and a proposal's flag without its track are refused at exit 1, leaving the ticket file and the log as they were.
 */

import {
  afterEach,
  beforeEach,
  expect,
  test
}                                             from 'bun:test';
import { PRODUCT_NAMES }                                from '../../src/shared/constants/ProductNames.ts';
import { useRecordedGit }                               from '../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                       from '../../src/testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                    from '../../src/testing/ToolGuard.ts';
import { createCapturedCommandContext }                 from '../testing/CapturedCommandContext.ts';
import { runCommandLineWithHephaestusMoves }            from '../testing/HephaestusTicketMoves.ts';
import { createInitializedRecordedGitRepository }       from '../testing/InitializedScratchRepository.ts';
import { storedLogEntriesOf }                           from '../testing/StoredLogEntries.ts';
import { storedTicketStateIn, storedTicketStateTextIn } from '../testing/StoredTicketState.ts';

const FROZEN_NOW = new Date('2026-11-18T09:15:00Z');
const TRACK = 'checkout-redesign';

const READY_BODY = '## Acceptance\n\nA1. The basket keeps its items.\n\n## Brief\n\nWork belongs in: the basket page.\n';

let repositoryDirectory = '';

async function runWithExitCode(commandLineArguments: readonly string[], expectedExitCode: number): Promise<ReturnType<typeof createCapturedCommandContext>> {
  const context  = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
  const exitCode = await runCommandLineWithHephaestusMoves(commandLineArguments, context);
  expect(exitCode, `\`${PRODUCT_NAMES.PROGRAM} ${commandLineArguments.join(' ')}\`: ${context.errorText()}`).toBe(expectedExitCode);
  return context;
}

async function run(commandLineArguments: readonly string[]): Promise<ReturnType<typeof createCapturedCommandContext>> {
  return await runWithExitCode(commandLineArguments, 0);
}


const FIRST_TICKET_REFERENCE = '001';

function storedTicketState(reference: string = FIRST_TICKET_REFERENCE): Record<string, unknown> {
  return storedTicketStateIn(repositoryDirectory, reference);
}

function storedTicketText(reference: string = FIRST_TICKET_REFERENCE): string {
  return storedTicketStateTextIn(repositoryDirectory, reference);
}

/** The ticket file and the log stay as they were: the refusal wrote nothing. */
async function expectRefusedWritingNothing(commandLineArguments: readonly string[], ticketId: string, wording: string): Promise<void> {
  const ticketBefore = storedTicketText(ticketId);
  const logBefore    = storedLogEntriesOf(repositoryDirectory);
  const refusal = await runWithExitCode(commandLineArguments, 1);
  expect(refusal.errorText()).toContain(wording);
  expect(storedTicketText(ticketId)).toBe(ticketBefore);
  expect(storedLogEntriesOf(repositoryDirectory)).toEqual(logBefore);
}

const recordedGit = useRecordedGit();

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('ticket-track', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

/** A track `checkout-redesign` made by readying the ticket that proposed it; that ticket is #001. */
async function boardWithATrack(): Promise<void> {
  await run(['ticket', 'add', 'Example basket', '--type', 'ticket', '--new-track', TRACK, '--track-title', 'Example checkout redesign', '--body', READY_BODY]);
  await run(['ticket', 'ready', '1']);
}

describeWhenGitIsRecorded('a ticket\'s line', () => {
  test('a proposal stays on the draft with no epic made, and the ready makes the track and puts the ticket on it', async () => {
    await run([
      'ticket',
      'add',
      'Example basket',
      '--type',
      'ticket',
      '--new-track',
      TRACK,
      '--track-title',
      'Example checkout redesign',
      '--track-reason',
      'The basket and the payment reach main together',
      '--body',
      READY_BODY,
    ]);
    expect(storedTicketState('001')).toMatchObject({ trackProposal: { epicKey: TRACK } });
    expect(JSON.parse((await run(['track', 'list', '--json'])).outputText())).toEqual({ tracks: [] });

    await run(['ticket', 'ready', '1']);

    expect(storedTicketState('001')['trackProposal']).toBeUndefined();
    expect(storedTicketState('001')).toMatchObject({ epics: [TRACK] });
    const listed = JSON.parse((await run(['track', 'list', '--json'])).outputText()) as { tracks: Array<Record<string, unknown>> };
    expect(listed.tracks).toMatchObject([{
      key: TRACK, kind: 'normal', branch: `track-${TRACK}`, ticketIds: ['001']
    }]);
    expect((await run(['ticket', 'show', '1'])).outputText()).toContain(`  track:    ${TRACK}`);
  });

  test('--track files a ticket on an existing track, the track epic first', async () => {
    await boardWithATrack();
    await run(['epic', 'add', 'example-labels', 'Example labels']);
    await run(['ticket', 'add', 'Example payment', '--type', 'ticket', '--epic', 'example-labels', '--track', TRACK]);
    expect(storedTicketState('002')).toMatchObject({ epics: [TRACK, 'example-labels'] });
  });

  test('ticket track moves drafts to the main line, onto a track and onto a proposed track, all named tickets at once', async () => {
    await boardWithATrack();
    await run(['ticket', 'add', 'Example payment', '--type', 'ticket']);
    await run(['ticket', 'add', 'Example receipt', '--type', 'ticket']);

    await run(['ticket', 'track', '2', '#3', '--on', TRACK]);
    expect(storedTicketState('002')).toMatchObject({ epics: [TRACK] });
    expect(storedTicketState('003')).toMatchObject({ epics: [TRACK] });

    await run(['ticket', 'track', '3', '--main-line']);
    expect(storedTicketState('003')['epics']).toBeUndefined();

    const proposed = JSON.parse((await run(['ticket', 'track', '3', '--new', 'example-receipts', '--title', 'Example receipts', '--kind', 'proto', '--json'])).outputText());
    expect(proposed).toMatchObject({ id: '003' });
    expect(storedTicketState('003')).toMatchObject({ trackProposal: { epicKey: 'example-receipts', title: 'Example receipts', kind: 'proto' } });
  });

  test('a ticket an agent picked up keeps its line: ticket track is refused at exit 1, writing nothing', async () => {
    await boardWithATrack();
    await run(['ticket', 'status', '1', 'in-progress']);
    await expectRefusedWritingNothing(['ticket', 'track', '1', '--main-line'], '001', 'Ticket #001 is in-progress');
  });

  test.each([
    ['no choice', ['ticket', 'track', '1'], 'needs one of --main-line, --on <key> and --new <key>.'],
    ['two choices', ['ticket', 'track', '1', '--main-line', '--on', TRACK], 'needs one of --main-line, --on <key> and --new <key>.'],
    ['a title without --new', ['ticket', 'track', '1', '--on', TRACK, '--title', 'Example'], 'takes --title only with --new.'],
    ['--new without a title', ['ticket', 'track', '1', '--new', 'example-receipts'], '--new needs --title.'],
    ['no ticket', ['ticket', 'track', '--main-line'], 'needs a ticket id.'],
  ] as const)('ticket track with %s is refused by its usage at exit 1', async (_case, commandLineArguments, wording) => {
    await run(['ticket', 'add', 'Example basket', '--type', 'ticket']);
    await expectRefusedWritingNothing(commandLineArguments, '001', `${PRODUCT_NAMES.PROGRAM} ticket track ${wording}`);
  });

  test.each([
    ['--track beside --new-track', ['--track', TRACK, '--new-track', 'example-receipts', '--track-title', 'Example'], 'takes --track or --new-track, not both.'],
    ['a track title without --new-track', ['--track-title', 'Example'], 'takes --track-title only with --new-track.'],
    ['--new-track without a title', ['--new-track', 'example-receipts'], '--new-track needs --track-title.'],
    ['a kind that is no track kind', ['--new-track', 'example-receipts', '--track-title', 'Example', '--track-kind', 'fast'], '"fast" is not a track kind.'],
  ] as const)('ticket add with %s is refused at exit 1 and files nothing', async (_case, trackArguments, wording) => {
    const refusal = await runWithExitCode(['ticket', 'add', 'Example basket', '--type', 'ticket', ...trackArguments], 1);
    expect(refusal.errorText()).toContain(wording);
    expect(JSON.parse((await run(['ticket', 'list', '--json'])).outputText())).toEqual([]);
  });
});
