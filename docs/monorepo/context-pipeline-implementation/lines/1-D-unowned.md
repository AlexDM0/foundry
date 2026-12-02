# Lines from 1.D for files no package of stage 1 names

Paths are from `apps/forge/`. 1.D changed each file below, since its package could not typecheck or keep its specs green
without it; each names the owner 1.D proposes. The workflow gives them their owner in the cut's section 5.

1. `src/services/tracker/TrackerPipeline.ts` (one line, `movesPipelineRecordWritesOf` reads `board.pipelineRecordWrites()`)
   with its spec, and `src/services/tracker/BoardOfContents.ts` (hands the Board `pipelineRecords`): as 1.C proposed
   (`lines/1-C-unowned.md`, items 1 and 3), 1.D at S1-C and 1.E at S1-D. Three cases of `TrackerPipeline.spec.ts` drove
   the mapping through `gate` verbs, which no longer reach it: one commits an Apply's writes over an unreadable pipeline
   directly, one holds that a `gate` verb over unreadable versions is refused, and one that a `gate` verb leaves damaged
   board settings as they were.
2. `src/adapters/utils/OperationRefusalWordingUtil.ts` with `OperationRefusalWordingUtil.apiEveryDetail.spec.ts`: read as
   "`BoardRefusal.ts` and its wording", 1.D's. The `malformed-pipeline` sentence now says to set the pipeline up again,
   never to repair a version, as `lines/1-B-to-1-D.md` asks.
3. `src/adapters/utils/LogUtil.ts`: the sentences of the three new log kinds. Proposed: the owner of `LogRecordSchema.ts`
   in each stage (1.D in stage 1), since a log kind is "one entry here plus its wording and its emitter".
4. `src/shared/@types/ControlContext.ts` (`commandChannel`) and `src/shared/@types/TicketFileProblem.ts`
   (`pipeline-version-missing`): proposed 1.D, with `ControlCommand.ts` and the ticket file's adapters.
5. `cli/constants/JobVerbs.ts` and `cli/HatchUnderJob.spec.ts`: the new kinds' verbs, the read-only `pipeline versions`
   and the update record's kinds moved to the client-only list. Proposed 1.D, with `CommandTable.ts`.
6. `cli/tickets/TicketCommand.edit.spec.ts` and `TicketCommand.introducedBy.spec.ts`: each hand-written ticket gains the
   line `pipelineVersion: null`, which a ticket file now requires. Proposed 1.D, with the ticket file's format.
7. `src/testing/EveryBoardLogRecord.ts`: the scenario logs the two draft kinds. Proposed: the owner of the log's types.
8. `src/testing/AppliedPipelineBoard.ts`: created by 1.D, an in-memory Board with applied versions for the specs of the
   draft and the `gate` verbs. Proposed 1.D at creation, 1.E at S1-D (`lines/1-D-to-1-E.md`).
9. `src/services/hephaestus/MonitorSnapshotAssembly.ts` is 1.E's: three rows, named in `lines/1-D-to-1-E.md`.
