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
