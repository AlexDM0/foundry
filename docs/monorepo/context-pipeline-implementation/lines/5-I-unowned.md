# Lines from 5.I for files its entry in the cut does not name

Paths are from `apps/forge/`. Each item says what 5.I changed or needs of a file no later package of stage 5 owns, and
proposes the owner of its next change.

1. **`src/testing/RecordedTalosStages.ts`** (taken, as the end to end's harness needs it). A scripted line is found by
   the last word of its command a spec scripted, since a script hook's read copies follow its words, and
   `ScriptedLineEnd.readsSeen` hands a spec the paths of the copies while they stand. Proposed owner: 9.C, which retakes
   the Talos recordings.
2. **`src/testing/RecordedGit.ts`** and the flow (`RecordedGitFlow.ts`): `update-ref --stdin` is now a call of the main
   checkout in every flow stage, the keep after any hold that recorded a commit; the git recording was taken whole
   again. Proposed owner: the next package that adds a call shape (`lines/5-H-unowned.md` item 2).
3. **The state's key `commit`** (`lines/5-H-unowned.md` item 1, to 9.A). The move into review writes no commit to the
   state any more, so only `ticket abandon --commit` and `ticket deliver --by-hand --commit` still set it; `ticket show`
   prints the last recorded commit before it. 9.A takes `'commit'` out of the state with the board document's field
   (5.L).
4. **`src/services/hephaestus/@types/ScriptHookRun.ts`**: `readsKeptByForge` beside `readNames`, so a script hook's
   Reads that name `meta.json` get the record. Proposed owner: 6.C, with the next change of a script hook's launch.
5. **The asking job of a question** (`lines/5-L-to-5-I.md` item 2): `decision-opened` and `incident-opened`
   (`src/domain/tracker-model/constants/LogRecordSchema.ts`) could name the job that asked, optional as a decision
   Hephaestus opens has none, so a ticket's answered questions name the asking job's kind after the job left the board.
   The frozen log table is retaken with it. Proposed owner: 9.A.
6. **Files 5.I changed that no row of the cut gives it** (review 5.I-D5): `src/services/hephaestus/AirlockAgentHistory.ts`
   (a conflict re-reviewer kept as the last worker stands in for the reviewer), `BuildJobSessions.ts` (a bring-up's
   call budget is its role's), `JobGateRuns.ts` (a bring-up gates in its role's phase), `MonitorSnapshotAssembly.ts`
   (the category of `recorded-commit-not-kept`, a row 5.N owned next and has merged since) and
   `src/services/hephaestus/CrashMatrix.merges.spec.ts` (an Airlock agent's head read before the slot's reset).
   Proposed owner: whoever merges 5.I into the run's branch keeps 5.N's side of `MonitorSnapshotAssembly.ts` and adds
   this one row; the rest go with the Airlock's files to their next owner (6.C for `MergedTreeGating.ts`' neighbours).
7. **Left open of `lines/5-C-to-5-I.md`** (review 5.I-D4), each with its proposed owner:
   - items 3 and 4, the end to end's cases of the accept of a branch with a person's commit and of the review count
     over three reviews with one asked again: they need a recorded flow stage with a commit after the review's start
     and the git recording retaken. Proposed owner: 9.C, which retakes the recordings at the run's end.
   - item 5 and 5.H's case in the end to end's twin (`HephaestusDrivePass.approvals.integration.spec.ts`): the three
     cases make no git call of their own. Proposed owner: 9.C, with `verify:integration` at the stage's end.
   - item 7, the view's standings required once `BoardDocumentAssembly.ts` passes them: 5.N has merged. Proposed owner:
     the next package that owns `TicketHookPointViewUtil.ts` (6.C).
   - item 8, a move by hand past Approve the spec or the plan, which needs a new entry of the ticket's record read as the
     document's approval. Proposed owner: 6.A, with the next change of the record's format.
   - the Airlock's specs of an agent's change measured over and under Approve the code's threshold, and of the landing
     after a new sign-off (no gate run where `main` did not move, merged and gated again where it moved): today only a
     change git cannot measure is claimed (`Airlocks.mergeApproval.spec.ts`). They need recorded answers of the diffs
     `CodeApprovalGitReadings.integration.spec.ts` records. Proposed owner: 6.C, the next owner of `MergedTreeGating.ts`.
8. **`src/services/artifact-storage/TicketCommitRefs.ts`** (5.H's, review 5.I-C6): `keepUnkeptCommits` has no caller
   since the sweep keeps every recorded commit in one transaction (`KeptCommitSweep.ts`, `keepRecordedCommits`); only
   its spec reads it. Remove it with its spec cases, and `KeptCommitRefs.keptRefsUnder` with its recording if nothing
   else reads it then. Proposed owner: 9.A, with the next change of the kept refs.
9. **The landing's refusal of a head git cannot read** (review 5.I-C3): `AirlockLandings.ts` refuses the merge
   `git-failed` where the head's tree or commit of code User approved cannot be read; no spec claims it, since the
   Airlock's harness has no recorded failing tree read. Proposed owner: 6.C, with item 7's landing specs.
