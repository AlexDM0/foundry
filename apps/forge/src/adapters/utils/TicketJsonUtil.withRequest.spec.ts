/**
 * What the ticket subcommands print for a ticket under `--json`: the ticket document with the request appended last, so a script reading keys
 * in order meets the frontmatter first.
 */
import { describe, expect, test } from 'bun:test';

import { ticketFixture }  from '../../testing/BoardFixtures.ts';
import { TicketJsonUtil } from './TicketJsonUtil.ts';

const { ticketAsJson } = TicketJsonUtil;

describe('TicketJsonUtil.ticketAsJson', () => {
  test('is the ticket document with the request appended as the last key', () => {
    const ticket   = { ...ticketFixture({ id: '003', priority: 'high' }), request: '## Example\n\nThe body.\n' };
    const document = ticketAsJson(ticket);

    expect(document).toEqual({ ...TicketJsonUtil.ticketDocumentOf(ticket), request: '## Example\n\nThe body.\n' });
    expect(Object.keys(document).at(-1)).toBe('request');
    expect(Object.keys(document).at(-2)).toBe('epics');
  });
});
