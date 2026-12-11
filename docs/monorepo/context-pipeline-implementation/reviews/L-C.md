# Review findings of L-C

The review of the items and the decisions (ids L-C-D) held the diff from `claude/forge-context-pipeline-eb2941` against
`stage-9-leftovers.md` items 8 and 10, the lines they cite (`lines/9-J-unowned.md` items 5, 6, 7 and 9, `lines/9-A-unowned.md`
item 3, `lines/9-J-to-9-A.md` item 4, `lines/9-Q-to-9-J.md` item 4) and decision 176. Items 8 and 10 are done as claimed, no
behaviour goes against a decision, and no file another package of the round owns was changed.

- L-C-D1, minor, fixed: `docs/cli.md`'s log table still said a `pipeline-step-ran` record's `gateId` is read by its run name; it now names the id a job's gate run fixed in its manifest or a gate profile ran first, and the search path's tools "follow the pipeline" now says, for a job, the version its ticket runs on.
- L-C-D2, minor, fixed: `AppliedPipelineUtil.gatesOfPhase`'s docblock named the `gate` verbs and Customs as its readers, which read neither; it names the merged tree run and the forecast.
- L-C-D3, minor, escalated: `LogRecordSchema.ts`'s comment on `pipeline-step-ran` (L-B's file) still reads the id by run name; `lines/L-C-to-L-B.md` item 1.
- L-C-D4, minor, escalated: the merged tree run's step runs, left out of item 10 in `run-readings.md`, had no owner; `lines/L-C-unowned.md` item 1 hands them to a follow-up of the gate run's formats.

The review of the code and the rules (ids L-C-C) held the diff from `ada53b1b6` against `CLAUDE.md`, `.claude/rules/forge.md` and the
conventions, ran `bun run verify:forge` and the frozen route spec, and traced the gate id from the manifest to the `pipeline-step-ran`
record. The formats refuse their version 1, ingestion and writers stay apart, the specs claim what they name (the step run spec fails
under run-name naming), and the union only guards more files.

- L-C-C1, minor, fixed: `JobFileShapeUtil.ts` added a second copy of the gate id's pattern beside `GateProfilesFile.ts`'s (conventions
  section 14, one reference per fact; section 4, a second consumer hoists); both now import `domain/tracker-model/constants/GateIdPattern.ts`,
  as `PictureIdPattern.ts` serves its readers.
