# Stage 5: what is left for later stages

Stage 5 is merged on the run's branch in the order of the cut's graph: 5.H, 5.A, 5.G, 5.E, 5.F, 5.D, 5.J, 5.B, 5.C,
5.L, 5.N, 5.I, 5.K, 5.M and 5.O (the last merge `6c6bac961`). The packages' own reports name what they left; each item
below has the stage or package that owns it. An item that a later package of stage 5 closed is listed as closed, so no
one looks for it again. Where a package handed an item to a package of this stage that did not build it, the owner is
the one that package proposed, or the stage that owns the files next.

## The checks at the stage's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `6c6bac961`.
- `cd apps/forge && bun run verify:integration`, run at User's word: green at `6c6bac961`, 884 pass, 1 skip (the
  network-outage session, not recorded yet, the owner's gate G1), 0 fail, in 313 seconds. No fix was needed.

## Closed inside the stage

- 5.H's sites of a run (`Board.recordCommit`, `recorded-commit-not-kept`, the sweep, the by-hand entries): built by 5.I.
  A failed drop is logged as `recorded-commit-not-kept` with `commit` null (5.I's reading in `run-readings.md`).
- 5.H's `meta.json` under "Kept by forge" and the page ticket's `commit` field: built by 5.L and 5.M.
- 5.A's hook done by User that only waited: 5.B halts the ticket there and records the sign-off.
- 5.A's temporary narrowings in `PipelineRecordMappingUtil` and `BoardCommandReadingUtil`: removed by 5.E.
- 5.A's rule file one commit ahead of format 9: true at the merge.
- 5.D's effect reader (`EFFECT_READER_*`, `ticket-document-agent-effect-read`): removed by 5.B.
- 5.L's `sign-off` attention entry: forge sends it since 5.I.

## Left open

### Forge

1. **A session of any markdown file**: a session's job is not typed by its file, so a message queued for `ticket.md` or
   a hook's markdown file starts no agent turn, and Compact, Clear and turn-stop answer `changed: false`. The Ticket
   step has no `ticket-agent` role with its brief, a hook's offer notice still starts a turn, and `agentJobId` is filled
   for the spec and plan only (5.D, 5.B, 5.C, 5.J; `lines/5-C-unowned.md` item 4). Owner: **6.F** with 6.B's roles,
   as 5.C proposed.
2. **`ArtifactSessions.documentKindOf` finds the spec only among opened documents**, so the first save of `spec.md` on a
   draft filed by `ticket add` stores a generic file (`lines/5-J-unowned.md` item 1). The documents recording works
   around it. Owner: **6.D**, which owns the board's artifacts next.
3. **The approval of the code's end to end cases**: the accept of a branch with a person's commit, the review count
   over three reviews with one asked again, 5.H's case in the integration twin, and 5.G's conflict resolved with
   `resolvedFiles` and a bring-up's launch in the crash matrix. Each needs a new recorded git flow stage, with the
   count behind, `log --patch` after a merge commit and the summary's `log -z --format` and `diff --numstat -z`
   (5.C, 5.G, 5.I, 5.N). Owner: **9.C**, which retakes every recording.
4. **5.I's missing crash tests**: a crash between a start and its hold, between an end's hold and its ref, a keep that
   fails at the landing, and a held ticket's round settled once usable. Owner: **9.C**.
5. **A move by hand past Approve the spec or Approve the plan** is refused (`approval-move-not-offered`); allowing it
   needs a new entry kind in the ticket record, a format change. The rule of whether the move is offered lives in
   `CodeApprovalAssembly.ts`, not in `MoveOffers.ts` (5.C, 5.I, 5.N). Owner: **9.A**.
6. **The view's `standings` fact is still optional**, and `ticket show` does not print the moves by hand (5.C, 5.I).
   Owner: **9.A**.
7. **Attention**: forge declares `code-asked-again` and `bring-up-stalled` but does not emit them, and still emits
   `merge-accept`, worded "Accept", for a ticket at Approve the code (5.N, 5.O). Owner: **9.A**.
8. **User's stop of a bring-up with no session** ends it `stopped`, not `bring-up-abandoned` (`lines/5-G-unowned.md`
   item 9). Owner: **9.A**.
9. **Log the asking job** with `decision-opened` and `incident-opened`, so an answered question names its asker after
   the job leaves the board (`lines/5-I-unowned.md` item 5). Owner: **9.A**.
