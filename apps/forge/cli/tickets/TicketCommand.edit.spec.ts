/**
 * `ticket edit` keeps a ticket body byte for byte: line endings, `---` lines, appends and the frontmatter's own bytes. A rename touches only the
 * title line, row and generated heading. From `committed` onward an edit exits 1 and nothing overrides it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join }                        from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
}                                                  from 'bun:test';
import { PRODUCT_NAMES }                                                         from '../../src/shared/constants/ProductNames.ts';
import { useRecordedGit }                                                        from '../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                                                from '../../src/testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                                             from '../../src/testing/ToolGuard.ts';
import { createCapturedCommandContext }                                          from '../testing/CapturedCommandContext.ts';
import { runCommandLineWithHephaestusMoves }                                     from '../testing/HephaestusTicketMoves.ts';
import { createInitializedRecordedGitRepository }                                from '../testing/InitializedScratchRepository.ts';
import { fileReadyTicket, READY_TICKET_BODY_ARGUMENTS }                          from '../testing/ReadyTicketFiling.ts';
import { storedLogTextOf }                                                       from '../testing/StoredLogText.ts';
import { storedTicketStateIn, storedTicketStatePathIn, storedTicketStateTextIn } from '../testing/StoredTicketState.ts';

const FROZEN_NOW = new Date('2026-09-24T09:25:00Z');


let repositoryDirectory = '';


const FIRST_TICKET_REFERENCE = '001';

function contextHere(standardInputText?: string): ReturnType<typeof createCapturedCommandContext> {
  return createCapturedCommandContext({
    currentDirectory: repositoryDirectory,
    now:              () => FROZEN_NOW,
    ...(standardInputText === undefined ? {} : { standardInputText }),
  });
}

type CapturedContext = ReturnType<typeof createCapturedCommandContext>;

async function runExpectingExit(expectedExitCode: number, commandLineArguments: readonly string[], standardInputText?: string): Promise<CapturedContext> {
  const context  = contextHere(standardInputText);
  const exitCode = await runCommandLineWithHephaestusMoves(commandLineArguments, context);
  expect(exitCode, `\`agent-progress ${commandLineArguments.join(' ')}\`: ${context.errorText()}`).toBe(expectedExitCode);
  return context;
}

async function run(commandLineArguments: readonly string[], standardInputText?: string): Promise<ReturnType<typeof createCapturedCommandContext>> {
  return runExpectingExit(0, commandLineArguments, standardInputText);
}

function ticketFilePath(reference: string = FIRST_TICKET_REFERENCE): string {
  return storedTicketStatePathIn(repositoryDirectory, reference);
}

function storedTicketText(reference: string = FIRST_TICKET_REFERENCE): string {
  return storedTicketStateTextIn(repositoryDirectory, reference);
}

/** Sets the filed ticket's request as given, in whatever line ending it holds, and stamps its update as a hand edit would. */
function handWriteRequest(request: string): void {
  const state = storedTicketStateIn(repositoryDirectory, FIRST_TICKET_REFERENCE);
  writeFileSync(ticketFilePath(), `${JSON.stringify({ ...state, request, updated: '2026-09-20T10:00:00+02:00' }, null, 2)}\n`);
}

function storedTicketRequest(): string {
  return String(storedTicketStateIn(repositoryDirectory, FIRST_TICKET_REFERENCE)['request']);
}

interface ShownTicket {
  status:       string;
  title:        string;
  body:         string;
  contentHash?: string;
}

async function shownTicket(reference = '1'): Promise<ShownTicket> {
  return JSON.parse((await run(['ticket', 'show', reference, '--json'])).outputText()) as ShownTicket;
}

const COMMITTED_CONTENT_SENTENCE = 'Ticket #001 is committed, and its title and body were not edited: a committed ticket\'s content is fixed, since an '
  + 'agent may pick it up at any moment. Nothing was written.';

