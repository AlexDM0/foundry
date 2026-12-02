/**
 * The release trusts this reading to tell a review that accounted for every Acceptance item from one that skipped one, so the item and
 * section rules are pinned against the claims of the newest review record, and no body, however malformed, throws.
 */
import { describe, expect, test } from 'bun:test';

import type { ReviewClaim } from '../../../domain/tracker-model/@types/ReviewRecord.ts';

import { TicketAcceptanceUtil } from './TicketAcceptanceUtil.ts';

const { acceptanceItemsOf, acceptanceVerdictOf } = TicketAcceptanceUtil;
const { sectionsOf } = TicketAcceptanceUtil;

const ACCEPTANCE = [
  '## Acceptance',
  '',
  'A1. The export names Alex Example',
  '    on every page.',
  'A2. The header says Example Agency.',
  'A3. The footer carries the page count.',
  '',
].join('\n');

function bodyWith(...sections: string[]): string {
  return ['# 7 — Example export', '', '## Report', '', 'Reported by Alex Example.', '', ...sections].join('\n');
}

describe('acceptanceItemsOf', () => {
  test('reads each item at the start of a line, with continuation lines, in written order', () => {
    expect(acceptanceItemsOf(bodyWith(ACCEPTANCE))).toEqual([
      { label: 'A1', text: 'The export names Alex Example on every page.' },
      { label: 'A2', text: 'The header says Example Agency.' },
      { label: 'A3', text: 'The footer carries the page count.' },
    ]);
  });

  test('a Waived: line is an item like any other: a waiver is read from the ticket\'s record', () => {
    const body = bodyWith('## Acceptance', '', 'A1. Holds.', 'A2. Waived: the export moved', '    to Example Agency.', '');
    expect(acceptanceItemsOf(body)).toEqual([
      { label: 'A1', text: 'Holds.' },
      { label: 'A2', text: 'Waived: the export moved to Example Agency.' },
    ]);
  });

  test('an indented, mid-sentence or lettered line is no item, and an item numbered twice counts once', () => {
    const body = bodyWith('## Acceptance', '', '  A1. Indented.', 'See A2. in passing.', 'B1. Another letter.', 'A4. First.', 'A04. Again.', '');
    expect(acceptanceItemsOf(body)).toEqual([{ label: 'A4', text: 'First.' }]);
  });

  test('items outside the Acceptance section, or under a fenced heading, are not read', () => {
    const body = bodyWith('## Wanted', '', 'A1. Not an acceptance item.', '', '```', '## Acceptance', 'A2. Fenced.', '```', '');
    expect(acceptanceItemsOf(body)).toEqual([]);
  });

  test('a deeper heading stays inside the section', () => {
    expect(acceptanceItemsOf(bodyWith('## Acceptance', '### Checks', 'A1. Holds.', '')).map(({ label }) => label)).toEqual(['A1']);
  });

  test('a CRLF body reads the same items and text as its LF form, and an item with no text has empty text', () => {
    expect(acceptanceItemsOf(bodyWith(ACCEPTANCE).replaceAll('\n', '\r\n'))).toEqual(acceptanceItemsOf(bodyWith(ACCEPTANCE)));
    expect(acceptanceItemsOf('## Acceptance\nA1.\n')).toEqual([{ label: 'A1', text: '' }]);
  });
});

describe('sectionsOf', () => {
  test('gives every `##` section in written order with its source lines, blank lines around them dropped and lines inside kept', () => {
    const body = bodyWith('## Wanted', '', 'The export names **Alex Example**.', '', '- on every page', '', '## Brief', 'Work belongs in: `src/example/Export.ts`.', '');
    expect(sectionsOf(body)).toEqual([
      { heading: 'Report',  markdown: 'Reported by Alex Example.' },
      { heading: 'Wanted',  markdown: 'The export names **Alex Example**.\n\n- on every page' },
      { heading: 'Brief',   markdown: 'Work belongs in: `src/example/Export.ts`.' },
    ]);
  });

  test('a heading inside a code fence is a line of the section around it, and a deeper heading stays inside its section', () => {
    const body = bodyWith('## Brief', '```', '## Acceptance', 'A1. Fenced.', '```', '### Checks', 'Example.', '');
    expect(sectionsOf(body).map(({ heading }) => heading)).toEqual(['Report', 'Brief']);
    expect(sectionsOf(body)[1]?.markdown).toBe('```\n## Acceptance\nA1. Fenced.\n```\n### Checks\nExample.');
  });

  test('a `#` title ends the section before it and starts none, and lines before the first heading belong to no section', () => {
    expect(sectionsOf('Preamble.\n## Report\nExample.\n# 8 — Example title\nUnder the title.\n')).toEqual([
      { heading: 'Report', markdown: 'Example.' },
    ]);
  });

  test('a repeated heading is kept each time, an empty section has empty markdown, and trailing heading spaces are dropped', () => {
    expect(sectionsOf('## Review 1  \nA1 holds\n## Review 2\n\n')).toEqual([
      { heading: 'Review 1', markdown: 'A1 holds' },
      { heading: 'Review 2', markdown: '' },
    ]);
  });

  test('a CRLF body splits the same as its LF form, with no carriage return left in a heading or a line', () => {
    const body = bodyWith(ACCEPTANCE, '## Brief', 'Example.', '');
    expect(sectionsOf(body.replaceAll('\n', '\r\n'))).toEqual(sectionsOf(body));
  });

  test('a body with no `##` heading has no section', () => {
    expect(sectionsOf('')).toEqual([]);
    expect(sectionsOf('Just text.\n### Deeper\n')).toEqual([]);
  });
});

