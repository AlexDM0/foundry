# Lines from 2.B to 2.F

Paths are from `apps/forge/`. 2.B added the storage port of tickets' artifacts and its boundary spec; 2.F owns
`.claude/rules/forge.md` and `docs/development/architecture-tests-and-testing.md` in group 1 (cut of stage 2, section 3)
and takes these before its merge. No fact of `docs/cli.md` changes: 2.B adds no command.

1. `.claude/rules/forge.md`, "Imports": the chart's service chain gains the artifact storage as its lowest service.
   Write the first line of the chart as:

   ```
   src/lib/  →  src/domain/  →  src/shared/  →  src/adapters/  →  src/services/ (artifact-storage → render → tracker → lifecycle → control → store → hephaestus)  →  cli/
   ```

   and add, after the bullet on `architecture/ImportDirection.spec.ts`, this bullet:

   - `src/services/artifact-storage/` is the lowest service: it imports only `src/lib/`, `src/domain/`, `src/shared/`
     and `src/adapters/`, and every other service may import it, so the tracker's write reaches forge's side of the
     storage port.

2. `.claude/rules/forge.md`, "Stored files": add this bullet after the one on the store port (`BoardStore`):

   - A ticket's artifacts are stored through the storage port, `TicketArtifactStorage` in
     `src/services/artifact-storage/TicketArtifactStorage.ts`, with the ticket scope only: bytes by ticket number, file
     name and version, and the ticket's record `meta.json` as opaque bytes. An adapter holds no rule of the pipeline and
     names no artifact of its own. Forge's side, `TicketArtifacts.ts`, is its only caller: the version is the SHA-256 of
     the bytes, which version is current is the record's, a damaged file or record is a verdict, and a write is queued
     during a change and done after it, before the hold's own write. The files adapter, `FilesTicketArtifactStorage`,
     keeps a ticket's files in `<data>/tickets/<number>/`, and `ReadCopyFolders.ts` keeps forge's read-only copies for a
     run in `<data>/tickets/read-copies/`. `architecture/ArtifactStorageBoundary.spec.ts` holds it, and
     `src/services/artifact-storage/TicketArtifactStorage.contract.spec.ts` is what any adapter must pass.

3. `docs/development/architecture-tests-and-testing.md`, the table of architecture tests: add this row after the row
   of `architecture/StoreBoundary.spec.ts`:

   | `architecture/ArtifactStorageBoundary.spec.ts` | Only `TicketArtifacts.ts` calls a storage of tickets' artifacts, only the listed files import its port, and only the files storage's layout and the read copies name a folder inside a ticket's; the lists are exact both ways. | Reach a ticket's artifacts through `TicketArtifacts`. |

4. `docs/development/architecture-tests-and-testing.md`, the row of `architecture/StoreBoundary.spec.ts`: no change; the
   files storage's files joined its lists as adapter files, so its wording holds.