const recordedGit = useRecordedGit();

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('ticket-edit', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
  await run(['ticket', 'add', '--type', 'ticket', 'Example checkout page']);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('editing a ticket body', () => {
  test('an append to a CRLF request keeps CRLF throughout, the appended LF text included', async () => {
    handWriteRequest('## Report\r\n\r\nFirst reproduction.\r\n');

    const output = (await run(['ticket', 'edit', '1', '--append', '--body-file', '-'], '\n## Second reproduction\nOn Firefox too.\n')).outputText();

    expect(output).toContain('Ticket #001 body appended to');
    expect(storedTicketRequest()).toBe('## Report\r\n\r\nFirst reproduction.\r\n\r\n## Second reproduction\r\nOn Firefox too.\r\n');
  });

  test('a body holding a `---` line round-trips through a replacement and an append', async () => {
    const bodyWithRules = '## Report\n\n---\n\nBelow a rule.\n---\n';
    handWriteRequest('Old prose.\n');

    await run(['ticket', 'edit', '1', '--body', bodyWithRules]);
    expect(storedTicketRequest()).toBe(`${bodyWithRules}`);
    // A value that starts like an option is passed in the `=` form.
    await run(['ticket', 'edit', '1', '--append', '--body=---\nAfter another rule.\n']);

    const shown = JSON.parse((await run(['ticket', 'show', '1', '--json'])).outputText()) as { body: string };
    expect(shown.body).toBe(`${bodyWithRules}---\nAfter another rule.\n`);
    expect(storedTicketRequest()).toBe(`${bodyWithRules}---\nAfter another rule.\n`);
  });

  test('an append to a body without a final newline adds exactly one before its text', async () => {
    handWriteRequest('## Report\n\nNo final newline');

    await run(['ticket', 'edit', '1', '--append', '--body', 'Appended.']);

    expect(storedTicketRequest()).toBe('## Report\n\nNo final newline\nAppended.');
  });

  test('an append to a body ending in a newline adds none of its own', async () => {
    handWriteRequest('## Report\n\nA final newline.\n');

    await run(['ticket', 'edit', '1', '--append', '--body', 'Appended.\n']);

    expect(storedTicketRequest()).toBe('## Report\n\nA final newline.\nAppended.\n');
  });

  test('an empty append exits 0 and leaves the ticket file byte-identical, even a body without a final newline', async () => {
    handWriteRequest('No final newline');
    const before = storedTicketText();

    const output = (await run(['ticket', 'edit', '1', '--append', '--body-file', '-'], '')).outputText();

    expect(output).toContain('Ticket #001 body unchanged');
    expect(storedTicketText()).toBe(before);
  });

  test('--body-file - in a terminal is refused at exit 1, writing nothing, rather than read as an empty body', async () => {
    const before   = storedTicketText();
    const terminal = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW, standardInputIsTerminal: true });

    expect(await runCommandLineWithHephaestusMoves(['ticket', 'edit', '1', '--append', '--body-file', '-'], terminal)).toBe(1);

    expect(terminal.errorText()).toContain('--body-file - reads standard input, and standard input is a terminal');
    expect(storedTicketText()).toBe(before);
  });

  test('an edit stamps nothing and logs nothing', async () => {
    const logBefore = storedLogTextOf(repositoryDirectory);
    const before    = JSON.parse((await run(['ticket', 'show', '1', '--json'])).outputText()) as { updated: string };

    await run(['ticket', 'edit', '1', '--body', 'Replaced prose.\n']);

    const after = JSON.parse((await run(['ticket', 'show', '1', '--json'])).outputText()) as { updated: string; body: string };
    expect(after.updated).toBe(before.updated);
    expect(after.body).toBe('Replaced prose.\n');
    expect(storedLogTextOf(repositoryDirectory)).toBe(logBefore);
  });

  test('an empty replacement, no text at all, both text options and a missing ticket are refused, writing nothing', async () => {
    const before = storedTicketText();

    expect((await runExpectingExit(1, ['ticket', 'edit', '1', '--body', '  \n'])).errorText()).toContain('An empty body would erase');
    expect((await runExpectingExit(1, ['ticket', 'edit', '1', '--append'])).errorText()).toContain('needs --title, --body or --body-file');
    expect((await runExpectingExit(1, ['ticket', 'edit', '1', '--body', 'x', '--body-file', '-'])).errorText()).toContain('not both');
    expect((await runExpectingExit(1, ['ticket', 'edit', '9', '--body', 'x'])).errorText()).toContain('There is no readable ticket 9');

    expect(storedTicketText()).toBe(before);
  });
});

