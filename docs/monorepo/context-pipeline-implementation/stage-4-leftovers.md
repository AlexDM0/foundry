# Stage 4: what is left for later stages

Stage 4 is merged on the run's branch in the order of the cut's graph: 4.B, 4.A, 4.C, 4.F, 4.E, 4.G, 4.D, 4.I, 4.H and
4.J (the last merge `689782ed0`). The packages' own reports name what they left; each item below has the stage or package
that owns it. An item a later package of stage 4 closed is listed as closed, so no one looks for it again.

## The checks at the stage's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `689782ed0` and again after the fix below.
- `cd apps/forge && bun run verify:integration`, run at User's word: red at `689782ed0`, 870 pass, 1 skip, 2 fail. The two
  failures were `CrashMatrix.integration.spec.ts`'s resumes of a build job: since 4.H made `nextGatesLinesOf` required
  and set it in `DrivePassHarness.ts`, a build job's resume message names its gates, and the twin still expected the bare
  message. Fixed on 4.H's branch (`874f10f10`, merged as `ea8ed1d8a`), since the harness and the drive's specs are 4.H's
  after 4.D. Then green: 872 pass, 1 skip (the network-outage session, not recorded yet, the owner's gate G1), 0 fail,
  in 317 seconds.

## Left open

### The agent hook in the end to end

1. **An agent hook in `HephaestusDrivePass.hooks.spec.ts` and its integration twin**: an agent hook that says no and
   passes on the next version, and a hook with "May change the code" whose commits pass the gates again. Each needs git
   shapes the recording does not hold: `show <main>:forge/agents/<hookId>.md` (the launch, and "Update pipeline" for
   [178]), the snapshot's calls (`worktree add --detach` into `sessions/<job>/code`, its status, reset and clean, and the
   Customs calls there), the worktree hook's `status --porcelain=v1 --untracked-files=all` and `clean -f -d --quiet`, the
   git calls `JobSandbox` makes from the deliveries folder or a snapshot, and a fake agent scenario that reports a hook's
   verdict. It was 4.D's "Done when", carried to 4.H, and is not met; recordings run one at a time
   (`lines/4-H-unowned.md` item 1, `lines/4-C-to-4-D.md` item 7, `lines/4-B-to-4-D.md` item 8). Owner: **9.C**, which
   retakes every recording, unless the workflow schedules a recording step before then. The unit and Board specs
   (`HookRuns.spec.ts`, `AgentHookSessions.spec.ts`, `HookCommitGates.spec.ts`) hold the logic meanwhile.
2. **No spec drives a full launch to show an agent hook's environment holds no secret** (4.C). The claim rests on the
   hook definition having no secret field and on the launch building every job's environment the same way. Owner:
   **9.C**, with item 1's end to end.
3. **The return after the plan** has no spec: it needs a ticket with opened documents (`lines/4-D-to-4-H.md` item 11).
   Owner: **5.D**, whose edit session opens the documents.
4. **Tracks [163], [171]**: no new spec; it is unchecked whether stage 3's specs cover the after-the-merge hooks running
   when a track merges. Only the track-queued entry before a track is confirmed. Owner: **9.C**, with the frozen route's
   track-board variant (`0C-frozen-table-plan.md`).

### Forge

5. **The gate verbs do not check [178]**: `forge gate add` can apply a draft with an agent hook whose instructions are
   missing; the run is then refused at launch as `instructions-missing` (`lines/4-H-unowned.md` item 2, from
   `lines/4-A-to-4-D.md` item 5). Owner: **6.B**, which owns the setup's controls next.
6. **`hookInstructionsPathOf` stays in `PipelineDraftControls.ts`** (4.A); 4.C's launch reads the same
   `forge/agents/<hookId>.md` path. Owner of the move to `BoardDocuments.ts`: **6.A**, which owns instructions.
7. **A paused script-hook line launched again keeps its job's `childInstance` at 1** (`lines/4-H-unowned.md` item 3), so
   `RunContextFiles` may remove that instance's read copies. Owner: the next package that changes `ScriptHookRuns.ts`;
   proposed **5.D**, whose hooks due again run there.
8. **An agent hook whose snapshot git could not create is retried every pass, and nothing tells User** (4-C line 6).
   Owner: **5.C**, which owns the halts for User.
