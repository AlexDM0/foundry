# Lines from 9.J for files no row of the cut gives it

Paths are from `apps/forge/`. Items marked "taken" were changed by 9.J because a reader of a ticket's gates sat in them,
which the "Done when" of 9.J asks to move, or because a spec of them pinned the applied version's gates for a ticket
filed under an earlier one; no stage 9 package owns them (`run-readings.md`, "9.J"). The proposed owner reads them. The
others are lines for a file 9.J did not change.

1. **The observation outside the hold** (taken): `src/services/hephaestus/PassObservation.ts` hands
   `BuildJobPass.observeBuildJobs` `TicketGatePipelines.storedPipelineOfJobOf(boardStore.reads, pipeline)`, so a gate
   run's manifest written at the observation is the ticket's version's. Proposed owner: 9.A, for a last look.
2. **The merged tree's gate run** (taken): `src/services/hephaestus/@types/Airlocks.ts` (`MergedTreeGateAsk` takes the
   `ticketId` whose version's gates the tree passes), `src/services/hephaestus/DrivePass.ts` (the ask reads that
   ticket's pipeline from the store afresh), `src/services/hephaestus/testing/AirlocksHarness.ts` (the fake ask stamps
   with `TicketGatePipelines.pipelineOfTicketOnBoard`, as the real ask reads; `HarnessTicket.pipelineVersion`),
   `HookCommitGates.ts` and `AirlockAgents.ts` (the ask's ticket and the red gate's command from the ticket's version).
   Proposed owner: 9.A.
3. **A ticket's green and gates shown** (taken): `src/domain/tracker-model/Tracks.ts` (`ticketGateSetOf`, a track's
   `current` or `an-earlier-set`) and `TicketForecasts.ts` (the Build gates a forecast names) read the ticket's
   version. Proposed owner: 9.A.
4. **Specs of those files** (taken): `cli/hephaestus/HephaestusBuildJob.spec.ts`, `.gateClaims.spec.ts` and the twin
   `.integration.spec.ts` file their ticket once the case set its gates up;
   `src/domain/tracker-model/Board.trackKinds.spec.ts`, `src/services/hephaestus/Airlocks.mainLine.spec.ts` and
   `Airlocks.gateSteps.spec.ts` claim that a later version leaves an earlier ticket's green current, or file the ticket
   under the version the case's edit applies. Proposed owner: 9.A.
5. **Customs' gate catalogue** (not taken): `BuildJobCustoms.ts` and `AgentHookSessions.ts` hand Customs
   `AppliedPipelineUtil.runGatesOf(board.appliedPipeline())`, whose `definedBy` files a worker may not change. That
   guards the board's gates, which the Airlock runs on every later ticket, so the applied version stays right for it;
   a gate of the ticket's version that a later version removed is no longer guarded. Proposed owner: 9.A, to decide
   whether the guard takes the union of the two.
6. **A worker's toolchain** (taken): `src/services/hephaestus/LaunchProfile.ts` hands `WorkerProfiles.workerToolchainOf`
   the pipeline of the ticket's version (`TicketGatePipelines.pipelineOfJobOnBoard`), so a code agent may reach the
   network, write the folders and run the commands of the gates it is told to run. Proposed owner: 9.A, for a last
   look. **The line environment and the search path** (not taken): `DrivePass.ts` (`lineEnvironment`) and
   `AgentChildLaunch.ts` (`agentSearchFoldersOf`) name the tools of the applied version's steps through
   `AgentTools.appliedToolNamingStepsOf`, which the board settings approve; a job's own gate and prepare lines already
   take the ticket's pipeline through `JobLines.ts`. Proposed owner: 9.A.
7. **`BringUps.ts`** (not taken): `gatePhaseOf` reads the review phase from the pipeline it is handed, now the
   ticket's (`BuildJobPass.ts`); its fallback in `settleGate`, only where the run has no manifest, still reads the
   applied version. See `lines/9-J-to-9-E.md` item 2. Proposed owner: 9.A.
8. **`MergedTreeGating.ts`'s `askedAgainAfterMergeThresholdLines`** (9.J's file, not changed): Approve the code's
   threshold is an approval's field, not a gate's, and stays the applied version's with the other approval readers.
9. **`cli/testing/BuildJobDrive.ts`'s `passUntilLanded`** (not taken): `cli/hephaestus/HephaestusBuildJob.spec.ts` files
   its ticket once the case set its gates up, so it wraps the drive's `drivePassPlaying` and keeps a copy of
   `passUntilLanded` that calls the wrapper. The drive's own `passUntilLanded` has no reader left. Proposed owner: 9.A,
   to remove it, or to give the drive a hook that runs before its first pass so the spec needs no copy.