describe('acceptanceVerdictOf', () => {
  const claimsOf = (...results: Array<[item: string, result: ReviewClaim['result']]>): ReviewClaim[] => results.map(([item, result]) => ({ item, result }));

  test('an Acceptance with no numbered item is unnumbered, as is a text with none at all', () => {
    expect(acceptanceVerdictOf(bodyWith('## Acceptance', '', 'The export works.', ''), [])).toEqual({ verdict: 'unnumbered' });
    expect(acceptanceVerdictOf('', [])).toEqual({ verdict: 'unnumbered' });
  });

  test('every item holding in the newest review record is accounted for', () => {
    expect(acceptanceVerdictOf(ACCEPTANCE, claimsOf(['A1', 'holds'], ['A2', 'holds'], ['A3', 'holds']))).toEqual({ verdict: 'accounted-for' });
  });

  test('an item without a claim, or with a does-not-hold claim beside a holds one, is unaccounted', () => {
    const claims = claimsOf(['A1', 'holds'], ['A2', 'holds'], ['A2', 'does-not-hold']);
    expect(acceptanceVerdictOf(ACCEPTANCE, claims)).toEqual({ verdict: 'unaccounted', labels: ['A2', 'A3'] });
  });

  test('a ticket with no review record leaves every item unaccounted, and a waiver still proposed does not account for one', () => {
    expect(acceptanceVerdictOf(ACCEPTANCE, [])).toEqual({ verdict: 'unaccounted', labels: ['A1', 'A2', 'A3'] });
    const proposed = claimsOf(['A1', 'holds'], ['A2', 'holds'], ['A3', 'waiver-proposed']);
    expect(acceptanceVerdictOf(ACCEPTANCE, proposed)).toEqual({ verdict: 'unaccounted', labels: ['A3'] });
  });

  test('a review section written in the body accounts for nothing: only the record does', () => {
    const body = bodyWith(ACCEPTANCE, '## Review', 'A1 holds', 'A2 holds', 'A3 holds', '');
    expect(acceptanceVerdictOf(body, [])).toEqual({ verdict: 'unaccounted', labels: ['A1', 'A2', 'A3'] });
  });

  test('a waiver only the review claims is named', () => {
    expect(acceptanceVerdictOf(ACCEPTANCE, claimsOf(['A1', 'holds'], ['A2', 'holds'], ['A3', 'waived']))).toEqual({ verdict: 'waived-in-review-only', labels: ['A3'] });
  });

  test('a gap outranks a waiver', () => {
    expect(acceptanceVerdictOf(ACCEPTANCE, claimsOf(['A1', 'holds'], ['A3', 'waived']))).toEqual({ verdict: 'unaccounted', labels: ['A2'] });
  });

  test('an item the ticket\'s record holds a granted waiver of is accounted for whatever the review claims', () => {
    const acceptance = bodyWith('## Acceptance', '', 'A1. Holds.', 'A2. Holds.', 'A3. The footer shows.', '');
    const claims = claimsOf(['A1', 'holds'], ['A2', 'holds'], ['A3', 'does-not-hold']);
    expect(acceptanceVerdictOf(acceptance, claims)).toEqual({ verdict: 'unaccounted', labels: ['A3'] });
    expect(acceptanceVerdictOf(acceptance, claims, new Set([3]))).toEqual({ verdict: 'accounted-for' });
  });

  /** As CommonMark reads it: only a fence of the opening character, at least as long and with nothing after it, closes one. */
  test('a fence of the other character, a shorter one or one with an info string inside a fence closes nothing', () => {
    const mixedFences = ['## Acceptance', 'A1. works', '## Brief', '~~~markdown', '```ts', 'code', '~~~', ''].join('\n');
    expect(acceptanceVerdictOf(mixedFences, claimsOf(['A1', 'holds']))).toEqual({ verdict: 'accounted-for' });
    const nestedFences = ['## Brief', '````markdown', '```', '## Acceptance', 'A9. Quoted.', '```ts', '````', '## Review', 'A1 holds', ''].join('\n');
    expect(sectionsOf(nestedFences).map(({ heading }) => heading)).toEqual(['Brief', 'Review']);
  });

  test('a malformed text is a verdict, never a throw', () => {
    for (const body of ['## Acceptance', '## Acceptance\nA1.', '```\n## Acceptance\nA1. Holds.', '\r\n## Acceptance\r\nA1. Holds.\r\n']) {
      expect(() => acceptanceVerdictOf(body, claimsOf(['A1', 'holds']))).not.toThrow();
    }
    expect(acceptanceVerdictOf('## Acceptance\r\nA1. Holds.\r\n', claimsOf(['A1', 'holds']))).toEqual({ verdict: 'accounted-for' });
  });
});

