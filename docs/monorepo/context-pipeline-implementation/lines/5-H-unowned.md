# Lines from 5.H for files no later package of stage 5 owns

Paths are from `apps/forge/`.

1. **The state's key `commit`** (proposed owner 9.A, as `cut-stage-5.md` section 5 says). The builder's end entry in
   the ticket's record holds the commit the state's `commit` held. Once 5.I stops writing it and 5.L removes the board
   document's field, `'commit'` leaves `TICKET_STATE_FORMAT.OPTIONAL_KEYS`
   (`src/adapters/ticket-states/constants/TicketStateFormat.ts`), `TicketStateFile.ts`'s optional text keys and
   `TicketFrontmatter.commit` (`src/domain/tracker-model/@types/Ticket.ts`), the format staying 1, and
   `FrozenTicketStateProblems.json` is taken again where it names it.
2. **`src/testing/RecordedGit.ts`** (proposed owner: the owners of the git recording, 5.B, then 5.C, then 5.I). The
   cut names the git recording and `RecordedGitFlow.ts` but not the file that names the recording's call shapes. 5.H
   added the `KEPT_REFS_*` shapes and the placeholder `<ref prefix>` there, as part of the git recording it owned
   first (a reading, `run-readings.md`, 5.H); the next package that adds a call shape to the recording takes it.
3. **A hook done by User records User's run only where it holds the code** (proposed owner: the close of stage 5's
   second pass, in `stage-5-leftovers.md`, as stage 4's second pass merged its small fixes). The note's review
   (5.H-N0-12) and its reading 10 record a `person` run at a hook done by User after the build, after the review and
   after Approve the code only. Today `Board.startPersonRunsAtSignOffHooks` (`src/domain/tracker-model/Board.ts`)
   starts one at every halt, with a null commit before the build. The change: it leaves out a wait whose hook point
   holds no handed-over code or is `after-the-merge`, and its spec claims both.
