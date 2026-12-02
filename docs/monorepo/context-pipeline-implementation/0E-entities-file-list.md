# 0.E Take today's entities out: the file list

The list of files that 0.E changes or removes [139], made by search before any file is changed, as handoff section 7
(0.E "Owns") asks. The cut of stage 0 and stage 1 is [`cut-stage-0-1.md`](cut-stage-0-1.md); 0.E's entry there says
what 0.E owns beside this list.

## The search

At the repository root, at `2d0eb83b7`, with bash (zsh does not split an unquoted variable):

```bash
S=(apps/forge apps/gaia packages/forge-contracts)
E='(^|[^Iid])[Ee]ntit(y|ies)'          # entity, entities, EntityKey ...; not identity
git grep -lE "$E" -- "${S[@]}" | wc -l                                              # 686
git grep -lE '[Cc]rossing' -- "${S[@]}" | wc -l                                     # 125
git grep -lE 'stage-statement|stageStatement|StageStatement' -- "${S[@]}" | wc -l   # 16
git grep -l 'pipelineOfEntity' -- "${S[@]}" | wc -l                                 # 19
git grep -lP 'PipelineTrackGates|pipeline\(\)\??\.tracks\b|pipeline\??\.tracks\b|\.tracks\?\.\[|track-key-not-an-epic-key|tracks-beside-entities|trackGates|TrackGates' \
  -- "${S[@]}" | wc -l                                                              # 50 (Pipeline.tracks, the proto-track gate sets)
```

The union of the five is **716** files: 703 from the first four, and 13 that only the search for the proto-track gate
sets finds. Two are left out of the list:

- `apps/gaia/docs/design/pipeline.md`: the screens' specification, an authority of the run, not 0.E's to change. Its
  Entities step (SU3, "Six steps") is outdated by [139]; 8.E builds five steps, and 9.B corrects the document.
- `apps/forge/docs/research/compounding/data-and-improvements.md`: background research, kept as written.

So the list holds **714** files:

| Area | Files |
| --- | --- |
| `apps/forge/src/` | 349 (services 134, domain 100, adapters 92, shared 11, testing 9, lib 3) |
| `apps/forge/cli/` | 86 |
| `apps/forge/resources/`, `apps/forge/skills/` | 10, 2 (installed files: `INSTALL_VERSION` rises) |
| `apps/forge/docs/` | 7 |
| `apps/forge/architecture/` | 3 |
| `apps/gaia/page/` | 210 |
| `apps/gaia/src/` | 31 |
| `apps/gaia/docs/`, `apps/gaia/architecture/` | 6, 1 |
| `packages/forge-contracts/` | 9 |

235 of them are specs (`*.spec.ts`, `*.spec.tsx`, `*.dom.tsx`), 15 are frozen tables or recordings, 26 are
documents. 25 are hot files of handoff section 7, marked below with their owner in stage 1.

Marks: **(n)** the file or its folder is named for entities, crossing stages or proto-tracks, so it is likely removed
whole; **(hot, X in stage 1)** a hot file that 0.E changes in stage 0 and package X owns in stage 1.

## How 0.E uses the list

- 0.E runs the commands again at its own base (the commit after 0.C is merged) and adds here any file the search
  finds there and not here, before it changes that file.
- A search for a word finds more than the feature: `entity` also stands in comments and in other senses. 0.E reads each
  file. A file it leaves unchanged stays in the list, with a line below "Left unchanged" that says why.
- Tracks, a tracker in a folder and a gate that runs in a folder stay [139]. A proto-track keeps its track; only its
  own gate set goes, so a proto-track's gates are the board's.
- Files that the search does not find and 0.E also owns are in the cut (0.E "Owns"): the hot files, the version
  constants of the contract, `InstallVersion.ts`, the recordings and `.claude/rules/forge.md` and `skills.md`.
- Every commit typechecks and lints at the root (the `pre-commit` hook; never `--no-verify`), so a field leaves its
  type in the same commit as every reader of it, in forge, the contract and Gaia at once. 0.E commits whole slices, or
  once at its end ([`cut-stage-0-1.md`](cut-stage-0-1.md), 0.E).
- Done when the five commands find no reader of an entity, a crossing stage or a proto-track's gate set: what they
  still find is listed under "Left unchanged" with its reason.

## Left unchanged

The five searches, run again at 0.E's end, find 90 files: 88 after its first commits, and the two specs its first
review round adds (`LogRecordProblem.spec.ts`, `StoredJobValidationUtil.spec.ts`). None reads an entity, a crossing
stage or a proto-track's gate set; each is one of these.

- **Another sense of the word.** `entity` as the JSON object a command prints: `apps/forge/cli/utils/OutputUtil.ts`
  (`printEntity`, `printEntityThenNextLine`), `ProgramAnswerUtil.ts` and the command files that call them under
  `apps/forge/cli/` (`crash-log/`, `decisions/`, `dispatch/`, `drafts/`, `epics/`, `gates/GatePipelineVerbs.ts`,
  `hephaestus/` (`HephaestusForeground.ts`, `HephaestusStop.ts`, `PauseCommand.ts`, `RestartCommand.ts`,
  `StopCommand.ts`, `TalosRestartCommand.ts`, `UnpauseCommand.ts`), `incidents/`, `intake/`, `jobs/`, `measurement/`,
  `merges/`, `pipeline/` (`AdviseCommand.ts`, `PipelineApply.ts`, `SetupCommandLine.ts`), `tickets/`, `tracking/`,
  `tracks/`, `RecordedIncidentMove.ts`). HTML entities: `apps/gaia/src/lib/markdown-render/MarkdownRenderer.ts` and its
  spec. A crossing of lines or edges: `apps/forge/src/lib/local-endpoint/LocalEndpoint.contract.integration.spec.ts`,
  `apps/gaia/page/board/views/waves/WavesModel.ts`, `WavesView.tsx`. A planted comment naming a ticket id:
  `apps/forge/architecture/CommentRuns.spec.ts`, `apps/gaia/architecture/CommentRuns.spec.ts`.
- **The refusal of an older format.** What an earlier release stored is refused or kept as an unknown key, and these
  name the retired keys to hold that: `apps/forge/src/adapters/pipeline/PipelineFile.ts` (`RETIRED_KEYS`) and its spec,
  `apps/forge/cli/OlderPipelineRefusal.spec.ts`, `PipelineSetupFile.spec.ts`, `GateProfilesFile.spec.ts`,
  `UnreadablePipelineGate.spec.ts`, `LocalFilesBoardStore.spec.ts`, `DraftDocumentUtil.spec.ts`,
  `ProgressFileMappingUtil.spec.ts`, `ProgressFileMappingUtil.jobs.spec.ts`, `StoredJobValidationUtil.spec.ts` (a job
  outcome only a forge with entities wrote), `LogRecordProblem.spec.ts` (a record kind and a decision kind only a forge
  with entities logged), `SetupPayloadSchemas.spec.ts`,
  `PipelineDraftEditUtil.spec.ts`, `BoardPipelineMappingUtil.spec.ts` (no `entities` key reaches the board),
  `apps/forge/src/adapters/log/FrozenLogProblems.json` (a dropped retired field), and Gaia's
  `BoardCommandIngestion.spec.ts` (a retired edit is refused).
