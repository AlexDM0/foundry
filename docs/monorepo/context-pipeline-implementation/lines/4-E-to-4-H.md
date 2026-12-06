# Lines from 4.E to 4.H

Paths are from `apps/forge/`. What 4.E built for [183] that 4.H reads, and the sentences of the files 4.E does not own.

## The function and how a launch reads it

1. `src/domain/tracker-model/utils/NextGateStepUtil.ts`: `NextGateStepUtil.nextGateStepOf(definition, run,
   ticketRunsAReview)` answers `{ gateStep, switchedOff, gates }` for a `CodeChangingRun` (`builder`,
   `builder-fixes-the-merge`, `reviewer`, `merge-main-into-the-tree-in-review`, `conflict-at-the-merge`), each gate as a
   gate run names it (`PipelineGate`); `nextGateStepKeyOf(route, run)` answers the step alone. The answer is the first
   gate step at or after the row the run's commits enter (`ROW_THE_COMMITS_ENTER`). A hook with "May change the code"
   adds one run per hook point it may run at: its commits pass Build gates again after the build and Review gates after
   the review, so their rows are the gate steps themselves (`build-gates`, `review-gates`), not the hook points, which a
   walk would carry past Build gates.
2. `src/services/hephaestus/JobNextGateSteps.ts`: `codeChangingRunOf(board, job, fixesAMerge)` and
   `nextGateStepOfJob(board, job, fixesAMerge)`; an `agent-hook` job answers `null` today. Add the hook's run there.
3. `LaunchFacts.launchFactsOf` sets `JobLaunchFacts.nextGateStep`, each folder from where the session starts. A hook's
   first message (`cli/hephaestus/HookLaunchText.ts`) adds `NextGatesText.nextGatesSectionOf(facts.nextGateStep,
   'claims-none')` (`cli/hephaestus/NextGatesText.ts`); its resuming message gets the gates through
   `JobResumption.resumeLineOf`, which appends `ResumeMessages.nextGatesLinesOf` for any job the function answers.
4. `DrivePassRequest.nextGatesLinesOf` is optional, so `src/testing/DrivePassHarness.ts` and `cli/testing/BuildJobDrive.ts`
   (4.D's, then 4.H's) build as before and their resumes name no gates. Set it to `HephaestusWording.nextGatesLinesOf`
   in both, then make it required.
5. A report may name `gatesNotRun: [{ name, reason }]` (builder, reviewer, Airlock agent). A hook's report
   (`HOOK_AGENT_REPORT_SCHEMA`) has none: add it with "May change the code". Customs V15 reads
   `CustomsSubject.nextGates`, set by `BuildJobCustoms.ts` from the same function.

## Sentences for the files 4.E does not own

6. `.claude/rules/forge.md`, in the flow's bullets: "Every agent that changes the code is told, in its first and its
   resuming message, the gates of the next gate step after its run, from the record (`NextGateStepUtil`), as its
   definition of done: Build gates after the builder, "Builder fixes the merge" and returned work before the review;
   Review gates after a reviewer's fix and a merge of the main line in the review; Airlock merge after a conflict at the
   merge; none where the step is off. No prompt or template lists gates of its own: the one placeholder `{{nextGates}}`
   names them, and an instruction file without it gets them after its text. A gate the agent could not run is named in
   its report's `gatesNotRun`; Hephaestus still runs every gate."
7. `docs/cli.md`, the row of V15 (line near "V15 (missing or stale gate claims)"): "V15 (a gate of the next gate step
   neither claimed on HEAD nor named in `gatesNotRun`)". The line "`--fix` is named in the builder's first message"
   becomes "in the first and resuming message of every agent that changes the code". The report schemas' section adds
   `gatesNotRun`, optional, `{ name, reason }`, on the builder's, the reviewer's and the Airlock agent's report. The
   reviewer's brief names "the gates", no checks line.
8. `docs/reference/refusals.md`: `gate-unclaimed` names a gate of the next gate step that the report neither claims on
   HEAD nor names as not run.
