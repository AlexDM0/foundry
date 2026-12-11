# Lines from L-C for files no package of the leftovers round owns

Paths are from `apps/forge/`.

1. **An Airlock's merged tree run names its gates by their run names** (not taken by L-C; `run-readings.md`, "Leftovers", L-C). Its
   gates come from `AppliedPipelineUtil.gatesOfPhase` through `MergedTreeGateRun.ts` and `GateRun.runPipeline`, so its step runs
   carry no `gateId`, and `TrackerChanges.recordPipelineStepsRan` names the id by the newest version that gave the run name: a merge
   of a ticket filed under an earlier version is counted for another gate where a later version gave its run name to that gate, the
   miscount `lines/9-Q-to-9-J.md` item 4 names. Setting it needs the gates with their ids in `GateRun.PipelineRunRequest`
   (`AppliedPipelineUtil.identifiedGatesOfPhase`) and the id in the merged tree gate outcome's stored step runs
   (`src/adapters/gate-outcome/`, with its frozen problems), a format change. Proposed owner: a follow-up of the gate run's formats.