// `ticket ready` refuses on these, so the Acceptance is read exactly as the release reads it and a Brief must hold a non-blank line.
describe('readinessGapsOf', () => {
  const BRIEF = '## Brief\nWork belongs in: `src/example/ExampleCheckout.ts`.\n';

  test('a numbered Acceptance and a Brief with text leave no gap, CRLF lines too', () => {
    expect(TicketAcceptanceUtil.readinessGapsOf(`${ACCEPTANCE}\n${BRIEF}`)).toEqual([]);
    expect(TicketAcceptanceUtil.readinessGapsOf('## Acceptance\r\nA1. Holds.\r\n## Brief\r\nExample.\r\n')).toEqual([]);
  });

  test('an Acceptance with no `A<n>.` item, or none at all, is acceptance-unnumbered', () => {
    for (const acceptance of ['', '## Acceptance\n- The export names Alex Example.\n', '## Acceptance\n1. The export works.\n']) {
      expect(TicketAcceptanceUtil.readinessGapsOf(`${acceptance}${BRIEF}`), acceptance).toEqual(['acceptance-unnumbered']);
    }
  });

  test('no Brief, an empty one, a blank one and one only inside a code fence are brief-missing', () => {
    for (const brief of ['', '## Brief\n', '## Brief\n   \n\t\n## Handoff\nDone.\n', '```\n## Brief\nExample.\n```\n']) {
      expect(TicketAcceptanceUtil.readinessGapsOf(`${ACCEPTANCE}\n${brief}`), brief).toEqual(['brief-missing']);
    }
  });

  test('a body with neither names both gaps, Acceptance first', () => {
    expect(TicketAcceptanceUtil.readinessGapsOf('## Report\nExample.\n')).toEqual(['acceptance-unnumbered', 'brief-missing']);
  });
});

describe('withAcceptanceItemsSeparated', () => {
  const ticketBodyWithJoinedItems = [
    '## Report',
    'Alex Example saw a blob.',
    '',
    '## Acceptance',
    'A1. **First.** The first claim',
    '    continues on an indented line.',
    'A2. The second claim',
    '    - with an indented sub-point.',
    'A3. The third claim.',
    '',
    '## Brief',
    'Nothing more.',
    '',
  ].join('\n');

  test('puts a blank line before each Acceptance item that follows text, its continuation lines staying with it', () => {
    expect(TicketAcceptanceUtil.withAcceptanceItemsSeparated(ticketBodyWithJoinedItems)).toBe([
      '## Report',
      'Alex Example saw a blob.',
      '',
      '## Acceptance',
      '',
      'A1. **First.** The first claim',
      '    continues on an indented line.',
      '',
      'A2. The second claim',
      '    - with an indented sub-point.',
      '',
      'A3. The third claim.',
      '',
      '## Brief',
      'Nothing more.',
      '',
    ].join('\n'));
  });

  test('separates the items after a tilde fence that quotes a backtick fence, which closes only the fence it opened', () => {
    expect(TicketAcceptanceUtil.withAcceptanceItemsSeparated('## Acceptance\n~~~\n```\n~~~\nA1. One.\nA2. Two.\n')).toBe('## Acceptance\n~~~\n```\n~~~\n\nA1. One.\n\nA2. Two.\n');
  });

  test('separates the items of a CRLF body, its heading and item lines ending in a carriage return', () => {
    const crlfTicketBody = '## Acceptance\r\nA1. The first claim.\r\nA2. The second claim.\r\n';

    expect(TicketAcceptanceUtil.withAcceptanceItemsSeparated(crlfTicketBody)).toBe('## Acceptance\r\n\nA1. The first claim.\r\n\nA2. The second claim.\r\n');
  });

  test.each([
    ['an item line outside the Acceptance section', '## Report\nA1. Not an item here\nA2. Nor this\n'],
    ['Acceptance prose without numbered items', '## Acceptance\nThe page shows\none block.\n'],
    ['item lines inside a fenced block in Acceptance', '## Acceptance\n```\nA1. code\nA2. code\n```\n'],
    ['items already separated by blank lines', '## Acceptance\n\nA1. One.\n\nA2. Two.\n'],
  ])('leaves %s byte-identical', (_description, ticketBody) => {
    expect(TicketAcceptanceUtil.withAcceptanceItemsSeparated(ticketBody)).toBe(ticketBody);
  });
});
