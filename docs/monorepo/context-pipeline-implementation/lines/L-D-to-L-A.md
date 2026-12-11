# Lines from L-D to L-A

Paths are from `apps/forge/`.

1. **`src/domain/tracker-model/@types/EditedDocument.ts`**: L-D removed `out-of-date` from `DocumentStanding` with the contract's
   `DOCUMENT_STANDINGS` (forge 7.10). Nothing judged it. On a conflict keep the removal.
2. **The board document reads each ticket's record through `Board.ticketRecordReadingsAsWritten`** (`BoardDocumentAssembly.ts`) for the
   recorded commits; L-D added no Board method. Keep that query's answer as it is, or tell L-D's merge if it changes.
