# Lines from 4.I to 4.J

Paths are from `apps/gaia/`. 4.I took `lines/3-B-to-4-F.md`, `lines/4-D-to-4-I.md`, `lines/4-F-to-4-I.md` and items 6 and 14
of `lines/2-I-unowned.md`. What the page reads of a ticket's hook runs, for TK8 and the ticket's views.

1. **A ticket's wait at a hook point.** `BoardTicketDocument.hookPoint` (`page/@types/board/BoardTicketDocuments.ts`) is
   present only while the ticket waits at a hook point: `BoardTicketHookPointDocument`
   (`page/@types/board/BoardJobDocuments.ts`) with `hookPoint`, `enteredAt`, `pipelineVersion` and `hooks`, the hooks of
   the list it entered with in run order. Each `BoardTicketHookDocument` holds the `hook` as the version holds it (the
   record's `BoardHookDocument`, so its name, its kind of work and its `delivers`), its `standing` (`due`, `running`,
   `passed`, `said-no`, `could-not-run`), the `cause` of a run that could not run, the `findings` of a no that halts for
   User, its `runs` at this wait (`jobId`, `launchedAt`, `outcome` or `null` while it runs, `cause`, `findings`,
   `endedAt`), User's `movesByHand` (`kind`, `by`, `reason`, `at`) and its `offers`, the commands forge takes on it now.
   Draw "Run <hook> again" only where `offers` holds `ticket-hook-run-again`, and "Move past <hook>" only where it holds
   `ticket-hook-move-past`; no rule of when is needed on the page.
2. **The two commands.** `ticket-hook-run-again` and `ticket-hook-move-past`, each
   `{ boardCommandVersion, kind, ticketId, hookId, reason }` (`page/@types/board/BoardCommandDocument.ts`). `reason` is
   User's why [12]: forge refuses an empty one `hook-move-without-reason`, and a hook the ticket does not wait on
   `hook-not-waiting`; both answer 409 with forge's sentence in `refusal.text`, to show in place as every refusal.
3. **The forecast.** A waiting ticket's `ticketForecasts[].steps` start with `{ kind: 'at-hook-point', hookPoint }`, then
   one `{ kind: 'hook-run', hookPoint, hookId, jobId }` per hook still to pass. `page/board/views/detail-panel/
   TicketOverviewModel.ts` switches on the step kinds; it typechecks today and words neither new kind: give each its words.
4. **The wait in the inbox.** The attention kind `hook-wait` (`page/board/shell/WaitingOnUserModel.ts`) reads "Hook" in
   the failure colours, counts on Tickets and opens the ticket's artifacts (`BoardRouter.artifactsRouteOf`), where TK8
   draws the alert. Its `metaText` is forge's.
5. **A passed hook point's list** (`lines/3-B-to-4-F.md` item 3, 4.J's by the cut). The board document carries a hook
   point's hooks only while the ticket waits there. A hook point it passed or has ahead reads from the ticket's artifacts
   (`TicketPipelineView.hookPoints`, through the artifacts endpoint, 6.E's) or from the pipeline record's version the
   ticket ran on; where 4.J draws a passed list, a ticket queued stands past the hook point after the review (or after the
   build with the review phase off), and one accepted past both and after Approve the code, as that line says.
6. **Fixtures.** `src/adapters/page-api/testing/ExampleBoardCommandDocuments.ts` holds an example of each command; the
   recording `hephaestus-fetch-board` holds each refused `hook-not-waiting` at a ticket at no hook point
   (`board-hook-run-again-refused`, `board-hook-move-past-refused`).
