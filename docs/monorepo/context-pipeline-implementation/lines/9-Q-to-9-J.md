# Lines from 9.Q to 9.J

Paths are from `apps/forge/`. Taken by 9.J if it is still open, else by 9.A with its last look (`lines/9-Q-to-9-A.md` item 1).

1. **A job's gate step logs its outcome.** `src/services/hephaestus/JobGateRuns.ts` calls `JobLines.stepRunsOfLine(step, end,
   judged.outcome === 'passed')`, so a gate or a prepare step that could not run is logged `failed`. Call
   `JobLines.stepRunsOfLineWithOutcome(step, end, outcome)` with the step verdict's outcome, `setup-failed` read as
   `GateRun.prepareOutcomeOf` reads it (`cannot-run` where the exit says so, else `failed`).
2. **A job's install step logs its outcome.** `src/services/hephaestus/JobPreparation.ts` (`setupReadingOf`) calls
   `JobLines.stepRunsOfLine(..., passed)`; call `JobLines.stepRunsOfLineWithOutcome` with `JobLines.stepExitMeaningOf(context, end,
   jobFolder, folderName)`, which is the outcome `stepPassed` reads.
3. **Taken, two lines:** `src/services/hephaestus/BuildJobPass.gating.spec.ts`, "the step run times": a gate's step run now names
   `gateId: 'gate-3'` beside `stepName: 'lint'`; 9.Q added the field to the two expected records so the suite stays green. Keep it
   when bringing in the run's branch.
4. **A job's gate step names its gate's id.** `TrackerChanges.recordPipelineStepsRan` (9.Q's, taken) names a gate's id by the newest
   version that gave the run name, so a run of a ticket of version 1 is counted for another gate when version 2 renamed its gate and
   gave the name to a new one. `PipelineStepRun` (`src/domain/tracker-model/@types/Job.ts`) now has an optional `gateId`, which
   `recordPipelineStepsRan` takes before the run name (a benchmark carries it). As the gate steps are read from the ticket's version,
   set it on a job's gate step run, and keep it in the stored step verdict's format. If 9.J is closed, 9.A takes it.
