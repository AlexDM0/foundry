# Lines from 1.F to 1.G

Forge's paths are from `apps/forge/`, the contract's from `packages/forge-contracts/`. Every addition is part of forge
6.0: nothing was released since 0.E raised it, so `FORGE_SYSTEM_VERSIONS` stays 6.0 and no endpoint moved to a new
path version. `docs/reference/hephaestus-api.md`, "The pipeline record", describes them.

## New endpoints, each with a registry entry dated 6.0

| Endpoint | Versioned path | Answer |
| --- | --- | --- |
| `pipeline/versions` | `GET /api/v1/pipeline/versions` | `PipelineVersionsDocument`: `absent`, `readable` with every version's summary lowest first and `appliedVersionNumber`, `older`, or `malformed` with `reason` |
| `pipeline/versions/{versionNumber}` | `GET /api/v1/pipeline/versions/<n>` | `PipelineVersionReadingDocument`: `readable` with the `version` and its definition, or `older`, or `malformed` with `reason`, as the two sibling routes answer unreadable versions; 404 `{refusal, fields, text}` of `unknown-pipeline-version` (`versionNumber`, `versionNumbers`) for a number no readable list holds; 404 `not-found` for a path segment that is no whole number from 1 |
| `pipeline/draft` | `GET /api/v1/pipeline/draft` | `PipelineDraftReadingDocument`: `absent`, `readable` with the draft (`purpose`, `baseVersionNumber`, `revision`, `definition`, `changes`, `changeCount`, `differs`), `older`, or `malformed` with `reason` |

The types are in `forge-contracts/PipelineRecordDocuments` (a new export of the package). Each needs Gaia's four things
(a fetch in `HephaestusFetch.ts` with its recording spec, a page-server route, a page client), which are 1.G's.

## Changed endpoint: the board document, still `GET /api/v6/board`

- New key `pipelineRecord: BoardPipelineRecordDocument`: `appliedVersion` (`absent`, `readable` with the whole
  `PipelineVersionDocument`, `older`, `malformed`) and `draft` (`absent`, `readable` with the summary `purpose`,
  `baseVersionNumber`, `revision`, `changeCount`, `differs`, `older`, `malformed`). `differs` is the Board's judgment, so
  Update and Discard follow it; `changeCount` is the number of "Discard N changes?".
- `pipeline` (the old document, kept for the old Pipeline tab) keeps its type and is filled from the applied version and
  the board settings. `application`: `appliedRevision` is the applied version's number and `appliedAt` its time;
  `constitutionCommit` is the newest Apply's only when an Apply wrote that version, `null` after an Update or a
  rollback; `application` is `null` only while no version is stored, where it was `null` for a pipeline the `gate`
  verbs wrote.

## New command kinds of `POST /api/v3/commands`

`ForgePipelineRecordCommand`, a fourth union beside `ForgeBoardCommand` (not inside it, so Gaia's exhaustive maps over
the board's offered kinds do not grow): `pipeline-edit` `{revision, edits}`, `pipeline-edit-check` (same body, stores
nothing), `pipeline-update`, `pipeline-discard`, `pipeline-rollback` `{versionNumber, discardsDraft?}`. Each edit is a
`DraftEditDocument`, the closed shapes of `lines/1-D-to-1-F.md`. `FORGE_CONTROL_COMMAND_KINDS` lists them last. The
answer's `result` is a `PipelineRecordCommandResultDocument`: `{kind, draft}` (the draft, `null` after a discard) or
`{kind, version}`. A client's command records the channel `api`.

A refusal of the draft's edits carries `fields.place`, a `PipelineDraftRefusalPlaceDocument` `{row, field}`: the row as
a `RowReferenceDocument` (step key, gate id, prepare step id or phase) and the field under it, each `null` where none
is named. Show it at that row, or in the open dialog at that field; with `row: null`, show it at the dialog's top. The
codes that carry it: `pipeline-draft-refused`, `draft-edit-field-not-of-its-step`, `unknown-gate-identifier`,
`unknown-prepare-step-identifier`, `names-more-than-one-gate`, `names-more-than-one-prepare-step`.
`pipeline-edit-check` is answered on a read, so a dialog may send it on every change of a field, also while launches
are held.

Send `discardsDraft: true` only after the screen warned that the draft's changes go; without it a rollback beside a
draft with changes answers 409 `pipeline-draft-open` with `changeCount`.

## A Gaia file 1.F changed

- `apps/gaia/src/adapters/forge-api/constants/BoardDocumentShapes.ts`: `pipelineRecord: 'passed-over'` in
  `BOARD_DOCUMENT_SHAPE`, the smallest change that compiles. 1.G gives it its shape when Gaia reads it.

## Recordings

Gaia's `hephaestus-fetch-board` recording predates `pipelineRecord`; Gaia passes the key over, so `verify:gaia` stays
green. 1.G retakes it, and takes one per new endpoint, from a scratch forge.
