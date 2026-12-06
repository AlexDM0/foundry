# Lines from 5.C to 5.N

Paths are from `apps/forge/`. Forge's side is built; the contract, its mappers, Gaia's server and the board document are
yours.

1. **The accept on a red.** The control kind `ticket-hook-red-accept` with `{ ticketReference, hookId, reason }`
   (`src/shared/@types/ControlCommand.ts`, applied by `src/services/control/HookRedAcceptControls.ts`), refused
   `hook-move-without-reason` or `hook-not-waiting` (with `move: 'accept-red'`). It is taken only at a hook whose newest
   run said no (`TicketHookPointViewUtil.STANDINGS_OF_MOVE['accept-red']`), and logs `hook-red-accepted` with
   `hookPoint`, `hookId`, `jobId` (the run whose no was accepted), `by`, `reason` and `readsVersion`. Add the kind to
   the contract's command kinds and `BoardCommandMappingUtil.ts` / `BoardCommandReadingUtil.ts`, with its sample and
   recording.
2. **The move past at a no is gone.** `move-past` is no longer offered or taken at `said-no`; a no is passed only by its
   accept. `TicketHookView` (`src/domain/tracker-model/@types/TicketHookPointView.ts`) gained `acceptOffered` (the offer
   of the accept) and `redsAccepted` (`{ jobId, by, reason, at }`, oldest first). Map both into
   `BoardTicketHookDocument` (`packages/forge-contracts/@types/BoardJobDocuments.ts`) in `BoardJobMappingUtil.ts`, so
   Gaia offers "Accept the red" where it offered "Move past" at a no, with the same "Why" row.
3. **The move by hand past an approval.** The control kind `ticket-approval-move-past` with `{ ticketReference, reason
   }` (`TicketByHandControls.ts`), refused `no-approval-waits`, `approval-move-without-reason`,
   `approval-move-not-offered` (the approval of a spec or a plan), `code-bring-up-running` and `code-branch-unreadable`.
   It logs `approval-moved-past` (`approval`, `by`, `reason`, `commit` at Approve the code), or `hook-moved-past` at a
   hook done by User. Add the kind to the contract, offered at a ticket at an approval (5.L's) and at Approve the code:
   in `choosing`, `in-review` and `bring-up-stalled`, never in `bringing-up`. The standing `moved-by-hand` of
   `CodeApprovalStanding` is now reached; serve it with its `movedAt`.
4. **The moves by hand on the ticket.** `Board.movesByHandOf(ticketId)` answers every move User made by hand on the
   ticket, oldest first: `move-past-hook`, `accept-red` (with the run) and `move-past-approval` (with the approval and
   the commit), each with `by`, `reason` and `at`. Serve them on the ticket of the board document, for Gaia to show
   ([12]: "the ticket shows it").
5. **The view's standings** (`src/services/hephaestus/BoardDocumentAssembly.ts`, `ticketHookPointOf`): pass `standings:
   board.hookRunStandingsOf(ticket.id)` to `TicketHookPointViewUtil.hookPointViewOf`, so a ticket being written,
   approved or merged reads each hook as the Board moves it (`lines/4-I-to-4-H.md` items 2 and 3).
6. **The attention kind of a hook that halts for you** is the `hook-wait` entry with `waitsFor: 'said-no'`
   (`AttentionEntries.ts`), as before; its findings now carry a script hook's output (the last twenty lines it printed),
   so Gaia shows them as the hook's output where the hook halts the ticket.
7. **The log's new kinds** `hook-red-accepted` and `approval-moved-past` are in `MonitorSnapshotAssembly.ts`'s per-kind
   map as `forge`; `docs/reference/hephaestus-api.md` names neither yet.
