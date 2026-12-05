# Lines from 5.C to 5.I

Paths are from `apps/forge/`. 5.I owns the chain's files after 5.C (cut, section 3).

1. **Where 5.H's `person` entries go for the moves by hand** (cut, 5.C "Builds", the last sentence). The moves are all
   in `src/domain/tracker-model/ApprovalMovesByHand.ts` (`movePastApproval`) and the files it calls:
   - a hook done by User halts the ticket where `HookPointMoves.enterHookPoint` enters a wait whose next hook is one
     (`ApprovalSignOffs.approvalOfTicket` answers its `HookId`): the `person` start;
   - a move by hand past such a hook (`HookRuns.moveTicketPast`, its sign-off hook branch `logSignOffHookMovedPast`),
     past ticket review (`ApprovalMovesByHand.movePastApproval`, `approve-the-ticket`) and past Approve the code
     (`CodeApprovalMoves.moveByHand`) leave with no sign-off of the code: the `person` end, in the same change as the
     `approval-moved-past` or `hook-moved-past` record. `CodeApprovalMoves.moveByHand` names the branch's commit it took
     (`commit` of `approval-moved-past`), which the end entry can carry.
2. **Never asked again after a move by hand** (5.G sections 7 and 8, reading 13, [130]). The ask again you build at the
   merge and the sweep needs an approval of the code in this pass (`CodeApprovalMoves.approvalsOfThisPassOf`); a ticket
   moved by hand has none (`CodeApprovalMoves.moveByHandOfThisPassOf`), so nothing is asked. Keep that read when you
   write `code-asked-again`, and add the spec: a ticket moved by hand past Approve the code whose merge an agent changed
   past the threshold lands with nothing asked.
3. **`lines/5-B-to-5-C.md` item 4, not built by 5.C**: the end to end's case of 5.G, the accept of a branch with a
   person's commit. It needs a recorded flow stage with a commit made after the review started that descends from the
   gated commit (`src/testing/RecordedGitFlow.ts`, the walk in `src/lib/git/RecordedGitAnswers.integration.spec.ts`) and
   the git recording retaken, which you take for 5.H's case anyway; then `code approve` takes the commit with no confirm
   and the Airlock lands it with no agent called.
4. **`lines/5-B-to-5-C.md` item 6, the case 5.C did not write**: the review count over three reviews with one asked
   again from the commands. It needs `code-asked-again`, which you write.
5. **The end to end's twin.** 5.C added two cases to `cli/hephaestus/HephaestusDrivePass.approvals.spec.ts` (the accept
   of a halting hook's red, the move by hand past a hook done by User). Add them to
   `HephaestusDrivePass.approvals.integration.spec.ts` when you take your case there; they make no git call of their
   own.
6. **`ticket show`** (`cli/tickets/TicketReadingSubcommands.ts`, yours): print the ticket's moves by hand
   (`Board.movesByHandOf`: what was passed, by whom, why and when), so the CLI shows them on the ticket as the board
   document will (`lines/5-C-to-5-N.md` item 4).
7. **The view's standings** (`TicketHookPointViewUtil.ts`): `TicketHookPointFacts.standings` is optional until 5.N's
   `BoardDocumentAssembly.ts` passes `board.hookRunStandingsOf(ticketId)` (`lines/5-C-to-5-N.md` item 5). Once it does,
   make it required and remove the forecast and log readings (`loggedStandingOf`, `forecastSteps`), so the view reads
   the Board's one rule (`lines/4-I-to-4-H.md` items 2 and 3).
8. **A move by hand past Approve the spec or Approve the plan** (review 5.C-D1). [12] keeps a person's move by hand past
   every approval, but `ticket move-past-approval` refuses these two (`approval-move-not-offered`), since the
   document's next step reads its approval from the record's sign-offs (`EditedDocumentUtil.approvalsOf`) and a move
   with no record entry would leave the ticket stuck. Add an entry of the record for the move (with `by`, `reason` and
   the version passed), read it as the document's approval in `EditedDocumentUtil.approvalsOf`, then take the move in
   `ApprovalMovesByHand.movePastApproval` through `TicketDocuments.approveOnceTheApprovalPassed`, and drop the refusal
   from `docs/cli.md`, `docs/reference/refusals.md` and `.claude/rules/forge.md`. The record's format is yours.
