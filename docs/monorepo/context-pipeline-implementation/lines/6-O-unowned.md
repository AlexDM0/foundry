# Files 6.O did not change that the work of a ticket's own version still reaches

Paths are from `apps/gaia/`. The readings are in `run-readings.md`, "6.O".

1. **The ticket form's hook points** (not taken): `page/board/views/detail-panel/TicketHooksModel.ts` still places a hook point the ticket
   passed by its status and lists its hooks from the applied version (`stage-4-leftovers.md` item 14), and `TicketOverviewModel.ts` and
   `TicketMovesByHandModel.ts` name steps and hooks from the applied version. The ticket's own lists, each hook point `passed`,
   `waiting-here` or `ahead` with its version's hooks, are served only on the artifacts endpoint (`GaiaTicketArtifactsDocument.pipeline`),
   which the form does not read; the artifacts page and the approvals read every name and list from it since 6.O. The form needs a read
   of its own through `page/board/api/TicketArtifactsClient.ts` (a view imports no other view, so not `TicketArtifactsReads.ts`), or the
   board document a ticket's pipeline. Proposed owner: 9.D, with the by-eye pass of the ticket's form.
2. **The hook wait's artifacts** (not taken): `page/board/testing/HookWaitFixture.ts`'s `hookWaitArtifacts()` reads the building list,
   which stands at `builder`; `page/testing/ArtboardScreens.tsx` sets its `currentStep` and `pipeline` to the hook point it waits at for
   TK8 and TK8-said-no. Proposed owner: the next package that changes the fixture, 9.D by default, to set both there.
3. **`HookPointNameUtil.hookOf` is read by no code** (not taken): `page/board/utils/HookPointNameUtil.ts` keeps `hookOf`, which finds a
   hook in the applied definition, and its spec case in `HookPointNameUtil.spec.ts`; 6.O moved the artifacts page and the approvals to
   `views/ticket-artifacts/utils/TicketPipelineUtil.hookOf`, which reads the ticket's own lists, and they were its last callers. By "Add
   beside, remove last" it stays until the old readers go. Proposed owner: 9.D, which removes it with its spec case.
