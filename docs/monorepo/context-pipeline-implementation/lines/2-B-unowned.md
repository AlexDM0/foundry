# Lines from 2.B for files no package of stage 2 names

Paths are from `apps/forge/`.

1. `architecture/ImportDirection.spec.ts`: 2.B changed it before the workflow gave it an owner, since the cut gives 2.B
   the new folder `src/services/artifact-storage/`, and a source in a folder the layer table does not place fails the
   spec (`unplaced`), so `bun run verify:forge` could not be green otherwise. The change places the folder as the layer
   `artifact-storage-service`, the lowest service: it reaches `lib`, `domain`, `shared`, `adapters` and itself, and every
   other service (`BELOW_EVERY_SERVICE`), `hephaestus-service`, `test-support` and `cli` reach it; the planted sentences
   name it. Proposed owner: 2.B for this change, then none; the rule it makes true goes to 2.F in
   `lines/2-B-to-2-F.md`, item 1.
