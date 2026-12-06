# Lines from 4.I to 4.H

Paths are from `apps/forge/`. For files 4.H owns after 4.D.

1. **One list of the standings User's two moves take.** The board document offers run again and move past on each hook of
   a wait from `TicketHookPointViewUtil.STANDINGS_OF_MOVE` (`src/domain/tracker-model/utils/TicketHookPointViewUtil.ts`):
   run again at `said-no` and `could-not-run`, move past at `due`, `said-no` and `could-not-run`. `HookRuns.askToRunAgain`
   and `HookRuns.moveTicketPast` write the same two lists inline (`requireWaitingHook`). Read them from that constant, so
   the offer and the refusal keep one reference.
2. **A Board query of a ticket's wait.** The board document reads a wait from what the Board already answers
   (`pipelineVersions` for the list the ticket entered with, `hookOfRun`, `hookWaitsOf`, the forecast's `hook-run`
   steps) and the log
   (`TicketHookPointViewUtil.hookPointViewOf`, called by `src/services/hephaestus/BoardDocumentAssembly.ts`). Where 4.H
   changes how a hook stands (a re-gate while the ticket waits), keep the forecast's `hook-run` steps the hooks still to
   pass and `hookWaitsOf` the hook that stops the ticket, or move the view behind a `Board` method and hand that line on.
3. **A Board query of each hook's standing at a ticket's wait** (review 4.I-D1). The forecast holds `hook-run` steps only
   for a committed, in-progress or in-review ticket (`TicketForecasts.FORECAST_TICKET_STATUSES`), so a ticket waiting
   after its spec, its plan, Approve the code or the merge has none. For such a ticket `TicketHookPointViewUtil` reads each
   hook's standing from the log of the present wait (`HookRunUtil.standingOf` with no `readsVersion`), so a hook that
   passed at an earlier wait on the same version reads due there. Expose `Board.hookRunStandingsOf(ticketId)` (each hook
   of the wait with `hookRunStandingOf`, as `HookPointMoves.pendingHooksOf` reads it) and hand the line back, so the view
   reads one rule for every ticket.
