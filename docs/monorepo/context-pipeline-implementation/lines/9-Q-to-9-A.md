# Lines from 9.Q to 9.A

Paths are from `apps/forge/`.

1. **The old step-run functions.** `GateRun.stepRunsOf` and `JobLines.stepRunsOfLine` take a pass alone and log a line that could not
   run as `failed`; 9.Q added `GateRun.stepRunsWithOutcome` and `JobLines.stepRunsOfLineWithOutcome` beside them. Once
   `lines/9-Q-to-9-J.md` is taken, no reader is left: remove both, and take the 9.J lines first if they are still open.
2. **`GateProfilingContext.setupMessageWordingOf`** is optional so that `CrashMatrix.spec.ts` (9.N's) compiles without it. Once 9.N
   passes it (`lines/9-Q-to-9-N.md` item 2), make it required.
