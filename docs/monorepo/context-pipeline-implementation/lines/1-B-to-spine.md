# Lines from 1.B to 1.C, 1.D, 1.E and 1.F

1.B added the record of `1A-pipeline-record.md` beside today's `Pipeline`, which stays unchanged with every reader of it.
Every file below is 1.E's from S1-B: 1.C, 1.D and 1.F change none of them, and what they still need in one goes to 1.E
as lines. Paths are from `apps/forge/`. The cut's bridge, `utils/PipelineBridgeUtil.ts`, is
`utils/PipelineFromDefinitionUtil.ts`: "Bridge" is a retired component name (`architecture/ComponentNames.spec.ts`).

## The new exports and the old ones each replaces

`src/domain/tracker-model/@types/Pipeline.ts`, beside today's types:

| New | Replaces | Note |
| --- | --- | --- |
| `PIPELINE_DEFINITION_FORMAT_VERSION` (6) | `PIPELINE_FORMAT_VERSION` (5) | today's name is taken until 1.E removes it; 1.E may rename it then |
| `PipelineVersionRecord`, `PipelineApplicationKind`, `PIPELINE_APPLICATION_KINDS`, `UserId`, `AppliedThrough`, `APPLIED_THROUGH_CHANNELS` | `Pipeline` as a stored file | one file per version under `pipeline-versions/` (1.C) |
| `PipelineDefinition` | `Pipeline`'s pipeline keys | `ticketPhase`, `buildPhase`, `reviewPhase`, `mergePhase`, `gates`, `prepareSteps` |
| `TicketPhase`, `TicketRoute`, `TICKET_ROUTES` | `ticketWriting`, `TicketWritingRoute`, `TICKET_WRITING_ROUTES`, `approvals.tickets/spec/plan` | `one-ticket` is `single-ticket` |
| `BuildPhase`, `ReviewPhase`, `MergePhase`, `CodeApprover`, `CODE_APPROVERS` | `review`, `airlock`, `approvals.merge`, `phases` | `review` present is `reviewPhase.enabled` |
| `AgentStep`, `ReReviewStep`, `ApprovalStep`, `SwitchableApprovalStep`, `GateStep`, `AirlockMergeStep` | `agents`, `AgentStepSettings`, `PipelineReview`, `PipelineAirlock`, `ConditionalReReview` | the product owner, the pipeline agent and the Assistant have no step: forge's fixed settings |
| `GateDefinition`, `GateId`, `NetworkReach` | `PipelineGate`, `PipelinePhaseOrders` | `run`, `fix`, `in`, `writes` are `command`, `fixCommand`, `folder`, `writesOutsideWorktree`; a gate is placed by id |
| `PrepareStep`, `PrepareStepId` | `PipelineStep` | `run`, `in` are `command`, `folder` |
| `StepKey`, `STEP_KEYS`, `FixedRowKey`, `HookPointName`, `HookId`, `RunOrderRow` | `PipelineAgentRole`, `PIPELINE_AGENT_ROLES` for the pipeline's steps | a job's role stays `JobRole` |
| `IssuedIdentifiers` | none | on each version and the draft, never lowered |
| `BoardSettingsRecord`, `BOARD_SETTINGS_FORMAT_VERSION` | `billing`, `agent`, `tools`, `assistant`, `reach` | `PipelineBilling`, `PipelineAgent`, `PipelineTool` and `AgentProgramChoice` stay and are its field types |
| `PipelineDraftRecord`, `PIPELINE_DRAFT_FORMAT_VERSION`, `PipelineDraftPurpose`, `DraftChange`, `DraftAuthor`, `DraftEditKind`, `DRAFT_EDIT_KINDS`, `RowReference`, `PhaseWithASwitch` | `PipelineSetup.draft`, `edits`, `draftRevision` | the edit payloads (`DraftEdit`) are 1.D's; `DraftEditKind` lists the kinds of stage 1 |

