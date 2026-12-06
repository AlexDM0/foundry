# Lines from 6.H to 6.L

Paths are from `apps/forge/`.

1. **The gates' statistics reader** is `src/services/hephaestus/GateStatistics.ts`:
   `GateStatistics.statisticsOf({ definition, logRecords, profileRuns })` gives one `GateStatisticsOfGate` per gate of
   the applied definition, in its order: `gateId`, `source` (`runs`, `benchmark` or `none`), `typicalMilliseconds`
   (the median of the runs counted, or the benchmark's time; `null` with neither), `redCount` and `runsCounted` (at most
   `GATE_STATISTICS_RUNS_COUNTED`, 30). Feed it the applied pipeline's definition, the stored log and
   `board.gateProfileRuns()`, as `BoardState.ts` holds them, and map it into the Gates panel's contract.
2. **The gate profiles' new key.** `gate-profiles.json` is format 2: each run holds `gateId` and `fromDraft` in place of
   `setupId`, and is kept by `gateId` and phase. The contract's `BoardGateProfileRunDocument` may name the gate's id
   beside its name; `PipelineFactsAssembly.ts` still reads `run.gate.name`, which holds the name the run executed.
   The command `gate-profile-start` is unchanged: it names the gate by its name and the setup by its id.
