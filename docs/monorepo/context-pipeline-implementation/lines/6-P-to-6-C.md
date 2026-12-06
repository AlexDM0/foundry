# Lines from 6.P to 6.C

Paths are from `apps/forge/`.

1. **A git call shape for a file's agent.** The snapshot of a file's agent is
   `<worktrees>/document-agent/<ticketId>-<file name>` (for example `001-ticket.md`), so its `worktree add --quiet
   --detach <snapshot> <main tip>` (and the snapshot's `status`, `reset`, `clean` and `worktree remove`) are shapes the
   git recording and `RecordedGitFlow.ts` lack. Record them, and add to the stage's end to end a turn of the Ticket
   step's agent on `ticket.md` through the DrivePass: User's `artifact-session-comment` launches it as
   `ticket-writer` with `fileName` `ticket.md`, its first message is `FileAgentPrompt.md` naming the file, it takes the
   message as its next turn, and `artifact-session-turn-stop`, `-compact` and `-clear` act on it. Without the shape the
   DrivePass crashes at the snapshot.
2. **`PlaybookMoves.ts`.** 6.P changed three lines of it (the input's `artifactSessions`, the facts'
   `fileAgentMessages`, the move of `launch-document-agent` with `document: null` to `Jobs.launchOrResumeAgentOfFile`);
   take them with the file.
3. **`src/adapters/log/FrozenLogProblems.json`.** Its sentence that lists the job roles names `ticket-writer` and
   `editing-agent` now, as `JOB_ROLES` does; nothing else in the log's types changed.
4. **The refusals of a file's agent.** `BoardRefusal`'s `document-snapshot-touched`, `document-agent-not-live` and
   `document-run-short-of-files` carry a `TicketDocumentKind`. A file agent's snapshot touched opens the incident and
   logs `ticket-document-snapshot-touched` with the file's name, and refuses none of its requests at the turn end, since
   `HatchInbox` holds only a spec's or a plan's to then (`lines/6-P-unowned.md` item 1). Where the file's agent gets
   moves of its own, widen `document` to name its file.
5. **A compacted agent's successor is found by role, not by file.**
   `DocumentAgentSessions.previousAgentWasCompacted` reads the `job-launched` records of the same kind, role and ticket,
   and `job-launched` names no file. A ticket can have two markdown files that hooks made, each with an `editing-agent`:
   a Compact of one file's agent then gives the next agent of the other file the "earlier session shorter" section, and
   an end of the other file's agent after the Compact makes the compacted file's next agent start as after a Clear. Add
   the job's `fileName` to the fields of `job-launched` (the log's types and `FrozenLogProblems.json`), and match the
   earlier agents by it there.
