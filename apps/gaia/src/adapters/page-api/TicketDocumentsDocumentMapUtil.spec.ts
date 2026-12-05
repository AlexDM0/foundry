/**
 * A ticket's spec and plan mapped out to the page's contract, on hand-built documents that set every optional value somewhere. What
 * matters: every value of the model reaches its page field under the same name, but a hook's offer, which only an artifact's session
 * carries; no effect reading and no plan out of date reach the page; and the Markdown leaves as its source text, never rendered.
 */
import { describe, expect, test } from 'bun:test';

import { PAGE_CONTRACT_VERSIONS }         from '../../shared/constants/PageContractVersions.ts';
import { TicketDocumentsDocumentMapUtil } from './TicketDocumentsDocumentMapUtil.ts';
import { modelLeavesOf, pageLeavesOf }    from './testing/BoardModelLeaves.ts';
import { EXAMPLE_TICKET_DOCUMENTS }       from './testing/ExampleTicketDocuments.ts';

const PAGE_ONLY_LEAF = /(^|\.)(outOfDate|effectReadings)$/u;

const OFFER_LEAF = /\.offer(\.|$)/u;

describe('ticketDocumentsDocumentOf', () => {
  test('carries every value of the documents to its page field, but a hook\'s offer', () => {
    const document = TicketDocumentsDocumentMapUtil.ticketDocumentsDocumentOf(EXAMPLE_TICKET_DOCUMENTS);
    const pageLeaves = [...pageLeavesOf(document)].filter(([path]) => !PAGE_ONLY_LEAF.test(path));
    const modelLeaves = [...modelLeavesOf(EXAMPLE_TICKET_DOCUMENTS)].filter(([path]) => !OFFER_LEAF.test(path));
    expect(Object.fromEntries(pageLeaves)).toEqual(Object.fromEntries(modelLeaves));
  });

  test('carries no effect reading and no plan out of date, which a forge from 7.0 no longer serves', () => {
    const document = TicketDocumentsDocumentMapUtil.ticketDocumentsDocumentOf(EXAMPLE_TICKET_DOCUMENTS);
    expect([document.effectReadings, document.documents.map((ticketDocument) => ticketDocument.outOfDate)]).toEqual([[], [null, null]]);
  });

  test('carries the page contract\'s version', () => {
    expect(TicketDocumentsDocumentMapUtil.ticketDocumentsDocumentOf(EXAMPLE_TICKET_DOCUMENTS).ticketDocumentsVersion).toBe(PAGE_CONTRACT_VERSIONS.gaiaTicketDocuments);
  });

  test('leaves the Markdown as its source text, raw HTML included', () => {
    const [spec] = EXAMPLE_TICKET_DOCUMENTS.documents;
    if (spec === undefined) throw new Error('The example holds a spec.');
    const withRawHtml = { ...EXAMPLE_TICKET_DOCUMENTS, documents: [{ ...spec, markdown: '<script>example()</script>\n# Example' }] };
    const [mappedSpec] = TicketDocumentsDocumentMapUtil.ticketDocumentsDocumentOf(withRawHtml).documents;
    expect(mappedSpec?.markdown).toBe('<script>example()</script>\n# Example');
  });
});

describe('commentAnchorOut', () => {
  test('maps an anchor with no columns, quote or diagram to nulls', () => {
    const anchor = {
      view: 'code', versionNumber: 2, lines: { from: 17, to: 23 }, columns: null, sectionPath: ['Behaviour'], quote: null, surroundingLines: { from: 14, to: 26 }, diagram: null,
    } as const;
    expect(TicketDocumentsDocumentMapUtil.commentAnchorOut(anchor)).toEqual(anchor);
  });
});
