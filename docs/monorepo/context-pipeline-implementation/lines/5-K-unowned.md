# Lines from 5.K with no owner in the cut

Gaia's paths are from `apps/gaia/`.

1. **`page/shared/BoardRouter.ts` with its spec.** The cut of stage 5 names no owner. Taken by 5.K, added to only: the
   documents route's form `file/<fileName>` (`EditedFileRoute`, `artifactEditorRouteOf`), and `documentOfRoute` answers the
   route's `file` in place of its `document`. No owner needed after 5.K; a later package that changes the router takes it the
   same way.
2. **Two design pages still name the spec and plan route alone.** `docs/design/agent-questions.md` and `docs/design/tickets.md`
   name `documents/ticket/<id>/<spec|plan>`, which still holds; the form by file name is in `docs/design/pipeline.md`'s
   Deviations. Proposed owner: 9.A, with the run's closing pass of the design pages.
3. **The interim documents route has no reader.** The editor reads a ticket's artifacts (`page/board/api/TicketArtifactsClient.ts`);
   nothing on the page reads `page/board/api/TicketDocumentsClient.ts` any more. It, the route
   (`src/features/page-server/routes/TicketDocumentsRoute.ts`), its composers and `GaiaTicketDocumentsDocument` may go, as
   `lines/5-J-unowned.md` item 4 proposes, with `gaiaTicketDocuments` in `PageContractVersions.ts` and `docs/contracts.md`.
4. **The page's effect types and `outOfDate`.** No page file reads `BoardEffectReadingDocument`, `BoardEffectEntryDocument`,
   `BoardEffectReferenceDocument`, `BoardDocumentOutOfDateDocument`, `BoardLineChangeDocument` or `BoardTicketDocumentDocument`;
   they go with the route. The message, proposal, anchor and line-range types the editor still reads
   (`TicketDocumentsDocument.ts`) move to `TicketArtifactsDocuments.ts` then (`lines/5-J-to-5-K.md` item 4).
   5.L and 5.N, the owners of Gaia's server after 5.K was cut, are merged; proposed owner of items 3 and 4: 9.A.
5. **`page/styles/board/tokens.css`: the effect pane's `--tree-depth`.** The cut names no owner. Taken by 5.K's review, removed
   only: the token and its comment, which named `EffectPane.tsx`, read by nothing once the effect pane went. No owner needed.
