# Lines from 3.B to 4.F

Paths are from `apps/forge/`. Where 3.B built otherwise than 3A section 8 says:

1. The board document leaves the forecast's `at-hook-point` step out (`BoardJobMappingUtil.forecastStepsOf`), as its
   contract has no such step; 4.F adds it with the ticket's hook point, and the state it maps is
   `TicketFrontmatter.hookPoint` (`Board.hookPointOfTicket`).
2. `hook-point-entered` and `hook-point-left` are in the activity's Forge category (`MonitorSnapshotAssembly.ts`).
3. `TicketPipelineView.hookPoints` reads a hook point the ticket passed without waiting as empty, and one ahead of it as
   the list it would read now, by the ticket's place (`ArtifactStepUtil.hookPointsBehindOf`, `run-readings.md`, 3.B). A
   ticket queued or accepted stands at its reviewer's row, so `after-the-review` (or `after-the-build` with the review
   phase off) and `after-approve-the-code` read as ahead though it passed them; where 4.F draws a passed hook point's
   list, it places a queued ticket past the first and an accepted one past both.
