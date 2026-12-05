# Lines from 5.B to 5.C

Paths are from `apps/forge/`.

1. **The move by hand past Approve the code.** `CodeApprovalMoves.standingOf` hands `movedByHandAt: null` to
   `CodeApprovals.standingOf`; fill it from the log's move by hand of this pass (since the ticket's newest
   `merge-queued` or `code-asked-again`). `AirlockClaims.mergeCandidatesOf` takes a ticket under Approve the code only
   with an approval of this pass at its branch's commit: add a ticket moved by hand, its readiness the move's place in
   the log, taken at the branch's commit when the claim is made (5.G section 4, reading 13).
2. **The move by hand past an approval.** A ticket waits at an approval as `ApprovalSignOffs.approvalOfTicket` reads it;
   a move past it enters the hook point after it (`HookPointMoves.enterHookPoint`), as every move past a step does.
3. **A hook done by User.** It halts the ticket until `signOffHookHasPassedIn` (`HookPointMoves.ts`) passes; a move by
   hand past it is `ticket move-past-hook`, which `HookRuns.requireWaitingHook` refuses today for a hook with no run.
