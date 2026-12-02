# Stage 2: what is left for later stages

Stage 2 is merged on the run's branch in the cut's order: S2-B (`f79e5f22f`), S2-F (`a47a90321`), S2-D (`3172e7cea`),
S2-C (`3100fc520`), S2-G (`d822b89b0`), S2-E (`27b9fe5cb`) and S2-H (`59c2d3b3b`). The packages' own reports name what
they left; each item below has the stage or package that owns it.

## The checks at the stage's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at S2-H and again after the two fixes below.
- `cd apps/forge && bun run verify:integration`, run at User's word: red at S2-H, 869 pass, 1 skip, 2 fail. Both
  failures were integration specs no package ran: `cli/HoldJournalCrash.integration.spec.ts` read the ticket file
  `001-<slug>.md` that 2.D replaced with `ticket-states/001.json`, and
  `cli/hephaestus/HephaestusBuildJob.integration.spec.ts` read the ticket folder as a file and asked for the `## Handoff`
  section that 2.F took away. Fixed in 2.D's worktree (`e75afeafa`) and merged again (`73600f342`). The next run showed
  a third, older failure: `src/lib/program-check/ProgramCheck.integration.spec.ts` gave a planted script 500 ms, and on
  this machine the first launch of a freshly written script waits one to three seconds on the system's scan of it. The
  bound is now ten seconds (`930813eac`, on the run's branch; no package owns the spec, and the recording is unchanged).
  After both: 871 pass, 1 skip (the network-outage session, not recorded yet, the owner's gate G1), 0 fail.

## Left open

1. **The move 2.D did not build** (2.D's Done when, review findings 2.D-D1, D5, R1-1, R2-1 and R3-1;
   `lines/2-D-unowned.md` item 8; `lines/2-E-unowned.md`): the ticket's text as its own document; the spec and the plan
   on the storage port, with `TicketDocument.ts`, `ticket-documents/` and `TicketDocumentStore.ts` removed and the old
   documents endpoint mapped; the `artifact-sessions` record and its adapter folder; each run's context through
   `readFilesForRun`; the log's `madeFrom`. Owner: **2.I**, a continuation of 2.D in its own worktree, cut from the
   run's branch now. It runs beside 3.A, which is design only, and merges before 3.B is cut, since both change
   `Board.ts` and the log's types (a reading in `run-readings.md`).
2. **The Ticket step's agent** (2.E): nothing runs it yet, so the end to end spec delivers `ticket.md` with
   `artifact edit`. Owner: 6.A with 6.B.
3. **Serving `meta.json` to a run** (2.B): a run that names it finds it under `unmatched`. Owner: 5.H, as the design
   says.
4. **The answered questions on the ticket** (`lines/2-F-unowned.md` item 5): the answer reaches the next agent through
   the log, but neither the contract nor Gaia shows it on the ticket. Owner: 5.E, then 5.F, with the other asks of User
   (a reading).
5. **Names and docblocks that tell the old review** (`lines/2-F-unowned.md` items 2 and 3, `lines/2-D-unowned.md`
   item 6): `FailedPassUtil.ts` (`reviewResumesTheBuilder` and its docblock), `ReviewBars.ts` and `BuildJobPass.ts`: 4.D,
   which owns returned work and its counts. `TargetCatchUps.ts`'s docblock: 3.B, whose list names that file. The unused
   `QUESTIONS_SECTION_HEADING`: 9.A.
6. **Forge's documents** that still name `CONSTITUTION.md` at the repository root (`docs/glossary.md`,
   `docs/operations/getting-started.md`, `docs/operations/running-a-board.md`; `lines/2-C-unowned.md`), and any line of
   the operations documents that still tells of the ticket's body sections: 9.B.
7. **`BoardDocumentVersions.versionsOf`** has no shipping caller: 6.D and 6.E bring its readers.
8. **Recordings of a delivered file**: Gaia's recordings were retaken from a scratch forge before 2.E built the
   hand-over, so they hold only a file not yet delivered; authored answers hold the delivered bytes. Owner: 9.C, which
   retakes the recordings at the close.
9. **Gaia's Artifacts panel and ticket page** (2.H): "Used by", "Signed off at" and "Also available at" are worked out
   from the pipeline's order until the record holds Context lists (4.A, 6.C) and sign-offs (5.B); names fold Details
   open in edit mode until the step dialogs exist (6.F); the ticket's artifacts page heads with title and state until
   the board document names a ticket's current step (6.E, then 6.F); no artboard draws the After-the-merge group, and
   the fixture lets Plan and the Builder deliver what hooks will (4.G).
10. **"Open the ticket's folder"** shows the folder's path, since Gaia has no command that opens a folder: 9.D.
11. **The artifact frame's navigation gap** (2.H): a navigation made before the written document has finished loading
    counts as the second load and is not caught; the security review in `apps/gaia/docs/architecture.md` names it.
    Owner: 9.D, in the by-eye pass with the security review.
12. **Readings open for review** (`run-readings.md`, sections 2.F and 2.E): by-hand rounds counted from
    `ticket rereview` records; a refused waiver goes to the reviewer; the reviewer's fixes bounded by the red-handoff
    ladder, reset on unhold; old claims holding `handoffContradicted` still read; the `handoff-claim-false` finding class
    kept; the answer shown only through the log; a Hatch reply rebuilt from `hatch-applied` carries no hand-over answer;
    a file grown past 64 MiB is withdrawn by the next hand-over. Each stays as built unless its review says otherwise.
13. **Files changed outside a package's list** (`lines/2-B-unowned.md`, `2-C-unowned.md`, `2-D-unowned.md`,
    `2-E-unowned.md`, `2-F-unowned.md` item 1, `2-G-unowned.md`, `2-H-unowned.md`): each change stays with the package
    that made it, since it merged green; the next change of each file goes to the owner the handoff's table and the
    next cut name. `architecture/ImportDirection.spec.ts`'s layer row is 2.B's.

Closed at the stage's close, for the record: 2.B's lines to 2.F and 2.D are taken; `LOCAL_STORE_FILES.TICKETS_DIRECTORY_NAME`
is gone; the installed reference no longer names a ticket's `contentHash` (`INSTALL_VERSION` 54); the prompts, briefs,
templates and help no longer ask for `handoff`, `reviewText` or `handoffContradicted`; the waiver is in `meta.json` and
the body is no longer written; dispatch passes a held ticket over and Gaia shows the attention kind `ticket-held`;
`PipelineFactsAssembly.ts` no longer names the constitution's old path; the glossary's Handoff describes the hand-over.
Stage 1's leftovers keep the owners of `cut-stage-2.md` section 6.