describeWhenGitIsRecorded('a committed ticket\'s content', () => {
  test('a ticket keeps no content hash of its own, drafted or readied', async () => {
    expect(storedTicketText()).not.toContain('"contentHash"');
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Example cart']);

    const readied = await shownTicket('2');
    expect(readied.status).toBe('committed');
    expect(readied.contentHash).toBeUndefined();
  });

  test('an edit of a committed ticket exits 1 with the sentence, the file byte-identical and nothing logged', async () => {
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Example cart']);
    const committedFile = join(repositoryDirectory, PRODUCT_NAMES.DATA_FOLDER, 'ticket-states', '002.json');
    const before        = readFileSync(committedFile, 'utf8');
    const logBefore     = storedLogTextOf(repositoryDirectory);

    for (const editArguments of [['--body', 'Replaced.\n'], ['--append', '--body', 'Appended.\n'], ['--title', 'Example payment page']]) {
      const refused = await runExpectingExit(1, ['ticket', 'edit', '2', ...editArguments]);
      expect(refused.errorText()).toContain(COMMITTED_CONTENT_SENTENCE.replace('#001', '#002'));
    }

    expect(readFileSync(committedFile, 'utf8')).toBe(before);
    expect(storedLogTextOf(repositoryDirectory)).toBe(logBefore);
  });

  test('an edit of a claimed ticket names its status and changes nothing', async () => {
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Example cart']);
    await run(['ticket', 'claim', '2']);

    const refused = await runExpectingExit(1, ['ticket', 'edit', '2', '--append', '--body', 'Appended.\n']);

    expect(refused.errorText()).toContain('Ticket #002 is in-progress, and its title and body were not edited: a committed ticket\'s content is fixed. '
      + 'Nothing was written.');
  });

  test('ticket edit --force is refused as an unknown option, writing nothing', async () => {
    const before = storedTicketText();

    const refused = await runExpectingExit(1, ['ticket', 'edit', '001', '--force', '--body', 'Replaced.\n']);

    expect(refused.errorText()).toContain('--force');
    expect(storedTicketText()).toBe(before);
  });

  test('a ready and an edit racing for the lock never both act on a stale read: the request is as readied', async () => {
    const rounds = 4;
    for (let i = 0; i < rounds; i++) {
      const reference = String(i + 2);
      await run(['ticket', 'add', '--type', 'ticket', `Example race ${reference}`, ...READY_TICKET_BODY_ARGUMENTS]);
      const appendedText = `Edited in round ${reference}.\n`;

      const [readyExit, editExit] = await Promise.all([
        runCommandLineWithHephaestusMoves(['ticket', 'ready', reference], contextHere()),
        runCommandLineWithHephaestusMoves(['ticket', 'edit', reference, '--append', '--body', appendedText], contextHere()),
      ]);

      expect(readyExit).toBe(0);
      const shown = await shownTicket(reference);
      // The edit either held the lock first, so the ready kept the edited content, or found the ticket committed and was refused.
      expect(shown.body.endsWith(appendedText)).toBe(editExit === 0);
      if (editExit !== 0) expect(editExit).toBe(1);
      expect(shown.status).toBe('committed');
    }
  });
});

