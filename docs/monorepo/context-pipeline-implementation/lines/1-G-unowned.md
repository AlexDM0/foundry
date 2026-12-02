# Lines from 1.G for files it does not own

Gaia's paths are from `apps/gaia/`. Each file below 1.G changed by the smallest change that compiles and keeps verify green, since a
read route and a recording cannot be added without it (`run-readings.md`, 1.G, "Files the relay needs that no package names").

1.G changed items 1 to 4 before the workflow gave them an owner, which cut section 1, "Files with no owner", does not allow (review
1.G-D1, 1.G-C1). They stay as changed: undoing them leaves the three routes unserved and the recordings unread, which 1.G's "Done when"
needs. The workflow sets their owners in cut section 5 before S1-G merges. `page/board/testing/PipelineFixture.ts`, 1.I's, holds a
one-line change too; `lines/1-G-to-1-I.md` asks 1.I to accept it.

1. `src/features/page-server/PageServer.ts` with `PageServer.spec.ts`: the three routes of the pipeline record are wired beside the ticket
   documents' route, and the spec's Gaia version is 4.8. Proposed owner: 1.G, which owns the routes it serves, and in later stages the
   package that adds a route (2.G, 4.F, 5.E, 6.E, 8.D).
2. `src/features/page-server/@types/BoardRelayLogEntry.ts`, `utils/BoardRelayLogUtil.ts` with its spec, and
   `utils/BoardRelayEndpointUtil.spec.ts`: the log entry `pipeline-record-unreadable` with its line, and two cases of the record's
   endpoints. Proposed owner: as item 1.
3. `src/testing/BoundaryRecordings.ts`, `src/testing/RecordedAnswers.ts` with its spec: the three recordings
   `hephaestus-fetch-pipeline-*` registered, their situations and their reader. Proposed owner: as item 1; the recordings are 1.G's.
4. `page/board/testing/BoardStateFixture.ts`: the base board's pipeline facts gain the absent `record`, one line. Proposed owner: 1.I,
   which takes the board's fixtures of the pipeline view.
5. Forge, `apps/forge/src/adapters/utils/OperationRefusalWordingUtil.ts`, `pipeline-draft-open`: the recorded sentence reads "The
   pipeline has a draft with 1 change is, and a board has one draft". `countedText(changeCount, 'change')` gives "1 change is" here, so
   the sentence should not add its own clause after it, or use a count without the verb. Gaia shows it verbatim and changes nothing.
   Proposed owner: 1.D, whose refusals of the draft's moves these are (`lines/1-D-unowned.md`, item 2, names the file).
