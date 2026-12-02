# Lines from 1.C to 1.D

1.C stores the pipeline as `1A-pipeline-record.md` section 2 says: one file per applied version under
`<data>/pipeline-versions/<number>.json`, the one draft `<data>/pipeline-draft.json` and `<data>/board-settings.json`.
`pipeline.json` is never written and makes the board older. Paths are from `apps/forge/`.

## What the store reads

- `StoreReadFace` (`src/services/store/BoardStore.ts`): `readPipelineVersions()` (every version, lowest first, the
  applied one last; `absent` while none is applied), `readPipelineVersion(number)`, `readPipelineDraft()`,
  `readBoardSettings()`. Each unreadable verdict, `older` or `malformed`, carries the `location` of the file it judged.
- `BoardContents.pipelineRecords` (`src/services/tracker/@types/BoardRecords.ts`): the same three readings as a hold
  opens them, of type `StoredPipelineRecords` (`src/domain/tracker-model/@types/PipelineRecordReadings.ts`).
- `BoardRecords.pipelineRecords` (`src/domain/tracker-model/BoardRecords.ts`): the readings for the Board, its last
  constructor parameter, `noStoredPipelineRecords()` while nothing hands it in. `Board.ts` passes
  `input.pipelineRecords` through when 1.D adds that field to `BoardInput`, and `BoardOfContents.ts` hands it
  `contents.pipelineRecords` (that file has no owner yet: `lines/1-C-unowned.md`).

## What a move writes, in one hold

`BoardRecords.pipelineRecordWrites`, of type `PipelineRecordWrites`, `noPipelineRecordWrites()` to start:

- `appliedVersion`: the version an update, a rollback, a `gate` verb's draft or an Apply applies. The move numbers it
  one above the applied version (1 where none is applied); the store never rewrites a version file and has no guard
  that throws. Over an unreadable pipeline the store numbers it itself, one above the highest removed file's name.
- `draft`: `{ write: 'written', draft }` at each edit, `{ write: 'removed' }` at an update, a discard or a rollback.
  An update sets `appliedVersion` and `draft: removed` together, and the hold writes both or neither.
- `boardSettings`: the whole record, written by the settings' commands and once by Apply; `null` leaves it.
- `removesUnreadablePipeline`: Apply with `replacesUnreadablePipeline` sets it: the hold removes `pipeline.json` and
  every entry of `pipeline-versions/`, of any name, then writes the version.

The hold writes them right after `progress.json`: the removals, the version, the draft, the board settings
(`pipelineRecordFilesOf` in `src/services/tracker/TrackerPipeline.ts`). `pipelineRecordWritesOfHold` takes the moves'
writes first: where they set anything, they are the hold's and the changed `Pipeline` maps to nothing, so one hold never
writes two versions (`TrackerPipeline.spec.ts`, "the moves' own writes"). A spec commits version N+1 and the draft's
removal in one hold, the version first, and an edit's draft write. What is left for 1.D is one line each:

1. `Board.ts`: `pipelineRecordWrites(): Readonly<PipelineRecordWrites>`, returning `this.records.pipelineRecordWrites`.
2. `TrackerPipeline.ts`: `movesPipelineRecordWritesOf(board)` returns `board.pipelineRecordWrites()` in place of
   `noPipelineRecordWrites()`. 1.C proposes that `TrackerPipeline.ts` passes to 1.D at S1-C for this and to 1.E at
   S1-D, as `Board.ts` does (`lines/1-C-unowned.md`, item 3).

A move that writes the record sets `appliedVersion` with `appliedThrough` from the command's channel. The hold cannot
know the channel: neither `CommandRequest` nor `ControlContext` carries it, and a verb relayed through a live
Hephaestus arrives by the API route. 1.D carries it from `cli/ApplyCommandOfVerb.ts` and
`cli/hephaestus/routes/CommandRoute.ts` (a relayed verb keeps `command-line`).

Until 1.D writes the record itself, every move that changes `Board.pipeline()` is stored as the next version with
`appliedThrough: 'command-line'`, `apply-pipeline` when the setup record moves in the same hold, else
`update-pipeline` (`run-readings.md`, 1.C). That is wrong for Gaia's commands, so no state between S1-C and S1-D may
ship: 1.D's moves set their own writes for every pipeline command, and the mapping then writes nothing.

## The content hash of an Apply

The bridge's `Pipeline` carries `agents`, `approvals`, `ticketWriting` and `review` explicitly where a setup's draft
left them absent, so `PipelineUtil.contentHashOf` of the stored pipeline differs from the hash of the same pipeline as
the draft holds it. Shipping code compares the two: `PipelineSetupApplies.ts` in `finishHalfAppliedSetup` (`:137`),
at `:222`, and in `refuseMovedPipeline` (`:313`). From S1-C a half-applied setup is not finished and a retried Apply
refuses `pipeline-moved` (`CrashMatrix.spec.ts`, 5 cases; `DrivePass.heldTargets.spec.ts`, 1). 1.D hashes both sides in
their stored form: `PipelineFromDefinitionUtil.appliedPipelineOf` of the draft's pipeline mapped through
`PipelineRecordsOfPipelineUtil.definitionOf` on the applied base, with the board settings; or compares versions once it
applies the draft as one (`run-readings.md`, 1.C).

## Refusals that name a file

Today's `older-pipeline` and `malformed-pipeline` refusals name `locationOf({ record: 'pipeline' })`, which is still
`pipeline.json` (`LocalRecordAllocation.ts`, no owner). A board refused for an older or damaged version file is so
named by the wrong path. The readings carry the right one: `SettingControls.ts`, `PipelineSetupControls.ts`,
`GatePipelineVerbs.ts` and `AgentControls.ts` name the reading's `location` when they move to the record. Then
`cli/OlderPipelineRefusal.spec.ts`, case "a version of a lower format", asserts the exact text
`${pipelineVersionPath} ${SET_IT_UP_AGAIN}` with `<data>/pipeline-versions/1.json`, as the `pipeline.json` case does;
it checks only `toContain(SET_IT_UP_AGAIN)` until then, since the path it names is still `pipeline.json`.

## 1.D's specs that are red at S1-C

They read or write `pipeline.json` by hand; `src/testing/StoredPipelineRecords.ts` stores a `Pipeline` as version 1 and
the board settings (`writeAppliedPipeline`), or a version file of any text (`writePipelineVersionText`):

- `cli/gates/GatePipelineVerbs.spec.ts`: 11 cases.
- `cli/gates/GatePipelineVerbs.agent.spec.ts`: 3 cases.

## Unchanged

The setup record keeps its draft (`PipelineSetupFile.ts`, 1.D's); the four `*-without-pipeline` refusals still read
"no version applied" through `Board.pipeline()`.
