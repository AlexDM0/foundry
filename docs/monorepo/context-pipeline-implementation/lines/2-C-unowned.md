# Lines from 2.C for files the cut of stage 2 gives no owner in group 3, or another owner

Paths are from `apps/forge/`. 2.C changed each file below only where its change broke it or named the old path; each
item says which. "Green" means the file had to move in the same commit, or `bun run verify:forge` was red there.

1. `src/services/tracker/BoardOfContents.ts` (2.D's in group 2): one line passes the store's
   `constitutionInCheckout` to the Board, which the store's own lines (2.C's) read; without it the Board never sees
   the field. Green. Proposed owner: 2.C, as part of the store's lines that read the constitution.
2. `src/services/lifecycle/MergeRun.ts` (2.D's in group 2; no owner named for group 3): V20 joins the resolution scope
   checks of a tracker in a folder, so a resolution cannot land a board document there. Not forced by green: the cut's
   "a branch that changes `forge/` never lands" asks it. Its spec is `MergeRun.projectScope.spec.ts`. Proposed owner in
   group 3: 2.C, the shared forge files' owner, beside `Customs*.ts`; the cut owner confirms before S2-C.
3. `cli/hephaestus/HephaestusWording.instructions.spec.ts`: the tracked constitution is `forge/constitution.md`, and a
   board constitution git confirms the main line does not hold reads the installed default, while a main line git
   cannot read refuses the launch naming the file. Green.
   `src/services/hephaestus/DrivePass.heldTargets.spec.ts`: the held file is `forge/constitution.md`. Proposed owner:
   none; each moves with the reading it holds.
4. The git boundary's specs and test support: `src/lib/git/RecordedGitAnswers.integration.spec.ts`,
   `RecordedGitScenarios.integration.spec.ts`, `src/testing/RecordedGit.ts` (two call shapes),
   `src/testing/RecordedGitScenarios.ts` (six scenarios), `src/testing/RecordedGitScenarioCalls.ts` (the `-z` diff
   against `<main tip>` V20 asks of a branch that merged main). Lib may not import `shared`, so both specs name
   `forge/constitution.md` in a local constant. Green, and the specs of V20. Proposed owner: the owner of the git recording, the shared forge files.
5. `cli/adoption/FrozenClaudeInstall.json` (2.E's): the two `initOutput` lines, `lines/2-C-to-2-E.md` item 3.
   `InitCommand.ts` is 2.C's and names the constitution's new path in its next step; the frozen table compares that
   output, so it moved in the same commit. Green. It holds no installed file's text and raises no install version; 2.E
   retakes the table in group 4 and keeps the two lines. The cut owner confirms the change outside 2.E's retake.
6. `src/services/hephaestus/BoardState.spec.ts` (2.G's): two recorded steps, `lines/2-C-to-2-G.md` items 3 and 11.
   The state read asks git for `forge/constitution.md` now, so the old steps went unanswered. Green.
7. Not changed, and stale since the move: `docs/glossary.md` ("Constitution", "Constitution commit"),
   `docs/operations/getting-started.md` and `docs/operations/running-a-board.md`, which name `CONSTITUTION.md` at the
   repository root; and the glossary's "instruction file", whose V11 sentence holds for the board's constitution no
   more: V20 refuses a change of it whatever the ticket names. Proposed owner: 9.B, the documents.
8. `src/services/hephaestus/BuildJobPass.retry.spec.ts` (no owner named in group 3): its scene names the main line
   `main` while the recorded flow it plays is on `master`; V20 now asks `merge-base <target> HEAD`, which the flow
   answers for its own main line only. The scene names `RECORDED_FLOW_MAIN_LINE`. Green. Proposed owner: the shared
   forge files' owner.
9. `docs/monorepo/context-pipeline-implementation/cut-stage-2.md` (the cut owner's): 2.C's Done-when "a branch that
   changes `forge/` never lands" holds for every build and review, and for a tracker in a folder for every Airlock
   agent's work. At a tracker at the repository root, no Airlock agent's work meets V20: a conflict resolution (V10
   alone), a red gate's fix and a conflict re-reviewer's fix (no scope check), because
   `AirlockAgents.refusedOutsideProjectScope` and `MergeRun.resolutionScopeVerdictOf` ask git nothing for a root
   tracker. Closing it asks git calls the conflict flow of the frozen table of 0.C does not hold, and the same Done-when
   says the table holds with no amendment. The cut owner picks one: narrow the Done-when to "a branch that changes
   `forge/` never lands, but through a root tracker's Airlock work", or amend the table for the conflict flow so a
   later package runs V20 (with V5 and V13) on a root tracker's Airlock work. Proposed owner: the cut owner.