9. **One list of the standings User's two moves take**: `HookRuns.requireWaitingHook` writes inline what
   `TicketHookPointViewUtil.STANDINGS_OF_MOVE` holds, and the view reads a wait's standings itself
   (`lines/4-I-to-4-H.md` items 1 to 3, not taken by 4.H). Owner: **5.C**, which owns every move by hand.
10. **Two readings that describe less than happened** (`run-readings.md`, 4.H): a run still `gating` after its ticket left
    the hook point ends as `worktree-unreadable`; a wait whose handed-over code has no commit reads as
    `no-code-handed-over`. Owner: **5.D**, with the hooks due again.
11. **`RedHandoffMessage.md`** says a hook's last red "parks the ticket for User"; the hook's run could not run and the
    ticket waits at its hook point (`lines/4-H-unowned.md` item 4). Owner: **9.B**, with the glossary.
12. **The approvals' own sign-off lists**: until 5.A stores them, the [57] move check reads each Ticket-phase approval as
    signing off its own step's Delivers (4.A). Owner: **5.A**.
13. **A script's own risks** (`reviews/4-B.md`): a script that prints its secret puts it in its own event log, which forge
    cannot redact since it never holds the value; the line sandbox's network is all or nothing, so a hook with a secret
    and one domain can reach any domain, and enforcing domains needs a change to the `GateConfinement` port for gates
    and hooks alike. Main-line copies are text through `MainLineReads.textAt`: a script finds only the files its command
    words name, a word naming a folder is copied as git's tree listing, and a program run from its copy needs a shebang
    (POSIX only). Owner: **6.C**, which owns gate steps and their confinement; the documents' wording **9.B**.

### Gaia and the contract

14. **A passed hook point's list** reads from the applied version and is placed by the ticket's status; the ticket's own
    `TicketPipelineView.hookPoints` through the artifacts endpoint replaces it (4.J). Owner: **6.E**.
15. **The artifacts contract names no hook as a file's deliverer** (`deliveringRowId` holds flow rows only), so a hook's
    undelivered file is matched by its names (4.J). Owner: **6.E**.
16. **The fleet's link of a `hook-wait` or `ticket-held`** opens the ticket's served place, not its artifacts (4.I's
    reading, `lines/4-J-unowned.md` item 3). Owner: **9.A**.
17. **Small painted points for the by-eye pass** (4.G): PD3's file-name help is painted closed (a server render cannot
    open the toggletip); dialog fields do not paint the "May change the code" hint when it is off; the bound stepper
    shows no unit word at its width. Owner: **9.D**.
18. **The step dialogs, the instructions editor and "Write", and a hook done by User with its lists** (4.G): **6.F** and
    **5.A**, as the cut says.
19. **The board and monitor endpoints stay at v6** and the compatibility registry has no new entry, since forge 6 is not
    released and no endpoint was added (`run-readings.md`, 4.F and 4.I). Owner of the release's versions: **9.C**.

### Files with no owner in the cut

The workflow names here the owners the packages proposed, as `cut-stage-0-1.md` section 1 asks:

20. `apps/forge/src/services/hephaestus/BoardChildren.ts` (`environmentFromTalos` on `LineChildRequest`): 4.B's change is
    confirmed as 4.B's; its next change goes with `TalosChildren.ts` (`lines/4-B-unowned.md`).
21. `TicketArtifactMoves.ts`, which 4.D changed to hand a hook's deliveries to its own row: next owner **6.E**.
22. 4.E's `AgentChildLaunch.ts` call and `HookLaunchText.spec.ts` fixture (`lines/4-E-unowned.md`): 4.H's, done.
23. 4.F's files (`lines/4-F-unowned.md`): `BoardDocumentAssembly.spec.ts` 4.I's, `PipelineFixture.ts` and
    `BoardStateFixture.ts` 4.G's, and Gaia's versions and forge recordings (`PageServer.spec.ts`, `RecordedAnswers.ts`,
    `ForgeClient.spec.ts`, `forge-requirements.md`) 4.F's then 4.I's, all done; next owner **5.E**, the next contract
    package.
24. 4.G's `ControlCommandSender.ts`, `Screens.visual.spec.ts` and `docs/design/pipeline.md` (`lines/4-G-unowned.md`):
    4.G's then 4.J's, done; next owner **5.F**.
25. 4.J's `HookPointModel.ts` and its callers (**6.F**) and `artifacts.css` with `detail-panel.css` (**5.C**)
    (`lines/4-J-unowned.md` items 1 and 2).

### Closed within stage 4