- **Frozen at an earlier version.** `apps/forge/cli/FrozenInstalledSurface.json` keeps the surface of every earlier
  install version, which is never deleted; `apps/forge/cli/hephaestus/HephaestusBuildJob.spec.ts` names the commit
  before entities as the base of its frozen table, which holds with no amendment.
- **History and the version raise.** `apps/forge/docs/cli.md` (the older-pipeline refusal),
  `apps/forge/docs/reference/hephaestus-api.md` (the 5.0 and 6.0 history), `apps/gaia/docs/contracts.md` (Gaia 4.6 and
  4.7), `apps/gaia/docs/forge-requirements.md` (the status of forge 6.0),
  `packages/forge-contracts/constants/ForgeCompatibilityRegistry.ts` (`SINGLE_PIPELINE_FORGE`).
- **Background research.** `apps/forge/docs/README.md` links the monorepo entities research, which stays as written, as
  `apps/forge/docs/research/compounding/data-and-improvements.md` does; `apps/gaia/docs/design/pipeline.md` is not 0.E's
  (`lines/0-E-unowned.md`).

## The files, by folder

### `apps/forge/architecture/`

- `apps/forge/architecture/` (3): `AgentBoundary.spec.ts`, `CommentRuns.spec.ts`, `ErrorThrows.spec.ts`

### `apps/forge/cli/`

- `apps/forge/cli/` (6): `FrozenInstalledSurface.json` (hot, 1.D in stage 1), `HatchUnderJob.spec.ts`, `HelpText.ts` (hot, 1.D in stage 1), `PipelineAgentWording.spec.ts`, `PipelineAgentWording.ts`, `RecordedIncidentMove.ts`
- `apps/forge/cli/adoption/` (1): `FrozenClaudeInstall.json` (hot, 1.D in stage 1)
- `apps/forge/cli/arguments/constants/` (1): `OptionNamesWithValues.ts`
- `apps/forge/cli/constants/` (1): `JobVerbs.ts`
- `apps/forge/cli/crash-log/` (1): `CrashLogCommand.ts`
- `apps/forge/cli/decisions/` (3): `DecideCommand.ts`, `DecisionsCommand.ts`, `QuestionCommand.ts`
- `apps/forge/cli/dispatch/concurrency/` (1): `ConcurrencyCommand.ts`
- `apps/forge/cli/drafts/` (3): `DraftChangeSubcommands.ts`, `DraftCommand.ts`, `DraftContentSubcommands.ts`
- `apps/forge/cli/epics/` (2): `EpicChangeSubcommands.ts`, `EpicCommand.ts`
- `apps/forge/cli/gates/` (3): `GatePipelineVerbs.entitiesInAFolder.spec.ts` (n), `GatePipelineVerbs.spec.ts`, `GatePipelineVerbs.ts`
- `apps/forge/cli/hephaestus/` (16): `HephaestusBuildJob.spec.ts`, `HephaestusForeground.ts`, `HephaestusPipelineSetup.spec.ts`, `HephaestusStop.ts`, `HephaestusWording.airlock.spec.ts`, `HephaestusWording.build.spec.ts`, `HephaestusWording.decision.spec.ts`, `HephaestusWording.launchFacts.spec.ts`, `HephaestusWording.pipelineAgent.spec.ts`, `HephaestusWording.stage.spec.ts`, `HephaestusWording.ts`, `PauseCommand.ts`, `RestartCommand.ts`, `StopCommand.ts`, `TalosRestartCommand.ts`, `UnpauseCommand.ts`
- `apps/forge/cli/hephaestus/routes/` (2): `BoardStateReader.applyRefusal.spec.ts`, `CommandRoute.boardContract.spec.ts`
- `apps/forge/cli/hooks/` (2): `StageEditsHook.spec.ts`, `StageEditsHook.ts`
- `apps/forge/cli/incidents/` (2): `IncidentCommand.ts`, `IncidentsCommand.ts`
- `apps/forge/cli/intake/` (1): `IntakeCommand.ts`
- `apps/forge/cli/jobs/` (2): `JobCommand.ts`, `JobsCommand.ts`
- `apps/forge/cli/measurement/review-stats/` (1): `ReviewStatsCommand.ts`
- `apps/forge/cli/measurement/usage/` (1): `UsageCommand.ts`
- `apps/forge/cli/merges/` (1): `MergesCommand.ts`
- `apps/forge/cli/needs/` (2): `NeedCommand.spec.ts`, `NeedCommand.ts`
- `apps/forge/cli/pipeline/` (3): `AdviseCommand.ts`, `PipelineApply.ts`, `SetupCommandLine.ts`
- `apps/forge/cli/pipeline/constants/` (1): `PipelineUsage.ts`
- `apps/forge/cli/tickets/` (16): `TicketCommand.entity.spec.ts` (n), `TicketCommand.spec.ts`, `TicketDepends.ts`, `TicketEdit.ts`, `TicketEntity.ts` (n), `TicketEpic.ts`, `TicketFilingSubcommands.ts`, `TicketHold.ts`, `TicketIntroducedBy.ts`, `TicketList.ts`, `TicketMoveSubcommands.ts`, `TicketPark.ts`, `TicketReadingSubcommands.ts`, `TicketSettingSubcommands.ts`, `TicketTrack.ts`, `TicketTransition.ts`
- `apps/forge/cli/tickets/constants/` (1): `TicketUsage.ts`
- `apps/forge/cli/tracking/await/` (1): `AwaitCommand.ts`
- `apps/forge/cli/tracking/clear/` (1): `ClearCommand.ts`
- `apps/forge/cli/tracking/log/` (1): `LogCommand.ts`
- `apps/forge/cli/tracking/namespace/` (1): `NamespaceCommand.ts`
- `apps/forge/cli/tracking/range/` (1): `RangeCommand.ts`
- `apps/forge/cli/tracking/status/` (1): `StatusCommand.ts`
- `apps/forge/cli/tracking/task/` (3): `TaskAdd.ts`, `TaskCommand.ts`, `TaskCorrection.ts`
- `apps/forge/cli/tracks/` (2): `TrackChangeSubcommands.ts`, `TrackReadingSubcommands.ts`
- `apps/forge/cli/utils/` (2): `OutputUtil.ts`, `ProgramAnswerUtil.ts`

### `apps/forge/docs/`

