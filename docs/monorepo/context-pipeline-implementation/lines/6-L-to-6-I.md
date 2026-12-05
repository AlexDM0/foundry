# Lines from 6.L to 6.I

Gaia's paths are from `apps/gaia/`. The page types are in `page/@types/board/BoardPipelineRecordDocuments.ts` and
`BoardPipelineDocuments.ts`; Gaia 4.17 relays forge 7.4.

1. **The gates' statistics.** The board's `pipeline.record.gateStatistics` is a `BoardGatesStatisticsDocument`:
   `runsCountedAtMost` (30, the "Last 30 runs" of the panel's head) and `gates`, one `BoardGateStatisticsDocument` per gate of the
   applied version in its order, none with no version applied. Each holds `gateId`, `source`, `typicalMilliseconds`, `redCount`
   and `runsCounted`. `source: 'runs'`: the median time and the reds of the gate's newest judged runs, at most 30, across every
   phase, so the panel shows the same figure in each column the gate runs in ("9 s", "6 red"). `source: 'benchmark'`: no run yet,
   the time of the gate's newest profile run that ended by itself, with no red ("benchmark" in place of the red count).
   `source: 'none'`: neither; `typicalMilliseconds` is `null` ("No runs yet"). A gate of the draft that the applied version does
   not hold has no entry. A profile the benchmark stopped is no benchmark; the panel's "Stopped" reads the profile run's `state`.
2. **When the prepare steps run.** `pipeline.record.prepareStepsRun` is `once-per-worktree-and-after-each-merge-of-the-main-line`,
   the value the Prepare section's sub line words.
3. **A prepare step's time.** No statistics of a prepare step are served. `pipeline.stepRunTimes` holds the newest run of each
   prepare step (`stepKind: 'prepare'`, by its name), which the Prepare section may show.
4. **A profile run by its gate's id.** Each `pipeline.profileRuns` entry holds `gateId` beside `gateName`, the name the run
   executed: find a gate's profile by its id, so a renamed gate keeps it.
5. **Fixtures.** `page/board/testing/GateStatisticsFixture.ts` (new, 6.L's) gives `NO_GATE_STATISTICS`,
   `gateStatisticsBeforeAnyRunOf(definition)` and `EXAMPLE_PREPARE_STEPS_RUN`; add a benchmark and 30 runs where the panel's states
   need them. 6.L changed these page files only to compile, for their owners to accept: `page/board/testing/PipelineFixture.ts`
   and `BoardStateFixture.ts` (the record's two new keys, a profile run's `gateId`), `views/pipeline/apply/ChangeListModel.spec.ts`,
   `views/pipeline/dialogs/GateDialogModel.spec.ts` and `views/pipeline/gates/GatesAreaModel.spec.ts` (a profile run's `gateId`).
6. **The benchmark in setup.** `gateStatistics` lists the applied version's gates only, so a first setup, with no version applied, has
   none, and a setup's new gate has no entry until it is applied. Until the setup's draft becomes the record's draft (8.A), the panel in
   setup reads a gate's benchmark from `pipeline.profileRuns` by the setup gate's name (`gateName`, the name the run executed): the
   newest run of the gate that ended `passed` or `red` gives "Benchmark time:", one the benchmark stopped gives "Stopped", none gives
   "No runs yet". Outside setup, read only `gateStatistics`.
