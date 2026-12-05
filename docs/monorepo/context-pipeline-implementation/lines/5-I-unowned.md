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

