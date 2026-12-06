# Lines from 9.Q for files no row of the cut gives it

Paths are from `apps/forge/`. Each was taken to keep every commit green or to build the package's entry; the proposed owner reads it.

1. **`src/domain/tracker-model/TrackerChanges.ts`** (taken): `recordPipelineStepsRan` names a gate's id beside its run name, read
   from the newest version that gave the run name. Proposed owner: 9.A, with the record.
2. **`src/domain/tracker-model/Incidents.ts`** (taken): `incident-opened` names the incident's `jobId`, as `Decisions.ts` does for
   `decision-opened`. Proposed owner: 9.A.
3. **`src/services/lifecycle/GateLineRun.ts`** (taken, one line): a profile's or a check's gate logs its outcome through
   `GateRun.stepRunsWithOutcome`. Proposed owner: 9.A.
4. **`src/services/hephaestus/DrivePass.ts`** (taken, one line): the gate profiling gets `setupMessageWordingOf`. Proposed owner: 9.A.
5. **The log's specs beside the Board** (taken): `src/domain/tracker-model/Board.logRecords.spec.ts` (the frozen stored lines,
   retaken: the step run names `checks` with its `gateId`, the decisions and incidents their `jobId`), `Board.stepRan.spec.ts`,
   `Board.decisions.spec.ts`, `Board.incidents.spec.ts`, and `src/adapters/log/LogRecordProblem.spec.ts`. They pin the log's types
   9.Q owns. Proposed owner: 9.A, with the log's types.
6. **`src/adapters/board-document/utils/BoardPipelineMappingUtil.ts`** (taken, one line, 9.E's): see `lines/9-Q-to-9-E.md` item 2.
