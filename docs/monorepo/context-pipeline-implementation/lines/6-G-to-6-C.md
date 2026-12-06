# Lines from 6.G to 6.C

Paths are from `apps/forge/`. 6.C owns `.claude/rules/forge.md`, the launch files, `Playbook.ts`, `Board.ts`, the next
gate step and the end to end spec next.

1. **The next gate step of a reviewer without the code** (`utils/NextGateStepUtil.ts`, `JobNextGateSteps.ts`). A
   reviewer whose step has "A snapshot of the code" off (`JobAgentStepUtil.reviewIsWithoutTheCode`) makes no fix, and
   its first message names no gates (`ReviewWithoutTheCodePrompt.md` holds no `{{nextGates}}`); its resume line still
   gets the Review gates from `JobNextGateSteps.nextGateStepOfJob`. Make the function answer none for such a reviewer.
   The builder its review returns the work to is a build job resumed in its session (the ticket goes back in progress,
   as after a target catch-up), so the function already tells it the Build gates, and its fix then passes the Build
   gates, the hooks after the build and a review of the next round: a reading of 6.G (`run-readings.md`, "6.G"), not
   the Review gates the cut's section "Decision [183] in this stage" expected.
2. **The stored `callBudget` of a red handoff.** No launch message states a budget of calls now: `RedHandoffMessage.md`
   lost `{{callBudget}}`, and the resume's limit is still `RED_HANDOFF_RESUME_CALL_BUDGET`, read by
   `BuildJobSessions.attemptCallBudgetOf`, never the stored field. `TargetCatchUps.ts` (6.H's, then yours) still writes
   `DISPATCH_PROTOCOL.BUILDER_API_CALL_BUDGET` into the red handoff it keeps; the field stays in the stored format
   until 9.A, and `DISPATCH_PROTOCOL`'s two budgets stay for that reader and the monitor.
3. **The plan's proposed Delivers** (6.A's line 9, not applied). Adding `illustration-*.html` (at least one, at most 5)
   and `notes-*.md` (any number) to `DEFAULT_DELIVERS_OF_STEP.plan` makes "Update pipeline" in
   `cli/hephaestus/HephaestusDrivePass.ticketArtifacts.spec.ts` (stage 2's end to end, two cases) refuse its draft:
   the spec's builder delivers `notes-*.md` too, and two rows that could deliver one name are refused. 6.G owns neither
   that spec nor its harness. When you take the end to end specs, add the two entries, rename the builder's file in
   that spec (for example `build-notes-*.md`), and make `InstructionFiles.spec.ts`'s "agree with the Delivers of the
   pipeline forge proposes" expect no step to disagree.
4. **The rule file** `.claude/rules/forge.md` is yours next. 6.G wrote: a step's agent launches on its step in the
   pipeline its ticket runs on, its bound recorded at its first launch; the run's Context read from the step; the
   exception to "a review that does not hold stays with its reviewer"; the [183] sentence's "a launch message"; 6.A's
   sentences on the instructions and the constitution as data; 6.P's sentence on a file's agent and the plan's mode.
   The sentence "Nothing runs the gate steps' fields yet" is yours to change.
5. **A launch spec of the constitution at a resume.** 6.G holds it by unit specs (`SessionLabelledData.spec.ts`, the
   resume line in `HephaestusWording.nextGates.spec.ts`); a DrivePass case that changes the main line's constitution
   between a builder's launch and its red handoff's resume needs a recorded git stage with the changed file, the git
   recording's, which is yours this stage.
