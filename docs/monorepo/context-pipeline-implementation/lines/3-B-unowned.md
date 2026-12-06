# Lines from 3.B for files its entry in the cut does not name

Paths are from `apps/forge/`. 3.B, alone in group 2 of stage 3, changed each file below only where the state of a ticket
at a hook point needed it; each item says why and proposes the owner of the file's next change. Every change passes with
3.B's merge. No file of `apps/gaia` or `packages/` changed.

1. `src/domain/tracker-model/@types/Pipeline.ts`, `utils/PipelineRunOrderUtil.ts` with its spec: `HookPointName` moved
   to the new `@types/HookPoint.ts`, which they import (`run-readings.md`, 3.B). Proposed owner: 4.A, with the hooks in
   the record.
2. New: `src/domain/tracker-model/@types/HookPoint.ts`, `constants/HookPointVocabulary.ts` with its spec,
   `testing/HookPointWorld.ts`, `src/adapters/utils/HookPointPhraseUtil.ts`. Proposed owner: 4.D, which changes the
   paths in and out and the waits.
3. `src/domain/tracker-model/@types/TicketForecast.ts` (the step `at-hook-point`) and
   `src/adapters/board-document/utils/BoardJobMappingUtil.ts`, which leaves that step out of the board document.
   Proposed owner: 4.F, which maps the hook point.
4. `src/services/hephaestus/TicketArtifactsAssembly.ts`: the listing is given the hook point the ticket waits at.
   Proposed owner: none in stage 4; 6.E with the ticket's current step.
5. `src/testing/BoardFixtures.ts`: `ticketPipelineViewFixture`, and `boardFixture` takes `hookPointHooks` and
   `storedLogRecords`. Proposed owner: the next package that changes it.
6. `src/services/hephaestus/testing/AirlocksHarness.ts`: it takes the hook point lists a spec sets (`hookPointLists`),
   so `StaleGreenRegates.spec.ts` can enter a hook point during a regate. Proposed owner: the next package that changes
   the Airlocks.
7. `apps/forge/cli/BinarySmoke.integration.spec.ts`: taken by the integrating step of 3.B, so that
   `bun run verify:integration` is green. The ticket state no longer keeps a commit, so the smoke passes no `--commit`
   to `ticket status` and does not expect one in the JSON. Proposed owner: the next package that changes the smoke.
