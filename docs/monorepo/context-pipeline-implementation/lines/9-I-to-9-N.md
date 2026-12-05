# Lines from 9.I to 9.N

Paths are from `apps/forge/`.

1. **The author's `log`, a new git call shape.** `src/lib/git/CommitAuthorship.ts` `readCommitAuthorship` runs
   `git log -1 --no-show-signature --format=%an%x00%ae%x00%cI --end-of-options <commit> --` at the repository's root. Record it in
   `src/lib/git/RecordedGitAnswers.integration.spec.ts` (a commit by a known author, and a commit git does not know, which
   exits 128, and a signed commit read under `-c log.showSignature=true`, whose answer holds no gpg line), add its `GIT_CALL_SHAPES` entries, and add a real-system spec `src/lib/git/CommitAuthorship.integration.spec.ts`
   under the git boundary in `src/testing/BoundarySpecs.ts`. Then `BoardDocumentVersions.spec.ts` can play the recorded
   answer through `BoardDocumentVersions.authorshipOf` beside its `rev-list` cases; today its applier cases give the
   reading by hand.
2. **Where the call is made.** Only `HephaestusRoutes.boardDocumentReadsOf` asks it, for a board document whose newest
   commit no version recorded (`BoardDocumentsReading.boardDocumentsOf`) and for each such commit of a document's versions
   (`versionsOfDocument`). A route case or a Gaia recording of a board whose constitution came by a pull now makes this call
   after its `rev-list`; no DrivePass flow does.
3. **The main line's reading of a copy** (`stage-6-leftovers.md` item 3) was built by 6.G
   (`InstructionFiles.stepInstructionsReadingOf`, `fd8973042`): once any version recorded a `boardDocumentsCommit`, each
   launch of a step's agent asks `rev-parse --verify --quiet --end-of-options <main tip>:forge/agents/<file>.md` (and
   `show` where it is there). 9.I changed no call shape of it. A recorded flow whose Apply or update commits a board
   document then makes that call at each later step launch; `bun run verify:forge` is green at 9.I's close, so every flow
   of stages 1 to 8 that reaches it answers it; a new flow of 9.N that commits a document should expect it.
4. **`git add -- <removed path>`** of a returned copy and its origin (`ConstitutionCommits.commitBoardDocuments`) stages
   the removal through the commit's own staging, held by `ConstitutionCommits.spec.ts` on recorded answers;
   `stage-6-leftovers.md` item 19's case of a removed path's missing blob is still yours to record.