10. **Retired values and kinds to remove**: the ticket state's `commit` key with FrozenTicketStateProblems.json retaken;
    `out-of-date`, `plan-out-of-date` and `if-person-approved` (still read in `PipelineFile.ts`); `merge-accept` and
    `merge-update` in `ControlCommand.ts`; `ticket-document-approve` in forge, the contract and Gaia; a stored
    `mergeAccepted` read by nothing; the unused effect-reading report schema in `ReportSchemas.ts` and the docblock in
    `ArtifactSession.ts`. Owner: **9.A**.
11. **`delivery-still-read`** covers approvals and hooks done by User only; a hook reader's Context or Reads is refused
    only at "Update pipeline" (5.A). Owner: **6.B**. A refusal raised inside a hook move or save comes with no row,
    because `PipelineDefinitionEditUtil.definitionAfterEdit` throws before the edited definition is returned
    (`lines/5-E-unowned.md` item 2); refusals from `pipeline-update` carry no `place`. Owner: **6.B**.
12. **`src/testing/RecordedGit.ts`** has no owner in the cut (`lines/5-H-unowned.md` item 2). Owner: **9.C**.

### Documents

13. **Forge's documents lag the stage**: `delivery-still-read` and format 9 are missing from
    `apps/forge/docs/reference/refusals.md`, `docs/cli.md` still says the documents endpoint answers an unreadable
    session record, `hephaestus-api.md` still words a hook done by User as `hook-wait`, and the installed `Reference.md`
    with `FrozenClaudeInstall.json` and `glossary.md` still mention merging main. Owner: **9.B**.
14. **`RedHandoffMessage.md`** tells a bring-up that its last red parks the ticket; a bring-up abandons instead
    (5.G), and a hook's run waits at its hook point (stage 4's item 11). Owner: **9.B**.
15. **Gaia's docs**: `apps/gaia/docs/contracts.md` line 193 names old versions; the header of
    `apps/gaia/docs/design/pipeline.md` still says "Nothing here is built". Owner: **9.B**.

### The frozen route

16. **The frozen route's two `merge update` variants** are not rewritten as `code bring-up` variants, and the added
    `update-ref` and `rev-parse` records are not taken (5.G, 5.H). Owner: **9.C**.

### Gaia and the contract

17. **The interim documents route** (`TicketDocumentsRoute`, its composer, client and types, its own standing of the
    spec and plan, the `documents` event fingerprints) has no reader since 5.K. Owner: **9.A**.
18. **The settings key `reviews-and-merge-accepts`** keeps its old name; renaming changes the stored settings format
    (5.O). Owner: **9.A**.
19. **The inbox's `sign-off` entry** opens the ticket's form, not the approval (`WaitingOnUserModel.ts`
    `ARTIFACTS_ROUTED_KINDS`, 5.M item 2); the questions panel's Acceptance list marks waivers from the ticket's text
    only. Owner: **9.A**.
20. **"Made from: ticket version … · main at …"** and "Also available" from the ticket's own version: the board serves
    neither (5.M). Owner: **6.E**.
21. **Who made each commit** is served as git's author name, not mapped to the run with 5.H's entries (5.N). Owner:
    **6.E**.
22. **"Open the diff" (TK9) and TK10's per-gate list** are not built: the board serves no diff and no bring-up gates
    (5.O, argued in `pipeline.md`'s deviations). Owner: **6.E** for the data, then **6.F**.
23. **Code and Split views do not draw changes**, only Preview (5.K, a recorded deviation); hooks share the spec agent's
    Flint habitat. Owner: **6.F**.
24. **`HookWaitFixture`'s Staging smoke** still offers Move past at a no, which forge 7.2 makes the red accept (5.O).
    Owner: **6.F**.
25. **Page files 5.E edited to compile** (`lines/5-E-unowned.md` item 1) and `AttentionModel.ts`'s "Sign off" text
    (`lines/5-L-unowned.md` item 2) have owners only by the merges that followed. Owner: **6.F** for the page.

### The by-eye pass

26. **Painted points** (5.F, 5.M, 5.O): a list's menu opens inside the dialog's scrolling body, so PD11's "Delivered
    after this step" group paints under the foot (the design system's Menu); TK1's previews paint folded; TK9's tag
    shows the screen clock's age; the status pill clips its text in the page head. Owner: **9.D**.

### Notes, no work

- Step dialogs have no "Add context" menu yet; that `meta.json` and the notes are never offered there holds by design
  until 6.F builds it.
- An abandoned bring-up's head is reachable by `leftAt` and kept under a ref since 5.I.
- The `artifact-findings-send` command has no end to end spec and the Compact launch text no wording spec; the Board
  behaviour is covered by unit specs (5.D). Owner if wanted: **9.C**.
- One recording run of 5.J saw `~/.gaia/browser-profile/.../Network Persistent State` change; that was a Gaia running
  on the machine, not a spec.