describeWhenGitIsRecorded('renaming a ticket', () => {
  function storedRowNames(): string[] {
    const progress = JSON.parse(readFileSync(join(repositoryDirectory, PRODUCT_NAMES.DATA_FOLDER, 'progress.json'), 'utf8')) as { tasks: Array<{ name: string }> };
    return progress.tasks.map((task) => task.name);
  }

  test('a new title rewrites only the title line and the generated heading, keeps the file path, stamps nothing and logs once', async () => {
    const filePathBefore = ticketFilePath();
    const textBefore     = storedTicketText();
    const logBefore      = storedLogTextOf(repositoryDirectory);

    const output = (await run(['ticket', 'edit', '1', '--title', 'Example payment page'])).outputText();

    expect(output).toContain('Ticket #001 renamed: Example checkout page → Example payment page');
    expect(ticketFilePath()).toBe(filePathBefore);
    expect(storedTicketText()).toBe(textBefore
      .replace('"title": "Example checkout page"', '"title": "Example payment page"')
      .replace('# 001 — Example checkout page', '# 001 — Example payment page'));
    expect(storedRowNames()).toEqual([]);
    const addedLogLines = storedLogTextOf(repositoryDirectory).slice(logBefore.length).trim().split('\n');
    expect(addedLogLines).toHaveLength(1);
    expect(JSON.parse(addedLogLines[0] ?? '')).toMatchObject({ kind: 'ticket-retitled', ticketId: '001', fields: { from: 'Example checkout page', to: 'Example payment page' } });
  });

  test('a CRLF request keeps a hand-changed heading through a new title', async () => {
    const body = '# 001 — Example checkout page, as I call it\r\n\r\n## Report\r\n';
    handWriteRequest(body);

    await run(['ticket', 'edit', '1', '--title', 'Example payment page']);

    expect(storedTicketRequest()).toBe(body);
    expect(storedTicketStateIn(repositoryDirectory, FIRST_TICKET_REFERENCE)['title']).toBe('Example payment page');
  });

  test('the generated heading follows the title and no other body byte changes', async () => {
    const body = '# 001 — Example checkout page\n\nSee # 001 — Example checkout page.\n';
    handWriteRequest(body);

    await run(['ticket', 'edit', '1', '--title', 'Example payment page']);

    const shown = JSON.parse((await run(['ticket', 'show', '1', '--json'])).outputText()) as { title: string; body: string; updated: string };
    expect(shown.title).toBe('Example payment page');
    expect(shown.body).toBe('# 001 — Example payment page\n\nSee # 001 — Example checkout page.\n');
    expect(shown.updated).toBe('2026-09-20T10:00:00+02:00');
  });

  test('a title and an append apply in one write and one log line', async () => {
    handWriteRequest('## Report\n');
    const logBefore = storedLogTextOf(repositoryDirectory);

    const edited = await run(['ticket', 'edit', '1', '--title', 'Example payment page', '--append', '--body', 'Appended.\n', '--json']);
    const shown  = JSON.parse(edited.outputText()) as { title: string; body: string };

    expect(shown.title).toBe('Example payment page');
    expect(shown.body).toBe('## Report\nAppended.\n');
    expect(storedLogTextOf(repositoryDirectory).slice(logBefore.length).trim().split('\n')).toHaveLength(1);
  });

  test('an empty title is refused at exit 1 and the same title exits 0, each writing nothing', async () => {
    const before    = storedTicketText();
    const logBefore = storedLogTextOf(repositoryDirectory);

    expect((await runExpectingExit(1, ['ticket', 'edit', '1', '--title', '  '])).errorText()).toContain('empty --title');
    expect((await runExpectingExit(1, ['ticket', 'edit', '1'])).errorText()).toContain('needs --title, --body or --body-file');
    expect((await run(['ticket', 'edit', '1', '--title', 'Example checkout page'])).outputText()).toContain('Ticket #001 unchanged: nothing to write');

    expect(storedTicketText()).toBe(before);
    expect(storedLogTextOf(repositoryDirectory)).toBe(logBefore);
  });
});