- `apps/forge/docs/` (4): `README.md`, `backlog.md`, `cli.md` (hot, 1.D in stage 1), `glossary.md`
- `apps/forge/docs/operations/` (1): `running-a-board.md`
- `apps/forge/docs/reference/` (2): `hephaestus-api.md`, `refusals.md`

### `apps/forge/resources/`

- `apps/forge/resources/prompts/` (8): `AdaptStageRules.md`, `BuildPrompt.md`, `BuiltInBriefProductOwner.md`, `EntityAssignmentRequest.md` (n), `PackageBuildPrompt.md`, `PipelineAgentEntities.md` (n), `ProductOwnerEntityMap.md` (n), `ProductOwnerPrompt.md`
- `apps/forge/resources/templates/` (2): `PipelineAgentBrief.md`, `Reference.md`

### `apps/forge/skills/`

- `apps/forge/skills/agent-pipeline/` (1): `SKILL.md`
- `apps/forge/skills/agent-po/` (1): `SKILL.md`

### `apps/forge/src/`

- `apps/forge/src/adapters/@types/` (2): `JobFileFieldProblem.ts`, `UnreadableFileProblem.ts`
- `apps/forge/src/adapters/airlock-facts/` (1): `AirlockFactsIngestion.ts`
- `apps/forge/src/adapters/board-commands/utils/` (3): `BoardCommandMappingUtil.ts`, `BoardCommandReadingUtil.spec.ts`, `BoardCommandReadingUtil.ts`
- `apps/forge/src/adapters/board-document/` (1): `BoardVocabulary.parity.spec.ts`
- `apps/forge/src/adapters/board-document/utils/` (9): `BoardAgentMappingUtil.spec.ts`, `BoardAgentMappingUtil.ts`, `BoardEntityRefusalMappingUtil.spec.ts` (n), `BoardEntityRefusalMappingUtil.ts` (n), `BoardJobMappingUtil.spec.ts`, `BoardJobMappingUtil.ts`, `BoardPageMappingUtil.ts`, `BoardPipelineMappingUtil.spec.ts`, `BoardPipelineMappingUtil.ts`
- `apps/forge/src/adapters/drafts/@types/` (1): `DraftFileProblem.ts`
- `apps/forge/src/adapters/drafts/` (2): `DraftFileProblemWording.ts`, `FrozenDraftProblems.json`
- `apps/forge/src/adapters/drafts/utils/` (2): `DraftDocumentUtil.spec.ts`, `DraftDocumentUtil.ts`
- `apps/forge/src/adapters/gate-manifest/` (3): `FrozenGateRunManifestProblems.json`, `GateRunManifestIngestion.spec.ts`, `GateRunManifestIngestion.ts`
- `apps/forge/src/adapters/gate-outcome/@types/` (2): `MergedTreeGate.ts`, `MergedTreeGateOutcomeProblem.ts`
- `apps/forge/src/adapters/gate-outcome/` (3): `FrozenMergedTreeGateOutcomeProblems.json`, `MergedTreeGateOutcomeIngestion.spec.ts`, `MergedTreeGateOutcomeProblemWording.ts`
- `apps/forge/src/adapters/gate-outcome/utils/` (1): `MergedTreeGateValidationUtil.ts`
- `apps/forge/src/adapters/job-start/` (3): `FrozenJobStartProblems.json`, `JobStartIngestion.spec.ts`, `JobStartIngestion.ts`
- `apps/forge/src/adapters/log/` (3): `FrozenLogProblems.json`, `LogFileIngestion.spec.ts`, `LogRecordProblem.ts`
- `apps/forge/src/adapters/log/utils/` (2): `LogRecordMappingUtil.spec.ts`, `LogRecordMappingUtil.ts`
- `apps/forge/src/adapters/pipeline-setup/` (2): `SetupPayloadSchemas.spec.ts`, `SetupPayloadSchemas.ts` (hot, 1.D in stage 1)
- `apps/forge/src/adapters/pipeline/` (14): `EntityRefusalWording.ts` (n), `FrozenGateProfilesProblems.json`, `FrozenPipelineProblems.json` (hot, 1.B in stage 1), `FrozenPipelineSetupProblems.json`, `GateProfilesFile.spec.ts`, `GateProfilesFile.ts`, `PipelineFile.entities.spec.ts` (n), `PipelineFile.spec.ts`, `PipelineFile.ts` (hot, 1.B in stage 1), `PipelineProblemWording.ts` (hot, 1.B in stage 1), `PipelineProblems.frozen.spec.ts`, `PipelineSetupFile.spec.ts`, `PipelineSetupFile.ts`, `PipelineSetupProblemWording.ts`
- `apps/forge/src/adapters/progress/@types/` (1): `StoredProgressFile.ts`
- `apps/forge/src/adapters/progress/` (2): `FrozenProgressFileProblems.json`, `ProgressFileProblemWording.ts`
- `apps/forge/src/adapters/progress/utils/` (6): `ProgressFileMappingUtil.jobs.spec.ts`, `ProgressFileMappingUtil.needs.spec.ts`, `ProgressFileMappingUtil.spec.ts`, `ProgressFileMappingUtil.ts`, `ProgressFileValidationUtil.ts`, `StoredJobValidationUtil.ts`
- `apps/forge/src/adapters/red-handoff/` (1): `RedHandoffIngestion.ts`
- `apps/forge/src/adapters/reports/` (2): `ReportSchemas.spec.ts`, `ReportSchemas.ts`
- `apps/forge/src/adapters/stage-statement/@types/` (1): `StageStatementProblem.ts`
- `apps/forge/src/adapters/stage-statement/` (5): `StageStatementIngestion.spec.ts`, `StageStatementIngestion.ts`, `StageStatementProblemWording.ts`, `StageStatementProblems.frozen.spec.ts`, `StageStatementWriter.ts`
- `apps/forge/src/adapters/step-verdict/` (3): `FrozenStepVerdictProblems.json`, `StepVerdictIngestion.spec.ts`, `StepVerdictIngestion.ts`
- `apps/forge/src/adapters/tickets/` (2): `FrozenTicketProblems.json`, `TicketFileProblemWording.ts`
- `apps/forge/src/adapters/tickets/utils/` (5): `TicketAcceptanceUtil.spec.ts`, `TicketDocumentUtil.spec.ts`, `TicketDocumentUtil.ts`, `TicketHandoffUtil.spec.ts`, `TicketHandoffUtil.ts`
- `apps/forge/src/adapters/utils/` (10): `JobFileShapeUtil.ts`, `LogUtil.spec.ts`, `LogUtil.ts`, `OperationRefusalWordingUtil.apiChannel.spec.ts`, `OperationRefusalWordingUtil.apiEveryDetail.spec.ts`, `OperationRefusalWordingUtil.boardRefusal.spec.ts`, `OperationRefusalWordingUtil.entityRows.spec.ts` (n), `OperationRefusalWordingUtil.ts`, `RefusalDocumentUtil.ts`, `UnreadableFileProblemWordingUtil.ts`
- `apps/forge/src/domain/tracker-model/@types/` (18): `BoardChanges.ts`, `Decision.ts`, `Draft.ts`, `GatePhase.ts`, `GateProfile.ts`, `Job.ts`, `LogRecord.ts` (hot, 1.D in stage 1), `Need.ts`, `Pipeline.ts` (hot, 1.B in stage 1), `PipelineFacts.ts`, `PipelineProblem.ts`, `PipelineSetup.ts` (hot, 1.D in stage 1), `PipelineSetupProblem.ts`, `PlaybookStep.ts`, `Task.ts`, `Ticket.ts`, `Track.ts`, `TrackerProgress.ts`
- `apps/forge/src/domain/tracker-model/` (53): `AirlockClaims.ts`, `Board.airlocks.spec.ts`, `Board.entityPipelineGates.spec.ts` (n), `Board.jobs.spec.ts`, `Board.logRecords.spec.ts`, `Board.needs.spec.ts`, `Board.pipelinePhases.spec.ts`, `Board.stages.spec.ts`, `Board.stepRan.spec.ts`, `Board.ticketSettings.spec.ts`, `Board.trackKinds.spec.ts`, `Board.trackMerge.spec.ts`, `Board.trackPipelineLevels.spec.ts`, `Board.tracks.spec.ts`, `Board.ts` (hot, 1.D in stage 1), `BoardRefusal.ts`, `DispatchQueries.ts`, `GateProfiles.spec.ts`, `GateProfiles.ts`, `IntakeCloses.ts`, `JobControls.ts`, `Jobs.ts`, `MergeQueueMarks.ts`, `Needs.ts`, `PipelineSetupApplies.entities.spec.ts` (n), `PipelineSetupApplies.spec.ts`, `PipelineSetupApplies.tracks.spec.ts`, `PipelineSetupApplies.ts`, `PipelineSetupChecks.tracks.spec.ts`, `PipelineSetupChecks.ts`, `PipelineSetupConstitutions.ts`, `PipelineSetupDraftEdits.ts` (hot, 1.D in stage 1), `PipelineSetupRecord.ts`, `PipelineSetups.spec.ts`, `PipelineSetups.ts`, `Playbook.entityCaps.spec.ts` (n), `Playbook.needs.spec.ts`, `Playbook.reviewPhase.spec.ts`, `Playbook.spec.ts`, `Playbook.stages.spec.ts`, `Playbook.trackMerge.spec.ts`, `Playbook.ts` (hot, 1.E in stage 1), `PlaybookMoves.ts`, `ReviewBars.ts`, `TicketDocuments.spec.ts`, `TicketForecasts.spec.ts`, `TicketForecasts.ts`, `TicketMoves.ts`, `TicketSettings.ts`, `TicketStageRows.spec.ts`, `TicketStageRows.ts`, `TrackerChanges.ts`, `Tracks.ts`
- `apps/forge/src/domain/tracker-model/constants/` (7): `DecisionAndIncidentVocabulary.ts`, `EntityDecisionAnswers.ts` (n), `LogRecordSchema.ts` (hot, 1.D in stage 1), `PipelineSetupVocabulary.ts`, `TicketFields.ts`, `TicketStages.ts`, `TrackFields.ts`
- `apps/forge/src/domain/tracker-model/testing/` (1): `LifecycleFixtures.ts`
- `apps/forge/src/domain/tracker-model/utils/` (21): `EntityOwnershipUtil.spec.ts` (n), `EntityOwnershipUtil.ts` (n), `EntityValidationUtil.spec.ts` (n), `EntityValidationUtil.ts` (n), `FailedPassUtil.spec.ts`, `FailedPassUtil.ts`, `NeedUtil.spec.ts`, `NeedUtil.ts`, `PipelineChangeUtil.spec.ts`, `PipelineChangeUtil.ts`, `PipelineDraftEditUtil.spec.ts`, `PipelineDraftEditUtil.ts` (hot, 1.D in stage 1), `PipelineSetupUtil.ts`, `PipelineUtil.spec.ts`, `PipelineUtil.tracks.spec.ts`, `PipelineUtil.ts`, `TicketDocumentReadingUtil.ts`, `TicketStageUtil.spec.ts`, `TicketStageUtil.ts`, `TicketWritingUtil.spec.ts`, `TicketWritingUtil.ts`
- `apps/forge/src/lib/claude-code/` (1): `ClaudeCodeAdapter.stageFolders.spec.ts`
- `apps/forge/src/lib/git/` (1): `EntityForgeFixture.integration.spec.ts` (n)
- `apps/forge/src/lib/local-endpoint/` (1): `LocalEndpoint.contract.integration.spec.ts`
- `apps/forge/src/services/control/` (18): `AgentTools.spec.ts`, `AgentTools.ts`, `Bouncer.spec.ts`, `Bouncer.ts`, `ControlService.spec.ts`, `EntityAssignmentRequest.ts` (n), `GateProfileControls.spec.ts`, `GateProfileControls.ts`, `JobControls.spec.ts`, `JobControls.ts`, `PipelineAgentControls.spec.ts`, `PipelineAgentControls.ts`, `PipelineSetupControls.entities.spec.ts` (n), `PipelineSetupControls.spec.ts`, `PipelineSetupControls.ts`, `SettingControls.spec.ts`, `TicketControls.spec.ts`, `TicketControls.ts`
- `apps/forge/src/services/hephaestus/@types/` (6): `AirlockAgentScope.ts`, `AirlockParts.ts`, `Airlocks.ts`, `DrivePassRequest.ts`, `JobGateRun.ts`, `JobLaunchFacts.ts`
- `apps/forge/src/services/hephaestus/` (81): `AgentChildLaunch.ts`, `AgentConfigHits.ts`, `AirlockAgentHistory.ts`, `AirlockAgents.ts`, `AirlockLandings.ts`, `AirlockMergeIn.ts`, `AirlockReadings.ts`, `Airlocks.crossing.spec.ts` (n), `Airlocks.entities.spec.ts` (n), `Airlocks.entityConstitutions.spec.ts` (n), `Airlocks.protoTrack.spec.ts` (n), `BoardDocumentAssembly.ts`, `BuildJobCustoms.ts`, `BuildJobPass.crossing.spec.ts` (n), `BuildJobPass.crossingLands.spec.ts` (n), `BuildJobPass.deniedRoots.spec.ts`, `BuildJobPass.entityForge.spec.ts` (n), `BuildJobPass.gating.spec.ts`, `BuildJobPass.projectScope.spec.ts`, `BuildJobPass.stageReviewBar.spec.ts`, `BuildJobPass.targetCatchUp.spec.ts`, `BuildJobPass.ts`, `BuildReport.ts`, `ConstitutionCommitAirlock.ts`, `ConstitutionCommits.spec.ts`, `ConstitutionCommits.ts`, `CrossingStageSettlement.ts` (n), `CrossingStages.spec.ts` (n), `CrossingStages.ts` (n), `DependentFixTickets.ts`, `DrivePass.ts`, `EntityDecisionAnswers.spec.ts` (n), `EntityDecisionAnswers.ts` (n), `GateProfiling.spec.ts`, `GateProfiling.ts`, `GateSettlement.ts`, `HatchInbox.needs.spec.ts`, `HatchInbox.spec.ts`, `HatchInbox.ts`, `InstructionFiles.spec.ts`, `InstructionFiles.ts`, `IntakeSessions.spec.ts`, `IntakeSessions.ts`, `JobGateRuns.ts`, `JobLaunch.ts`, `JobLines.ts`, `JobPipelines.ts`, `JobPreparation.ts`, `JobResumption.adapt.spec.ts`, `JobResumption.airlockOwner.spec.ts`, `JobResumption.entities.spec.ts` (n), `JobResumption.ts`, `JobSandbox.ts`, `JobTicketDocuments.ts`, `LaunchFacts.ts`, `LaunchProfile.ts`, `LaunchSettings.spec.ts`, `LaunchSettings.ts`, `MergedTreeGateRun.spec.ts`, `MergedTreeGateRun.ts`, `MergedTreeGateRuns.spec.ts`, `MergedTreeGateRuns.ts`, `MergedTreeGating.ts`, `MonitorSnapshotAssembly.spec.ts`, `MonitorSnapshotAssembly.ts`, `NeedTickets.spec.ts`, `NeedTickets.ts`, `PipelineAgentSessions.spec.ts`, `PipelineAgentSessions.ts`, `PipelineChecking.spec.ts`, `PipelineChecking.ts`, `SessionPlace.spec.ts`, `SessionPlace.ts`, `StaleGreenRegates.spec.ts`, `StaleGreenRegates.ts`, `TargetCatchUps.ts`, `TicketDocumentsAssembly.ts`, `UnreadablePipelineGate.spec.ts`, `WorkerProfiles.entities.spec.ts` (n), `WorkerProfiles.spec.ts`, `WorkerProfiles.ts`
- `apps/forge/src/services/hephaestus/testing/` (4): `AirlockAnswerSets.ts`, `AirlocksHarness.ts`, `ConstitutionCommitAnswers.ts`, `CrossingStageRun.ts` (n)
- `apps/forge/src/services/lifecycle/@types/` (2): `CustomsSubject.ts`, `CustomsVerdict.ts`
- `apps/forge/src/services/lifecycle/` (13): `Customs.projectScope.spec.ts`, `CustomsAgentConfigCheck.ts`, `CustomsDataFolderCheck.ts`, `CustomsHistoryChecks.ts`, `CustomsReadings.ts`, `CustomsReportChecks.ts`, `CustomsScopeCheck.ts`, `GateRun.entities.spec.ts` (n), `GateRun.ts`, `MergeRun.owners.spec.ts`, `MergeRun.ts`, `ReviewOutcome.threshold.spec.ts`, `ReviewOutcome.ts`
- `apps/forge/src/services/render/` (5): `BoardFacts.spec.ts`, `BoardFacts.ts`, `PipelineFactsAssembly.spec.ts`, `PipelineFactsAssembly.ts`, `PipelineFlowGraph.ts`
- `apps/forge/src/services/store/` (1): `LocalFilesBoardStore.spec.ts`
- `apps/forge/src/services/tracker/` (4): `TrackerPipeline.entitiesInAFolder.spec.ts` (n), `TrackerPipeline.ts`, `TrackerReader.stageCounts.spec.ts`, `TrackerReader.ts`
- `apps/forge/src/shared/@types/` (7): `AgentFacts.ts`, `ControlCommand.ts` (hot, 1.D in stage 1), `ControlContext.ts`, `PagePayload.ts`, `ProgressFileProblem.ts`, `RoleCommandRefusalReason.ts`, `TicketFileProblem.ts`
- `apps/forge/src/shared/` (1): `OperationRefusal.ts`
- `apps/forge/src/shared/monitor/@types/` (1): `MonitorSnapshot.ts`
- `apps/forge/src/shared/utils/` (2): `EntityFoldersUtil.spec.ts` (n), `EntityFoldersUtil.ts` (n)
- `apps/forge/src/testing/` (9): `BoardCommandSamples.ts`, `BoardFixtures.ts`, `BoundarySpecs.ts`, `DrivePassHarness.ts`, `EntityForgeFixture.ts` (n), `EntityForgeScenarios.spec.ts` (n), `EntityForgeScenarios.ts` (n), `EveryBoardLogRecord.ts`, `FakeReportingSessions.ts`