`src/domain/tracker-model/constants/PipelineDefaults.ts`: `AgentStepKey`, `DEFAULT_STEP_NAME_OF_STEP`,
`DEFAULT_AGENT_PAIR_OF_STEP` (today's launch defaults of `DEFAULT_AGENT_PAIR_OF_ROLE`, the ticket step's the product
owner's), `DEFAULT_TICKET_ROUTE` (replaces `DEFAULT_TICKET_WRITING_ROUTE`), `DEFAULT_CODE_APPROVER` and the three switched
on approvals (replace `DEFAULT_APPROVALS`), `DEFAULT_RE_REVIEW_THRESHOLD_LINES` (750), `LOWEST_COUNT` (1; replaces
`RE_REVIEW_THRESHOLD_STEP_LINES` as the lowest stored threshold), `NO_IDENTIFIERS_ISSUED`.

`src/domain/tracker-model/utils/PipelineDefinitionUtil.ts`:

- `defaultDefinitionOf()`, a fresh record each call: the base of a draft where no version exists. Replaces
  `PipelineUtil.minimalPipelineOf`. Readers never read it in place of an applied version.
- `gateStepOfPhase`, `gatesOfPhase`, `phaseHashOf`, `gateRunStampOf`: replace `PipelineUtil.gatesOfPhase`,
  `phaseHashOf`, `gateRunStampOf`. The phase hash equals today's for the same gates, so no recorded green moves.
  `gateCatalogueOf`, `writablePathsOf`, `resolvedInstructionsOf`, `ticketReviewOf` and `contentHashOf` have no
  counterpart yet; 1.E adds what its readers need when it takes the file.
- `definitionsAreEqual`: whether a draft still differs from its base (1.D).
- `nextIdentifierOf(identifiersIssued, 'gates' | 'prepareSteps' | 'hooks')` and `numberOfIdentifier`: how a move issues
  an id (1.D).

`src/domain/tracker-model/utils/PipelineRunOrderUtil.ts`: `runOrderOf(route)`, `rowsBefore(route, row)`,
`stepIsDormant(definition, stepKey)`, `hookPointIsDormant(definition, hookPoint)`. The one rule of "earlier" and of
dormancy, for 3.A, 4.A and Gaia's mappers (1.F).

`src/domain/tracker-model/utils/PipelineFromDefinitionUtil.ts`: `appliedPipelineOf(appliedVersion | null, boardSettings |
null)` and `pipelineOf(definition, boardSettings | null)`, today's `Pipeline` for a reader that has not moved. No version
applied is `null`, as an absent `pipeline.json` was.

`src/adapters/pipeline/PipelineFile.ts`, beside today's `read` and `documentReadingOf`:

- `definitionReadingOf(value, path)`: a stored definition, `readable` or `malformed` with its first problem, each
  problem's field named under `path` (`definition` in a version file and in the draft).
- `identifiersIssuedReadingOf(value, path, definition)`: the counters, refused where one does not cover an id the
  definition holds (`identifier-not-issued`).
- `boardSettingsReadingOf(document)`: the whole `board-settings.json` document, `older` (no or a lower
  `formatVersion`), `malformed` (a higher one is `newer-format`) or `readable`, with today's checks of billing, the
  agent's program, tools, the Assistant and reach.

`src/testing/BoardFixtures.ts`: `pipelineDefinitionFixture`, `pipelineVersionFixture`, `pipelineDraftFixture`,
`boardSettingsFixture`, `gateDefinitionFixture`, `prepareStepFixture`.

## To 1.C

- `PipelineVersionFileIngestion` reads `formatVersion` (lower `older`, higher `newer-format`, as `PipelineFile.read`
  does with `version`), the envelope's fields, then `PipelineFile.definitionReadingOf(document.definition,
  'definition')` and `identifiersIssuedReadingOf(document.identifiersIssued, 'identifiersIssued', definition)`. The
  draft's ingestion does the same, and refuses a `definitionFormatVersion` other than
  `PIPELINE_DEFINITION_FORMAT_VERSION` as older. `BoardSettingsFileIngestion` hands the parsed document to
  `boardSettingsReadingOf`.
- `BoardRecords.pipeline` is `PipelineFromDefinitionUtil.appliedPipelineOf(applied version, board settings)`.

## To 1.D

- A draft opens from the applied version's definition and counters, or from `defaultDefinitionOf()` and
  `NO_IDENTIFIERS_ISSUED`. An edit issues ids with `nextIdentifierOf`; "differs" is `!definitionsAreEqual(draft,
  base)`, with the base's definition the default where `baseVersionNumber` is null.
- An edit's check of a refused field can run the edited definition through `definitionReadingOf`, which names the
  field; its codes are listed in `lines/1-B-to-1-D.md`.

## To 1.E

- The bridge, `PIPELINE_FORMAT_VERSION`, today's types and `PipelineFile.read` with its problems go when the last
  reader moves. The frozen problems table then loses its rows without a `record`.
- A gate's name may repeat now. The bridge gives a later holder of a name its id beside the name (`Example lint
  (gate-2)`), so today's readers, which find gates by name, stay unambiguous; a reader that moves to `GateId` drops that.

## To 1.F

- Gaia's mappers read the record's own names: `StepKey`, `GateId`, `PrepareStepId`, `HookPointName` and the run order
  and dormancy of `PipelineRunOrderUtil`.
