# Lines from 1.D to 1.E

1.D moves every pipeline command onto the versioned record: the one draft, an update, a discard, a rollback, and the
`gate` verbs through the draft. Today's `Pipeline` is still what every reader gets, made by the bridge from the applied
version and the board settings, and the Board keeps it current in the hold that applies a version. Paths are from
`apps/forge/`. 1.E's lines for `Board.ts` and `Bouncer.ts` were not written when 1.D was cut, so 1.D built the
accessors 1.A section 3.7 names; 1.D changed nothing in `Bouncer.ts`.

## The accessors the readers move to

On `src/domain/tracker-model/Board.ts`:

| Accessor | What it gives |
| --- | --- |
| `appliedPipelineDefinition()` | the applied definition, `null` while none is applied; never the default in its place |
| `appliedPipelineVersion()`, `pipelineVersions()` | the applied version record; every version, lowest first, with one this hold applied last |
| `pipelineVersionOfTicket(ticketId)` | the version a ticket runs its Ticket phase and reads its lists from: its `pipelineVersion`, else the lowest that exists, `null` while none (1.A section 3.7, decision 176) |
| `boardSettings()` | the board settings as stored or as this hold set them, `null` while none or unreadable |
| `pipelineDraft()`, `pipelineDraftReading()`, `pipelineRecordReadings()` | the one draft, its reading, and the three readings with the file each judged |

A ticket's frontmatter carries `pipelineVersion` (`@types/Ticket.ts`), optional in the type so the fixtures compile,
required on disk: the Board stamps it at every filing (`Board.fileTicket`, a track's merge ticket), and a ticket file
without it is refused as older (`pipeline-version-missing`).

## The files that pass to 1.E at S1-D

Each keeps the old record; 1.E removes it there when the last reader has moved.

| File | What keeps the old record |
| --- | --- |
| `src/domain/tracker-model/Board.ts` | `pipeline()`, `pipelineChanged()`, the `Pipeline`-typed `gate` verb signatures and `PipelineChanged` results, `pipelineRecordsOfAPipeline` (a Board handed only today's `Pipeline` reads it as version 1) |
| `src/domain/tracker-model/TrackerChanges.ts` | `changedPipelineOf` and `applyPipeline`: the settings verbs change today's `Pipeline` in place and write the board settings from it; Apply still stores through the hold's mapping |
| `src/domain/tracker-model/utils/PipelineDefinitionOfPipelineUtil.ts` | the domain's copy of `adapters/pipeline/utils/PipelineRecordsOfPipelineUtil.ts`, for the Apply's hash in stored form and the Board above; both go with the old record, and until then the adapter's may delegate to it |
| `src/domain/tracker-model/PipelineSetupApplies.ts` | `storedFormHashOf`: the setup's draft and the stored pipeline are compared in stored form (`lines/1-C-to-1-D.md`, "The content hash of an Apply") |
| `src/services/tracker/TrackerPipeline.ts`, `BoardOfContents.ts` | the mapping of a changed `Pipeline`, which only Apply reaches now; `BoardOfContents.ts` hands the Board `pipeline` beside `pipelineRecords` |
| `src/testing/AppliedPipelineBoard.ts` | `boardWithAppliedPipeline` and `storedFormOf`, which take a `Pipeline` |

## What 1.D changed in 1.E's files

- `src/services/hephaestus/MonitorSnapshotAssembly.ts`: three rows of `ACTIVITY_CATEGORY_OF_KIND`, each `null`, for the
  new log kinds `pipeline-draft-changed`, `pipeline-draft-dropped` and `pipeline-version-applied`; the map is exhaustive,
  so without them the root did not typecheck. Give them a category if the monitor should show them.

- `cli/hephaestus/HephaestusWording.pipelineAgent.spec.ts`: one line; the pipeline agent's skill now names `advise`,
  not `pipeline update`, as the way into an advise record over a stored pipeline.

## The drive and the specs

- `cli/testing/BuildJobDrive.ts` can set the review phase and the agents through the draft as the cut asks:
  `pipeline edit --revision 0 -- '{"kind": "set-review-phase", "enabled": true}'` then `pipeline update`, and
  `save-agent-step` the same way; the Assistant with `gate assistant on`, which writes `board-settings.json`.
- Red at S1-D in specs of 1.E's files, as at S1-C: `HephaestusBuildJob.spec.ts`, `HephaestusBuildJob.frozenRoute.spec.ts`,
  `HephaestusDrivePass.apiBilling.spec.ts`, `HephaestusDrivePass.spec.ts`, which write or read `pipeline.json` by hand.
  `CrashMatrix.spec.ts` ("an Apply cut short", 5) no longer refuses `pipeline-moved`: it is red only because it cuts the
  hold after `pipeline.json` and reads it back; cut after `pipeline-versions/1.json` and read the version instead.
- `src/domain/tracker-model/ReadingBoard.ts` (`readingBoardOf`) hands the Board a `pipeline` and no `pipelineRecords`,
  so the Board makes a version 1 of it (`appliedAt: ''`) and `pipelineVersionOfTicket` reads every ticket under it.
  Its callers that pass a stored pipeline, `cli/hephaestus/routes/PresenceReader.ts:64`,
  `cli/tracks/TrackReadingSubcommands.ts:28` and `cli/merges/MergesCommand.ts:96`, must pass the store's
  `pipelineRecords` (or `readingBoardOf` take them) before a reader of theirs moves to `appliedPipelineVersion()`,
  `pipelineVersions()` or `pipelineVersionOfTicket()`.
- Gate profile runs are still keyed by the gate's name (`lines/1-C-unowned.md`, item 6): a draft's gate now has a
  `gateId`, so the re-key can be built on `PipelineDraftMoves.workingDefinition()`.
