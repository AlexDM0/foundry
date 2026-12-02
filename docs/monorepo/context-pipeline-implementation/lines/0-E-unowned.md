# Lines from 0.E for files it does not own

0.E leaves these files unchanged. Each still describes entities, a crossing stage or a proto-track's own gate set.

1. `apps/gaia/docs/design/pipeline.md`, the screens' specification: its Entities step (SU3, "Six steps"), the level rail,
   the entity and track levels and the Mono screens. From forge 6.0 the setup has no Entities step: as built, it
   walks the Agent step, then decision 139's five (Billing, Research, Constitution, Pipeline, Apply), stored as
   `agent`, `billing`, `research`, `constitution`, `design` and `apply`. The pipeline page has one level, and a
   proto-track runs the board's gates. Owner: 9.B, which corrects the document; 8.E builds the five steps.
2. `docs/monorepo/` research and history documents, and `apps/forge/docs/research/`: background, kept as written.
   Owner: the run's notes (0.D), which can mark the entities research as superseded by decision 139 where it links it.
3. `docs/monorepo/context-pipeline-implementation/cut-stage-0-1.md`, 0.E's entry: none needed; the version raise it asks
   for is forge 6.0 with the board at `v6` alone (`run-readings.md`, 0.E, "The version raise"), which the stage 1
   packages that read the board's path take from `forge-contracts`.
