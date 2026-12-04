# Lines from 4.C for files its entry in the cut does not name

Paths are from `apps/forge/`. Each item says what 4.C needed of a file it does not own, or what it changed beside its
entry and why, and proposes the owner of the file's next change. No file of `apps/gaia` or `packages/` changed.

1. `src/services/control/ArtifactControls.ts` (the cut: 4.C in stage 4, else 5.D). A hook's hand-over needs the row of
   an `agent-hook` job, its `hookId`, which needs the domain's hand-over to take a hook's row first
   (`src/domain/tracker-model/TicketArtifactMoves.ts`, which the cut names for no package, and
   `utils/ArtifactStepUtil.ts`, 4.D's). Not changed. Proposed owner: 4.D, with both domain files
   (`lines/4-C-to-4-D.md` item 12).
2. `src/services/hephaestus/Regrouping.ts`: not changed. A hook's agent works in `<worktrees>/sessions/<job>/`, which
   Regrouping already counts as Hephaestus's own, so its code snapshot there is no leftover worktree. Proposed owner:
   none.
3. `src/adapters/@types/HephaestusLogRecord.ts`: not changed; `AgentHookSessions.removeUnheldSnapshots` answers the
   snapshots it left in place of logging them. Proposed owner: 4.D, which wires the removal and logs its leftovers.
4. Changed beside the entry, as the job kinds needed: `src/shared/@types/LogFileProblem.ts` (the list item `findings`
   of the log's new field), `src/adapters/progress/@types/StoredProgressFile.ts` (the stored job's `hookId`),
   `src/adapters/utils/LogUtil.ts` (the wording of `hookId` and `findings`). They are the log's and the progress file's
   types the cut gives 4.C for the job kinds. Proposed owner: 4.D, with the log's types.
5. Changed beside the entry: `src/domain/tracker-model/Board.ts` gained `hookRunShortfallOf`, the query an agent hook's
   run end reads (the cut gives 4.C the Board's branches on the job kind only). Proposed owner: 4.D, with the Board.
6. Changed beside the entry: `src/services/hephaestus/@types/JobLaunchFacts.ts` (4.E's for the gates) gained
   `agentHook`, which the hook's launch text reads. Proposed owner: 4.E, as the cut gives it.
