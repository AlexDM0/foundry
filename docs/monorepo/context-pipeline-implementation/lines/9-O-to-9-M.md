# Lines from 9.O to 9.M

Paths are from `apps/gaia/`.

1. **`docs/architecture.md`, the paragraph on a ticket's spec and plan.** 9.O rewrote its first sentence only, which named
   the removed route (`routes/TicketDocumentsRoute.ts`) and its re-read after each `documents` signal: the page reads the
   spec and plan as markdown artifacts among the ticket's artifacts. The rest of the paragraph (the Markdown as source text,
   the command body's bound) is unchanged and is 9.M's to judge with the security review.
2. **`page/board/testing/TicketDocumentsFixture.ts` and the files of `page/board/views/documents/`** import the editor's
   message, proposal, anchor and line range types from `page/@types/board/TicketArtifactsDocuments.ts` now; only the import
   lines changed.
