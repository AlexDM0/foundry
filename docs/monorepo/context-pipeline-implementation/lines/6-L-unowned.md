# Lines from 6.L for files no row of the cut gives it

Paths are from `apps/forge/` unless they start at `apps/gaia/`. Each was taken to keep every commit green; the proposed owner
reads it.

1. **`src/domain/tracker-model/@types/PipelineFacts.ts`** (taken): `GateProfileRunFacts.gateId`, and `GateStatisticsFacts` with
   `GatesStatisticsFacts`, the facts the board state carries for the record's mapper, which may not import a service.
   `src/services/hephaestus/GateStatistics.ts` keeps its own `GateStatisticsOfGate`, which has the same shape: let it name
   `GateStatisticsFacts` in its place, so the shape has one reference. Proposed owner: 6.C, with the gate line files.
2. **A prepare step's typical time.** The Gates panel draws "Typical time:" on each prepare step; `GateStatistics.ts` counts gates
   only. Count the `pipeline-step-ran` records of `stepKind: 'prepare'` by the step's name as gates are counted, and hand the
   contract's next owner (6.K) a line to serve them beside `gateStatistics`. Proposed owner: 6.C.
3. **Gaia's page files changed to compile**: `apps/gaia/page/board/testing/PipelineFixture.ts`, `BoardStateFixture.ts`,
   `views/pipeline/apply/ChangeListModel.spec.ts`, `views/pipeline/dialogs/GateDialogModel.spec.ts`,
   `views/pipeline/gates/GatesAreaModel.spec.ts`. Proposed owner: 6.I (`lines/6-L-to-6-I.md` item 5), then 6.J for the fixtures.
