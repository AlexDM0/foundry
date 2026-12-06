# Lines from 9.E to 9.M

Paths are from `apps/gaia/` unless they start at `apps/forge/`. 9.E carries 9.H's contract facts to the page unchanged in shape
(`lines/9-H-to-9-E.md` item 3).

1. **The move past a spec's or a plan's approval.** A ticket at Approve the spec or Approve the plan is served
   `approval.movePastOffered: true`; the ticket's approval panel offers the move past there as it does at ticket review, and the move
   reaches `movesByHand` as `move-past-approval` with its approval and `commit` null.
2. **An agent's question on a file that is no spec or plan** is an `agent-question` decision with no `document`; its header is the
   file's name, and its answer reaches the file's session as its next message.
3. **What waits on User.** The attention kind `merge-accept` and the job state `merging-main` are gone from the page's types and the
   fleet; the fleet fixture's accept entry is now a `code-asked-again` entry (`waiting since`, `Open`). A ticket at Approve the code
   is the `sign-off` of its approval, its code asked again, or its stalled bring-up.
4. **A job's bound** is `boundTurns`, in place of `callBudget`, on the board's jobs.
