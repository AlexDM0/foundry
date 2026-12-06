# Lines from 6.G to 6.N

Paths are from `apps/forge/`.

1. **The monitor's `callBudget`.** `JobLiveFactsReader.ts` fills the snapshot's `callBudget` with
   `BuildJobSessions.callBudgetOf(job)`, now the default bound of the job's step (150 or 75), which equals the old
   budgets. A job's own bound in turns is recorded at its first launch: `SessionBounds.recordedBoundTurnsOf(jobFolder)`
   (`session-bound.json`, `src/adapters/session-bound/`); read it there, the default only where none is recorded. The
   field's name `callBudget` stays until 9.A and 9.C.
2. **A ticket's step settings by its own version.** `Board.ticketPipelineViewOfJob` and `JobAgentStepUtil.ts` give a
   step's model, effort, Context, bound and "A snapshot of the code" from the pipeline the ticket runs on; serve them
   from there, not from the applied version, where a ticket's page shows them.
