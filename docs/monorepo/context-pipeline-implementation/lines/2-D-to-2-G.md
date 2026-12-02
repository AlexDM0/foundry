# Lines from 2.D to 2.G

Paths are from `apps/forge/`. 2.D built the model; 2.G maps it into the contract and serves it. Take these before S2-G.

1. **The pipeline record's new fields.** Every agent step holds `delivers: DeliversEntry[]` (`fileName`, `expects` of
   kind `exactly-one`, `at-least-one` or `any-number`, the last two with `atMost: number | null`), and the definition
   holds `ticketArtifactStorage: { adapterId }` (`src/domain/tracker-model/@types/Pipeline.ts`). The definition's
   format is 7. `src/adapters/board-document/utils/PipelineRecordMappingUtil.ts` maps neither yet:
   `PipelineRecordMappingUtil.spec.ts` compares the agent steps without `delivers`. Add both to the contract's
   definition document and to Gaia's mapping, and drop the comparison's narrowing.
2. **The storage's edit kind.** `DraftEdit` gains `{ kind: 'set-ticket-artifact-storage'; adapterId }`, and
   `save-agent-step` an optional `delivers` (absent keeps the stored list). Forge's own payload reading takes both
   (`src/adapters/pipeline-setup/DraftEditPayloadSchemas.ts`). Until the contract carries the kind,
   `src/adapters/board-commands/utils/BoardCommandReadingUtil.ts` refuses it as malformed and
   `PipelineRecordMappingUtil.changeOf` leaves it out of a change's `editKinds`: remove both narrowings when the
   contract's `DraftEditDocument` and `DraftEditKindDocument` hold it, and relay it from Gaia.
3. **The refusals of a draft** that the dialogs show, each a `pipeline-draft-refused` problem with its `field` path
   (`src/domain/tracker-model/@types/PipelineProblem.ts`, worded by `PipelineProblemWording.ts`):
   `not-a-file-name`, `own-document-not-exactly-one`, `entry-never-matches` (`coveringFileName`),
   `delivered-by-another-row` (`deliveringRowName`, `null` for forge's own files), `delivered-by-two-rows`
   (`otherFileName`, `otherRowName`, `exampleFileName`, refused only by "Update pipeline") and `storage-not-installed`
   (`adapterId`, `installedAdapterIds`). `PipelineDraftRefusalMappingUtil.ts` maps a field path to a row: the paths are
   `definition.<phase>.<step>.delivers[<n>]` and `definition.ticketArtifactStorage.adapterId`.
4. **A ticket's artifacts as a document.** `src/services/artifact-storage/TicketArtifactListing.ts`,
   `listTicketArtifacts(ticketArtifacts, { ticketNumber, status, view })`, answers `listed` with its entries in the
   pipeline's order (the own document, `meta.json`, forge's other files, then by row) or `held` with the record's
   reading. `view` is `Board.ticketPipelineViewOf(ticketId)`. The store's read side offers the port:
   `BoardStore.reads.ticketArtifacts()`, with `readArtifact`, `readTicketRecord`, `locationOf` and
   `installedStorages()` (each storage with its reachability).
5. **The held ticket.** A ticket whose `meta.json` reads `damaged`, `older-format`, `absent` or `unreachable` (its
   storage not installed or not reachable) is held: `Board.ticketIdsWithAnUnusableRecord()` names it in a write, and
   every change to its files is refused `ticket-held` (`BoardRefusal.ts`, worded in
   `OperationRefusalWordingUtil.ts`). The read side's Board holds no record; read a ticket's record through
   `reads.ticketArtifacts().readTicketRecord(number)` for the attention entry. No `ticket-held` log record is written
   yet (left open in the README's 2.D line).
6. **The ticket's state.** A ticket has no `body` and no `contentHash`: `Ticket` is `{ frontmatter, request }`.
   `PageTicket` and the board documents that spread the frontmatter lose `contentHash` and `extra`. The page's
   Acceptance items read `waived` from `documentRecords.waiversOfTicket`, which the read side's Board answers empty;
   serve a ticket's waivers from its record (`WaiverEntry` in `meta.json`).
7. **`unreadableFile: 'older-ticket-store'`** is a new verdict of an unreadable tracker, served by
   `RefusalDocumentUtil.ts` with its reason; Gaia's mapping of an unreadable tracker should know it.
8. **The old documents endpoint** still reads `ticket-documents/` as before: 2.D did not move the spec and the plan onto
   the port (README, 2.D). Keep `TicketDocumentsMappingUtil.ts` on the old record until they move.
