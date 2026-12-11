# Review findings of L-C

The review of the items and the decisions (ids L-C-D) held the diff from `claude/forge-context-pipeline-eb2941` against
`stage-9-leftovers.md` items 8 and 10, the lines they cite (`lines/9-J-unowned.md` items 5, 6, 7 and 9, `lines/9-A-unowned.md`
item 3, `lines/9-J-to-9-A.md` item 4, `lines/9-Q-to-9-J.md` item 4) and decision 176. Items 8 and 10 are done as claimed, no
behaviour goes against a decision, and no file another package of the round owns was changed.

- L-C-D1, minor, fixed: `docs/cli.md`'s log table still said a `pipeline-step-ran` record's `gateId` is read by its run name; it now names the id a job's gate run fixed in its manifest or a gate profile ran first, and the search path's tools "follow the pipeline" now says, for a job, the version its ticket runs on.
- L-C-D2, minor, fixed: `AppliedPipelineUtil.gatesOfPhase`'s docblock named the `gate` verbs and Customs as its readers, which read neither; it names the merged tree run and the forecast.
- L-C-D3, minor, escalated: `LogRecordSchema.ts`'s comment on `pipeline-step-ran` (L-B's file) still reads the id by run name; `lines/L-C-to-L-B.md` item 1.
- L-C-D4, minor, escalated: the merged tree run's step runs, left out of item 10 in `run-readings.md`, had no owner; `lines/L-C-unowned.md` item 1 hands them to a follow-up of the gate run's formats.
