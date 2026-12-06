# Lines from 8.D for files no row of the cut gives it

Paths are from `apps/gaia/` unless they start at `apps/forge/`. Each was taken to keep every commit green, as 1.F and 6.N did; the
proposed owner reads it.

1. **The fleet's pipeline** (taken): the monitor's `pipeline` reaches the page through Gaia's fleet chain, which no row of the cut names:
   `src/shared/@types/ForgeReading.ts` (`ForgePipelineStanding`), `src/services/utils/WatchReadingUtil.ts` (none for a forge read only
   from the registry), `src/adapters/page-api/FleetDocumentMapUtil.ts`, `page/@types/FleetDocument.ts` (`FleetDocumentPipeline`), the
   fixtures `src/adapters/page-api/testing/fleet-snapshot-*.ts` and `page/testing/fixtures/fleet-*.ts` (`pipeline: null`), and the specs
   `src/features/fleet/FleetAssembly.spec.ts` and `src/adapters/forge-api/BoardSummaryIngestion.spec.ts`. Proposed owner: 8.E, which
   words the rail from it, then 9.C.
2. **The version an Apply stores** is not served beside `apply`: forge stores version 1, or over an unreadable pipeline one above the
   highest removed (1A section 2), which is Apply's own rule (8.C). Proposed: 8.C's numbering served as `apply.versionNumber` by the
   contract's next owner, 9.C; until then the page reads the highest version plus one (`lines/8-D-to-8-F.md` item 2).
3. **The recorded answers' specs the new flows moved** (taken): `src/adapters/forge-api/CommandAnswerIngestion.spec.ts`,
   `ConversationIngestion.spec.ts`, `src/features/page-server/routes/BoardCommandRoute.spec.ts` and `BoardStreamRoutes.spec.ts` (the
   intake's job is `J4` and the profiled gate `e2e` once the board recording walks two setups), and
   `src/adapters/page-api/PipelineRecordCommandIngestionUtil.ts` (its artifact rule and reader shared with the board command that starts
   the pipeline agent beside a board artifact). Proposed owner: the contract's next owner, 9.C.
4. **`apps/forge/src/services/hephaestus/testing/fixtures/monitor-v6.json`** (taken, beside 8.D's `MonitorSnapshotAssembly.ts`): it gains
   `pipeline`, a key a minor adds; its spec's docblock now says so. Proposed owner: as the module, the contract's next owner.
5. **The setup record's old `draft`** is still served on the record in the old `Pipeline` shape (`BoardPipelineMappingUtil.setupRecordOf`
   through `PipelineSetupFacts.draftPipeline`), since today's design step, which the router draws for `pipeline` until 8.I, reads it.
   Proposed owner: 9.A with the old record, after 8.I.
