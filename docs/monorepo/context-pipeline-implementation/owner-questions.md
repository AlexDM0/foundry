# The owner's questions, 1 December 2026

The questions of package 0.B, built from section 0 and section 9 of
[`../context-pipeline-handoff.md`](../context-pipeline-handoff.md) and the drift found by 0.A. Each is a question of
behaviour with its options, what each costs, and Claude's recommendation. When User has answered, each answer is
written into [`../context-pipeline.md`](../context-pipeline.md) section 2 as a decision, and this file is kept as the
record of what was asked. "User" is the owner; "Claude" is the implementing session.

## Section 0

### S1. The checkout holds the seven files

Checked by Claude, no question: `git log` of this worktree (`claude/forge-context-pipeline-6348af`) shows `3949bda7f`,
which holds all seven files, and `feb77846d`, which settles them further; both are also on `main`. The branch the
handoff names, `claude/agent-artifact-writing-61854f`, no longer exists. The run works in this worktree.

### S2. Commits inside the run

User's first prompt says Claude may commit on this worktree at convenient places, and also that Claude commits
nothing until User has answered S1 and S2. The parallel packages of the handoff's section 7 each need a commit on
their own branch and a merge by the integrating step.

- **a. A standing yes for this worktree's branch and for the run's own package branches** (`.claude/worktrees/<stage>-<package>`, merged into this branch by the integrating step; never `main`, never a push). Packages of a stage run in parallel. Cost: none beyond review of each merge.
- **b. This worktree's branch only.** Packages run one after the other in this tree, each committed when done. Cost: stages take about two to three times as long.
- **c. No standing yes.** Nothing is committed until User asks. Cost: one stage's work piles up uncommitted; a bad package cannot be reverted alone.

Recommendation: **a**. The handoff's plan is built on parallel packages in worktrees; one plain subject line per commit, no attribution.

Answered by User on 1 December 2026: **a**. Claude has a standing yes for commits on this worktree's branch and on
the run's own package branches, merged into this branch by the integrating step; never `main`, never a push.

## Blocking stage 1 (1.A, 1.D, 1.H)

### D1. Today's entities and track gate sets

Blocks: 1.A.

Forge today lets a board give each app or package its own gates, constitution, reviewer and agents (entities), and a track its own gate set; Gaia draws a level rail for both. [101] gives a board one pipeline until a later round; [44], an entity's own hooks and plan setting, is not withdrawn in words. Under "Frozen" or "Kept beside", a crossing ticket's stages still pass work on through the package builder's hand-over and reviewer's account, which [123] to [126] remove, so what a stage passes to the next would have to be decided too. What do boards notice of entities and track levels until then?

- **a. Removed until the round.** One pipeline, one constitution, one set of agents per board. Per-package gates stay as ordinary gates scoped by their folder [90]. A board stored with entities is refused and set up again [46]; setup's Entities step offers only one pipeline. A ticket crossing packages is an ordinary ticket. Cost: Deletes entity and track-level code (between about 130 and 200 non-spec forge source files name entities, depending on whether identifiers count, and about 15 to 20 read track gate sets), Gaia's level rail and entity assignment. Rules out a per-package reviewer or constitution until the round.
- **b. Frozen.** Entities and track levels keep running from the stored fields; no screen shows or edits them. Cost: The record carries two models; a crossing ticket still needs a hand-over between stages that [123] to [126] removed, to be designed now (2.F); every refusal must account for entities; invisible behaviour.
- **c. Kept beside.** As Frozen, plus editable, with the level rail on the new screens. Cost: Undesigned screens; the largest build; contradicts [101].

Recommendation: **Removed until the round**. The screens and [101] design one pipeline; freezing keeps alive the costliest part (the crossing hand-over) with nothing on screen to explain it. Folder-scoped gates keep most of what entities give today.

Answered by User on 1 December 2026, splitting the monorepo work off the context pipeline: option a. Recorded
as decision 139.

### D2a. The 15-minute stop of a gate line

Blocks: 1.A (whether the record has a bound field); built in 6.C.

Today every gate line is stopped after 15 minutes and that counts as red, by decisions 29, 36 and 37 of `docs/monorepo/hephaestus-talos.md`, which the first option overrides. [52] and [90] say a gate has no time limit in use. What does User see when a gate hangs or runs long?

- **a. Hidden backstop, could not run.** A large stop no screen sets (Claude proposes 60 minutes). Reaching it ends as 'could not run': never red, never returns work, never counted; the ticket waits with the failure shown until User reruns or pushes past. Cost: Small change in JobLines/TalosLines and the bounded-gate ending; the spec's 'never shows a gate timed out' gets a could-not-run line instead.
- **b. No stop.** A gate runs until it ends; a hung gate holds its ticket, and at the Airlock the merge slot, until User stops it. Cost: Removes LINE_TIME_BOUND for gates; needs a running time and a stop control no screen draws; one watch-mode gate can block every merge.
- **c. Keep as today.** Stopped at 15 minutes, red, counted. Cost: Contradicts [52] and [90]; a slow but correct gate returns work to an agent that cannot fix it.

Recommendation: **Hidden backstop, could not run**. It honours 'no limit in use' for any real gate while a hang still ends, and it ends as trouble with the run, never as the agent's fault.

Answered by User on 1 December 2026: hidden backstop, could not run. Recorded as decision 143.

### D2b. A bound on a gate step as a whole

Blocks: 1.A.

Besides one gate line, may a whole gate step (all its gates in order) be stopped after some total time?

- **a. No bound on the step.** A step takes as long as its gates take; only a single hung line ends by D2a's answer. Cost: None beyond D2a.
- **b. Hidden total backstop.** The step ends as could not run past a total time no screen shows. Cost: A second timer and a second could-not-run cause; stops only slow but working steps, since hangs are already caught per line.

Recommendation: **No bound on the step**. Every hang is a hang of one line; a total only ever stops work that was progressing.

Answered by User on 1 December 2026: no bound on the step. Recorded as decision 143.

### D2c. What bounds a prepare step

Blocks: 1.A.

[55] binds every command in time and no decision exempts a prepare step; its dialogs (PD14, PD32) draw no time limit. What stops a prepare step (an install) that hangs?

- **a. Same backstop as a gate.** The hidden stop of D2a; reaching it ends as could not run and the ticket waits with the failure shown. Cost: No new field; one rule for every command Hephaestus runs.
- **b. Visible time limit.** A 'Time limit' field in the prepare step's dialog, like a script hook's, defaulting to 15 minutes (today's line stop; a script hook's default is one minute [105]). Cost: A field the screens do not draw; the pipeline agent must propose a value per install.
- **c. Unbounded.** An install runs until it ends. Cost: Breaks [55]; a stuck registry fetch holds the worktree forever.

Recommendation: **Same backstop as a gate**. A prepare step is 'edited like a gate, without placement' in the spec, so it should end like one; it satisfies [55] without an undrawn field.

Answered by User on 1 December 2026: same backstop as a gate. Recorded as decision 143.

### D4a. Where a ticket's text lives

Blocks: 1.A.

Today a ticket is one file, `.forge/tickets/<id>-<slug>.md`, frontmatter and body. [75] puts a ticket's artifacts in `.forge/tickets/<number>/`, and the Ticket step delivers `ticket.md`. Does the ticket's text become that delivered file?

- **a. The body becomes the delivered file.** The ticket's text is `ticket.md` (single-ticket route) or `spec.md` (spec route), an artifact with versions and sign-offs; number, title, status, epic, branch and commit live in the board store [78]. User edits it in Gaia through one new edit command; the old ticket file goes. Cost: Every reader of the ticket body and frontmatter moves (Ticket.ts, TicketMoves, the landing check, crossing settlement, the product owner's drafts); Claude must settle where a draft's text lives before its step delivers.
- **b. Ticket file kept beside.** The ticket file stays with its frontmatter and text; `ticket.md` is a separate artifact. Cost: Two texts of intent that can disagree; [24]'s version of a ticket stays ambiguous; edits in two places; contradicts [123]'s one writer.

Recommendation: **The body becomes the delivered file**. [123] and [127] make the ticket an artifact like any other, written by one agent and changed only by rewind; a second file would be the appended record they end.

Answered by User on 1 December 2026: the body becomes the delivered file; remark: commands artifact-agnostic. Recorded as decision 140.

### D6. What a pipeline version holds

Blocks: 1.A.

[92] makes edits of the constitution and of the board's instruction copies part of the pipeline's draft, committed by 'Update pipeline'. When User reads or rolls back to an earlier version, do those documents come back too?

