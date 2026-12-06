# Lines from 5.M with no owner in the cut

Gaia's paths are from `apps/gaia/`.

1. **The page kind `ticket-document-approve`.** No page file sends it any more: the editor signs off every file through `ticket-sign-off`.
   It, its server mapping (`src/shared/@types/board/BoardCommand.ts`, `src/adapters/page-api/BoardCommandIngestion.ts`,
   `src/adapters/forge-api/utils/BoardCommandMapUtil.ts`, `src/adapters/page-api/testing/ExampleBoardCommandDocuments.ts`) and
   `page/board/views/documents/TicketDocumentCommands.ts`' `document` field may go. Proposed owner: 9.A, with the contract's kind
   (`lines/5-L-unowned.md` item 1).
2. **A sign-off that waits opens the ticket's form.** `page/board/shell/WaitingOnUserModel.ts` routes the attention kind `sign-off` to the
   ticket's form, which leads to the files with "Sign off the files"; adding `sign-off` to `ARTIFACTS_ROUTED_KINDS` would open the
   approval at once. Proposed owner: 5.O, which routes the inbox's other new kinds.
3. **An approval's own version and "Made from".** The page reads an approval's lists from the applied version, where a ticket reads them
   from its own [176], and the board serves neither the ticket's version nor the main line's commit an approval was made from ([33]).
   Proposed owner: 6.E, with the ticket's current step on the board document.
4. **The questions panel's Acceptance list.** `page/board/views/questions/panel/QuestionBackgroundColumn.tsx` marks an item waived from the
   ticket's text alone; a waiver User granted is in `ticket.waivers` [150]. Proposed owner: 9.A.
