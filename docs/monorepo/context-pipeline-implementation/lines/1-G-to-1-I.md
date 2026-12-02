# Lines from 1.G to 1.I

Gaia's paths are from `apps/gaia/`. The page types are in `page/@types/board/BoardPipelineRecordDocuments.ts`; every name ends in
`Document` and is Gaia's own, never the forge's. The old Pipeline tab's types (`BoardPipelineDocuments.ts`) are kept and filled as before.

## What the board carries

- `board.pipeline.record: BoardPipelineRecordDocument`, beside the old `applied`: `appliedVersion` (`absent`, `readable` with the whole
  `BoardPipelineVersionDocument` and its `definition`, `older`, `malformed` with `reason`) and `draft` (`absent`, `readable` with the
  summary `purpose`, `baseVersionNumber`, `revision`, `changeCount`, `differs`, `older`, `malformed`). `differs` is the forge's judgment of
  Update and Discard; `changeCount` is the number of "Discard N changes?". The board's `board` event reads it again.
- `BoardPipelineRecordDefinitionDocument`: `ticketPhase` (its `route` and both routes' steps), `buildPhase`, `reviewPhase` (`enabled`),
  `mergePhase` (`codeApprover`), `gates` (each by `gateId`, `gate-<n>`, with its `network` as `does-not-reach` or `reaches` with
  `domains`), `prepareSteps` in run order. A gate step holds `placedGateIds`; a gate placed in none runs nowhere.

## Three reads, `page/board/api/PipelineRecordClient.ts`

`PipelineRecordClient.create(trackerId)` gives `readVersions()`, `readVersion(versionNumber)` and `readDraft()`, each answering
`{ verdict: 'read', reading }` with the forge's reading verdict union (`BoardPipelineVersionsDocument`,
`BoardPipelineVersionReadingDocument`, `BoardPipelineDraftReadingDocument`), or `refused` with the sentence to show verbatim
(`unknown-pipeline-version` for a number with no file), `unreadable`, `unreachable` or `no-session`. Nothing is held: read again on the
board's change. The draft carries its `changes`, one per saved dialog or direct action (`changeNumber`, `by`, `through`, `editKinds`,
`rows`, `at`).

## Five commands, through `BoardCommandClient`

`BoardCommandDocument` gains the kinds of `BoardPipelineRecordCommandDocument` (with `boardCommandVersion` as every kind):

- `pipeline-edit` `{revision, edits}` and `pipeline-edit-check` (same body, stores nothing; send it on a field's change, also while
  launches are held). `revision` is the draft's as read, `0` while none is open. Each edit is a `BoardPipelineDraftEditDocument`, one of the
  fourteen closed shapes; a `null` model, effort, threshold or `forgeOnly` keeps the stored value. An id not of the form `gate-<n>` or
  `prepare-<n>` is refused by Gaia as `malformed-body` and never reaches the forge.
- `pipeline-update`, `pipeline-discard`.
- `pipeline-rollback` `{versionNumber, discardsDraft}`: `discardsDraft: true` only after the view warned that the draft's changes go;
  `false` beside a draft with changes is refused `pipeline-draft-open` with `changeCount`.

An applied one answers `result.pipelineRecordResult`: `{kind, draft}` (the draft, `null` after a discard) or `{kind, version}`. A refused
edit answers `draftRefusalPlace` `{row, field}` (the row a `BoardRowReferenceDocument`: a step key, a gate id, a prepare step id or a
phase): show it at that row, or in the open dialog at that field; it is absent where the forge names no place, so show it at the dialog's
top. Both keys are optional on `BoardCommandResult` and the refused outcome, so no view of today changes.

## A fixture 1.G changed

- `page/board/testing/PipelineFixture.ts` (1.I's from S1-G): `pipelineFactsOf` gains the one line
  `record: { appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' } }`, the smallest change that compiles.
  1.I fills it for its screens. 1.G made the change before S1-G, in 1.I's file (review 1.G-D1): 1.I accepts it, or names the change it
  wants, in its own entry.