- 4.B's join of the script hook to a job, its hand-over and its log: 4.D (`ScriptHookRuns.ts`).
- 4.C's hook hand-over (`hand-over-without-job`), `settleRuns`, `removeUnheldSnapshots` and production's
  `agentHookRunOf`: 4.D, in `DrivePass.ts`.
- 4.A's and 4.C's sentences for the rule file, `docs/cli.md` and the refusals' reference: 4.D; 4.E's: 4.H.
- 4.A's contract for hooks: 4.F. 4.F's hooks in the page fixtures and `hookRules` in the dialogs: 4.G.
- 4.E's `nextGatesLinesOf` in the test drives, now required: 4.H.
- 4.D's resumed builder or reviewer naming the hook and its findings, and the reviewer's session carried on: 4.H.
- 4.D's `hookWaits` and the contract's `hook-wait` kind with the two commands: 4.I.
- 4.I's forecast steps `at-hook-point` and `hook-run` in `TicketOverviewModel.ts`: 4.J.

### Still open from earlier stages

`stage-3-leftovers.md` and `stage-2-leftovers.md` items keep the owners of `cut-stage-4.md` section 6, but item 9 of
stage 3 (the forecast's `at-hook-point` step), closed by 4.I. Item 8 (`HandedOverCode.commit` and `tree` may be null)
was 4.H's: a worktree hook's hand-over writes both, and a wait whose code has no commit is item 10 above. What
`cut-stage-4.md` section 6 names "for later stages" keeps its owners.

## Stage 4 sent again on 6 December

The restart that sent stage 3 again (`stage-3-leftovers.md`, items 14 to 17) also sent every package of stage 4. Each took
a second review of its decisions and its code (`reviews/4-A.md` to `reviews/4-J.md`) and was merged again in the cut's
order, `9bf3b3e92` (4.B) to `a9b56d64e` (4.J). What changed: 4.B empties a script hook's deliveries folder before a
paused line runs again; 4.A types the draft edit payload spec's hook samples; 4.C keeps a snapshot's instruction files
out of a hook agent's instructions; 4.D names the green tree in the version a code-reading hook reads when no commit is
handed over; 4.G folds open a dormant hook point when "Update pipeline" is refused at a hook it keeps; 4.H leaves a
hook's worktree alone once its first launch recorded its start; 4.I names a hook's no beside could-not-run in the
comments of the failures that open on artifacts; 4.J keeps a hook's alert and moves over artifacts that cannot be read
and reads the applied definition from the hook point names. 4.E and 4.F only recorded reviews that found no defect.

The checks at this close, at `a9b56d64e`:

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19.
- `cd apps/forge && bun run verify:integration`: green, 895 pass, 1 skip (the network-outage session, the owner's gate
  G1), 0 fail, in 330 seconds. No fix was needed.

What the packages' reports of this pass name as open, each with its owner:

26. **4.A's interleavings specs read from a version** (review 4.A-D1, `lines/4-A-to-4-D.md` item 9): closed. 4.D took the
    line (`ffb0a14e0`); `HookPointWorld.ts` writes each list into the applied version's definition and passes the real
    `hooksAtHookPointOf`. The README's 4.A line, which still named it open, is corrected.
27. **The gate verbs and [178]** (review 4.A-C1, `lines/4-A-unowned.md` item 6): still open, item 5 above. Owner: **6.B**.
28. **The agent hook in the end to end** (4.D's "Done when", 4.H's 4.H-D1, `lines/4-H-unowned.md` item 1): item 1 above.
    Owner: **9.N**, which `cut-stage-9.md` gives the recordings and the end to end and which is merged (`24dad9039`);
    whether its end to end holds the agent hook's no is for stage 9's close to confirm.
29. **The lines to other packages**: `lines/4-B-to-4-D.md`, `4-B-unowned.md`, `4-E-to-4-H.md`, `4-E-unowned.md` (9.B
    proposed), `4-F-to-4-G.md`, `4-F-to-4-I.md`, `4-F-unowned.md`, `4-I-to-4-J.md`, `4-I-to-4-H.md` and `4-J-unowned.md`
    keep the owners items 20 to 25 name. This pass changed none of them.
30. **The `4-A` to `4-J` worktrees and branches** are fully merged again. Owner: the run's clean-up, `continuation.md`
    section 6.
31. **The work that is left** is stage 9's, as `continuation.md` section 3 lists it: 9.M, then 9.P, then stage 9's
    close. Owner: **stage 9**.
