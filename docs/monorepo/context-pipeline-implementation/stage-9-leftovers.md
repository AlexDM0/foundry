# Stage 9: what is left after the run

Stage 9 is the run's last stage. Its 17 packages are merged on the run's branch, the last two being 9.M and 9.P
(`d562dabb1`). This page lists what the run leaves open: what the packages' reports and their `lines/9-*-unowned.md`
name, and the earlier leftovers items whose owner was stage 9's close. Each item has the later round that owns it.
"A follow-up of forge" or "of Gaia" is a round after the run, which User starts. Nothing here was settled by a
decision and then not built, except items 1 to 3, which the close lists as after the run.

The leftovers round (packages L-A to L-H and L-S, merged `bee685d6b` to `fad8511d9`) took items 1 to 14 and 16 to 25. Each
item below ends with its state after that round: **done**, **partly done** or **open**, with the reason.

The second leftovers round (packages M-26, M-27, M-28 and M-E, merged `f78b21718` to `850124a41`) took items 13, 14, 26, 27
and 28, and with item 27 the rest of item 10. After it, items 10, 13, 27 and 28 are done, item 26 is done but for a ticket
behind the main line, item 14 is partly done with the cases it leaves open, and item 15 stays the owner's gate G1.

The third leftovers round (packages N-A, N-B, N-C and N-D, merged `a9c010319` to `c9e23db0f`) took item 14's open cases and
item 26's last case. After it, item 26 is done, item 14 is done but for two parts of `lines/9-N-unowned.md` item 6 no package
was given, items 29 and 30 were found and are open, and item 15 stays the owner's gate G1.

The fourth leftovers round (packages P-29 and P-14, merged `8806fb5aa` and `6b2a744f1`) took item 29 and item 14's two parts
of `lines/9-N-unowned.md` item 6. After it, items 14 and 29 are done, item 30 is open, and item 15 stays the owner's gate G1.

The fifth leftovers round (packages Q-14 and Q-30, merged `3b68772cd` and `50f6eda3d`) took item 14's last case and item 30.
After it, items 14 and 30 are done, and item 15 stays the owner's gate G1 and is the one item left open.

## The checks at the run's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `d562dabb1` and again after the close's doc commit.
- `cd apps/forge && bun run verify:integration`, run at User's word: green at `d562dabb1`, 895 pass, 1 skip
  (the fake agent's network-outage session, not recorded yet, the owner's gate G1), 0 fail, in 394 seconds. No fix was
  needed.

## The checks at the leftovers round's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `fad8511d9` and again at `ee3d617dd`, which corrects
  `LogRecordSchema.ts`'s comment on `pipeline-step-ran` (`lines/L-C-to-L-B.md` item 1, which no package applied).
