# Lines from 9.Q to 9.E

Paths are from `apps/forge/` unless they start at the root.

1. **A prepare step's statistics in the contract.** `GateStatistics.prepareStepStatisticsOf({ definition, logRecords })` gives
   each prepare step of the applied version as `PrepareStepStatisticsFacts` (`src/domain/tracker-model/@types/PipelineFacts.ts`):
   `prepareStepId`, `source` (`runs` or `none`), `typicalMilliseconds`, `failedCount`, `runsCounted`, over its newest
   `GATE_STATISTICS_RUNS_COUNTED` runs, a job's install included. Serve it beside `gateStatistics` in `BoardState.ts` and the record's
   mapper, so the Gates panel's "Typical time:" of a prepare step reads it in place of the step's newest run.
2. **`cannot-run` in `stepRunTimes`.** `PipelineStepEnding` (`@types/Job.ts`, `PIPELINE_STEP_ENDINGS`) now holds `cannot-run`. The
   contract's `PipelineStepEnding` (`packages/forge-contracts/@types/BoardPipelineDocuments.ts`) does not, so 9.Q took one line of
   `src/adapters/board-document/utils/BoardPipelineMappingUtil.ts` (`stepRunTimeOf`) to keep every commit green: it serves
   `cannot-run` as `time-bound`, both never red. Add `cannot-run` to the contract's value with Gaia's mapping, and remove that line;
   if `stepRunTimes` leaves with the old `pipeline` document, remove it with the document.
3. **The asking job's kind** reaches a ticket's answered questions unchanged in shape: `AnsweredQuestion.askedByJobKind` is now read
   from the log after the job left the board. The contract needs no change; the page already shows the kind where it is set.
4. **`docs/cli.md`.** The log table: `pipeline-step-ran` has `gateId` (the gate's id by its run name, newest version first; absent
   for a prepare step and in older logs) and `ending` `cannot-run` (the step's exit says it could not run: no shell, no command, a
   signal); `decision-opened` and `incident-opened` have `jobId` (the job the decision or the incident was opened for; absent where it
   names none). "The pipeline agent": Hephaestus messages the open setup's agent when a benchmark of a gate of the setup's draft ends
   by itself (`profile-ended`: the gate's id and name, the phase, the ending and the time); the start of a benchmark stays User's.
5. **`docs/reference/hephaestus-api.md`**: `stepRunTimes`' `ending` gains `cannot-run` with item 2.
6. **`.claude/rules/forge.md`**: no sentence was made untrue; nothing new to add.