### `apps/gaia/architecture/`

- `apps/gaia/architecture/` (1): `CommentRuns.spec.ts`

### `apps/gaia/docs/`

- `apps/gaia/docs/` (3): `architecture.md`, `contracts.md`, `forge-requirements.md`
- `apps/gaia/docs/design/` (3): `board.md`, `screens.md`, `tickets.md`

### `apps/gaia/page/`

- `apps/gaia/page/@types/board/` (6): `BoardAgentDocuments.ts`, `BoardCommandDocument.ts`, `BoardJobDocuments.ts`, `BoardPipelineDocuments.ts`, `BoardTicketDocuments.ts`, `BoardVocabulary.ts`
- `apps/gaia/page/` (1): `Screens.visual.spec.ts`
- `apps/gaia/page/board/shared/tickets/` (1): `ProtoTrackOfferUtil.ts` (n)
- `apps/gaia/page/board/shell/` (5): `BoardApp.dom.tsx`, `BoardTabFilters.tsx`, `HeaderModel.spec.ts`, `KanbanTabView.tsx`, `SetupStepBar.tsx`
- `apps/gaia/page/board/testing/` (9): `AgentFixture.ts`, `BoardStateFixture.ts`, `DetailBoardFixture.ts`, `EntitiesStepFixture.ts` (n), `KanbanBoardFixture.ts`, `PipelineFixture.ts` (hot, 1.I in stage 1), `ProgressBoardFixture.ts`, `TicketsBoardFixture.ts`, `WavesBoardFixture.ts`
- `apps/gaia/page/board/utils/` (2): `EntityGroupUtil.spec.ts` (n), `EntityGroupUtil.ts` (n)
- `apps/gaia/page/board/views/detail-panel/` (2): `WhereItLandsModel.spec.ts`, `WhereItLandsModel.ts`
- `apps/gaia/page/board/views/epics/` (4): `TrackGatesSummary.tsx` (n), `TrackPage.tsx`, `TrackPageModel.spec.ts`, `TrackPageModel.ts`
- `apps/gaia/page/board/views/intake/` (3): `IntakeAside.tsx`, `IntakeChatPane.tsx`, `ProposedTrackAsideModel.ts`
- `apps/gaia/page/board/views/kanban/@types/` (1): `KanbanBoard.ts`
- `apps/gaia/page/board/views/kanban/` (11): `KanbanEntityFilterModel.spec.ts` (n), `KanbanEntityFilterModel.ts` (n), `KanbanEntityRail.dom.tsx` (n), `KanbanEntityRail.tsx` (n), `KanbanFilterChoices.ts`, `KanbanFilterSections.dom.tsx`, `KanbanFilterSections.tsx`, `KanbanModel.entities.spec.ts` (n), `KanbanModel.ts`, `KanbanTabSurroundings.ts`, `KanbanView.tsx`
- `apps/gaia/page/board/views/pipeline/` (7): `FlowWorkspace.dom.tsx`, `FlowWorkspace.tsx`, `PipelineView.dom.tsx`, `PipelineView.tsx`, `PipelineViewModel.levels.spec.ts`, `PipelineViewModel.spec.ts`, `PipelineViewModel.ts`
- `apps/gaia/page/board/views/pipeline/agent-panel/` (7): `AgentSessionModel.ts`, `AgentStrip.tsx`, `PipelineAgentPanel.dom.tsx`, `PipelineAgentPanel.tsx`, `PipelineAgentPanelModel.levels.spec.ts`, `PipelineAgentPanelModel.spec.ts`, `PipelineAgentPanelModel.ts`
- `apps/gaia/page/board/views/pipeline/agent/` (2): `ToolListModel.spec.ts`, `ToolListModel.ts`
- `apps/gaia/page/board/views/pipeline/apply/` (22): `ApplyChangesDialog.tsx`, `ApplyChangesDialogModel.ts`, `ApplyDialog.dom.tsx`, `ApplyDialog.tsx`, `ApplyDialogModel.spec.ts`, `ApplyDialogModel.ts`, `ApplyPendingState.tsx`, `ApplyPendingStateModel.spec.ts`, `ApplyPendingStateModel.ts`, `ChangeListModel.spec.ts`, `ChangeListModel.ts`, `ConstitutionCommitList.tsx`, `ConstitutionCommitListModel.spec.ts`, `ConstitutionCommitListModel.ts`, `EntityAssignmentProgress.dom.tsx` (n), `EntityAssignmentProgress.tsx` (n), `EntityAssignmentProgressModel.spec.ts` (n), `EntityAssignmentProgressModel.ts` (n), `InFlightNote.tsx`, `LevelSummaryList.tsx`, `LevelSummaryListModel.spec.ts`, `LevelSummaryListModel.ts`
- `apps/gaia/page/board/views/pipeline/dialogs/` (14): `AgentStepDialog.dom.tsx`, `AgentStepDialog.tsx`, `AgentStepDialogModel.ts`, `GateDialog.dom.tsx`, `GateDialog.tsx`, `GateDialogModel.spec.ts`, `InstructionsEditorModel.spec.ts`, `InstructionsEditorModel.ts`, `MergeStepDialog.tsx`, `MergeStepDialogModel.ts`, `PipelineAgentQuestionSender.ts`, `PipelineDialogs.tsx`, `RereviewSettings.tsx`, `RereviewSettingsModel.ts`
- `apps/gaia/page/board/views/pipeline/editing/` (9): `CopyBetweenEntitiesDialog.dom.tsx` (n), `CopyBetweenEntitiesDialog.tsx` (n), `CopyBetweenEntitiesDialogModel.spec.ts` (n), `CopyBetweenEntitiesDialogModel.ts` (n), `EditingAside.dom.tsx`, `EditingAside.tsx`, `MonorepoEditing.dom.tsx`, `PipelineEditingModel.spec.ts`, `PipelineEditingModel.ts`
- `apps/gaia/page/board/views/pipeline/entities/` (28): `ChangeGroup.dom.tsx` (n), `ChangeGroup.tsx` (n), `ChangeGroupModel.spec.ts` (n), `ChangeGroupModel.ts` (n), `ConstitutionStateTag.tsx` (n), `ConstitutionStateTagModel.spec.ts` (n), `ConstitutionStateTagModel.ts` (n), `CrossingDialog.tsx` (n), `CrossingDialogModel.spec.ts` (n), `CrossingDialogModel.ts` (n), `EntityLevelBreadcrumb.dom.tsx` (n), `EntityLevelBreadcrumb.tsx` (n), `EntityLevelFactsModel.spec.ts` (n), `EntityLevelFactsModel.ts` (n), `EntityOverviewTable.tsx` (n), `EntityOverviewTableModel.spec.ts` (n), `EntityOverviewTableModel.ts` (n), `ForgeLevelPage.tsx` (n), `ForgeLevelPageModel.spec.ts` (n), `ForgeLevelPageModel.ts` (n), `MonorepoLevelContext.ts` (n), `PhaseKicker.tsx` (n), `PipelineLevelModel.spec.ts` (n), `PipelineLevelModel.ts` (n), `PipelineLevelRail.dom.tsx` (n), `PipelineLevelRail.tsx` (n), `PipelineLevelRailModel.spec.ts` (n), `PipelineLevelRailModel.ts` (n)
- `apps/gaia/page/board/views/pipeline/flow/` (7): `OpenPhase.dom.tsx`, `OpenPhase.tsx`, `PipelineFlowEditSender.ts`, `PipelineFlowModel.spec.ts`, `PipelineFlowModel.ts`, `PipelinePhaseModel.ts`, `TicketWritingChoice.tsx`
- `apps/gaia/page/board/views/pipeline/gates/` (6): `CopyToEntityMenu.tsx` (n), `GateCacheMarkModel.spec.ts`, `GatesAreaModel.spec.ts`, `GatesAreaModel.ts`, `GatesTable.dom.tsx`, `GatesTable.tsx`
- `apps/gaia/page/board/views/pipeline/live/` (13): `CrossingNow.tsx` (n), `EntityWorkModel.spec.ts` (n), `EntityWorkModel.ts` (n), `FlowActivityPanel.dom.tsx`, `FlowActivityPanel.tsx`, `FlowActivityPanelModel.spec.ts`, `FlowActivityPanelModel.ts`, `ForgeLevelLive.tsx`, `ForgeLevelLiveModel.spec.ts`, `ForgeLevelLiveModel.ts`, `LiveFooter.dom.tsx`, `LivePipelineModel.spec.ts`, `LivePipelineModel.ts`
- `apps/gaia/page/board/views/pipeline/setup/` (39): `CompactSelect.tsx`, `ConstitutionEditor.tsx`, `ConstitutionEditorModel.spec.ts`, `ConstitutionEditorModel.ts`, `ConstitutionStep.dom.tsx`, `ConstitutionStep.tsx`, `ConstitutionStepModel.spec.ts`, `ConstitutionStepModel.ts`, `DesignStep.dom.tsx`, `DesignStep.tsx`, `DesignStepModel.ts`, `EntitiesStep.dom.tsx` (n), `EntitiesStep.tsx` (n), `EntitiesStepModel.spec.ts` (n), `EntitiesStepModel.ts` (n), `EntityRefusals.tsx` (n), `EntityRefusalsModel.spec.ts` (n), `EntityRefusalsModel.ts` (n), `EntityRow.tsx` (n), `EntitySessionList.tsx` (n), `EntitySessionListModel.spec.ts` (n), `EntitySessionListModel.ts` (n), `FoldEntityDialog.tsx` (n), `FoldEntityDialogModel.spec.ts` (n), `FoldEntityDialogModel.ts` (n), `LayoutFinding.tsx`, `RemovableChip.tsx`, `ResearchStep.dom.tsx`, `ResearchStep.tsx`, `ResearchStepModel.spec.ts`, `ResearchStepModel.ts`, `ResumeSummaryModel.spec.ts`, `ResumeSummaryModel.ts`, `RootEntityChoice.tsx` (n), `SetupIntro.tsx`, `SetupWelcomeModel.spec.ts`, `SetupWelcomeModel.ts`, `SourceChoices.tsx`, `WhitelistEditor.tsx`
- `apps/gaia/page/board/views/pipeline/tracks/` (5): `TrackGateMarkModel.spec.ts` (n), `TrackGateMarkModel.ts` (n), `TrackLevelPage.dom.tsx`, `TrackLevelPage.tsx`, `TrackPhaseTables.tsx`
- `apps/gaia/page/board/views/waves/` (2): `WavesModel.ts`, `WavesView.tsx`
- `apps/gaia/page/styles/board/` (2): `kanban.css`, `pipeline.css` (hot, 1.H in stage 1)
- `apps/gaia/page/testing/` (1): `TrackArtboards.tsx`
- `apps/gaia/page/testing/fixtures/` (1): `storefront-tracks-board.ts`

