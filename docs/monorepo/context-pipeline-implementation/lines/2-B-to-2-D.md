# Lines from 2.B to 2.D

Paths are from `apps/forge/`. 2.B built the storage port and forge's side of it, tested with stubs and in-memory
storages (2A section 12); nothing calls it yet. 2.D wires it. `architecture/StoreBoundary.spec.ts` passes from 2.B to
2.D at S2-B. Run-readings of 2.B that these calls rest on are in `run-readings.md`, section "2.B".

## The calls 2.D wires

1. **Forge's side, built in the two composition roots** (`cli/BoardStoreOf.ts`,
   `cli/hephaestus/HephaestusForeground.ts`), and handed to the board store's options:
   `createTicketArtifacts({ storages: installedArtifactStoragesFor(workspace), storageIdOfTicket })` from
   `src/services/artifact-storage/TicketArtifacts.ts` and `InstalledArtifactStorages.ts`. `storageIdOfTicket` reads the
   ticket state's `pipelineVersion`: `null`, or a number that names no version file, gives `FILES_ARTIFACT_STORAGE_ID`
   (`InstalledArtifactStorages.ts`); otherwise the version's `ticketArtifactStorage.adapterId`. An id that is not
   installed reads as `unreachable` with the reason `the storage "<id>" is not installed on this machine`, on every read
   and write of the ticket, which holds it (2A section 4.3).
2. **The writes of a hold.** `writeTracker` (`src/services/tracker/TrackerPipeline.ts`) hands the change's queue to
   `ticketArtifacts.performArtifactWrites(queue, { standingOfFile, commitHold })`. The second argument is the hold:
   `standingOfFile(ticketNumber, fileName)` answers `ArtifactStepStandingKind` (`@types/TicketArtifact.ts`), wired to
   `ArtifactStepUtil.standingOf` over the Board the change judged; `commitHold` is the hold's own write. The call does
   content, then each ticket's record whole, then `commitHold()`, then `removeTicket` for each of
   `queue.removedTickets`. An answer other than `written` means nothing after the failed write was done, and
   `commitHold` was not called: the command or the pass leaves as `unrepaired` with the outcome. The outcomes are
   `too-large`, `version-differs-from-content` (a queued version that is not the SHA-256 of its bytes, a fault of the
   queue), `not-at-its-step`, `record-unusable` (a damaged, older or absent record, never overwritten; absent on a
   ticket that does not start its record means it was removed outside forge) and `unreachable`.
3. **The records the Board opens with.** `ticketArtifacts.readTicketRecord(ticketNumber)` answers `read`, `absent`,
   `damaged`, `older-format` or `unreachable` (`TicketRecordReading`, `@types/TicketRecord.ts`). Read it for every
   ticket that is neither delivered nor abandoned before the Board opens (2A section 6.2, step 1). `damaged`,
   `older-format`, `unreachable` and `absent` hold the ticket: filing writes every ticket's record, so a ticket a ticket
   state names with no record had it removed outside forge. It is listed as held like a damaged record, with the record
   (`meta.json`) named, never filed again in silence.
4. **A run's context.** `ticketArtifacts.readFilesForRun({ ticketNumber, namedFiles })` answers `files` (each current
   file a name matches, once, its content checked, sorted by name), `unmatched`, `damaged` and `heldBy`. A name matches
   ignoring letter case, and `*` stands for any run of characters. `meta.json` is not served until 5.H; a run that names
   it finds it among `unmatched`; a ticket with no record is held (`record-unusable`, reading `absent`). Read-only
   copies for a run are written once through `ReadCopyFolders.writeReadCopies`, which refuses a run that already has
   copies, and removed with `removeReadCopiesOfRun`; `removeReadCopiesOfTicket` removes a crash's leftovers and, at
   `clear`, all of a ticket's. Each answers a verdict: a ticket number that is not all digits, or a run identity that
   is not one folder's name, is refused and nothing is removed.
5. **The leftover record at filing.** The filing hold queues its ticket with `startsRecord: true`: the call removes
   whatever the storage holds under that number, a crash's leftover since ticket numbers come from the board store
   alone, and writes the new record in its place. Never set it for a ticket a ticket state already names.
6. **Removal.** `clear` queues each ticket in `removedTickets`; they go after `commitHold`, and a removal that fails is
   left for the next filing of that number or the next `clear`.
7. **Reads outside a hold**: `readArtifact({ ticketNumber, fileName, version? })` answers `read`, `not-delivered`,
   `withdrawn` (with `lastVersion`), `damaged`, `unreachable` or `record-unusable` (an absent record among them); `locationOf(ticketNumber)` for TK6's
   folder; `installedStorages()` for "Stored in" (2.G serves the last two).
8. **Names that differ from 2A.** The deliverer of a file no Delivers entry names is `{ kind: 'kept-by-forge', rowId }`,
   not `'forge'`, since `architecture/ProductNameLiterals.spec.ts` refuses the program's name alone as a literal. The
   ticket's number and a version's types, `TicketNumber` and `ArtifactVersion`, are in `@types/TicketRecord.ts`.
   `LARGEST_STORED_FILE_BYTES` (64 MiB) is exported by `TicketArtifacts.ts` for 2.E's hand-over answer.
9. **The record's types replace the document's.** `@types/TicketRecord.ts` and `@types/TicketArtifact.ts` take the
   place of `@types/TicketDocument.ts` when 2.D moves the documents onto the port and removes it.

## The entries of `architecture/StoreBoundary.spec.ts`

2.B added the files of its own (2A section 4.4): `FilesTicketArtifactLayout.ts`, `FilesTicketArtifactStorage.ts`,
`InstalledArtifactStorages.ts` and `ReadCopyFolders.ts` in `src/services/artifact-storage/` on `STORE_ADAPTER_FILES`;
`FilesTicketArtifactStorage` and `FilesTicketArtifactLayout` on `STORE_MODULE_NAMES`, with a planted import of each.
2.D adds the board store's two records:

1. `ticket-states` and `artifact-sessions` join the `record-folder-join` pattern, each planted in the list of planted
   lines (`'const folder = join(dataFolder, \'ticket-states\');'` and the same with `artifact-sessions`).
2. `src/adapters/ticket-states/` and `src/adapters/artifact-sessions/` join `STORE_ADAPTER_FOLDERS`.
3. When the ticket files go, `LOCAL_STORE_FILES.TICKETS_DIRECTORY_NAME` (`src/services/tracker/constants/LocalStoreFiles.ts`)
   and the helpers that list `<id>-<slug>.md` files leave the store; the folder `<data>/tickets/` is then the files
   storage's alone, named by `FilesTicketArtifactLayout.ts`. The `record-folder-join` pattern keeps `tickets`.
4. `ALLOWED_STORE_LINES` keeps exactly its two lines: the composition roots import `InstalledArtifactStorages.ts` and
   `TicketArtifacts.ts`, which are not on `STORE_MODULE_NAMES`. A composition root only hands the built storages to
   `createTicketArtifacts`: every method of the port, `readStoredTicketRecord` and `storedLocationOf` among them, is a
   `storage-call` that `architecture/ArtifactStorageBoundary.spec.ts` allows in `TicketArtifacts.ts` alone.
