# Lines from 5.K to 5.L

Gaia's paths are from `apps/gaia/`.

1. **The interim documents route has no reader.** The editor reads a ticket's artifacts (`page/board/api/TicketArtifactsClient.ts`);
   nothing on the page reads `page/board/api/TicketDocumentsClient.ts` any more. It, the route
   (`src/features/page-server/routes/TicketDocumentsRoute.ts`), its composers and `GaiaTicketDocumentsDocument` may go, as
   `lines/5-J-unowned.md` item 4 proposes, with `gaiaTicketDocuments` in `PageContractVersions.ts` and `docs/contracts.md`.
2. **The page's effect types and `outOfDate`.** No page file reads `BoardEffectReadingDocument`, `BoardEffectEntryDocument`,
   `BoardEffectReferenceDocument`, `BoardDocumentOutOfDateDocument`, `BoardLineChangeDocument` or `BoardTicketDocumentDocument`;
   they go with the route. The message, proposal, anchor and line-range types the editor still reads
   (`TicketDocumentsDocument.ts`) move to `TicketArtifactsDocuments.ts` then (`lines/5-J-to-5-K.md` item 4).