### `apps/gaia/src/`

- `apps/gaia/src/adapters/forge-api/` (1): `BoardStateIngestion.spec.ts`
- `apps/gaia/src/adapters/forge-api/constants/` (1): `BoardDocumentShapes.ts` (hot, 1.G in stage 1)
- `apps/gaia/src/adapters/forge-api/utils/` (9): `BoardAgentMapUtil.ts`, `BoardCommandMapUtil.spec.ts`, `BoardCommandMapUtil.ts`, `BoardMapUtil.spec.ts`, `BoardMapUtil.ts`, `PipelineMapUtil.spec.ts`, `PipelineMapUtil.ts`, `VocabularyMapUtil.spec.ts`, `VocabularyMapUtil.ts`
- `apps/gaia/src/adapters/page-api/` (7): `BoardAgentDocumentMapUtil.ts`, `BoardCommandIngestion.spec.ts`, `BoardCommandIngestion.ts`, `BoardDocumentMapUtil.spec.ts`, `BoardDocumentMapUtil.ts` (hot, 1.G in stage 1), `PipelineDocumentMapUtil.spec.ts`, `PipelineDocumentMapUtil.ts`
- `apps/gaia/src/adapters/page-api/testing/` (1): `ExampleBoardCommandDocuments.ts`
- `apps/gaia/src/lib/forge-client/` (2): `ForgeClient.spec.ts`, `HephaestusFetch.board.recording.spec.ts`
- `apps/gaia/src/lib/markdown-render/` (2): `MarkdownRenderer.spec.ts`, `MarkdownRenderer.ts`
- `apps/gaia/src/shared/@types/board/` (6): `BoardAgent.ts`, `BoardCommand.ts`, `BoardJob.ts`, `BoardPipeline.ts`, `BoardTicket.ts`, `BoardVocabulary.ts`
- `apps/gaia/src/testing/recordings/darwin/` (2): `hephaestus-fetch-board.json`, `hephaestus-fetch-ticket-documents.json`

