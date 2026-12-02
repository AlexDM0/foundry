# Lines from 2.C for files the cut of stage 2 gives no owner in group 3, or another owner

Paths are from `apps/forge/`. 2.C changed each file below only where its change broke it or named the old path.

1. `src/services/tracker/BoardOfContents.ts` (2.D's in group 2): one line passes the store's
   `constitutionInCheckout` to the Board. Proposed owner: 2.C, as part of the store's lines that read the constitution.
2. `src/services/lifecycle/MergeRun.ts` (2.D's in group 2): V20 joins the resolution scope checks of a tracker in a
   folder. Proposed owner: the shared forge files' owner, beside `Customs*.ts`.
3. `cli/hephaestus/HephaestusWording.instructions.spec.ts`: the tracked constitution is `forge/constitution.md`, and a
   board constitution the main line does not hold reads the installed default instead of refusing the launch.
   `src/services/hephaestus/DrivePass.heldTargets.spec.ts`: the held file is `forge/constitution.md`. Proposed owner:
   none; each moves with the reading it holds.
4. The git boundary's specs and test support: `src/lib/git/RecordedGitAnswers.integration.spec.ts`,
   `RecordedGitScenarios.integration.spec.ts`, `src/testing/RecordedGit.ts` (two call shapes),
   `src/testing/RecordedGitScenarios.ts` (three scenarios). Lib may not import `shared`, so both specs name
   `forge/constitution.md` in a local constant. Proposed owner: the owner of the git recording, the shared forge files.
5. `cli/adoption/FrozenClaudeInstall.json` (2.E's): the two `initOutput` lines, `lines/2-C-to-2-E.md` item 3.
6. `src/services/hephaestus/BoardState.spec.ts` (2.G's): two recorded steps, `lines/2-C-to-2-G.md` item 3.
7. Not changed, and stale since the move: `docs/glossary.md` ("Constitution", "Constitution commit"),
   `docs/operations/getting-started.md` and `docs/operations/running-a-board.md`, which name `CONSTITUTION.md` at the
   repository root. Proposed owner: 9.B, the documents.
