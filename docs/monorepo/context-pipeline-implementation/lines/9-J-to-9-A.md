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