### `packages/forge-contracts/`

- `packages/forge-contracts/@types/` (7): `BoardAgentDocuments.ts`, `BoardCommand.ts` (hot, 1.F in stage 1), `BoardJobDocuments.ts`, `BoardPageDocuments.ts`, `BoardPipelineDocuments.ts` (hot, 1.F in stage 1), `ForgeBoardDocument.ts`, `MonitorSnapshotDocument.ts` (hot, 1.F in stage 1)
- `packages/forge-contracts/` (1): `README.md` (hot, 1.F in stage 1)
- `packages/forge-contracts/constants/` (1): `BoardVocabulary.ts`

## Changed beside the list

0.E also changed 126 files that neither the search nor the cut's "Owns" names. Each reads a removed type, field,
kind or prompt, or pins a version the raise moved, so it changed in the commit that removed what it read; none is named
for entities. Marks: **(hot, X in stage 1)** as above; `BuildJobDrive.ts` is 0.C's, and its change, one argument
fewer to `reviewerReportOf`, is handed to 0.C in `lines/0-E-to-0-C.md`. The search finds none of them, since none
names an entity, a crossing stage or a proto-track's gate set by the searched words.

- `apps/forge/cli/` (4): `CommandControlContext.ts`, `CommandTable.spec.ts` (hot, 1.D in stage 1), `ControlContract.spec.ts`, `OlderPipelineRefusal.spec.ts`
- `apps/forge/cli/hooks/` (1): `HookCommand.ts`
- `apps/forge/cli/pipeline/` (2): `PipelineProfile.ts`, `PipelineUpdate.ts`
- `apps/forge/cli/testing/` (1): `BuildJobDrive.ts` (0.C's; hot, 1.E in stage 1)
- `apps/forge/cli/tracking/status/` (1): `StatusCommand.spec.ts`
- `apps/forge/docs/development/` (1): `contributing.md`
- `apps/forge/resources/prompts/` (8): `AdaptMessage.md`, `AirlockOpenMergeMessage.md`, `BringMainInTicketBody.md`, `MergeToMainTicketBody.md`, `PipelineAgentAdvise.md`, `PipelineAgentPrompt.md`, `PipelineAgentTrackLevel.md`, `ReviewPrompt.md`
- `apps/forge/src/adapters/@types/` (1): `HephaestusLogRecord.ts`
- `apps/forge/src/adapters/airlock-facts/@types/` (1): `AirlockFactsProblem.ts`
- `apps/forge/src/adapters/airlock-facts/` (4): `AirlockFactsIngestion.spec.ts`, `AirlockFactsProblemWording.ts`, `AirlockFactsWriter.ts`, `FrozenAirlockFactsProblems.json`
- `apps/forge/src/adapters/hatch/utils/` (1): `HatchFormatUtil.ts`
- `apps/forge/src/adapters/log/` (2): `LogFileProblemWording.ts`, `LogRecordProblem.spec.ts`
- `apps/forge/src/adapters/progress/utils/` (1): `StoredJobValidationUtil.spec.ts`
- `apps/forge/src/adapters/red-handoff/` (2): `FrozenRedHandoffProblems.json`, `RedHandoffIngestion.spec.ts`
- `apps/forge/src/adapters/stage-statement/` (1): `FrozenStageStatementProblems.json`
- `apps/forge/src/adapters/tickets/utils/` (1): `TicketAcceptanceUtil.ts`
- `apps/forge/src/adapters/utils/` (2): `FrozenHephaestusLogDetails.json`, `HephaestusLogWordingUtil.ts`
- `apps/forge/src/domain/tracker-model/` (2): `Playbook.interleavings.spec.ts`, `TicketDocuments.ts`
- `apps/forge/src/domain/tracker-model/constants/` (1): `JobStates.ts`
- `apps/forge/src/domain/tracker-model/testing/` (1): `LifecycleWorld.ts`
- `apps/forge/src/lib/agent-launch/` (1): `WorkerProfile.ts`
- `apps/forge/src/lib/claude-code/` (1): `ClaudeCodeAdapter.ts`
- `apps/forge/src/services/control/` (3): `SettingControls.ts`, `TicketDocumentControls.spec.ts`, `TicketDocumentMoveJudges.ts`
- `apps/forge/src/services/hephaestus/@types/` (1): `HoldContext.ts`
- `apps/forge/src/services/hephaestus/` (15): `AirlockFactsFile.spec.ts`, `Airlocks.airlockAgents.spec.ts`, `Airlocks.mainLine.spec.ts`, `Airlocks.minimalPipeline.spec.ts`, `Airlocks.tracks.spec.ts`, `Airlocks.ts` (hot, 1.E in stage 1), `BuildJobHold.ts`, `BuildJobPass.mergingMain.spec.ts`, `BuildJobPass.protoTrack.spec.ts`, `CrashMatrix.spec.ts`, `GateProfiling.integration.spec.ts`, `HephaestusServer.spec.ts`, `LaunchFacts.airlockFacts.spec.ts`, `PassObservation.ts`, `WorktreeJobs.ts`
- `apps/forge/src/services/hephaestus/testing/` (1): `BoardStateFixture.ts` (hot, 1.F in stage 1)
- `apps/forge/src/services/lifecycle/` (2): `ReviewOutcome.settled.spec.ts`, `ReviewOutcome.spec.ts`
- `apps/forge/src/services/tracker/` (1): `TrackerPipeline.spec.ts`
- `apps/forge/src/shared/@types/` (1): `LogFileProblem.ts`
- `apps/forge/src/testing/` (2): `FakeReportingSessions.spec.ts`, `GreenQueue.ts`
- `apps/gaia/page/board/api/` (5): `BoardCommandClient.spec.ts`, `BoardEventStreamClient.spec.ts`, `BoardReadClient.spec.ts`, `ProfileStreamClient.spec.ts`, `TranscriptStreamClient.spec.ts`
- `apps/gaia/page/board/conversation/` (1): `Composer.dom.tsx`
- `apps/gaia/page/board/shared/commands/` (2): `CommandButton.dom.tsx`, `ControlCommandSender.dom.tsx`
- `apps/gaia/page/board/shared/routing/` (1): `BoardRouteLinks.ts`
- `apps/gaia/page/board/shell/` (3): `BoardStateUpdate.spec.ts`, `BoardTabViews.tsx`, `HeaderModel.ts`
- `apps/gaia/page/board/views/agents/` (1): `AgentsView.dom.tsx`
- `apps/gaia/page/board/views/assistant/` (2): `AssistantModel.spec.ts`, `AssistantView.dom.tsx`
- `apps/gaia/page/board/views/detail-panel/` (2): `DetailPanel.dom.tsx`, `TicketDetail.dom.tsx`
- `apps/gaia/page/board/views/documents/` (1): `TicketDocumentsView.dom.tsx`
- `apps/gaia/page/board/views/epics/` (5): `TrackCard.tsx`, `TrackCardModel.spec.ts`, `TrackCardModel.ts`, `TrackKindSwitch.tsx`, `TrackPage.dom.tsx`
- `apps/gaia/page/board/views/intake/` (3): `IntakeView.dom.tsx`, `PictureAttachments.dom.tsx`, `ProposedTrackAsideModel.spec.ts`
- `apps/gaia/page/board/views/pipeline/` (1): `PipelinePage.tsx` (hot, 1.I in stage 1)
- `apps/gaia/page/board/views/pipeline/agent-panel/` (1): `AgentMeter.tsx`
- `apps/gaia/page/board/views/pipeline/agent/` (2): `AgentChoiceModel.spec.ts`, `AgentLaunchAndTools.dom.tsx`
- `apps/gaia/page/board/views/pipeline/apply/` (2): `ApplyChangesDialogModel.spec.ts`, `ChangeList.dom.tsx`
- `apps/gaia/page/board/views/pipeline/dialogs/` (3): `GateDialogModel.ts`, `MergeStepDialog.dom.tsx`, `ReviewStepDialog.dom.tsx`
- `apps/gaia/page/board/views/pipeline/entities/` (1): `OtherLevelQuestionsStrip.tsx`
- `apps/gaia/page/board/views/pipeline/flow/` (1): `StepCard.tsx`
- `apps/gaia/page/board/views/pipeline/gates/` (1): `GateCacheMarkModel.ts`
- `apps/gaia/page/board/views/pipeline/setup/` (4): `AgentStep.tsx`, `BillingStep.tsx`, `BillingStepModel.spec.ts`, `DesignStepModel.spec.ts`
- `apps/gaia/page/board/views/pipeline/tracks/` (4): `MergeToMainGatesStrip.tsx`, `TrackLevelSwitch.tsx`, `TrackLevelSwitchModel.spec.ts`, `TrackLevelSwitchModel.ts`
- `apps/gaia/page/board/views/questions/` (1): `QuestionsView.dom.tsx`
- `apps/gaia/page/board/views/questions/panel/` (1): `QuestionPanel.dom.tsx`
- `apps/gaia/page/styles/board/` (1): `epics.css`
- `apps/gaia/src/adapters/forge-api/` (2): `BoardStateIngestion.ts`, `CommandAnswerIngestion.spec.ts`
- `apps/gaia/src/features/page-server/` (1): `PageServer.spec.ts`
- `apps/gaia/src/features/page-server/routes/` (3): `BoardCommandRoute.spec.ts`, `BoardStateRoute.spec.ts`, `BoardStreamRoutes.spec.ts`
- `apps/gaia/src/shared/constants/` (3): `GaiaCompatibilityRegistry.spec.ts`, `GaiaSystemVersions.ts`, `PageContractVersions.ts`
- the root (1): `bun.lock`
- `packages/forge-contracts/` (1): `package.json`