- **a. A version pins the documents.** Each version records the content of every board artifact; reading version 1 shows its constitution and instructions; 'Roll back' restores them in its one commit. A change of a board artifact on the main line by a pull [76] is recorded as a new version. Cost: A version records hashes and reads old content from git history (forge/ is committed, [74]); a rollback can undo a constitution change User made since.
- **b. Structure only.** A version holds steps, hooks and gates; the documents always follow the main line; a rollback leaves them as they are. Cost: A rollback restores a pipeline whose instructions name files the old steps never deliver; the stage 1 end-to-end ('version 3 with version 1's content') holds only in part.
- **c. Pin, ask on rollback.** As the first, but rollback asks per changed document whether to restore it. Cost: A dialog the screens do not draw (PV6).

Recommendation: **A version pins the documents**. What one 'Update pipeline' applied together should roll back together; anything else makes a version a half-truth.

Answered by User on 1 December 2026: a pipeline version is independent of the content of the constitution and the
agents' instructions (option b). Recorded as decision 132.

### D10. Which agents have instructions a board can change

Blocks: 1.A (6.A builds it).

Today nine roles have editable instructions: product owner, spec, plan, builder, reviewer, re-reviewer, conflict re-reviewer, pipeline agent, Assistant. The screens show Spec, Ticket, Plan, Builder, Reviewer and Re-review. Which does User see and may a board copy?

- **a. The six; conflict re-review shares Re-review's.** Spec, Ticket, Plan, Builder, Reviewer, Re-review each have one document a board may copy. The Airlock's conflict re-review uses Re-review's, its message saying it judges a conflict fix. Product owner, pipeline agent and Assistant keep forge's fixed instructions, not on the Pipeline page. The effect reader follows D11. Cost: Boards lose today's edits of the product owner's, pipeline agent's and Assistant's briefs; the conflict brief merges into Re-review's.
- **b. Seven: conflict re-review its own.** As the first, plus a document of its own opened from Airlock merge's dialog. Cost: A link the spec's Airlock merge dialog does not draw.
- **c. All nine.** The three outside the pipeline in a list of their own. Cost: An undesigned panel; a board could rewrite the agent that proposes its own pipeline.

Recommendation: **The six; conflict re-review shares Re-review's**. It matches the screens exactly, and a re-review of a conflict fix is the same judgement as of any fix over the threshold. The outside agents can become copyable with compounding.

Answered by User on 1 December 2026: the six; conflict re-review shares Re-review's. Recorded as decision 142.

### D14b. Default turn bounds of agents

Blocks: 1.A.

The screens draw 40 turns for Spec, Ticket, Plan and the reviewers and 60 for the Builder. Today the bound counts API calls, not turns: the builder has 150 calls per attempt and the reviewers 75, plus a 10-call grace; past that a first attempt opens `out-of-calls` and the job stops (a session resumed after a red gate gets 30). The Assistant has 40 per turn; the Spec, Ticket and Plan agents have none. A turn can hold several calls, so a number does not carry over one for one. At the bound the agent ends as could not run and the ticket waits. Which defaults does forge propose?

- **a. As drawn, 40 and 60.** Agents stop far earlier than today. Cost: A builder of a mid-size ticket routinely uses more than 60 rounds and would stop mid-build; a new failure User meets often.
- **b. Generous fixed.** Builder 150 turns (today's call count), the others 100 (the reviewers have 75 calls today), under [106]'s 200 warning. Cost: A runaway agent spends more before it stops.
- **c. Measured.** Set from a high percentile of real jobs' turn counts. Cost: Claude may not read the real home's logs, so User supplies the counts first.

Recommendation: **Generous fixed**. Keeping today's builder number and setting the others a little above the reviewers' 75 catches runaways, not ordinary work; the drawn numbers were examples, not measurements.

Answered by User on 1 December 2026: turns, with today's numbers. Recorded as decision 148.

### D14c. Default return count of a gate step

Blocks: 1.A.

How many times does a red gate return the work before the ticket parks, by default? Today 2; the screens draw 3; a hook's default is 2 [54].

- **a. 2.** Same as today and as a hook's default. Cost: None.
- **b. 3.** One more agent attempt before parking. Cost: More tokens on a gate an agent cannot fix; two defaults to remember.

Recommendation: **2**. One default for every count is easier to know, and today's 2 has not been reported as too few.

Answered by User on 1 December 2026: 2. Recorded as decision 145.

### D16. The CLI's gate verbs and versions

Blocks: 1.D.

The `gate` verbs write the pipeline directly today. When User changes a gate from the CLI, what appears in Gaia?

- **a. Through the draft.** The verbs edit the one draft; a `pipeline update` verb applies it as the next version, recorded as applied from the CLI. Gaia's 'Continue editing' shows the CLI's changes and their count. Cost: Each CLI edit needs an apply step; the forge-pipeline skill and the pipeline agent's relays change; INSTALL_VERSION bump.
- **b. Each write a version.** Every verb applies at once as a new version. Cost: The version list fills with one-gate versions; an open Gaia draft built on an older version needs a rebase or discard rule nobody designed.
- **c. Verbs go.** Gates are edited in Gaia and setup only. Cost: Scripts and the pipeline agent lose their tools.

Recommendation: **Through the draft**. One person, one draft [92]: two doors into the same draft cannot diverge, and a version stays one intended change.

Answered by User on 1 December 2026: through the draft. Recorded as decision 144.

### D18. Dark values: whole Gaia or pipeline screens

Blocks: 1.H.

The dark mapping gives other dark values than the design-system library for tokens it already has (background #202020 against #101318, link, success and failure tones) and some light ones (failure, info). Do they become Gaia's theme everywhere, or only the pipeline screens'?

- **a. Gaia's theme everywhere.** Every Gaia and board screen takes the mapping's greys, link and tones; one look across the window. Cost: A change of the library by its CONSTITUTION.md; every dark baseline retaken; User checks the other dark screens by eye.
- **b. Pipeline screens only.** Board-scoped tokens for the pipeline tab; other tabs keep the library's theme. Cost: Switching tabs visibly changes the background and link colour; two greys in one window; tokens duplicated.
- **c. Library stays, phases added.** The library's dark values stay; only phase bars and washes are new, tuned against the library's ground. Cost: Overrides [60]'s lighter greys; phase colours retuned and rechecked for contrast.

Recommendation: **Gaia's theme everywhere**. [60] is User's latest word on the dark look, and one window must not carry two themes; the cost is a one-time baseline pass.

Answered by User on 1 December 2026: Gaia's theme everywhere. Recorded as decision 141.

## Blocking the design of 2.A, and 2.F

### D8a. Board artifacts: who signs them off, and when

Blocks: 2.A.

Decision 71 lets a board artifact (the constitution, a board's copy of instructions) need a sign-off, and decision 76 says a change taken from the main line voids it. Forge knows one user. Board artifacts change through User's "Update pipeline", or through a pull or merge of the main line, which forge takes as it is [76]. Should forge ask User to sign off a board artifact at all in this run?

- **a. Not in this run.** No board sign-off exists. Board artifacts show their version and who applied it, nothing more. A change pulled from the main line is simply taken, as decision 76 already says. Cost: Nothing built; 2.A leaves the record's place in forge/ open. Rules out nothing: it comes back with identities, like the second review.
- **b. Applying is the sign-off.** "Update pipeline" signs off every board artifact it changes. A change taken from the main line shows "Not signed off" with a Sign off button on the Board artifacts panel. No ticket waits on it. Cost: A record in forge/, a panel state and a command. No screen is drawn for it.
- **c. Unsigned holds work.** As above, but while a board artifact is unsigned, no step that reads it starts. Cost: Also a hold state on every launch. A teammate's push to the constitution would stall the board.

Recommendation: **Not in this run**. With one user who edits board artifacts only through his own apply, a separate sign-off adds nothing. It belongs with identities, as decision 128 already ruled for the second review. A blocking variant would let a pull stall the board.

Answered by User on 1 December 2026: not in this run. Recorded as decision 153.

### D17a. An artifact no approval signs: when is it fixed

Blocks: 2.A.

Decision 127 says an artifact changes only at its own step, and after that only by a rewind. Some artifacts, such as a hook's `architecture-report.md` or `changelog-note.md`, are never signed off. When does such an artifact stop being editable by User?

- **a. When its step ends.** Once the next step starts, the artifact is read only, and only a rewind to its step opens it again. That rewind is allowed until the merge queue, as for an accepted one (decision 41). Cost: One rule for every artifact. In this run every such edit is refused, since no command rewinds to a chosen step.
- **b. Editable until the merge queue.** User may edit an unsigned artifact at any time before the merge queue, as a new version. Later hooks that read it run again (decision 24). Cost: Two rules for the model and the editor. Later steps worked from a version that then changes underneath them, which is what decision 127 forbids.

Recommendation: **When its step ends**. Decision 127 says "nothing later rewrites it" without exempting unsigned artifacts. One rule keeps 2.D's refusals and the read-only editor simple.

Answered by User on 1 December 2026: read only past its step, for everyone. Recorded as decision 149.

### D17b. What a rewind does to later steps' artifacts and sign-offs

Blocks: 2.A.

`ticket reopen`, the only rewind in this run, returns a ticket to the build. What happens to the files that later steps delivered (a reviewer's file, approval notes), to their sign-offs, and to a ticket waiting at a later hook or approval?

- **a. Kept, open again.** Later artifacts stay as the current version and are at their step again. Each step delivers anew as a new version, and a file it no longer hands over is withdrawn as usual. Old sign-offs stay on record but are asked for again, since an approval is asked each time the flow reaches it (decision 24). A waiting ticket leaves its wait. Cost: A rewound-to-step field in 2.A. Matches decision 15's "an update, never a restart".
- **b. Withdrawn at once.** Every later artifact is withdrawn when the ticket is rewound. Earlier versions stay readable. The ticket's list shows them as not delivered yet. A ticket waiting at a later hook or approval leaves its wait, as in the first option. Cost: Simpler state, but a hook whose inputs did not change has lost its output and must run again, against decision 15.

Recommendation: **Kept, open again**. This is what decision 15's "update, never restart" and decision 53's "nothing is rediscovered" ask for. Re-asking the approvals already follows from decision 24.

Answered by User on 1 December 2026: kept, open again. Recorded as decision 146.

### D17c. Rewinding a committed ticket to its own step

Blocks: 2.A.

Rewinding to the ticket's own step would return a committed ticket to draft for editing. Today only `ticket unready` does that, and only before a job took the ticket. No command in this run can reach this case: `ticket reopen` rewinds to the build. Should 2.A design it now?

- **a. Defer with the step picker.** Nothing changes for User. A committed ticket's body stays read only, and `ticket unready` keeps today's scope. The model records "rewound to step S" generally, so the case fits later. Cost: None now. Stage 7 designs it together with the control that picks the step.
- **b. Design it now: back to draft, work stopped.** The model allows it until the merge queue: work stops (decision 41), the ticket is a draft for User, and later artifacts are handled as D17b says. Cost: States and refusals with no command to test them through, and a guess about stage 7.

Recommendation: **Defer with the step picker**. The handoff says (a) to (c) all shape 2.A's state, but only (a) and (b) are reachable in this run. Designing an unreachable path now invites a second design later.

Answered by User on 1 December 2026: rewinding is parked. Recorded as decision 154.

### D26a. Does a hook that reads meta.json run on every pass

Blocks: 2.A.

Decision 24 says a hook runs once per version of what it reads. Forge changes meta.json at every step, a sign-off included. If meta.json counts like any other artifact, a hook given it runs on every pass through its hook point.

- **a. meta.json does not count.** A hook runs again only when its other inputs change. It still sees meta.json as it stands. A hook that reads only meta.json runs once per pass, like a hook that reads nothing. Cost: One exception in 2.D's version rule.
- **b. It counts like any artifact.** Adding meta.json to a hook makes it run on every pass, and any edit of its output is pinned and then asked about again (decision 27). Cost: No exception. More runs, more turns spent, and repeated questions to User.

Recommendation: **meta.json does not count**. meta.json is forge's own bookkeeping. If it counted, User's own sign-off, which writes meta.json, would trigger reruns of hooks that consumed nothing new.

Answered by User on 1 December 2026: the meta file does not count (option a); a hook gets it as it stands at that
point of the flow. Recorded as decision 135.

### D26b. Are meta.json's earlier states shown as versions

Blocks: 2.A.

Should a ticket's meta.json have a version history, as other artifacts do (decision 74)?

- **a. Latest only.** The ticket shows one meta.json. Its entries are only ever added to, so its history is in the file itself. A hook's run record notes how much of it the hook saw. Cost: No version store for it. 2.A says how a damaged meta.json is detected without a separate hash.
- **b. Versioned like any artifact.** Every step adds a version that User can browse. Cost: Dozens of near-identical versions per ticket, which tell User nothing the file does not.

Recommendation: **Latest only**. An append-only record already holds its past. Versions would only add clutter.

Noted by User on 1 December 2026, beside this question: `meta.json` carries a format version, under the repository's
rule: before 1.0 an older format is refused and set up again, from 1.0 on it is migrated. No new decision; whether its
earlier contents are kept as versions is answered below.

Answered by User on 1 December 2026: no in-between states are kept, only the latest (option a). Recorded as
decision 133.

### D26c. May a hook be given the approval notes

Blocks: 2.A.

The hook menus offer meta.json as "Kept by forge" but not code-approval-notes-N.md. Should a hook be able to read the notes User left when approving the code?

- **a. Yes, for hooks after the approval.** Hooks after the approval of the code are offered the notes under "Kept by forge", never by default. Earlier hooks are not, since the notes do not exist yet. Cost: A menu entry matching every review's notes, plus a spec line. The screens are not redrawn.
- **b. No.** The notes are only a record for people and later compounding. Cost: None. A release-notes or learning hook cannot use what User wrote.

Recommendation: **Yes, for hooks after the approval**. Decision 128 keeps the notes for later sessions, and a hook after the merge is one. This mirrors meta.json at little cost. Forge itself still never acts on them.

Answered by User on 1 December 2026: yes (option a). Recorded as decision 137.

### D26d. Where the two forge-made files are listed

Blocks: 2.A.

No step delivers meta.json or the approval notes. Where do the Artifacts panel and a ticket's list of artifacts show them?

- **a. Under "Kept by forge".** Both lists end with a "Kept by forge" group, the same source label as the menus use. The Artifacts panel names the hooks that read them (decision 120). Cost: One group in two lists. The specification gains a line, and no board is redrawn.
- **b. Ticket only.** The ticket shows them. The pipeline's Artifacts panel leaves them out. Cost: The panel no longer names everyone who gets a file, against decision 120.

Recommendation: **Under "Kept by forge"**. It reuses a label User already sees, and it keeps decision 120's promise that the panel names every reader.

Answered by User on 1 December 2026: beside the ticket's own document, on the ticket and in the Artifacts panel
("With the ticket"), not a group of their own. Recorded as decision 138.

### D27a. User's answer to a question that outlived its job

Blocks: 2.A.

Today forge writes User's answer under the ticket's ## Questions so that the next agent sees it. Decision 123 ends that. Where does the answer go?

- **a. Next agent's message.** The answer is kept in the log and shown on the ticket. It goes in the first message to the next agent of the same step that asked, and never reaches a later step. Cost: AgentQuestions.ts and the launch facts change. It is the asking step's own conversation, so decision 16 does not apply.
- **b. A forge-kept artifact.** An answers file under "Kept by forge". An agent sees it only if its Context names it. Cost: Every proposed pipeline must add it to each Context. Leave it out and the answer is silently lost.

Recommendation: **Next agent's message**. The answer finishes the asking step's own work. An artifact that each Context must remember to name would lose answers whenever a board forgets it.

Answered by User on 1 December 2026: kept in the log; a question about a spec, ticket or plan ends in a new version of that artifact. Recorded as decision 152.

### D27b. Where a granted waiver lives

Blocks: 2.A.

Today a waiver rewrites the Acceptance line to "A<n>. Waived: <reason>". The landing check, later reviewers and Gaia all read it there. Where does it go once the ticket is frozen?

- **a. Log, shown on the ticket.** Gaia marks the item as waived, with its reason, on the ticket's Acceptance. The landing check reads the waiver from the log. A later reviewer's message lists the waived items. Cost: ReviewOutcome.ts, the landing check in TicketAcceptanceUtil.ts, the launch facts and Gaia's ticket view.
- **b. A forge-kept artifact.** A waivers file under "Kept by forge". Reviewers see it only through Context. Cost: A reviewer without it in Context flags the waived item again, which loops until the ticket is parked.

Recommendation: **Log, shown on the ticket**. A waiver is a decision of the review flow, not a document. Holding it in the log keeps it out of reach of a Context that forgot it.

Answered by User on 1 December 2026: in meta.json. Recorded as decision 150.

### D28. Who fixes a review that does not hold

Blocks: 2.F.

When a reviewer finds the claims do not hold, who does the fix? Today the builder takes the ticket back with the review in hand. Decision 53 says returned work goes to the agent with the most recent knowledge of the code, which here is the reviewer.

- **a. Builder, findings in its message.** Today's behaviour. The builder resumes its own session with the review's findings, read from the log. The reviewer stays a critic, and the next review judges the builder's fix. Cost: As 2.F is drafted. The frozen table of decision 47 holds.
- **b. Reviewer keeps the work.** The reviewer fixes what it found. A fresh reviewer then judges the reviewer's code. Cost: Reviewer launches gain write permission. Statuses, LaunchFacts and the moves in decision 47's frozen table change, and the default board is no longer held to today's behaviour.

Recommendation: **Builder, findings in its message**. Claude reads decision 53's "after the review" as after a review that passed (a red gate, a conflict), not a reviewer's own no. A reviewer fixing what it rejected stops being independent (decision 125), and the change breaks decision 47's frozen table.

Answered by User on 1 December 2026: the reviewer keeps the work. Recorded as decision 147.

## The record's shape

### C6a. Two Delivers entries of one step that match the same name

Blocks: 2.D (matching and the refusals of [66]).

In one step's Delivers, may two entries match the same file name, for example `notes-final.md` (exactly one) above `notes-*.md` (any number)? The screens refuse that. Decision 63 allows it: a file belongs to the first entry it matches.

- **a. Allow it; first match wins ([63]).** `notes-final.md` above `notes-*.md` is accepted. If User puts the wildcard first, the specific entry silently never matches anything. Cost: Ordered matching only, the cheapest option. A dead entry goes unnoticed until a hand-over reports it missing.
- **b. Refuse every overlap (the screens).** The dialog refuses with "`notes-final.md` also matches `notes-*.md`". A specific file and a catch-all cannot share a family of names. Cost: Needs an overlap test between two `*` names. Rules out a useful pattern that the screens' own error example shows.
- **c. Allow overlap, refuse an entry that an earlier one fully covers.** Specific-then-general is accepted. General-then-specific is refused with "`notes-final.md` is already matched by `notes-*.md` above it". Cost: Needs a containment test for `*`-only names, which is small and decidable, plus one refusal message to reword. The screens change only in the text of the refusal.

Recommendation: **Allow overlap, refuse an entry that an earlier one fully covers**. This keeps decision 63's ordered matching, which is useful, and turns its one real hazard, an entry that can never match, into a refusal in place. Allowing every overlap hides that mistake, and refusing every overlap forbids a sensible pattern.

Answered by User on 1 December 2026: allow overlap, refuse an entry an earlier one fully covers. Recorded as decision 155.

### C6b. Wildcard Delivers of different steps: when is a clash refused

Blocks: 2.D, and 4.A for hooks.

Decision 127 says one name belongs to one step. A hook delivering `*.md` could produce `plan.md`, which the Plan step owns. Should forge refuse that pairing when the pipeline is saved, or only when an actual file collides during a ticket?

- **a. Refuse at "Update pipeline" whenever two steps could deliver a common name.** `*.md` on a hook is refused against `plan.md` at the hook's row, with an example name. Forge's own names (`meta.json`, `code-approval-notes-N.md`) are reserved the same way. Cost: Needs a test of whether two `*` names can match a common file, run across the pipeline. Rules out broad wildcards such as `*.md` that overlap any other step.
- **b. Refuse literal clashes at "Update pipeline", check wildcard clashes at hand-over.** A wildcard hook passes the save. A colliding file then fails the pass, or counts as "could not run" for a hook, in the middle of a ticket. Cost: Cheaper to build. The failure surfaces on a live ticket, where User can only fix it by editing the pipeline.
- **c. Only at hand-over.** Nothing is checked when the pipeline is saved. Cost: The cheapest option. Every clash becomes a failure inside a running ticket.

Recommendation: **Refuse at "Update pipeline" whenever two steps could deliver a common name**. Decision 127 is a rule about the configuration, so a clash should fail where User can fix it rather than inside a running ticket. Naming an example file makes the refusal readable.

Answered by User on 1 December 2026: refuse at "Update pipeline". Recorded as decision 156.

### C7. Limits on "At least one" and "Any number"

Blocks: 1.A (the Delivers entry in the record).

The screens give both "At least one" and "Any number" an optional "at most", where an empty field means no limit. Decision 63 gives only "Any number" a limit, and makes that limit required. The default Plan row shows both forms: `illustration-*.html` at least one, at most 5, and `notes-*.md` any number, no limit. Which form should the dialog offer?

- **a. The screens' form.** Both counts take an optional "at most". An empty field means unlimited. Cost: One optional field on the entry. An agent can hand over any number of files, and forge stores them all.
- **b. Decision 63 as written.** "Any number" must have a limit and "At least one" has none. The default Plan row is redrawn with `notes-*.md` capped. Cost: Redraws the dialog and the default rows, and adds a refusal for an empty limit.

Recommendation: **The screens' form**. It is a superset of decision 63. User's own default pipeline already depends on both of its forms, and an unlimited count is a deliberate choice rather than an error.

Answered by User on 1 December 2026: the screens' form. Recorded as decision 157.

## The approval of the code (5.G waits for these)

### B15. "Bring up to date first": what the screen shows and which gates run

Blocks: 5.G design note.

Two drawn behaviours need confirming. (1) The approval screen states how far the branch is behind, as in "3 commits behind `main`". (2) Where the Review phase is off, bringing the branch up to date runs the build's gates in place of the review's.

- **a. Confirm both.** User sees a count of commits. With Review off the build's gates check the merged branch, which is what today's `merging-main` does. Cost: None. It maps onto today's `MainMergeRounds.ts`.
- **b. Confirm the count; with Review off, run the merge gates.** The merged branch meets the gates it will later meet at the Airlock. Cost: The merge gates run twice per ticket. The setup drifts from the decision's "the review's gates" pattern.
- **c. Show only "behind `main`" without a count; build gates with Review off.** A plainer notice. Cost: Saves one `git rev-list` call. User loses a sense of how stale the branch is.

Recommendation: **Confirm both**. The count costs nothing and tells User whether the update is worth doing. The build's gates are the review gates' natural stand-in, and today's code already behaves that way.

### B16a. Starting threshold for asking User again after the merge

Blocks: 5.A (the setting's default).

Decision 130 has User asked again when an agent's change at the merge exceeds a line threshold the board sets. What should that threshold start at?

- **a. The same value as "Re-review after a conflict" (750 lines).** One rule: a fix big enough to get an agent's re-review also comes back to User. Cost: None. Fixes under 750 lines land with neither a re-review nor User seeing them.
- **b. A lower default, for example 50 lines.** User sees most agent fixes that land on top of User's sign-off. Cost: More waits per ticket, and each wait holds or re-queues the merge (D23a).

Recommendation: **The same value as "Re-review after a conflict"**. Two thresholds that start apart invite confusion about which is which. A board that wants User to see smaller fixes can lower this one.

### B16b. What User is shown when asked again

Blocks: 5.G design note, then 5.F.

When the code comes back to User after the merge, what does "what changed since the sign-off" show?

- **a. The agent's resolution only, with the full diff one click away.** User reads the conflict fix the agent made, not everything `main` brought in. Cost: Forge must compute the resolution as the difference from a plain merge.
- **b. The full diff from the signed commit to the merged tree.** Everything since User's sign-off. Cost: Simple to compute. It is noisy, because every change on `main` is mixed in.

Recommendation: **The agent's resolution only, with the full diff one click away**. What User has not yet judged is the agent's fix. Changes on `main` were reviewed in their own tickets.

### D22a. User's commits during the approval are not gated there

Blocks: 5.G design note.

Claude reads decision 128 this way: commits User makes at the approval of the code, or after approving it, are not gated again at that point and call no agent back. They meet the merge gates at the Airlock and nowhere else. Is that right?

- **a. Confirm.** No regate and no return from the approval. Today's `StaleGreenRegates.ts` path for these tickets ends. Cost: Removes code. A red merge gate is then the first place User's mistake shows up.
- **b. Regate in the background and show a red to User, calling no agent.** User sees a red before approving. Cost: Keeps part of `StaleGreenRegates.ts` and adds a display at the approval. It is extra behaviour that decision 128 does not ask for.

Recommendation: **Confirm**. This is what decision 128 says. D22b covers the one case where it would let unchecked code land.

Answered by User on 1 December 2026: confirm. Recorded as decision 159.

### D22b. "Run merge gates" off: can User's ungated commit land?

Blocks: 5.G design note.

With "Run merge gates" off, a commit User makes at the approval meets no gate at all. What should approving do?

- **a. Land it ungated.** Switching off the merge gates is taken as the board trusting the branch, and User's own commits along with it. Cost: No code. Code no gate saw can reach `main`.
- **b. Approving gates the commit taken when its green is not current.** The review's gates (the build's where Review is off) run on approve. Green: approved. Red: the approval stays open and shows the red, and User fixes the code or approves anyway with a reason that is recorded. No agent is called. Cost: A gate run and a wait state at the approval. It applies only when merge gates are off.
- **c. Refuse to switch merge gates off while the approval of the code is on.** The ungated case cannot arise. Cost: Takes a configuration away from boards.

Recommendation: **Approving gates the commit taken when its green is not current**. Decision 1 keeps the deterministic gates. This closes the one gap without calling an agent back and without changing anything when the merge gates are on.

Answered by User on 1 December 2026: land it ungated. Recorded as decision 159.

### D22c. A green made stale by a change to the gates

Blocks: 5.G design note.

While a ticket waits at the approval of the code, the board changes its gates, so the ticket's green no longer counts. What happens?

- **a. Use D22b's rule.** With merge gates on, nothing happens: the ticket meets the new gates at the Airlock. With merge gates off, approving gates the commit taken. Cost: No new path.
- **b. Regate at once and show a red at the approval.** User sees a red before approving. Cost: Background gate runs on every gate change, for every waiting ticket.

Recommendation: **Use D22b's rule**. One rule covers both reasons a green goes stale. The Airlock already checks against the current gates.

### D23a. The merge slot while User is asked again

Blocks: 5.G design note.

After an agent's conflict fix at the Airlock, decision 130 can put the code back before User, possibly for hours. During that wait, what happens to the target's merge slot?

- **a. Give up the slot; the ticket keeps its place at the head of the merge order.** Other tickets merge meanwhile. After User signs off, this ticket takes the next free slot ahead of later accepts. Cost: The Airlock releases mid-merge and starts a fresh merge pass later, so `main` may have moved.
- **b. Keep the slot.** Nothing else merges to that target until User signs off. Cost: Cheapest to build. A single slow review blocks the whole board.
- **c. Give up the slot and go to the back of the order.** The ticket is re-queued like a new accept. Cost: Simple. It penalises a ticket for a conflict that was not its fault.

Recommendation: **Give up the slot; the ticket keeps its place at the head of the merge order**. Holding the slot lets one person's wait stall every merge. Keeping the ticket's place respects decision 22's rule that the order of accepting is the order of merging.

Answered by User on 1 December 2026: give up the slot, keep the place. Recorded as decision 160.

### D23b. After the new sign-off: landing when `main` moved

Blocks: 5.G design note.

After User signs off again, what happens if `main` has moved in the meantime?

- **a. Land as signed if `main` did not move; otherwise merge and gate again.** A clean re-merge with no agent change lands without a new question. A new conflict brings in an agent, and User is asked again only if the change since User's last sign-off exceeds the threshold. Cost: Can loop. The loop needs a bound, the Airlock's existing attempt count, after which the ticket parks.
- **b. Always re-merge and ask User again.** Every re-merge waits on User. Cost: Wait states that can repeat without end.

Recommendation: **Land as signed if `main` did not move; otherwise merge and gate again**. Decision 130 asks User only about an agent's change, and a clean merge contains none.

Answered by User on 1 December 2026: land as signed if main did not move, else merge and gate again. Recorded as decision 160.

### D23c. User changes the code during the second review

Blocks: 5.G design note.

If User commits during the review that comes after the merge, does that code meet the merge gates again before it lands?

- **a. Yes, whenever the tree to land differs from the gated one.** A red goes through the gate step as it is configured (decision 52), which may bring an agent in and lead to another question for User. Cost: Another gate run.
- **b. No, land as signed.** User's commit goes to `main` ungated. Cost: No code. It contradicts "Run merge gates" being on.

Recommendation: **Yes, whenever the tree to land differs from the gated one**. With merge gates on, nothing should land that the merge gates did not pass.

### D23d. Do the hooks "after your review" run again?

Blocks: 5.G design note.

After User's second sign-off, do the hooks at the hook point "after your review" run again?

- **a. By decision 24: only hooks whose input changed.** A hook that reads the code runs again on the new commit. A hook that reads documents only does not. Its no leaves the merge queue as decision 36 says. Cost: Another pass through the hook point before the ticket re-enters the order. This fits D23a's release of the slot.
- **b. Never again after the first pass.** Hooks judge only the first signed code. Cost: Breaks decision 24, and a code hook vouches for code it never saw.

Recommendation: **By decision 24: only hooks whose input changed**. Decision 24 already answers this, and with the slot given up there is no extra cost to the board's merges.

### D24a. Where User works on the code during the review

Blocks: 5.G design note.

Forge keeps the ticket's branch checked out in its own worktree, and git allows a branch to be checked out in only one worktree. Where does User review and change the code?

- **a. Forge frees the branch when the approval starts.** Forge detaches its worktree, so User can `git checkout <branch>` in User's own checkout or editor. Approving reads the branch ref. Cost: Forge must re-attach or detach before a later agent needs the branch. If User leaves the branch checked out, forge has to tolerate that.
- **b. User works inside forge's worktree.** The screen gains the worktree's path with a copy button. Cost: No git change. User edits inside a folder forge manages and may clean up. The screens show no path today.

Recommendation: **Forge frees the branch when the approval starts**. Decision 128 says "with their own tools, on the ticket's branch", and the screens show only the branch. Making User work inside forge's folder is the wrong framing.

Answered by User on 1 December 2026: User works in forge's worktree; another checkout or a remote review reaches it through the branch. Recorded as decision 158.

### D24b. Approving with uncommitted work

Blocks: 5.G design note.

What does approving do when there is uncommitted work?

- **a. Approve the branch's commit and ignore uncommitted work.** Under D24a's recommendation forge cannot see User's checkout at all. Forge refuses only if its own worktree is dirty: "Commit or discard the changes in <path>". Cost: Small. Uncommitted edits in User's checkout are not part of what gets approved.
- **b. Warn before approving.** A confirmation step. Cost: Needs forge to know where User works, which it does not.

Recommendation: **Approve the branch's commit and ignore uncommitted work**. Decision 128 approves a commit, and the approval bar already says so.

### D24c. Approving a rewritten branch

Blocks: 5.G design note.

If User rebased, amended or reset the branch, the commit forge takes may not descend from the commit the gates passed. What should approving do?

- **a. Warn and take it after one confirm.** "The branch was rewritten since the review started" shows in the approval bar, and the fact is recorded. The earlier commits stay reachable (B20). Cost: One ancestry check and one notice.
- **b. Take it silently.** No notice. Cost: None. A reset by mistake goes unnoticed.
- **c. Refuse.** Squashing or cleaning up history is blocked. Cost: Contradicts "until the person is satisfied".

Recommendation: **Warn and take it after one confirm**. Rewriting is legitimate but easy to do by mistake, and the merge gates check the result anyway.

### D25a. Bring-up: a red gate after the agent's merge

Blocks: 5.G design note.

During "Bring up to date first", the agent merges `main` and then the gates go red. What happens?

- **a. Same agent, the gate step's own count; past it, abandon the bring-up.** The red goes back to the agent, counted against the review gates' "returns the work, at most 3". Past that count, the branch goes back to how it was and the approval starts there with a notice. Cost: The merge must be undoable, either by resetting the branch or by doing it on the side.
- **b. Past the count, park the ticket.** Today's park. Cost: An optional step User asked for can then cost the ticket.

Recommendation: **Same agent, the gate step's own count; past it, abandon the bring-up**. The bring-up is an option User chose and should never leave the ticket worse off. The conflict will be met again at the Airlock in any case.

Answered by User on 1 December 2026: same agent, the gate step's count, then abandon the bring-up. Recorded as decision 161.

### D25b. Bring-up: unresolved conflict or could not run

Blocks: 5.G design note.

During the bring-up, the agent does not resolve the conflict, or the run could not run. What happens?

- **a. Abandon the bring-up and start the approval on the branch as it was.** User sees "Could not bring up to date: <reason>" and reviews as is. Cost: Same undo as in D25a.
- **b. The ticket leaves the merge queue, as today's failed update does.** The ticket returns to an agent. Cost: Contradicts decision 128's rule that nothing is sent back.

Recommendation: **Abandon the bring-up and start the approval on the branch as it was**. It is one rule with D25a, and it respects decision 128.

Answered by User on 1 December 2026: an agent that could not run is logged, shown to User and can be run again. Recorded as decision 162.

### D25c. Bring-up: does "Re-review after a conflict" judge the agent's fix?

Blocks: 5.G design note.

During the bring-up, does an agent re-review the agent's conflict resolution, as today's `merging-main` does?

- **a. No.** User's review follows at once and covers the merge. Cost: Removes the `before-human-code-review` placement from `LaunchFacts.ts`.
- **b. Yes, by the same threshold.** An agent review before User's. Cost: A slower start to the approval, for code User reads next anyway.

Recommendation: **No**. The re-review exists for fixes that no person will see. This fix is about to be seen by one.

### D25e. Bring-up for a ticket of a track

Blocks: 5.G design note.

Today, a ticket that lands on its track's branch waits for no accept, and only the track's merge-to-main ticket is approved. Does that stay?

- **a. Keep today's rule.** The approval of the code and its bring-up apply only to a ticket landing on `main`, including the track's merge-to-main ticket, whose branch forks off the track and takes `main`'s tip in; the track branch itself takes `main` only through Bring main in. Cost: None. User reviews a track's tickets once, all together.
- **b. Every ticket is approved.** The bring-up merges the track's branch into the ticket's branch. Cost: A wait on User for every track ticket. This changes `AirlockClaims.ts`.

Recommendation: **Keep today's rule**. Tracks exist so that their tickets integrate without waiting on User at each step.

### D25f. Bring-up with "Run review gates" off

Blocks: 5.G design note.

The Review phase is on but "Run review gates" is off. Which gates does the bring-up run?

- **a. The build's gates, and none if those are off too.** The same fallback as B15. With no gates at all, the approval starts after a clean merge. Cost: None.
- **b. None.** The merge alone. Cost: The branch User reviews may not build.

Recommendation: **The build's gates, and none if those are off too**. It is the same fallback as B15.

## Later stages

### D3. Counts where a no sends the ticket back to User

Blocks: Stage 4 (4.D).

At the three hook points of the Ticket phase (after the spec, after the plan, after the ticket), a hook's no returns the ticket to draft for User [53]. User fixes it, not an agent. What should a hook's "at most N times" and parking mean there?

- **a. No count there.** At these three hook points the dialog's "When it says no" reads "Returns the ticket to draft" and has no count field. Every no returns the ticket, with no limit, just as [14] puts no limit on a person's editing. Cost: 4.A hides the count field at these hook points and 4.D does not count there. Nothing stops a hook that keeps saying no, except User.
- **b. Count, then halt for User.** The count stays. Once it is used up, the ticket stops at the hook with the hook's output instead of going back to draft, and User accepts the red with a reason [32]. Cost: One more branch in 4.D and a second kind of wait at the same hook point, so User sees two different screens for the same situation.
- **c. Back to the planner after the plan.** Push back on [53]. After the plan and after the ticket, the ticket is already committed [35], so sending it back to draft un-commits it and runs the spec hooks and the spec sign-off again. Instead, a no there sends the plan back to the planner, at most N times, and then parks the ticket. After the spec, the ticket goes back to draft with no count, as in the first option. Cost: Reopens a decision the owner settled. 4.D needs to resume the planner, which [95] already does for findings.

Recommendation: **No count there**. Parking a ticket that is already waiting on User changes nothing User would notice. Claude flags the third option because going back to draft after the commit costs more than [53] may have meant. Today only `ticket unready` returns a ticket to draft, and only before a job has taken it.

### D5. When a track ticket counts as delivered

Blocks: Stage 4 (4.D).

A ticket on a track lands on the track's branch, not on the main line. When do its "after the merge" hooks run?

- **a. When the track merges to main.** This is "delivered" as the code has it today, and [37]'s "when its release lands". Each ticket of the track runs its after-merge hooks once the track's Merge to main lands. The track's own merge-to-main ticket runs its hooks too. Cost: 4.D reads `track-merged-to-main` and nothing else changes. On a long track, a release-notes hook waits until the whole track lands.
- **b. When it lands on its track's branch.** Hooks that publish or notify run as soon as each ticket lands on the track's branch. Cost: They announce code that is not on the main line yet, which contradicts [37] and today's statuses (`reviewed`, not delivered).
- **c. Each hook chooses.** A field on each after-merge hook says whether it runs on landing on the track or on the Merge to main. Cost: A new field and new screens. It overlaps "a hook once for a release", which the handoff puts out of scope.

Recommendation: **When the track merges to main**. This matches the code, [37] and the word "delivered". It is a confirmation, not a new design.

### D7. "May change the code" before the build

Blocks: Stage 4 (4.E), and 4.A's refusal.

The screens draw "May change the code" for a hook after the plan. Before the build no branch, worktree or commit exists yet; the worktree is made when the build job starts. Where is the switch offered?

- **a. From "after the build" on.** The switch is offered after the build, after the review and after your review, and not before. A hook before the build that writes tests delivers them as a file. The builder gets that file in its Context and commits it. Cost: 4.A refuses the switch at three more hook points. Section 10's "a separate agent cannot write tests before the build" stays true for commits, but not for files.
- **b. Also at "after the ticket".** When such a hook starts, forge makes the ticket's branch and worktree. The hook commits, and the builder later starts on that branch. Cost: The branch is created before the build on those boards, so the frozen git table [47] gains a case. The hook's commits pass the gates before any builder exists, so a red has no agent to return to. A worktree is held while the ticket waits for a build slot.
- **c. At every hook point before the build.** Same as the second option, but also after the spec and after the plan. Cost: Everything in the second option, plus: after the spec the ticket is not committed yet [35], so the commits would rest on an uncommitted ticket.

Recommendation: **From "after the build" on**. Tests delivered as a file give the builder the same result without a new git path. Commits before the build are a real feature that can be added later if a board needs it.

### D9. How an HTML artifact behaves when opened

Blocks: Stage 2 (2.H).

An HTML artifact may carry scripts [62] and must reach neither Gaia nor the network [70]. Today's frame runs no script and shares the page's origin. What does User see when an HTML artifact is opened?

- **a. Scripts run, nothing is reached.** A frame like the diagram frame: scripts run, the frame has no origin of its own, and its policy allows no request. Interactive charts and tabs work. Remote libraries, remote images and outbound links do not. Cost: A second frame with its own route and policy, so gaia rule 7 and architecture.md each gain one. The content is passed by message, because a srcdoc frame takes the page's policy. Needs a security review. The agent's instructions must say to inline libraries.
- **b. Static, as today.** No script runs. User sees the HTML laid out with Gaia's styles. Cost: No new code. It rules out interactive artifacts, which [62] allows.
- **c. Open outside Gaia.** "Open" hands the file to the system browser. Cost: The least code. The browser can reach the network, which breaks [70], and the artifact leaves Gaia.

Recommendation: **Scripts run, nothing is reached**. Only this option keeps both [62] and [70], and the diagram frame already proves the pattern and its policy in this repository.

### D11b. Effect readings

Blocks: Stage 5 (5.D).

Today, for each version of a spec or a plan, an agent reads which files of the main line that version adds, changes or removes, and the editor shows the list. Nothing stores it, and a restart forgets it. No decision or screen names it. Does it stay?

- **a. Becomes a hook a board may add.** Forge ships instructions for an agent hook after the spec or after the plan that delivers an effects file, which User sees and signs off like any other artifact. Nothing runs beside the flow. Cost: An example hook's instructions, and no special path. 5.D removes `EffectReadings.ts`, its prompt and the `effect-reader` role, which also settles D10's tenth role.
- **b. Remove.** The editor shows no list of effects. Cost: 5.D deletes the reading, its type, its prompt and its role. The removed hook option goes with it.
- **c. Keep in the editor.** Any markdown artifact the editor opens gets its effect list, as spec and plan do today. Cost: 5.D generalises the reading to any artifact. An agent run outside the pipeline keeps spending tokens that no screen shows.

Recommendation: **Becomes a hook a board may add**. This is what hooks are for, and it moves a hidden agent run into the pipeline, where its cost shows. If User does not rely on the list today, remove it.

### D11c. The pipeline agent's advise mode

Blocks: Stage 8 (8.A).

Today the pipeline agent can be opened on a stored pipeline to give advice (`advise` mode). After setup, the edit mode the screens draw has no agent panel. The editor has an agent only beside documents [112]. Does advice on an applied pipeline stay?

- **a. Remove for this run.** The pipeline agent works only during setup. After that, User edits in edit mode, with the editor's agent for the constitution and instructions. Cost: 8.A drops the mode, its refusal and its prompt. User loses advice on an applied pipeline until a later round.
- **b. An agent panel in edit mode.** User asks the pipeline agent to propose changes to the draft, as in setup. Cost: A screen the specification does not have, which needs a design round, plus 8.B prompts for editing the draft.
- **c. Keep advice only.** A conversation that advises and changes nothing. Cost: A way to open it that no one has designed. Few people want advice they then have to type in themselves.

Recommendation: **Remove for this run**. The panel in edit mode is the useful form. It should be designed as a screen in a later round rather than kept as a leftover mode with no entry point.

### D12. "Once per worktree" and the merge

Blocks: Stage 6 (6.C).

Today a prepare step runs when a job's worktree is made and again before every gate run. The Airlock merges the main line into the ticket's own worktree and gates the result there. Read literally, "once per worktree" makes the merge gates reuse the install made when the build began. When does a prepare step run?

- **a. Per worktree, and again before the merge gates.** Build and review gates reuse the job's install. Each merge runs the prepare steps again on the merged tree, so the merge gates see dependencies that the main line gained in the meantime. Cost: 6.C removes the prepare steps from the head of build and review gate runs and keeps them at the Airlock. Each merge pays the prepare time.
- **b. Literally once per worktree.** Merges are faster. Merge gates run on an install that may be days old. Cost: The least code. A dependency added on the main line meanwhile makes the merge gates fail, or pass, for the wrong reason, right before the main line.
- **c. Keep today: before every gate run.** Always freshly installed, and slowest. Cost: No change in forge. The screens' "once per worktree" text and [108]'s wording change.

Recommendation: **Per worktree, and again before the merge gates**. The merge is the last check before the main line, so it must see the merged dependencies. Within a job, an agent that changes dependencies installs them anyway to run its own tests.

### D15. Does the code count as delivered

Blocks: Stage 4 (4.A's fourth refusal).

Forge refuses a hook that returns work but reads nothing its phase delivered, since that phase could never change the hook's verdict [23]. Does the code count as something delivered?

- **a. Code counts for every step that may change it.** Build, Review, Approve the code and any hook with "May change the code" all deliver the code. A returning hook that reads the code is allowed at every hook point from after the build on. Cost: 4.A treats the code as a delivery of those steps. No screen changes.
- **b. Code counts for Build only.** A returning hook after the review that reads only the code is refused. Cost: The same code size. It refuses a natural hook, such as a security scan after the review, even though the reviewer that takes its returned work [53] can change the code.
- **c. Drop the refusal.** Any hook may return work, whatever it reads. Cost: One refusal fewer. It allows a hook that can never change its verdict, for example one that reads only the constitution, which returns work until its count parks the ticket.

Recommendation: **Code counts for every step that may change it**. It keeps the refusal for the case it was written for and allows every hook on the code that [53] can act on.

### D20. The ticket's own document for the builder and reviewers

Blocks: Stage 6 (6.B), and 8.B.

Push back on the framing: this is not optional. On the route "Single ticket", which every new board starts with [42], a builder built as written gets the constitution and the code, and nothing that says what to build. The reviewer must account for the Acceptance it never sees. Today both get the ticket. What do the builder and the reviewers get?

- **a. In the proposed Context.** The pipeline forge proposes puts the ticket's own document in the Context of the builder, the reviewer and the second reviewer: `ticket.md` on "Single ticket", `spec.md` beside the plan and test criteria on "Spec, then plan". A board may remove it. Cost: Defaults in 8.B and specs in 6.B. The review stays independent [125]: the ticket is intent, not the builder's output.
- **b. Always given.** As the first option, but forge always gives the document outside Context, and no board can remove it. Cost: A special case against [16] and [87], and a separate path in 6.B's launch.
- **c. As written.** The ticket is not in Context on "Single ticket". Cost: No code. The builder cannot work, so this is not a real choice.

Recommendation: **In the proposed Context**. It keeps today's behaviour within the rules of [16] and [87]. Claude would also have "Update pipeline" warn, and not refuse, when a builder's Context holds no ticket document.

### B20. How long forge keeps the commits it records per step

Blocks: 2.A (the meta file's design). Stage 5 records the commits..

[131] records the commit at each step, and a rebase or a removed branch can lose those commits. Forge keeps them reachable. For how long, and does User see them in the repository?

- **a. As long as the ticket's record.** Forge keeps the commits under a hidden local namespace that is never pushed, and drops them with the ticket's folder in `.forge/tickets/`. `git log --all` and some git tools show them. Cost: One ref family, plus clean-up when a ticket is removed.
- **b. Forever.** Like the first, but never dropped. Cost: The repository grows by every discarded branch, and the refs build up in git tools.
- **c. Keep no commits, store each step's diff.** Forge writes a patch beside meta.json at the time it records the step. Nothing extra is in git. Cost: An earlier tree cannot be checked out or tested again. Analysis works from patches only.

Recommendation: **As long as the ticket's record**. A hash means nothing without the meta file that names it, and both are local. So the commits live and die with the record, and nothing is pushed.

### A1. The Entities step until a pipeline per app and package exists

Blocks: Stage 8 (8.A, 8.E). The answer follows D1, which blocks stage 1..

Until the round of a pipeline per app and package [101], what does setting up a repository with several apps or packages show at Entities?

- **a. Drop the step for now.** Setup is five steps on every repository. Research still records the apps and packages, and the pipeline agent uses them to propose gates that run in a folder. Cost: 8.A loses a step and SU3 is not built. User cannot see or correct the entity list in setup. Needs D1 to retire or freeze today's entities.
- **b. Show it, second choice disabled.** Entities shows the found apps and packages read only, with "A pipeline per app and package" disabled as later, and no "Add an entity". Cost: Builds SU3 for a question with one possible answer, against [82]'s one question per step. Redesigned in the later round.
- **c. Keep today's entities working.** The step works as today: entities with their own gates, constitution and reviewers. Cost: Carries Pipeline.entities and the level rail beside the new record through stages 1, 6 and 8 (D1). It roughly doubles their scope.

Recommendation: **Drop the step for now**. A step whose only answer is fixed asks User nothing, and a gate's folder already gives per-package gates. Ask this together with D1, because the answer to one decides the other.

Answered by User on 1 December 2026, splitting the monorepo work off the context pipeline: the Entities step goes until the monorepo round. Recorded
as decision 139.

### A2. The word on a hook's script runner card

Blocks: Stage 4, package 4.G (Gaia's hook dialog) only. Forge's hook runner can start..

Under "Work done by", a hook offers Agent | Script | You. Should the second card read "Script", "Command" or "CLI"?

- **a. Command.** The card, the row's icon text, the Words list and the help panel say "Command", which matches the field under it ("Command") and its terminal icon. Cost: Wording in Gaia, in the help panel and in the specification. Forge's internal names stay. Risk: it sits close to a gate, which is "one command" too. The help panel has to say that a gate is a step of forge and a command hook is one the board adds.
- **b. Script (keep).** No change. A hook such as `bun run smoke:staging` is called a script even though User wrote no script. Cost: None.
- **c. CLI.** The card reads "CLI". Cost: The same cost as Command. "CLI" names a kind of program, not the work, and can read as forge's own CLI.

Recommendation: **Command**. What User enters is a command line, the field is already called "Command", and the icon is a terminal. Claude advises against "CLI".

### A3. Should "Add context" offer a markdown file from the repository?

Blocks: 6.B (Context of agent steps)..

Should an agent's Context be able to name a markdown file of the repository, beside the artifacts delivered before the step?

- **a. Artifacts only (as drawn).** An agent already reads the repository: Spec and Plan read a snapshot of the main line, the builder and the reviewers read the code, and a hook reads it through "A snapshot of the code" when its instructions name the file. Cost: None. It rules out a hook without the code (Test criteria) or a script hook with secrets getting a document from the repository.
- **b. Also a repository file, read from the main line.** "Add context" gets a file picker. The chip shows the path, and the Board artifacts panel lists the file. Cost: A new kind of Context entry in the record and the contract, a picker over the main line, a read at launch, and "could not run" when the file is gone. A hook runs again when the file changes on main [24]. It must be main line only [19].
- **c. Copy it in as a board artifact.** User adds the document to `forge/` through the draft, and Context offers board artifacts. Cost: Small, because board artifacts exist. The copy drifts from the original.

Recommendation: **Artifacts only for this run. Propose the repository file as a later step, with compounding**. The gap is only hooks without the code. That is little value for a new kind of entry across the record, the contract and Gaia.

### A4/C5. What the names in an open Artifacts row do in view mode

Blocks: 2.H (PV3's links)..

In view mode an open Artifacts row names who uses or signs off a file ("Used by Plan, Reviewer"). View mode has no dialogs. What does clicking such a name do?

- **a. Fold open that row's Details.** The pipeline scrolls to that step or hook and opens its Details, which already show every setting read only. Cost: A scroll-and-open in Gaia that reuses Details. To keep one rule, the Board artifacts panel does the same. The specification currently makes those names plain text.
- **b. Open the dialog read only.** The step's dialog opens with every field disabled. Cost: A new read-only state for every dialog. There would then be two read-only views of the same settings, against B9's "view mode shows the same, read only".
- **c. Plain text.** Names are not links in view mode, as the specification already has for Board artifacts. Cost: None. User has to find the row by eye.

Recommendation: **Fold open that row's Details, in both panels**. Details are already view mode's read-only dialog. A link that lands there costs little and keeps the step from panel to row the same in both modes.

### C1/B5. Do the Spec and Ticket steps get "How it is made"?

Blocks: 6.B (agent steps)..

[39] gives only the plan the choice "works alone" or "in a conversation with User". The screens give Spec and Ticket the same choice. Which holds?

- **a. Plan only, as [39].** Spec and Ticket keep today's behaviour: the agent drafts at once, User may message it while it works, and User reads the result at the approval. Cost: None beyond the plan. Two dialogs lose a field. It rules out a spec agent set to ignore User.
- **b. All three get the choice (as drawn).** A board can set the spec or ticket agent to draft alone, or to wait for User to lead. Cost: The plan's mode is built for two more steps, with tests per route. Every board has one more setting per step.

Recommendation: **Plan only, as [39]**. Today's spec agent already drafts alone and takes User's messages, so the choice adds little. It is also one setting fewer on a screen meant to keep the load low.

### C2. The name of the hook point after the human review of the code

Blocks: Nothing structural. Wording in stage 3 and 4.G..

[50] calls it "after your review". The screens call it "after Approve the code". Which do the screens and forge's messages use?

- **a. "after Approve the code" (screens).** It names the row directly above it, as every hook point names what it follows. Cost: Wording only, in Gaia, the help panel and forge's refusal texts.
- **b. "after your review" ([50]).** Reads naturally. Cost: It sits one word away from "after the review" (the Reviewer's), so the two are easy to mix up in a move or a refusal.
- **c. "after you approve the code".** A plain sentence with the same meaning. Cost: The same as the first, but it no longer matches the step's name exactly.

Recommendation: **"after Approve the code"**. User matches a hook point to the row it follows at a glance, and it cannot be confused with the Reviewer's hook point.

### C3. The ring of the hook that a refused move puts back

Blocks: 4.G, which builds the orange until answered, so nothing waits..

After a refused move, the hook goes back where it was. Does it carry the orange selection ring of [61] or the screens' crimson "the move failed" ring?

- **a. Orange, as [61].** The hook reads as selected. The failure box where it was dropped says the move failed. Cost: One class. It removes the specification's deviation entry and the dark mapping's `.hookbox.returned` row.
- **b. Crimson, as the screens.** The hook reads as failed as well. Cost: Two crimson marks for one refusal, on a hook that is fine and can read as broken. It keeps a deviation from [61].

Recommendation: **Orange, as [61]**. Only the move failed, and the box says so once. The hook itself did nothing wrong. User named this exact case in [61].

### C8. The first hook point on the route "Single ticket"

Blocks: Nothing structural. Wording in stage 3..

[50] calls it "after the ticket", which is also the name of the hook point before the build. The screens call the first one "after the ticket step". Which holds?

- **a. "after the ticket step" (screens).** The two hook points on this route have different names. Cost: Wording only.
- **b. "after the ticket" for both ([50]).** Two hook points on one route share a name. Cost: Refusals, the move status ("after the ticket, 1 of 3") and the help panel become ambiguous.

Recommendation: **"after the ticket step"**. No two hook points of one route may share a name, and the screens' name needs nothing else renamed.

### A5-E2. Dark theme: which orange every selection ring takes

Blocks: None. Where the value goes waits on D18..

In dark mode some selection rings use the full orange and others a softer orange. Which one should every ring take?

- **a. Full orange --signal everywhere.** Every pressed, selected, expanded or lifted ring is #fa5f01, as in light mode. Cost: The choice, runner and setup-option rings move from --soft-signal to --signal; --soft-signal stays for the count pill. 3.9:1 on a dialog passes the 3:1 that a ring needs.
- **b. Soft orange --soft-signal everywhere.** Every ring is #fa8c58: calmer, with 5.2:1 on a dialog. Cost: A dark-only token for selection, which departs from [61]'s wording.

Recommendation: **Full orange --signal everywhere**. [61] names it, it passes on every ground, and one token serves both themes.

### A5-E6. Dark theme: the failure box's tint and edge

Blocks: None. Waits on D18..

The dark failure box is see-through, so its colour shifts with what it sits on. Keep that, or make it solid?

- **a. Solid #483238 / #8f3c53.** A failure box looks the same on the page, a step and a dialog. Cost: Two values. Contrast is checked once.
- **b. Keep see-through.** It is #3b252b on the page and #483238 on a step. Cost: None now. Contrast has to be checked on every ground.

Recommendation: **Solid**. A failure should look the same wherever it shows, and its text contrast then has one value to hold.

### A5-E8. Dark theme: the primary button

Blocks: None. Waits on D18..

White on the dark primary button reaches 3.86:1, under 4.5:1. Keep light mode's exception in dark too, or darken the button?

- **a. Darken to #c94a05.** The label reaches 4.7:1, with no exception in dark. Cost: The button stands out less: 3.1:1 against the page.
- **b. Keep #e15306 with the exception.** The button looks the same as in light mode. Cost: An exception to the contrast rule in a theme that could meet it.

Recommendation: **Darken**. Dark mode can meet the rule at little cost, and an exception should stay only where it is needed.

### A5-E9. Dark theme: the crimson of failures

Blocks: None. Waits on D18..

Dark crimson is a tuned #de4670 that only just reaches 3:1 on a dialog. Should the token table take it or the decided #ec4274?

- **a. #ec4274 (the decided value).** Failure marks reach 3.6:1 on a step and 3.2:1 on a dialog. Cost: One value.
- **b. #de4670 (the tuned value).** A slightly softer crimson. Cost: 3.0:1 on a dialog, with no margin.

Recommendation: **#ec4274**. A failure mark is the one place where contrast margin matters most.

## Mechanical: the run's defaults, no answer needed

### D8b. File name of a hook's own instructions

Blocks: 2.A. Mechanical: the run decides unless User objects.

Purely mechanical (decision 83 left it open, decision 103 lets names repeat). Claude does not ask User. The run's default: Claude keys the file to a stable id that forge gives the hook, not to its display name, under forge/ beside the board's copies, so two hooks named "Lint check" never collide. User sees only the hook's name.

- **a. Run's default: stable hook id.** Renaming a hook never moves or orphans its instructions. Cost: One id per hook in the pipeline record (stage 1).
- **b. Display name with phase suffix.** File follows the visible name, like decision 103's "Lint check, Build". Cost: A rename moves a committed file, which then needs a new sign-off.

Recommendation: **Run's default: stable hook id**. Names repeat and change, but an id does not. Nothing a person notices depends on the file name.

### D13. Who serves forge/ when another storage is selected

Blocks: 2.A. Mechanical: the run decides unless User objects.

Mechanical after decision 100. Board artifacts stay in git under forge/ whatever storage is chosen, so a person notices no difference. The open choice is only what an adapter author must build. Claude does not ask User. The run's default: forge reads and writes forge/ and its record itself, and the adapter's contract has the ticket scope alone.

- **a. Run's default: forge itself.** An adapter author builds ticket storage only. Board artifacts behave the same on every board. Cost: Decision 73's "board" scope is dropped from the contract. 2.B's port stays as drafted.
- **b. Board scope served only by the files adapter.** Same behaviour, but the contract keeps a scope that no other adapter is ever asked for. Cost: Dead contract surface that every adapter's contract spec must skip.

Recommendation: **Run's default: forge itself**. Decision 100 already took the board out of the storage choice. Keeping a board scope in the contract would only describe something that is never called.

### D25d. Bring-up: is it a review round?

Blocks: 5.G design note. Mechanical: the run decides unless User objects.

Does the bring-up count as a review round? This is purely mechanical.

- **a. No (the run's default).** N counts the code's sign-offs (handoff 3.5), and the bring-up happens before the approval starts. Cost: None.
- **b. Yes.** N goes up with each bring-up. Cost: Contradicts the rule in 3.5 that N counts sign-offs.

Recommendation: **No (the run's default)**. Mechanical: this follows from decision 129, which says the approval has not started, and from 3.5's definition of N.

### D4b. Where `forge/` sits for a tracker in a folder

Blocks: 1.A. Mechanical: the run decides unless User objects.

Purely mechanical. [75] puts `forge/` at the repository's root; trackers in a folder already keep `CONSTITUTION.md` at their home (`docs/monorepo/design.md`, Part B).

- **a. At the tracker's home (run's default).** `<tracker home>/forge/`, one per tracker; for a tracker at the root this is the root. Cost: Follows today's path mapping; nothing new.
- **b. At the repository root, shared.** One `forge/` for every tracker of the repository. Cost: Trackers would overwrite each other's constitution and instructions.

Recommendation: **At the tracker's home**. It is what [75] means for a single tracker and what Part B already does for the constitution. No question for User.

Answered by User on 1 December 2026, splitting the monorepo work off the context pipeline: `forge/` at the tracker's own folder. Recorded
as decision 139.

### D14a. Default file names

Blocks: 1.A. Mechanical: the run decides unless User objects.

Mechanical. The screens draw `spec.md`, `ticket.md`, `plan.md` and `test-criteria.md` as the default deliveries.

- **a. Drawn names are forge's defaults (run's default).** The proposed pipeline delivers those names; a board renames them in Delivers. Cost: None.
- **b. Other names.** User names others. Cost: Rewrites the spec's tables.

Recommendation: **Drawn names are forge's defaults**. Plain and already on every screen. No question for User.

### D14d. How installed storages are listed

Blocks: 1.A. Mechanical: the run decides unless User objects.

Mechanical. Only the storage on files is built; 'Team database' and 'Archive store' are example content.

- **a. List what is installed; today only Files (run's default).** 'Stored in' shows one card, 'Files', in use; the listing reads installed adapters by id [78] so a later one appears. Cost: None now.
- **b. Hide the setting until a second exists.** No 'Stored in' row. Cost: Departs from the screens.

Recommendation: **List what is installed**. Matches the screens and [81]. No question for User.

### D19. Where the colour guidelines' changes go

Blocks: 1.H. Mechanical: the run decides unless User objects.

Near-mechanical. [60], [61] and [98] change 'the colour guidelines', an untracked export in the evidence folder.

- **a. components.md takes them (run's default).** The phase bar and wash tokens, selection on --signal (FC2) and the count pill's exception go into apps/gaia/docs/design/components.md; the export stays disposable. Cost: Citations to FC numbers are rewritten as components.md sections.
- **b. Track the guidelines file.** The export becomes a tracked document beside components.md. Cost: Two authorities on tokens and contrast that will drift.

Recommendation: **components.md takes them**. Design handoffs are disposable exports and components.md is already the tracked statement of tokens and contrast floors. No question for User unless User wants the file kept.

## Readings that stand unless User says otherwise

- **D13.** Mechanical. forge reads and writes forge/ and the board's records itself. The adapter contract holds the ticket scope only, and decision 73's board scope is dropped.
- **D8b.** Mechanical. A hook's own instructions file is keyed to a stable hook id, not its display name, since names repeat (decision 103).
- **D17d-e.** (e) is settled by decision 127, and (d) waits for stage 7's step picker. Neither is asked now.
- **D17-reopen.** In this run `ticket reopen` is the rewind to the build step. Whatever D17b settles is what reopen does to later artifacts and sign-offs.
- **D21.** Decisions 128 to 130 win over decision 95's "findings to the builder", the "sends findings to the builder" line in section 3 ("Sign-offs"), and decisions 22 and 51's merge-accept refusals for a stale green and a predicted conflict. That older text is to be corrected to match, with nothing sent back from the approval of the code.
- **D4b.** forge/ sits at each tracker's home, as CONSTITUTION.md does today; several trackers each have their own.
- **D14a.** spec.md, ticket.md, plan.md and test-criteria.md are forge's default delivery names.
- **D14d.** 'Stored in' lists installed adapters by id; today it shows Files alone.
- **D18-overlay.** Whatever D18 answers, the mapping's --overlay (a popover's ground) gets a new name; the library's --overlay stays the scrim.
- **D19.** apps/gaia/docs/design/components.md takes the phase tokens, the FC2 change and the count pill's exception; the guidelines export stays untracked.
- **D16-applier.** A version records who applied it and how (Gaia, CLI, setup, rollback); Gaia's footer shows the applier today ("Version 2 · applied by User"), the specification's version strip only the date.
- **D11a-if-person-approved.** Remove. Since [127], an artifact is frozen once its approval signs it, and later steps run after that, so there is no older approved version left for the rule to pick.
- **D11a-plan-out-of-date.** Remove. Since [127], the spec changes only by rewinding to its step, and a rewind runs the plan again, so a plan that is out of date against its spec cannot arise.
- **D11a-approver-pipeline.** Remove as a sign-off. An approval that is switched off is passed by [93] and records no signer. The log still records the pass.
- **D11a-pipeline-check-twice.** Keep. `pipeline check` runs the prepare steps and the changed gates twice in a fresh worktree of main, telling green, red, cannot-run and disagreeing apart; its times are shown only. It is separate from the benchmark, the pipeline agent's one timed run per gate in setup (120 s limit), which [90] shows before any run. A mechanic, not a new question.
- **D11a-undo-and-change-list.** Undo of one edit goes, because the specification has only "Discard changes" for the whole draft (spec: the "Discard changes" row of edit mode's controls). The count of changes stays as [109] defines it.
- **D11a-resume-the-board.** Keep the line at Apply that says how many waiting tickets start and at what pace. It is how a new board starts working, and [82] has Apply name what it does.
- **D11a-view-stored-pipeline.** Remove. Reading any earlier version [110] replaces it.
- **D5-reading.** Today the code delivers a track ticket when its track's Merge to main lands (apps/forge/docs/cli.md around line 868: a ticket landed on its track is `reviewed`, not delivered).
- **B2.** Stands: "May change the code" is not offered to a hook after the merge. The code is on main by then, and a change there would bypass the gates and the Airlock.
- **B3.** Stands: the panel is named "Board artifacts", not "Global artifacts". In Gaia, which is one window over every forge, "global" would read as across all boards. "Board artifact" is also the decisions' own term.
- **B4.** Stands: a rollback applies an earlier version as the next version. History is never rewritten.
- **B6.** Stands: a gate is one command defined once and placed per phase; one draft and one commit; Continue's rule; findings go only to the maker (not at the approval of the code); refusals in place.
- **B7.** Stands: a script hook's list is called "Reads", and an agent's is called "Context".
- **B8.** Stands: nothing that exists has to be kept, and a board with the plan off and no hook is held against a frozen table of today's git calls and statuses. Whether today's entities survive is D1, not this row.
- **B9.** Stands: step and hook dialogs edit Delivers and what is read; an approval has "You must sign off" and "You also see"; the Artifacts panel edits nothing and links to the dialog; view mode shows the same read only. Where a link goes in view mode is A4.
- **B10.** Stands: at an approval each file of "You must sign off" is signed by itself, one button signs all that are still open, and the ticket goes on when all are signed.
- **B11.** Stands: "Stored in" is one setting that lists what is installed on the machine (only Files for now, D14), and changing it on a board with tickets asks once.
- **B12.** Stands: six setup steps with one question each, step names in place of tabs, the pipeline step is the edit screen tagged "Proposed", the agent's panel on every step but Apply, and Apply names what it commits. The Entities step follows A1.
- **B17.** Stands, and it is mechanical (the run's own): the meta file of [131] is the ticket's meta.json of [75], which also holds the sign-offs. The behaviour a person notices (re-runs, versions) is D26.
- **B19.** Stands: forge records a commit at the start and the end of each step that can change the code.
- **New: the agent beside a board document.** Needs no question. [112] says "an agent beside it". The specification shows the pipeline agent's panel beside the constitution, a board's copy of instructions and a hook's own instructions, and shows none beside a document that cannot change. User sees one panel and one name, and what the agent does is [112]'s help with edits. Which agent serves it is the run's own. Claude reads it as a fresh pipeline-agent session per opened document that knows the current draft, distinct from the Editing agent [40] beside a ticket's artifact.


## Asked in the conversation

- **Earlier versions of a board document.** Answered by User on 1 December 2026: this run lets User read every
  earlier version of the constitution and of a board's copy of instructions, read only. Recorded as decision 136.

- **Follow-ups of the round of 1 December, asked again on the answer page:** D14b2, whether the agent's limit counts
  turns or API calls; D17a2, whether User may edit a file after its step; D27b2, whether a waiver is kept in
  `meta.json` or in the log; D4a2, whether an artifact gets an id beside its file name.
- **The follow-ups, answered on 1 December 2026:** D14b2 turns with today's numbers (148), D17a2 read only past its
  step (149), D27b2 in `meta.json` (150), D4a2 the file name is the key (151).

## Settled by decision 163, 1 December 2026

User took Claude's recommendation for every question that is not essential, after an independent review of each.
Where the review changed a recommendation, decision 163 records the changed one: D22c (a stale green does nothing at
the approval), D12 (a prepare step also runs after every merge of the main line into the worktree), D25f (no gates
with "Run review gates" off), D11c (the pipeline agent still helps beside a board document), D7 ("May change the code"
only after the build and after the review), and the readings B8, B12 and D17-reopen, refreshed. Still asked, on
`.claude/.evidence/context-pipeline-questions/essential-decisions.html` of the main checkout: the essential B6, D13 with
decision 134's reading, D9 and B20; and, asked again because the review found the recommendation weak, D3, D24b, D11b,
the bound of the Spec, Ticket and Plan agents of decision 148, E8, B3, and the hooks after Approve the code for a
ticket of a track (T1).

## Answers on the essential-decisions page, 1 December 2026

Recorded as decisions 164 to 171: [92] confirmed (164), D9 (165, scripts run and may load what they show), B20 (166),
D3 (167), D24b (168), D11b (169), the bound of the Spec, Ticket and Plan agents (170, no turn bound after their first
delivery, "Compact" and "Clear"), E8, B3 and T1 (171). Asked again because the answer and its remark point different
ways: B6's part on gates (a gate defined once, or per phase) and D13 (a board scope in the storage adapter).

B6's part on gates answered by User on 1 December 2026: a gate defined once and placed per step, unique or shared.
Recorded as decision 172.
D13 answered by User on 1 December 2026: ticket scope only, for now. Recorded as decision 173.

## The design notes' questions, 1 December 2026

The third workflow's notes asked nine questions: Q1A-1 to Q1A-7 in
[`1A-pipeline-record.md`](1A-pipeline-record.md) section 12, and Q2A-1 to Q2A-3 in
[`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md) section 14 (Q2A-1 folded into Q1A-3). Each is kept there
with its options, costs and Claude's recommendation. User took Claude's recommendation for every one on 1 December
2026. Recorded as decisions 174 to 182: Q1A-1 b (174), Q1A-2 a (175), Q1A-3 a with Q2A-1 (176), Q1A-4 a (177), Q1A-5
a (178), Q1A-6 a (179), Q1A-7 a (180), Q2A-2 a (181), Q2A-3 a (182).
