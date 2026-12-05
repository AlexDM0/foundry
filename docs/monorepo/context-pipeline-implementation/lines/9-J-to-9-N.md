# Lines from 9.J to 9.N

Paths are from `apps/forge/`.

1. **An end to end case of a ticket filed under an older version.** The closing DrivePass spec walks one ticket on
   version 1. Add a case, on the recorded flow, where a second ticket is filed after a `gate` verb applied version 2
   that moves a Build gate, while the first ticket is in its build: the first ticket's builder is told version 1's
   Build gates, its gate run's manifest (`gate-run.json`) holds version 1's gates and hash, its green stays current and
   the sweep gates nothing again; the second ticket runs version 2's. No new git call shape is needed: the gates run on
   the recorded Talos stages.
2. **A crash case** for `CrashMatrix.spec.ts`: a restart while a ticket of version 1 is `gating` after version 2 was
   applied observes the run through `TicketGatePipelines.storedPipelineOfJobOf` (outside the hold) and keeps the
   manifest written from version 1.
3. **The integration twins.** A case that changes the gates after its ticket was filed now runs the gates of the
   version the ticket was filed under (the lowest version for a ticket filed before any). 9.J moved the default
   `cli/hephaestus/HephaestusBuildJob.spec.ts` to file its ticket once a case has set its pipeline up
   (`fileTheTicketOnce`), and `HephaestusBuildJob.gateClaims.spec.ts` to file after its gates. Its integration twin
   `HephaestusBuildJob.integration.spec.ts` still files in `beforeEach`; its first case adds a gate and a prepare step
   after the filing, so it would run without the prepare step. Run `bun run verify:integration` at the stage's end and
   move each twin whose case edits the gates after the filing the same way. 9.J ran no integration spec.
