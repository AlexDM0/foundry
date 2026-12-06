# Lines from 9.J to 9.E

Paths are from `apps/forge/`. 9.J reads a ticket's gates from the version it was filed under ([176], `run-readings.md`,
"9.J") through `src/services/hephaestus/TicketGatePipelines.ts`, and changes no line of `Board.ts`. These are the
`Board.ts` readings that still read the applied version, or a view that is not the ticket's own version, where a
ticket's gates are concerned.

1. **`Board.redResumesAllowedOf`** reads a gate step's `whenAGateFails` from `ticketPipelineViewOfJob`, which takes the
   phases after the Ticket phase from the applied version wherever the ticket's route is the applied one (6.G's
   reading). The switch, the placements and the order of the gates now come from the ticket's own version, so the count
   and the halt of a red should too: read `PipelineDefinitionUtil.gateStepOfPhase(definition, phase).whenAGateFails`
   from `this.records.pipelineOfTicket(ticketId)?.definition`, the default definition where it is `null`. Then
   `Airlocks.gateSteps.spec.ts` ("a red merged tree of an Airlock merge with its own count", "a step that halts")
   edits the count after its ticket was filed: give the harness ticket `pipelineVersion: 2` (`HarnessTicket`, added by
   9.J), as "Run merge gates" off already does.
2. **`Board.reviewIsSetFor`** (and the same reading in `HookPointMoves.ts`, `PlaybookMoves.ts`'s `reviewIsSet`,
   `AirlockClaims.ticketsAwaitingGreenOf`, `AirlockLandings.ts`'s `acceptanceIsReviewed` and `TicketForecasts.ts`'s
   `reviewIsSet`) reads whether the ticket runs a review from the applied version. The cut leaves this reading to 9.E.
   9.J kept every reader of it on the one reading, so the Playbook, the queue at the hook point's exit and the sweep
   agree on whether a ticket goes to review; only `BringUps.gatePhaseOf`, which is handed the ticket's pipeline, reads
   the ticket's version's review phase. Where the two versions differ in their review phase, a bring-up's next gate
   step (from `reviewIsSetFor`) and its gate run (from `BringUps.gatePhaseOf`) can name different phases until this
   reading moves to the ticket's version. Proposed: read it from `this.records.pipelineOfTicket(ticketId)`, and move the
   other readers named here with it in one change.
3. **`Board.gateRunStampOf(phase)`** stamps from the applied version. Only test helpers call it
   (`src/testing/GreenQueue.ts`, `src/domain/tracker-model/testing/LifecycleWorld.ts`, `Board.trackKinds.spec.ts`).
   Proposed: `gateRunStampOf(ticketId, phase)` from `this.records.pipelineOfTicket(ticketId)`, and the helpers pass the
   ticket.
4. **`Board.gateWritablePaths()`** gives the folders the applied version's gates write. A ticket's gates of an earlier
   version may write others. Proposed: the union over the versions that a live ticket runs on, or a per-ticket reading
   where its caller has the ticket.
5. **`cli/hephaestus/routes/HephaestusRoutes.ts`** line 271 hands `BringUpGateReadings.bringUpGatesOf` the applied
   pipeline, which names a bring-up's gates before its manifest is written. Proposed: `read.board.pipelineOfTicket` of
   the job's ticket (`TicketGatePipelines.pipelineOfJobOnBoard(read.board, job)`).
6. **`.claude/rules/forge.md`**: 9.J rewrote the one sentence its change made untrue ("The switch and the gates a run runs
   are the applied version's, as its green is."), in "Stored files". No new sentence is needed beyond it.
7. **`docs/cli.md`**, "The pipeline hashes": "A green is current in a phase while the row has a `greenPhase` and its
   `pipelineHash` equals that phase's hash now" is now the hash of that phase in the version the ticket was filed under,
   so a later version never makes the green stale; and in the Airlocks' paragraph "Before each allocation the Airlocks
   gate a stale green (the tree or the pipeline changed)" reads "(its tree changed, or its green was judged by gates
   other than its version's)", and "under changed gates its gates run first" is gates other than its version's. The
   same holds for "the current hash of its `greenPhase`" in that paragraph.
