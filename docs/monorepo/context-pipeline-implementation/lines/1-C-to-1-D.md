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
(`pipelineRecordFilesOf` in `src/services/tracker/TrackerPipeline.ts`). For the hold to read the Board's writes, two
changes are needed that 1.C leaves:

1. `Board.ts`: `pipelineRecordWrites(): Readonly<PipelineRecordWrites>`, returning `this.records.pipelineRecordWrites`.
2. `TrackerPipeline.ts`, in `plannedHoldOf`: the one call `pipelineRecordWritesOfChangedPipeline(workspace, contents,
   board, at)` takes the Board's writes too, while a move still changes today's `Pipeline` (that call maps it into the
   record; 1.E removes it with the old record). 1.C proposes that `TrackerPipeline.ts` passes to 1.D at S1-C for this
   and to 1.E at S1-D through `lines/1-D-to-1-E.md`, as `Board.ts` does (`run-readings.md`, 1.C).

Until 1.D writes the record itself, every move that changes `Board.pipeline()` is stored as the next version with
`appliedThrough: 'command-line'`, `apply-pipeline` when the setup record moves in the same hold, else
`update-pipeline` (`run-readings.md`, 1.C). A command of the API should record `api` once 1.D writes the version.

## Refusals that name a file

Today's `older-pipeline` and `malformed-pipeline` refusals name `locationOf({ record: 'pipeline' })`, which is still
`pipeline.json` (`LocalRecordAllocation.ts`, no owner). A board refused for an older or damaged version file is so
named by the wrong path. The readings carry the right one: `SettingControls.ts`, `PipelineSetupControls.ts`,
`GatePipelineVerbs.ts` and `AgentControls.ts` name the reading's `location` when they move to the record.

## 1.D's specs that are red at S1-C

They read or write `pipeline.json` by hand; `src/testing/StoredPipelineRecords.ts` stores a `Pipeline` as version 1 and
the board settings (`writeAppliedPipeline`), or a version file of any text (`writePipelineVersionText`):

- `cli/gates/GatePipelineVerbs.spec.ts`: 11 cases.
- `cli/gates/GatePipelineVerbs.agent.spec.ts`: 3 cases.

## Unchanged

The setup record keeps its draft (`PipelineSetupFile.ts`, 1.D's); the four `*-without-pipeline` refusals still read
"no version applied" through `Board.pipeline()`.
