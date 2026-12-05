# Lines from 9.J to 9.A

Paths are from `apps/forge/`. 9.A takes 9.J's row next, for removals only, and `BoardRecords.ts` after 9.H.

1. **One rule for a ticket's version.** `src/domain/tracker-model/utils/TicketPipelineVersionUtil.ts` (9.J's) holds the
   rule "the version the ticket was filed under, else the lowest" and the ticket's pipeline with the applied board
   settings, which `TicketGatePipelines.storedPipelineOfJobOf` reads outside a hold. `BoardRecords.pipelineVersionOfTicket`
   and `BoardRecords.pipelineOfTicket` (9.H's at C9) still write the same rule out themselves: call the util from both,
   so the rule has one reference.
2. **The applied fallback of the next gate step.** `JobNextGateSteps.NextGateStepBoard` takes `pipelineOfTicket` and
   `ticketByReference` as optional, and a board without them reads the applied version
   (`boardReadsTicketVersions`), so that the stub boards of `JobResumption.verdicts.spec.ts` (9.K's) and
   `cli/hephaestus/HephaestusWording.nextGates.spec.ts` still type. Add the two methods to those stubs, make them
   required, and remove the fallback and its case in `JobNextGateSteps.spec.ts`.
3. **`BuildJobPass.observeBuildJobs`'s `pipelineOf`** is the one way the observation reads a job's pipeline; nothing of
   the old `AppliedPipeline | null` parameter is left. Nothing to remove.
4. **A job's gate step run names its gate's id** (`lines/9-Q-to-9-J.md` item 4, not taken by 9.J). A job's gate run
   reads its gates from the ticket's version, but the manifest's `PipelineGate` carries no gate id, so the step run a
   job writes into its step verdict has none, and `TrackerChanges.recordPipelineStepsRan` names the id by the newest
   version that gave the run name. Setting it needs the id in the gate run manifest's format and in the step verdict's
   (`src/adapters/gate-manifest/`, `src/adapters/step-verdict/StepVerdictIngestion.ts` with its frozen problems), which
   9.J does not own. 9.J took items 1 and 2 of those lines: a job's gate and install step runs end as their exit says,
   `cannot-run` included (`JobGateRuns.ts`, `JobPreparation.ts`), so `JobLines.stepRunsOfLine` has no reader left.
