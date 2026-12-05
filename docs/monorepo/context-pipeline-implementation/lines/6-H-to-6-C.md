# Lines from 6.H to 6.C

Paths are from `apps/forge/`.

1. **Sentences for `.claude/rules/forge.md`.** "Every install, prepare and gate line stops at the run's own stop, 60
   minutes of awake time (`LINE_TIME_BOUND_MILLISECONDS`), which no screen shows and no board sets; a line past it could
   not run (`gate-cannot-run`, `gate-retry`), never red, and counts against nothing. A gate step as a whole has no
   limit." "A prepare step runs once per worktree, kept in the worktree's own git folder as the hash of the steps it
   ran, and again before the gates of a run that follows a merge of the main line: the review's catch-up and a
   bring-up's; a track build's line merge installs again. A job's own gate run runs no prepare step."
2. **`docs/cli.md`** (the command files' row) says "stopped after 15 minutes of awake time"; it is 60 minutes now and
   ends as could not run.
3. **`src/testing/EveryBoardLogRecord.ts`**: 6.H added `gateId: 'gate-1'` to its gate profile request, since
   `GateProfileRequest` now carries the gate's id; nothing else changed.
4. **The log's `pipeline-step-ran`** names a gate by its run name; the gates' statistics map it to the gate's id through
   the applied definition, so a renamed gate's earlier runs are not counted. Adding `gateId` to the record would keep
   them; a choice for the log's owner.
5. **`src/services/hephaestus/Airlocks.mainLine.spec.ts`** "logs a failed prepare step's run" plays a setup failure with a
   `time-bound` step run; a prepare step past the stop is `cannot-run` now (`GateRun.runPipeline`). The spec still
   passes, as its harness sets the outcome; its step run could read `failed`.
6. **The settlement of a gate step** (`GateSettlement.ts`, `TargetCatchUps.ts`, `MergedTreeGating.ts`) is unchanged: a
   `cannot-run` opens `gate-cannot-run` with `gate-retry` and returns no work, which is what [143] asks; the count of a
   gate step (6.C) must not count it either.
7. **The log's `pipeline-step-ran` ending** has no `cannot-run`: a gate whose exit means it could not run (no shell, a
   command not found, a signal) is logged `failed` (`GateRun.stepRunsOf`, `JobLines.stepRunsOfLine`), so the gates'
   statistics count it red, against [29] and [143]. Add `cannot-run` to `PipelineStepEnding` and its schema word, log it
   from the gate's outcome, and the reader in `GateStatistics.ts` already counts only `failed` as red.
8. **A profile run's `pipeline-step-ran`** carries nothing that tells it from a gate run of the pipeline. The gates'
   statistics drop the one the hold that logs `gate-profiled` logs next for that gate and phase. A field naming the
   profile run (`profileRunId`) on the record would make that exact; a choice for the log's owner.
