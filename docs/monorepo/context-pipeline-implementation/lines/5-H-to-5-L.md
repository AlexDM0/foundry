# Lines from 5.H to 5.L

Paths are from `apps/forge/` unless they start at the root.

1. **`meta.json` "Kept by forge" in a ticket's artifacts.** The record is now a file a run can be served: a hook's
   Context or Reads entry `meta.json` gets the record's bytes as read at the call, with no version
   (`readFilesForRun` with `keptByForge`, `src/services/artifact-storage/TicketArtifacts.ts`). The ticket's artifacts
   (`src/services/artifact-storage/TicketArtifactListing.ts`, its `META_FILE_NAME`, and `TicketArtifactsAssembly.ts`)
   list it under "Kept by forge" with no version and no earlier state, beside the notes of a review of the code.
2. **The board document's `commit` removed** with the contract's field
   (`packages/forge-contracts/@types/BoardPageDocuments.ts`, `commit?`) and forge's mapper
   (`src/adapters/board-document/utils/BoardPageMappingUtil.ts`). Per `packages/forge-contracts/README.md`, a removed
   field is a major bump, which 9.C's raise of the run's versions absorbs. The ticket's commits are in its record
   (`commit-recorded` entries, `src/domain/tracker-model/@types/TicketRecord.ts`); `ticket show`'s last recorded commit
   is 5.I's. Gaia's mappers, type and detail fact follow along the contract's chain.
