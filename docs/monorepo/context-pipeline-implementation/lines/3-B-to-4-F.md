# Lines from 3.B to 4.F

Paths are from `apps/forge/`. Where 3.B built otherwise than 3A section 8 says:

1. The board document leaves the forecast's `at-hook-point` step out (`BoardJobMappingUtil.forecastStepsOf`), as its
   contract has no such step; 4.F adds it with the ticket's hook point, and the state it maps is
   `TicketFrontmatter.hookPoint` (`Board.hookPointOfTicket`).
2. `hook-point-entered` and `hook-point-left` are in the activity's Forge category (`MonitorSnapshotAssembly.ts`).
