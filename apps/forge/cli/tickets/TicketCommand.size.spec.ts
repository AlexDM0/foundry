/**
 * A ticket's T-shirt size as the command surface sees it. The cases that matter: `ticket add --size` stores it and `ticket size` changes it
 * with a log line, a value outside the capital list is refused on both with nothing written, `status --json` prints it, and a ticket
 * filed without one carries no key and is rewritten byte for byte by a write that does not touch it.
 */
import { readdirSync } from 'node:fs';
import { join }        from 'node:path';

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
import { runCommandLine }                               from '../Main.ts';
import { createCapturedCommandContext }                 from '../testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }       from '../testing/InitializedScratchRepository.ts';
import { storedLogEntriesOf }                           from '../testing/StoredLogEntries.ts';
import { storedTicketStateIn, storedTicketStateTextIn } from '../testing/StoredTicketState.ts';

const FROZEN_NOW = new Date('2026-09-18T20:11:03Z');

let repositoryDirectory = '';


const FIRST_TICKET_REFERENCE = '001';

function contextHere(): ReturnType<typeof createCapturedCommandContext> {
  return createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
}

async function runWithExitCode(commandLineArguments: readonly string[], expectedExitCode: number): Promise<ReturnType<typeof createCapturedCommandContext>> {
  const context  = contextHere();
  const exitCode = await runCommandLine(commandLineArguments, context);
  expect(exitCode, `\`agent-progress ${commandLineArguments.join(' ')}\`: ${context.errorText()}`).toBe(expectedExitCode);
  return context;
}

function ticketStateRecordsFolder(): string {
  return join(repositoryDirectory, PRODUCT_NAMES.DATA_FOLDER, 'ticket-states');
}

function storedTicketState(reference: string = FIRST_TICKET_REFERENCE): Record<string, unknown> {
  return storedTicketStateIn(repositoryDirectory, reference);
}

function storedTicketText(reference: string = FIRST_TICKET_REFERENCE): string {
  return storedTicketStateTextIn(repositoryDirectory, reference);
}

function storedTicketFileNames(): string[] {
  return readdirSync(ticketStateRecordsFolder());
}

const recordedGit = useRecordedGit();

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('ticket-size', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('a ticket size', () => {
  test('ticket add --size stores it, ticket size changes it with a log line, and status --json prints it', async () => {
    await runWithExitCode(['ticket', 'add', 'Example checkout', '--type', 'ticket', '--size', 'M'], 0);
    expect(storedTicketState('001')).toMatchObject({ size: 'M' });

    const changed = await runWithExitCode(['ticket', 'size', '1', 'L'], 0);
    expect(changed.outputText()).toContain('Ticket #001 size M → L');
    expect(storedTicketState('001')).toMatchObject({ size: 'L' });
    expect(storedLogEntriesOf(repositoryDirectory).map((entry) => entry.text)).toContain('Ticket #001 size M → L');

    const status = JSON.parse((await runWithExitCode(['status', '--json'], 0)).outputText()) as { tickets: Array<{ id: string; size?: string }> };
    expect(status.tickets.find((ticket) => ticket.id === '001')?.size).toBe('L');
  });

  test('a lowercase or unknown size is refused at exit 1 on both commands, with nothing written', async () => {
    await runWithExitCode(['ticket', 'add', 'Example checkout', '--type', 'ticket', '--size', 'm'], 1);
    expect(storedTicketFileNames()).toEqual([]);

    await runWithExitCode(['ticket', 'add', 'Example checkout', '--type', 'ticket'], 0);
    const before  = storedTicketText('001');
    const refused = await runWithExitCode(['ticket', 'size', '1', 'XXXL'], 1);
    expect(refused.errorText()).toContain('The sizes are XS, S, M, L, XL, XXL');
    await runWithExitCode(['ticket', 'size', '1', 'xl'], 1);
    expect(storedTicketText('001')).toBe(before);
  });

  test('a ticket filed without a size has no key, and a write through the CLI leaves its file byte-identical', async () => {
    await runWithExitCode(['ticket', 'add', 'Example checkout', '--type', 'ticket'], 0);
    const filed = storedTicketText('001');
    expect(filed).not.toContain('size:');

    await runWithExitCode(['ticket', 'hold', '1', '--reason', 'waiting on Example Agency'], 0);
    await runWithExitCode(['ticket', 'unhold', '1'], 0);
    expect(storedTicketText('001')).toBe(filed);
  });
});