- `cd apps/forge && bun run verify:integration`: green at `ee3d617dd`, 898 pass, 1 skip (item 15, the owner's gate G1),
  0 fail, in 335 seconds.

## The checks at the second leftovers round's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `850124a41`.
- `cd apps/forge && bun run verify:integration`: green at `850124a41`, 899 pass, 1 skip (item 15, the owner's gate G1),
  0 fail, in 339 seconds. No fix was needed.

## The checks at the third leftovers round's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `c9e23db0f`.
- `cd apps/forge && bun run verify:integration`: green at `c9e23db0f`, 912 pass, 1 skip (item 15, the owner's gate G1),
  0 fail, in 412 seconds. No fix was needed.

## The checks at the fourth leftovers round's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `6b2a744f1`.
- `cd apps/forge && bun run verify:integration`: green at `6b2a744f1`, 915 pass, 1 skip (item 15, the owner's gate G1),
  0 fail, in 411 seconds. No fix was needed.

## The checks at the fifth leftovers round's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `50f6eda3d`.
- `cd apps/forge && bun run verify:integration`: green at `50f6eda3d`, 920 pass, 1 skip (item 15, the owner's gate G1),
  0 fail, in 419 seconds. No fix was needed.

## Closed at the close

- `lines/9-G-unowned.md` items 1 and 2: `docs/design/README.md` and `screens.md` name `PipelineArtboards.tsx`,
  `SetupArtboards.ts` and `PipelineScreens.visual.spec.ts` for the pipeline's, the setup's and the board documents'
  screens; `docs/design/board.md` no longer describes the old flow, lists the fixtures `PipelineFixture.ts` holds, and
  names `DocumentAgentStrip.tsx` alone as the strip that draws Flint's slot.
- `lines/9-M-to-9-P.md`'s six deviations and the form's hook points: taken by 9.P in `apps/gaia/docs/design/pipeline.md`.
- 9.P's reviewers and its merge, which its report named as the workflow's next step: done (`784d18b7a`, `d562dabb1`).

## Left open

### Forge's domain: items stage 9's close was given, listed as after the run

The close ran the checks and wrote this page; these are code changes of `Board.ts` and its neighbours, each with specs,
and are not built here.

1. **A held ticket at the approval of the code** [182] (`stage-5-leftovers.md` item 27, `lines/5-G-unowned.md` item 10):
   `code review-as-it-is`, `bring-up` and `bring-up-abandon` are not refused for a held ticket, the Playbook's
   `start-code-review` does not pass over it, and the merge candidates do not leave it out; with it, one control that
   signs all open files at Approve the code [80] (`lines/5-G-to-5-B.md` item 15). Owner: a follow-up of forge. **Built by L-A of
   the leftovers round** (`run-readings.md`, "Leftovers"); Gaia's second button is `lines/L-A-to-L-G.md`,
   **removed by L-G**. **Done.**
2. **User's run at a hook done by User only where it holds the code** (`stage-5-leftovers.md` item 28):
   `Board.startPersonRunsAtSignOffHooks` still starts a `person` run at every halt. Owner: the same follow-up, with item 1. **Done
   by L-A:** no run at the Ticket phase's hook point or after the merge.
3. **The board document's record of a ticket carries its recorded commits** (`stage-5-leftovers.md` item 29): no field
   of the contract carries `meta.json`'s `commit-recorded` entries. Owner: the contract's next owner, with a raise. **Done by
   L-D:** `recordedCommits` on the board document's ticket, forge 7.10; Gaia passes it over until a screen draws it
   (`lines/L-D-to-L-F.md` item 2).
4. **One list of the file agents' roles** (`lines/6-P-unowned.md` item 5): `Bouncer.ts` keeps its own
   `DOCUMENT_AGENT_ROLES` beside `DocumentAgentJobUtil`'s. Owner: a follow-up of forge. **Done by L-B**
   (`DocumentAgentJobUtil.roleIsADocumentAgentRole`).
5. **A Compact after a Clear** gives the next agent the file session's messages from before the Clear
   (`lines/6-P-unowned.md` item 6). Owner: a follow-up of forge's file agents. **Done by L-B:** only the messages after the
   launch of the first agent since the newest Clear. L-B also took the stranded `eead5c975` (a resumed file agent gets its
   changed constitution) as `93cfec189`.
6. **The editing agent of a hook's file reads no row's files** (`lines/9-H-unowned.md` item 6, `lines/6-P-unowned.md`
   item 4). Owner: a follow-up of forge's file agents. **Done by L-B:** it reads the Context or Reads of the hook that made
   its file.
7. **`TicketDocuments.approve`**, reached by no control, with `document-review-is-off`, `document-version-moved` and the
   hook point action `approve-document` (`lines/9-A-unowned.md` item 2). Owner: a follow-up of forge's domain. **Removed by L-A**,
   with `document-review-is-off` and `approve-document`; a document is approved by its sign-off at the approval. **Done.**
8. **9.A's last looks it did not take**: `lines/9-J-unowned.md` items 5 (Customs' gate catalogue: the applied version's
   or the union), 6 (the line environment and the search path), 7 (`BringUps.ts`'s fallback) and 9 (`passUntilLanded`'s
   copy). Owner: a follow-up of forge's gate steps. **Done by L-C:** Customs guards both the applied version's gates and the
   ticket's; the line environment and search path follow the ticket's version; the fallback takes the ticket's phase; the
   spec uses the drive's own `passUntilLanded` through a `beforeEachDrivePass` hook.
9. **Holding or discarding a proposed edit beside a document** writes no log record (`stage-8-leftovers.md` item 3).
   Owner: the same follow-up, if a record is wanted. **Built in the leftovers round**: the hold's record by L-B, the discard's by
   L-A (`lines/L-B-to-L-A.md`), and the held write returns its record in the command's result. **Done.**
10. **A job's gate step run names its gate's id** (`lines/9-A-unowned.md` item 3): a change of the gate run manifest's and
    the step verdict's formats. Owner: a follow-up of the gate run's formats. **Partly done by L-C:** a job's manifest and
    step verdict are format 2 and name each gate's id. **Done by M-27** with item 27: an Airlock's merged tree run names its
    gates by their ids too.

### Contract and versions

11. **The contract's old lists and `out-of-date`** (`lines/9-A-unowned.md` item 1): `defaultInstructionsOfRole` and its
    siblings in `BoardLimitsDocument.ts`, and `out-of-date` in `DOCUMENT_STANDINGS`. Owner: the contract's next owner, as
    one change with a raise and Gaia's mirrors. **Done by L-D**, with forge 7.10 and Gaia's mirrors.
12. **Fields forge serves that Gaia ignores**: `pipelineAgentDefaults`, `gateCacheMarks` and the draft's `changes`
    (9.P's report). Owner: the same change as item 11. **Done by L-D:** no longer served; `changeCount` stays.

### Recordings and the end to end

13. **A script hook on a scratch board under the fake agent never runs its line** (`lines/9-C-unowned.md` item 1), and the
    recordings that wait on it or on a bring-up's agent (item 2). Owner: a follow-up of forge's hook runs, then the board
    and artifacts recordings. **Built by L-E** (`run-readings.md`, "Leftovers"): the line ran and ended at once, and the
    pass's settled fingerprint took that end in, so no unforced wake ended the run; a no's findings now carry the script's
    standard error. The board recording holds a code-reading hook's no, its accepted red and a bring-up's gates; a hook's
    file and the run's version and commit on a ticket's artifacts are not recorded yet. **Partly done:** the fix and the
    board recording are done; open is `hephaestus-fetch-ticket-artifacts` with `madeFrom` and `madeBy`, since that recording
    drives Example Atelier by hand and needs a run of its own. **Done by M-E:** Example Tailoring in that recording, a run whose
    script hook hands its report over (`madeFrom`, the version of `ticket.md` it read) and whose builder commits (`madeBy`);
    taking it found and fixed a crash of a hook's yes that hands a file over (`run-readings.md`, "Leftovers", M-E).
14. **The end to end's cases 9.N did not build** (`lines/9-N-unowned.md` items 1 to 4, 6, 7, 8's
    `artifact-findings-send` and 11): the agent hook, after-the-merge hooks on a track board, the approval of the code's
    cases, the reviewer's own fix and the bring-up in the closing walk, a constitution changed between launch and resume,
    9.J's second ticket and crash case, and the recorded authorship shapes no spec plays. Each needs flow stages in
    `RecordedGitAnswers.integration.spec.ts`. Owner: a follow-up of forge's end to end. **Partly built by L-E:** a script hook
    that reads the code in its snapshot, says no and has its red accepted, and an agent hook whose instructions the main line
    holds (its yes, its reads, no secret), each on recorded flow stages; `artifact-findings-send`; the authorship and code change
    shapes. Left: the agent hook's no passed on the next version, "May change the code", after-the-merge hooks on a track
    board, the approval of the code's cases, the reviewer's own fix and the bring-up in the closing walk, item 6 and 9.J's cases.
    **Partly done;** each case left needs flow stages of its own. Owner: a follow-up of forge's end to end. **M-E built**, on a
    second ticket's flow stages, two tickets at Approve the code through their accepted reds to both landings, and 9.J's second
    ticket on the version it was filed under. Still left: after-the-merge hooks on a track board, the approval of the code's
    other cases (a person's commit, three reviews, `resolvedFiles`, the crash rows), the reviewer's own fix and the bring-up in
    the closing walk, item 6, 9.J's crash case, the agent hook's no passed on the next version and "May change the code".
    **Open:** none of these needs User, a real home or an outside system; each needs flow stages, or for 9.J's crash case the
    builder's commit flow in `CrashMatrix.spec.ts`, which this round did not reach (`reviews/M-E.md`, M-E-D1). Owner: a
    follow-up of forge's end to end.
    **N-C built** the closing walk's cases on stages of their own (`run-readings.md`, "Leftovers", N-C): the reviewer's own fix
    after a review that does not hold, under and over the re-review threshold; the bring-up before the approval, landed, and
    abandoned past its gate step's count; and item 6's constitution changed between a launch and its resume. **Done** for these.
    Still left of item 6: the [179] draft holding a model for a fixed agent, and a main line that moved before or during Apply.
    **N-A built** the agent hook's no passed on the next version of the code it reads, "May change the code" (the hook commits
    in the ticket's worktree and the build's gate runs again on its tree), and the hooks after the merge on a track board, each
    in a spec of its own on its own stages (`run-readings.md`, "Leftovers", N-A). **N-B built** the approval of the code's
    cases: a person's commit accepted at the approval, three reviews with one asked again after the merge, `resolvedFiles`,
    landing after a new sign-off where the main line held or moved, and five crash rows (`HephaestusDrivePass.codeApprovalCrashes.spec.ts`;
    not separately checked: that the branch is deleted at the landing). **N-D built** 9.J's crash case: `CrashMatrix.spec.ts`
    gained the builder's commit flow, and a reboot while a ticket of version 1 stands in gating after version 2 was applied
    keeps version 1's manifest, on which its resumed gate passes. **Done** for all of these. **Partly done** as a whole: item
    6's [179] draft holding a model for a fixed agent and a main line that moved before or during Apply are still open; no
    package of the round was given them, and neither needs User, a real home or an outside system. Owner: a follow-up of
    forge's end to end.
    **P-14 built** both, each in a spec of its own (`run-readings.md`, "Leftovers", P-14): the [179] draft, refused, in
    `HephaestusDrivePass.fixedAgentSettings.spec.ts`, where a proposal of a fixed agent's model is refused and a product owner
    and the Assistant launch on forge's own pair beside a version whose agent steps a board sets run on another (the pipeline agent's launch
    shown is the setup's, before any version); and a main line that moved before or during Apply, in
    `HephaestusDrivePass.mainMovedAtApply.spec.ts` on new flow stages, where Apply commits on the new tip by itself. **Done.**
    Not built: a pipeline agent beside a board document launched after version 1, which needs flow stages of its snapshot.
    Owner: a follow-up of forge's end to end.
    **Q-14 built** it in `HephaestusDrivePass.documentAgentAfterVersionOne.spec.ts`, on flow stages of its own snapshot
    (`run-readings.md`, "Leftovers", Q-14): the agent beside the constitution launches on forge's own pair in a snapshot at
    version 1's commit, its first message keeps version 1's text and the edit draft's apart, its write waits for User under
    Ask first and lands at once under Auto-apply, no snapshot-touched incident opens, and a message after it closed resumes
    the same session on a fresh snapshot. Building it found that a session reopened by User's message lost the labelled data
    its launch found changed; `JobResumption.resumeLineOf` now carries it. **Done.**
15. **The network-outage session of the fake agent** is still the one skip of `verify:integration`. Owner: the owner's
    gate G1. **Open:** it needs User.
16. **Six forge boundaries with no darwin recording** (`lines/9-N-unowned.md` item 10): `.platform-probes/`,
    `agent-progress.ts`, `cli/testing/CliProcess.ts`, `setup.sh`, `setup.ts`, `src/shared/ToolRuntimeUtil.ts`;
    `bun run check` lists them as not finished, and verify does not fail on it. Owner: the next install recording. **Built by
    L-E:** each recorded on darwin in this checkout under a scratch home; `RecordingStamps.spec.ts` now holds every boundary's
    darwin recording. **Done.**
17. **`0C-frozen-table-plan.md` section 7** does not list the amendment entry `variant name` (`lines/9-N-unowned.md`
    item 9). Owner: whoever next edits the frozen route table. **Done by L-E.**

### Gaia

18. **The profile log's follower**, read by no screen (`lines/9-D-unowned.md` item 2): `ProfileLogFollowerContext.ts`, its
    provider, the hand-over through `BoardTabViews.tsx` and `BoardServices`, `ProfileStreamClient`, the specs' stand-ins
    and Gaia's profile stream route. Remove the chain in one change. Owner: a follow-up of Gaia. **Done by L-F**, with Gaia
    4.22 (minimum 4.21); the forge client's `followProfileStream` stays, since forge still serves the stream.
19. **One rule for the name of the hook point after the spec** (`lines/9-M-unowned.md` item 1, review 9.M-C4):
    `TicketHooksModel.titleOf` repeats `HookPointNameUtil.hookPointNameOf`'s single-ticket rule; widen
    `hookPointNameOf`'s second parameter to `BoardPipelinePhasesDocument | null`. Owner: whoever next changes
    `page/board/utils/`. **Done by L-F.**
20. **The artifact frame's navigation gap**: a navigation made while the artifact is being written is not caught, as the
    security review in `apps/gaia/docs/architecture.md` documents. Owner: a follow-up of Gaia's security review. **Done by
    L-S** as far as the web platform allows: the frame stays hidden until the artifact's own load answers with a per-frame
    token, and any later load takes it down. No platform means stops a scripted frame from navigating, so the request
    still leaves; `architecture.md`'s security review names what stays open.
21. **No command opens a folder in Finder**, so "Show the ticket's folder" reveals the path only (`stage-2-leftovers.md`
    item 10, 9.M). Owner: a follow-up of Gaia. **Done by L-F:** "Open the ticket's folder" through Gaia's server, a
    `folder-opener` boundary recorded on darwin.
22. **A right-pointing chevron icon** and **a key shortcut on `Button`** (`aria-keyshortcuts` for "Help",
    `lines/9-D-unowned.md` item 1): both listed as deviations in `pipeline.md`. Owner: the design system's next owner.
    **Done by L-F;** both deviations removed.
23. **Screens not compared again side by side**: the fleet's other screens, the editor and the questions panel rest on the
    earlier after-shots and the visual specs' word checks (9.M). Owner: the next by-eye pass. **Done by L-G:** painted in
    both themes beside their artboards; four differences built, five listed as argued deviations in `pipeline.md`.
24. **The research documents** name the removed `PipelineUtil.contentHashOf` (`lines/9-A-unowned.md` item 4). Owner:
    whoever next edits the research. **Done by L-H.**
25. **The docs' figures** that still draw a group and release ticket or the status `pending` (`lines/9-B-unowned.md`
    items 2 and 3). Owner: whoever next renders the docs' figures. **Done by L-H:** six figures redrawn and checked by
    `DocumentFigures.spec.ts`.

### Found in the leftovers round

26. **A second ticket at Approve the code that never starts its review**, found by L-E (`run-readings.md`, "Leftovers"): of
    two tickets whose reds were accepted in the same second, the second stood `choosing`, 0 commits behind, through the
    sweeps. Owner: a follow-up of forge's code approval, reproduced in `HephaestusDrivePass.approvals.spec.ts`. **Done by M-26:**
    the hold that brings a ticket to Approve the code read the branches there before the Playbook moved it, so not its own, and
    only a next pass could start its review, and every later wake skipped that pass as nothing it reads had changed; such a hold now runs the next pass itself.
    Held by `DrivePass.codeApproval.spec.ts`, with a third ticket and the merge order, on unforced wakes (`run-readings.md`, M-26).
    **Left:** a ticket behind the main line at Approve the code is held by the domain specs only, since the git recording holds
    no `rev-list --count` above zero; User's own merge of the main line into such a branch is noticed only at the next pass
    that runs for another reason (`run-readings.md`, M-26). Owner: a follow-up of forge's end to end, with item 14's stages.
    **Done by N-B:** `HephaestusDrivePass.behindAtApproval.spec.ts` records a `rev-list --count` of 1; the ticket stands
    choosing through unforced wakes, User's merge of the main line is noticed at the next unforced wake (the pass's
    fingerprint in `DrivePass.ts` now takes it in), and the review starts on the merge commit and the ticket lands.
27. **An Airlock's merged tree run names its gates by their run names** (`lines/L-C-unowned.md` item 1): a merge of a
    ticket filed under an earlier version can be counted for another gate. Setting the id needs the merged tree gate
    outcome's format to change. Owner: a follow-up of the gate run's formats. **Done by M-27:** the run hands each gate with its
    id (`AppliedPipelineUtil.identifiedGatesOfPhase` into `GateRun.PipelineRunRequest`), and the merged tree gate outcome is
    format 2, whose gate step runs name their `gateId` and whose prepare step runs name none; an outcome of format 1 is
    unreadable, so its run starts again (`run-readings.md`, "Leftovers", M-27).
28. **The root README's Kanban panel** (`docs/images/forge-kanban.png`) still paints a Drafts group from an older page
    (L-H, `run-readings.md`, "Leftovers"). It draws no retired status. Owner: the next render of the README's panels, which
    needs a live mount. **Done by M-28:** every panel rendered again through `.readme-graphics/` (the board screens mount
    Gaia's page live over fixtures in headless Chrome, no forge); Ready holds no Drafts group, and the README's alt texts say
    what the panels now show. `apps/gaia/architecture/ReadmePanelBoard.spec.ts` holds it.

### Found in the third leftovers round

29. **A Merge to main whose line merge has nothing to merge cannot pass Customs**, found by N-A (`run-readings.md`,
    "Leftovers", N-A): where the main line did not move since the track's branch was made, the merge-to-main ticket's builder
    has nothing to commit and V3 refuses its build (`no-commit-since-start`) until the ticket is parked. Recommended: V3
    passes such a build. Owner: a follow-up of forge's tracks. **Done by P-29:** V3 asks no commit of a track-merge ticket's
    build whose HEAD holds the main tip its line merge recorded, whether Hephaestus committed a clean line merge or found the
    tip held; a HEAD that lacks it, and every other build, still owes one (`Customs.trackMergeCommit.spec.ts`). The merge is
    filed and lands as delivered with its review's round commit as its one commit
    (`HephaestusDrivePass.trackMergeWithNothingToMerge.spec.ts`, `run-readings.md`, "Leftovers", P-29).
30. **An abandoned bring-up's `commitsTakenOff` counts the main line's own commits**, found by N-C (`run-readings.md`,
    "Leftovers", N-C): one merged commit shows as 2. Recommended: count only commits the main line does not hold. Owner: a
    follow-up of forge's code approval. **Done by Q-30:** the count is the commits from where the bring-up started to where it
    left the branch that the ticket's target does not hold (`CodeApprovalReadings.commitsTakenOffOf`, in the hold's abandon and
    in "Review it as it was before" at a stall), so a merge of the main line counts as its one merge commit. Held end to end by
    `HephaestusDrivePass.bringUp.spec.ts` (one main commit), `HephaestusDrivePass.bringUpAfterSeveralMainCommits.spec.ts` (three)
    and `HephaestusDrivePass.bringUpWithAConflictFix.spec.ts` (a merge whose conflict the agent fixed), each counting 1
    (`run-readings.md`, "Leftovers", Q-30).

### Argued deviations, no work

- The board's header differs from the ticket artboards' one-line head (9.M), and on PV8 at 1440 px the open help panel
  covers the bar's Help button (9.P); both fall under the deviations listed in `apps/gaia/docs/design/pipeline.md`.
- `context-pipeline.md` decision 58 words edit mode's tag "Editing a copy of version N" where the screens draw
  "Draft · from version N" (`lines/9-F-unowned.md` item 2); `pipeline.md` notes it. Owner: whoever next edits section 2.

## What is left for User

None of it is done:

- merging the run's branch `claude/forge-context-pipeline-eb2941` into `main` (still at `feb77846d`);
- pushing;
- removing the merged package worktrees (`.claude/worktrees/<stage>-<letter>` and the leftovers round's
  `.claude/worktrees/L-<letter>`, the second round's `.claude/worktrees/M-26`, `M-27`, `M-28` and `M-E`, the third round's `N-A` to `N-D`, the fourth round's `P-29` and `P-14`, and the fifth round's `Q-14` and `Q-30`) and their branches, with `design-ahead` and the `cut-<stage>` branches;
- item 15, the owner's gate G1.
