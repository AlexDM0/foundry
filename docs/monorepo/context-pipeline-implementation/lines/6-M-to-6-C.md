# Lines from 6.M to 6.C

Paths are from `apps/forge/`.

1. **The rule file's sentences on copies** (`.claude/rules/forge.md`, which 6.C owns last). No sentence of it is untrue
   after 6.M. Add, where it states the board documents' commit: a step's copy is made in the draft by
   `copy-instructions` from forge's installed default, with its origin; "Update pipeline" commits
   `forge/agents/<file>.md` and `forge/agents/copied-from/<file>.md` in the one commit, and `return-instructions-to-default`
   removes both there; the origin's blob on the main line is not compared, the copy's own blob guards the pair
   (`ConstitutionCommits.ts`, `baseIsCompared: false`).
2. **The git recording.** The commit of a removal stages it with `git add -- <path>` of a file removed in the commit
   worktree, the call shape the recording names `STAGE_OF_A_CHANGED_PATH`, and reads the committed tree's blob of a
   removed path as `BLOB_OF_A_MISSING_PATH`. Both shapes are recorded; the removal of a file is not recorded as its own
   case. Record `git add -- <removed path>` once with the git recording, and the committed tree's missing blob of a
   removed path, so the shapes the specs of `ConstitutionCommits.spec.ts` and `Airlocks.boardDocumentsUpdate.spec.ts`
   use for a removal stand on a recording of their own.
3. **`Board.ts`.** No line: the copies need nothing of it.
