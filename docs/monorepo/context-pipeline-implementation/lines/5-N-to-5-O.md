# Lines from 5.N to 5.O

Paths are from `apps/gaia/`. Forge 7.2 serves these and Gaia 4.15 reads and relays them; the page's types are in
`page/@types/board/BoardTicketDocuments.ts`, `BoardJobDocuments.ts`, `BoardVocabulary.ts` and `BoardCommandDocument.ts`.

1. **A ticket at Approve the code** (TK9 to TK13): `ticket.codeApproval`, present only there: `stage`, `review` (N, "Review 2"),
   `bringUpJobId` and `stall` (the bring-up's job, how it ended), `reviewStart` (how, the commit, since when), `askedAgain` (why, the commit
   signed off, the one put before User, the merge commit, the lines against the threshold, and `resolution`, the agent's change with its
   commits and files: TK13's fold), `abandonedBringUp` (why, `resetTo`, `leftAt`, `commitsTakenOff`, `droppedPaths`: the notice "Could not
   bring up to date"), `signedCommit`, `movedByHandAt`, `gates` (`greenPhase`, `greenIsCurrent`: "Build gates passed", "at <commit>"),
   `summary` (`branch`, `target`, `branchCommit`, `commitsBehind`: "3 commits behind main", `change` with its commits and each file's
   lines: "4 files changed +165 −15", `uncommittedPaths` and `descendsFromReviewStart`, the two facts a confirm names), `earlierNotes`
   ("Also available" from the second review) and `offers` (`code-approve`, `code-review-as-it-is`, `code-bring-up`,
   `code-bring-up-abandon`, `ticket-approval-move-past`). The fields are optional in the page types; make them required with the views.
2. **The commands**: `code-approve` (`{ticketId, notes, confirmed}`); a refusal `code-approval-needs-a-confirm` names
   `uncommittedPaths`, `worktree`, `reviewStart` and `commit` in its fields, and the confirm sends the command again with `confirmed`
   holding `uncommitted-changes` and `not-descending-from-the-review-start`. `code-bring-up` ("Bring up to date first", "Run again"),
   `code-review-as-it-is`, `code-bring-up-abandon` (`{ticketId, confirmed}`, "Review it as it was before"; its refusal
   `code-bring-up-abandon-needs-a-confirm` names `paths`). Retire the page's `merge-accept` and `merge-update` with the detail panel's
   Accept and Update branch and the Kanban's leading group: the server sends them as `code-approve` with no notes and as `code-bring-up`.
3. **Halts and moves by hand**: a hook of a ticket's wait offers `ticket-hook-red-accept` ("Accept the red", where it offered "Move past"
   at a no, with the same "Why" row) and lists `redsAccepted`; an approval's `movePastOffered` offers `ticket-approval-move-past`
   (`{ticketId, reason}`); every ticket's `movesByHand` lists each move with who and why ([12]: "the ticket shows it").
4. **The inbox**: `code-asked-again` and `bring-up-stalled` are named in `page/board/shell/WaitingOnUserModel.ts` and, with the smallest
   change that compiles, in `page/views/attention/AttentionModel.ts` ("Asked again", "Stalled"); their tone and route there are 5.O's.
   `page/board/utils/HookRunWordsUtil.ts` gained "Red accepted" for the move kind `ticket-hook-red-accept`, the same way.
