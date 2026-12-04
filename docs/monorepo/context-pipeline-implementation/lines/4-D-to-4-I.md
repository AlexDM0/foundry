# Lines from 4.D to 4.I

Paths are from `apps/forge/`. What the Board answers about a ticket's hook runs, for the contract and Gaia's server.

1. **The hook runs as the Board reads them.** `Board.hookOfRun(job)`, and for a waiting ticket `HookRuns.nextHookOf`
   (the first hook of its wait not passed, its standing `due`, `running`, `said-no` with findings or `could-not-run` with
   a cause, its `whenItSaysNo` and its returns so far). Every run is a job (`agent-hook`, `script-hook`) whose
   `job-launched` names `hookId` and `readsVersion`, and whose `job-ended` is `said-yes`, `said-no` or `could-not-run`
   with `cause` and, for a hook's agent, `findings`. `HookPointMoves.pendingHooksOf(ticketId)` gives the hooks still to
   pass, in order.
2. **The attention kind.** `Board.hookWaitsOf()` answers each ticket that waits on User at a hook (`HookWait`:
   `ticketId`, `hookPoint`, `hookId`, `hookName`, `waitsFor` `could-not-run` or `said-no`, `cause`, `findings`, `since`).
   `src/shared/monitor/AttentionEntries.ts` reads it as `AttentionBoard.hookWaits` and words an entry, key
   `hook-wait:<ticket>`, of the kind `ticket-held` until the contracts name the wait: give `BoardAttentionKind` and
   `MonitorAttentionKind` the kind (proposed `hook-wait`), switch `hookWaitEntryOf` to it, and fill `hookWaits` in
   `DraftProgressReading.attentionBoardOf` from `Board.hookWaitsOf()`. Until then no served document or monitor shows a
   hook's wait: 4.D's "Done when" item "is an attention entry" holds only in `AttentionEntries.ts` and its spec, and is
   met with this line. Also fill `AttentionTicket.waitsAtAHookPoint`
   from the ticket's state: a draft or a ticket ready for review whose hooks run is then no entry.
3. **The two commands.** `ticket-hook-run-again` and `ticket-hook-move-past`, each
   `{ ticketReference, hookId, reason }` (`src/shared/@types/ControlCommand.ts`), applied by
   `src/services/control/HookControls.ts`; refused `hook-not-waiting` (`ticketId`, `hookId`, `move` `run-again` or
   `move-past`, `hookPoint` or null) and `hook-move-without-reason`. They are relayed verbs
   (`cli/constants/JobVerbs.ts`), not by hand, so the command route accepts them once their reader and mapper exist
   (`BoardCommandReadingUtil.ts`, `BoardCommandMappingUtil.ts`, `BoardCommandSamples.ts`,
   `src/shared/constants/HephaestusApiContracts.ts`). No agent should send them: the Bouncer has no row admitting them
   for any role.
4. **The forecast steps.** A waiting ticket's forecast is `{ kind: 'at-hook-point', hookPoint }`, then one
   `{ kind: 'hook-run', hookPoint, hookId, jobId }` per hook still to pass, in order, `jobId` its live run; then the
   steps after the hook point. `currentStepIndex` stays `null` while it waits. `BoardJobMappingUtil.ts` (yours) leaves
   both kinds out of the board document today: 4.D changed only its filter, so it typechecks.
5. **The log records' activity.** `hook-run-again-asked` and `hook-moved-past` are in `MonitorSnapshotAssembly.ts`'s
   activity table as `forge`, beside `hook-point-entered` and `hook-point-left`; 4.D added them so the table typechecks.
6. **The park.** Past a hook's count the ticket is held `parked:hook-returns-spent` with a `parked` decision, keeping its
   hook point.
