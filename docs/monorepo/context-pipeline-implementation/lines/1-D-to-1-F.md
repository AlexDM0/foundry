# Lines from 1.D to 1.F

Paths are from `apps/forge/`. The contract's command reader relays these; their shapes are forge's, in
`src/domain/tracker-model/@types/PipelineDraftEdit.ts` and `src/shared/@types/ControlCommand.ts`.

## The command kinds

| Kind | Body | Result |
| --- | --- | --- |
| `pipeline-edit` | `revision` (the draft's revision read, `0` while none is open), `edits` (one or more `DraftEdit`) | `{ draft, logged }`; logged `pipeline-draft-changed` |
| `pipeline-edit-check` | as `pipeline-edit` | `{ draft, logged: [] }`: the draft the edits would leave, stored nowhere; for a dialog's check of a field as it changes |
| `pipeline-update` | none | `{ version, logged }`; logged `pipeline-version-applied` |
| `pipeline-discard` | none | `{ draft: null, logged }`; logged `pipeline-draft-dropped` |
| `pipeline-rollback` | `versionNumber`, `discardsDraft?` (a boolean; send `true` only after the screen warned that the draft's changes go) | `{ version, logged }`; logged `pipeline-version-applied` with `rolledBackTo` and the `changeCount` discarded. Without `discardsDraft`, a draft with changes refuses it `pipeline-draft-open` |

`pipeline-edit-check` is a client-only kind (`cli/constants/JobVerbs.ts`, `CLIENT_ONLY_CONTROL_KINDS`). So are the update
record's `pipeline-update-start`, `pipeline-draft-edit`, `pipeline-draft-undo` and `pipeline-draft-discard` now: their CLI
verbs are the one draft's, and Gaia's old Pipeline tab still sends them until 9.A. They edit the setup record's draft,
not the one draft: the one draft has no Undo of one edit [163], and `pipeline-draft-undo` with its applier goes in 9.A
with the tab, under "Add beside, remove last". Map no new screen onto them.

The `gate` verbs that apply a version (`pipeline-prepare-step-set`, `-gate-add`, `-gate-order`, `-gates-none`,
`-gate-remove`, `-approval-set`) are no longer relayed from a job (`UNRELAYED_VERB_OF_CONTROL_KIND`): a client holding
the token may still send them.

## The kinds of edit, each a closed shape

`DraftEdit`, read from JSON by `src/adapters/pipeline-setup/DraftEditPayloadSchemas.ts` (`draftEditReadingOf`), which
names the first field not of its kind's shape (`edits[<i>].<key>`):

| Kind | Keys beside `kind` |
| --- | --- |
| `set-ticket-route` | `route`: `single-ticket` or `spec-then-plan` |
| `set-review-phase` | `enabled` |
| `set-code-approver` | `codeApprover`: `you-approve-the-code` or `airlock-only` |
| `set-step-switch` | `stepKey` of `approve-the-spec`, `approve-the-plan-and-test-criteria`, `approve-the-ticket`; `enabled` |
| `save-agent-step` | `stepKey` (`spec`, `plan`, `ticket`, `builder`, `reviewer`, `re-review`), `name`, `model` and `effort` (absent on `ticket`, required on the others), `thresholdLines` (on `re-review` only) |
| `save-gate-step` | `stepKey` (`build-gates`, `review-gates`, `airlock-merge`), `name`, `placedGateIds`, `reReviewAfterConflictThresholdLines` (on `airlock-merge` only) |
| `save-approval-step` | `stepKey` (the three above and `approve-the-code`), `name` |
| `define-gate` | `gate` (every `GateDefinition` field but `gateId` and `forgeOnly`), `placeInGateStep` (a gate step's key or `null`), `forgeOnly?` |
| `save-gate` | `gateId`, `gate`, `forgeOnly?` (absent keeps the stored mark) |
| `remove-gate` | `gateId` |
| `add-prepare-step` | `prepareStep` (`name`, `folder`, `command`, `network`) |
| `save-prepare-step` | `prepareStepId`, `prepareStep` |
| `remove-prepare-step` | `prepareStepId` |
| `order-prepare-steps` | `prepareStepIds`, every one in the new order |

A field's own check (an empty name, a threshold under one, a network on with no domain) is the definition's, after the
edit: the refusal `pipeline-draft-refused` carries the `PipelineProblem`, whose `field` is under `definition`.

## The channel

`ControlContext.commandChannel` (`src/shared/@types/ControlContext.ts`) is the channel a version and a draft change
record, absent read as `command-line`. **Not built yet; 1.F builds it:** in `cli/hephaestus/routes/CommandRoute.ts`,
set `commandChannel: 'api'` on the context of a command a client posts to `POST /api/commands`, and leave it absent for
a relayed verb, which records `command-line`. Until then every version records `command-line`. Done when a route spec
posts `pipeline-edit` then `pipeline-update` as a client and the version holds `appliedThrough: 'api'`, and the same
`pipeline-update` relayed from the command line holds `command-line`.

## What the record now holds for the screens

- A draft's `changes` (`DraftChange`: `changeNumber`, `by`, `through`, `editKinds`, `rows`, `at`) is the count of
  "Discard N changes?", emptied whenever the draft no longer differs from its base; `Board.pipelineDraftDiffers(draft)`
  says whether Update and Discard are enabled.
- The refusals of the draft's moves are Board reasons, worded in `OperationRefusalWordingUtil.ts`:
  `pipeline-draft-revision-stale`, `no-pipeline-draft`, `pipeline-draft-unreadable`, `pipeline-draft-unchanged`,
  `pipeline-draft-base-stale`, `pipeline-draft-refused`, `unknown-gate-identifier`, `unknown-prepare-step-identifier`,
  `prepare-step-order-not-a-reorder`, `draft-edit-field-not-of-its-step`, `unknown-pipeline-version`,
  `rollback-to-the-applied-version`, `pipeline-versions-unreadable`, `names-more-than-one-gate`,
  `names-more-than-one-prepare-step`; `setup-in-progress` for an edit beside an open setup record; and
  `pipeline-draft-open` (`changeCount`) for a rollback without `discardsDraft`, or a setup or update record opened,
  beside a draft with changes.
- `cli/hephaestus/routes/BoardStateReader.applyRefusal.spec.ts` (1 case) was red at S1-C already, before 1.D.
