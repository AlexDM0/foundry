# Pipeline

The screens of a board's pipeline: the Pipeline tab in view and edit mode with its Artifacts, Board artifacts and Gates panels and its
help panel, an earlier version and a rollback, the dialogs that edit a step, a hook, a gate, a prepare step and the storage, the markdown
editor as it opens an agent's instructions, the constitution and a ticket's artifact, a ticket at an approval, a ticket's artifacts and
the states of a ticket that went wrong, and the setup of a board's first pipeline. Every part is built; "Where it is built" names
the code, the specs and the forge and Gaia versions of each. The look is taken from the board "Context pipeline", page "Colour"
(1440 px wide, light; 37 screens also in the tuned dark theme), the behaviour from the design of phases and hooks,
`docs/monorepo/context-pipeline.md`, whose decisions this document cites as "decision N".

Every sentence in quotes is the screen's own copy. The example board is Example Storefront and the example ticket FRG-142 "Retry failed
webhook deliveries"; the file names, commands and times in the examples are example content, not taken from a real repository.

## Where the screens sit

| Screen | Where | Marks |
| --- | --- | --- |
| The pipeline in view mode | The board's Pipeline tab, `#forge/<trackerId>/pipeline` (`screens.md` B1): the applied version, read only; an earlier version, read only | PV |
| The pipeline in edit mode | The same tab after "Edit pipeline": a draft copy of the applied version | PE |
| The Artifacts, Board artifacts and Gates panels | A column at the right of the pipeline, opened by "Artifacts", "Board artifacts" or "Gates" beside the page title, in view mode, in edit mode and in setup's pipeline step; one at a time | PV, PE, SU5 |
| The help panel | The same column, opened by "Help" in Gaia's top bar (the brand bar) or the key "?" (decision 111) | PV8 |
| The dialogs | Over the pipeline in edit mode and in setup's pipeline step, opened by a row's pencil, "Add a hook", a panel's "Edit", "Edit gate", "Define a new gate", "Add a prepare step" or "Change" | PD |
| The markdown editor | One editor for every markdown document (decision 88): the constitution in setup and from Board artifacts, an agent's instructions from a step's dialog or from Board artifacts, a ticket's artifact from the ticket | SU4, ED |
| A ticket at an approval, a ticket's artifacts, a ticket that went wrong | The ticket's page under Tickets, breadcrumb "Tickets / FRG-142" | TK |
| Setting up a board | The forge in place while it has no pipeline (`screens.md` B1, "In setup"): the setup's steps take the place of the forge's tabs | SU |

The forge bar, the rail and the brand bar are the existing ones (`screens.md`, the shell and B1) and are not specified here.

## Where it is built

Each part is drawn by Gaia from what forge serves from the version named; Gaia's version is the one that first relays it. Paths are
from `apps/gaia/page/board/views/pipeline/` but where they start at `page/`. The painted screens of the Pipeline tab, the setup and a board
document's editor are held by `page/PipelineScreens.visual.spec.ts` in both themes, from `page/testing/PipelineArtboards.tsx` and, for the
setup, `page/testing/SetupArtboards.ts`, over the fixtures of `page/board/testing/PipelineFixture.ts`; a ticket's screens by
`page/Screens.visual.spec.ts`, from `page/testing/ArtboardScreens.tsx`.

| Part | Built in | Held by | Forge, Gaia |
| --- | --- | --- | --- |
| View mode, an earlier version and the rollback (PV1 to PV6) | `view/` (`PipelineViewMode.tsx`, `ViewModeModel.ts`, `ViewModePhases.tsx`, `EarlierVersionStrip.tsx`), `PipelinePhases.tsx`, `MoreForThisPipelineMenu.tsx`, `PipelineRecordReading.ts`, `PipelineView.tsx`, `PipelineViewModel.ts` | `view/ViewModeModel.spec.ts`, `PipelineViewMode.dom.tsx`, `EarlierVersionStrip.dom.tsx`, `MoreForThisPipelineMenu.dom.tsx`, `PipelineViewModel.spec.ts`, `PipelineView.dom.tsx` | 6.0, 4.8 |
| The help panel (PV8) and "Help" in the brand bar | `view/PipelineHelpPanel.tsx`, `page/components/BrandBar.tsx`, `page/shell/GaiaApp.tsx`, `page/shared/HelpPanelChannel.ts` | `view/PipelineHelpPanel.dom.tsx`, `page/components/BrandBar.spec.tsx`, `page/shared/HelpPanelChannel.spec.ts` | no served part |
| Edit mode, the draft, "Update pipeline" and "Discard changes" (PE1 to PE7) | `edit/` (`PipelineEditMode.tsx`, `EditModeModel.ts`, `DraftEditing.tsx`, `ApprovalEditing.tsx`), `parts/` (`PipelineRow.tsx`, `RowDetails.tsx`, `PhaseArea.tsx`, `PipelineDialogFrame.tsx`, `WhenItSaysNo.tsx`) | `edit/EditModeModel.spec.ts`, `PipelineEditMode.dom.tsx`, the `.dom.tsx` specs of `parts/` | 6.0, 4.8 |
| Delivers, the Artifacts panel and the storage (PE8, PD6, PD15, PD16) | `parts/DeliversField.tsx`, `ArtifactListControl.tsx`, `panels/` (`ArtifactsPanel.tsx`, `ArtifactsPanelModel.ts`, `PipelineSidePanels.tsx`), `storage/` | `panels/ArtifactsPanelModel.spec.ts`, `ArtifactsPanel.dom.tsx`, `parts/DeliversField.dom.tsx`, `ArtifactListControl.dom.tsx`, `storage/StorageDialogModel.spec.ts` | 6.1, 4.9 |
| Hooks, their dialog and moving them (PE5, PE10, PE11, PD1 to PD3, PD25 to PD29) | `hooks/` (`HookEditing.tsx`, `HookMoveModel.ts`, `HookPointModel.ts`), `dialogs/HookDialog.tsx`, `HookDialogModel.ts`, `parts/NetworkControl.tsx` | `hooks/HookMoveModel.spec.ts`, `HookPointModel.spec.ts`, `HookEditing.dom.tsx`, `HookInstructions.dom.tsx`, `dialogs/HookDialog.dom.tsx`, `parts/NetworkControl.dom.tsx` | 6.2, 4.10 |
| Approvals and a hook done by you (PD10, PD11, PD21, PD22, PD25) | `dialogs/ApprovalDialog.tsx`, `ApprovalDialogModel.ts`, `parts/SignOffLists.tsx`, `SignOffListsModel.ts` | `dialogs/ApprovalDialog.dom.tsx`, `parts/SignOffListsModel.spec.ts` | 6.4, 4.12 |
| Agent steps and gate steps (PD4 to PD9, PD17 to PD20, PD23, PD24, PD30, PD33) | `dialogs/steps/` (`StepDialog.tsx`, `StepDialogModel.ts`, `StepEditing.tsx`), `dialogs/gates/` (`GateStepDialog.tsx`, `GateStepDialogModel.ts`) | `dialogs/steps/StepDialogModel.spec.ts`, `StepDialog.dom.tsx`, `StepInstructions.dom.tsx`, `dialogs/gates/GateStepDialogModel.spec.ts`, `GateStepDialog.dom.tsx` | 7.3, 4.16 |
| The Gates panel, a gate's and a prepare step's dialog (PE9, PE13, PD12 to PD14, PD31, PD32) | `gates/` (`GatesPanel.tsx`, `GatesPanelModel.ts`, `GateFiguresModel.ts`), `dialogs/gates/GateDefinitionDialog.tsx`, `GateDefinitionDialogModel.ts`, `GateEditing.tsx` | `gates/GatesPanelModel.spec.ts`, `GatesPanel.dom.tsx`, `GateFiguresModel.spec.ts`, `dialogs/gates/GateDefinitionDialogModel.spec.ts`, `GateDefinitionDialog.dom.tsx`, `GateEditing.dom.tsx` | 7.4, 4.17 |
| The Board artifacts panel, the board's copies and an earlier version of a board document (PE14, PE15, PV7, ED1, ED2, ED4 to ED6, ED8) | `panels/board-artifacts/`, `page/board/views/documents/BoardDocumentView.tsx`, `BoardDocumentModel.ts`, `DocumentAgentPanel.tsx` | `panels/board-artifacts/BoardArtifactsPanelModel.spec.ts`, `BoardArtifactsPanel.dom.tsx`, `page/board/views/documents/BoardDocumentModel.spec.ts`, `BoardDocumentView.dom.tsx`, `DocumentAgentPanel.dom.tsx` | 7.5, 4.18 |
| The markdown editor and a ticket's artifact in it (ED3, ED7) | `page/board/markdown-editor/`, `page/board/views/documents/` (`TicketDocumentsView.tsx`, `ArtifactEditorModel.ts`, `DocumentPreview.tsx`, `DocumentCodeEditor.tsx`, `DocumentSplitView.tsx`, `ChangedLineSignsModel.ts`, `DocumentChat.tsx`) | `page/board/markdown-editor/MarkdownEditorModel.spec.ts`, `page/board/views/documents/ArtifactEditorModel.spec.ts`, `ChangedLineSignsModel.spec.ts`, `TicketDocumentsView.dom.tsx`, `DocumentPreview.dom.tsx`, `DocumentCodeEditor.dom.tsx`, `DocumentSplitView.dom.tsx`, `DocumentChat.dom.tsx` | 7.0, 4.13 |
| A ticket's artifacts (TK2, TK5, TK6) | `page/board/views/ticket-artifacts/` (`TicketArtifactsView.tsx`, `TicketArtifactsModel.ts`, `TicketArtifactsReads.ts`, `ArtifactFrame.tsx`) | `page/board/views/ticket-artifacts/TicketArtifactsModel.spec.ts`, `TicketArtifactsView.dom.tsx` | 6.1, 4.9; by the ticket's own version 7.6, 4.19 |
| A ticket whose hook could not run or said no (TK8) | `page/board/views/ticket-artifacts/HookWaitAlertModel.ts`, `page/board/views/detail-panel/TicketHooks.tsx`, `TicketHooksModel.ts` | `HookWaitAlertModel.spec.ts`, `TicketArtifactsView.hookWait.dom.tsx`, `TicketHooksModel.spec.ts` | 6.3, 4.11 |
| A ticket at an approval (TK1, TK3, TK4, TK7) | `page/board/views/ticket-artifacts/TicketApproval.tsx`, `TicketApprovalModel.ts`, `page/board/views/detail-panel/TicketAnswers.tsx` | `TicketApprovalModel.spec.ts`, `TicketApproval.dom.tsx`, `TicketAnswersModel.spec.ts` | 7.1, 4.14 |
| A ticket at the approval of the code (TK9 to TK11, TK13) | `page/board/views/ticket-artifacts/CodeApproval.tsx`, `CodeApprovalModel.ts`, `CodeDiffModel.ts`, `page/board/views/detail-panel/TicketMoves.tsx`, `TicketMovesByHandModel.ts` | `CodeApprovalModel.spec.ts`, `CodeApproval.dom.tsx`, `CodeDiffModel.spec.ts` | 7.2, 4.15; a bring-up's gates and the code change 7.6, 4.19 |
| Setting up a board (SU1, SU2, SU4 to SU7) | `setup/` (`SetupFrame.tsx`, `SetupFrameModel.ts`, `SetupWelcome.tsx`, `BillingStep.tsx`, `ResearchStep.tsx`, `ConstitutionStep.tsx`, `PipelineStep.tsx`, `ApplyStep.tsx` with their models), `agent/`, `agent-panel/SetupAgentPanel.tsx`, `SetupAgentPanelModel.ts`, `page/board/shell/SetupStepBar.tsx` | the specs of `setup/`, `agent/AgentChoiceModel.spec.ts`, `AgentNotLaunched.dom.tsx`, `agent-panel/SetupAgentPanelModel.spec.ts`, `SetupAgentPanel.dom.tsx`, `page/views/forge/ForgeLayout.setup.spec.tsx` | 7.7, 4.20 |

TK12, the second review of the code, is drawn for later and not built (decision 128).

## The artboards

| Mark | Screen and state | Artboard title | File |
| --- | --- | --- | --- |
| PV1 | View mode | "CPG · Header 1, left bar, under the guidelines" | `colour-PG-LeftBar.dc.html` |
| PV1d | View mode, dark | "CPGE · Header 1, tuned dark" | `colour-PGE-LeftBar.dc.html` |
| PV2 | View mode, the "More for this pipeline" menu open | "CPA · View mode, earlier versions" | `colour-PA-EarlierVersions.dc.html` |
| PV3 | View mode, the Artifacts panel | "CPA · View mode, the artifacts" | `colour-PA-ViewArtifacts.dc.html` |
| PV4 | View mode, the Gates panel | "CPA · View mode, the gates" | `colour-PA-ViewGates.dc.html` |
| PV5 | An earlier version opened, read only | "CPC · An earlier version, read only" | `colour-PC-VersionOpened.dc.html` |
| PV6 | An earlier version, "Roll back to this version" asking in place, with a draft | "CPC · Rolling back, asked in place" | `colour-PC-RollbackConfirm.dc.html` |
| PV7 | View mode, the Board artifacts panel | "CPC · Board artifacts, view mode" | `colour-PC-ViewBoardArtifacts.dc.html` |
| PV8 | View mode, the help panel | "CPC · The page's help panel" | `colour-PC-Help.dc.html` |
| PE1 | Edit mode | "CPG · Edit mode, under the guidelines" | `colour-PG-LeftBarEdit.dc.html` |
| PE1d | Edit mode, dark | "CPGE · Edit mode, tuned dark" | `colour-PGE-LeftBarEdit.dc.html` |
| PE2 | Edit mode, a new board's pipeline, nothing changed yet | "CPA · Edit mode, a new board's pipeline" | `colour-PA-PipelineEmpty.dc.html` |
| PE3 | Edit mode, Ticket as a single ticket, a dormant hook point open | "CPG · Edit mode, Ticket as a single ticket" | `colour-PG-SingleTicket.dc.html` |
| PE4 | Edit mode, Review off, Airlock only, Build gates off | "CPG · Edit mode, review off, Airlock only" | `colour-PG-ReviewOff.dc.html` |
| PE5 | Edit mode, a hook move refused | "CPG · Edit mode, a hook move refused" | `colour-PG-LeftBarMoveRefused.dc.html` |
| PE5d | Edit mode, a hook move refused, dark | "CPGE · A hook move refused, tuned dark" | `colour-PGE-LeftBarMoveRefused.dc.html` |
| PE6 | Edit mode, "Update pipeline" refused | "CPA · Edit mode, Update pipeline refused" | `colour-PA-UpdateRefused.dc.html` |
| PE7 | Edit mode, discarding the changes | "CPA · Edit mode, discarding the changes" | `colour-PA-DiscardConfirm.dc.html` |
| PE8 | Edit mode, the Artifacts panel, `plan.md` open | "CPG · Edit mode, the artifacts" | `colour-PG-Artifacts.dc.html` |
| PE9 | Edit mode, the Gates panel | "CPA · Edit mode, the gates" | `colour-PA-Gates.dc.html` |
| PE10 | Edit mode, moving a hook by pointer | "CPB · Edit mode, moving a hook" | `colour-PB-HookMoving.dc.html` |
| PE11 | Edit mode, moving a hook by keyboard | "CPB · Edit mode, moving a hook by keyboard" | `colour-PB-HookMovingKeyboard.dc.html` |
| PE12 | Edit mode, the Details of Merge main into the tree, Builder fixes the merge and Architecture check open | "CPB · Edit mode, Details of Merge main into the tree" | `colour-PB-PipelineDetailsMerge.dc.html` |
| PE13 | Edit mode, the Gates panel before any run | "CPB · Edit mode, the gates before any run" | `colour-PB-GatesNoRuns.dc.html` |
| PE14 | Edit mode, the Board artifacts panel, `constitution.md` open | "CPB · Board artifacts, one selected" | `colour-PB-ArtifactsBoardArtifact.dc.html` |
| PE15 | Edit mode, the Board artifacts panel, no row open | "CPC · Board artifacts, edit mode" | `colour-PC-BoardArtifacts.dc.html` |
| PD1 | "Edit hook", an agent hook (Architecture check) | "CPG · Edit mode, editing a hook" | `colour-PG-LeftBarEditDialog.dc.html` |
| PD1d | The same, dark | "CPGE · Editing a hook, tuned dark" | `colour-PGE-LeftBarEditDialog.dc.html` |
| PD2 | "Add a hook", empty, after the build | "CPA · Edit mode, adding a hook after the build" | `colour-PA-HookNew.dc.html` |
| PD3 | "Edit hook", a script hook (Staging smoke), the file-name help open | "CPA · Edit mode, editing a script hook" | `colour-PA-HookScript.dc.html` |
| PD4 | "Edit step", Plan | "CPG · Spec, then plan, editing the plan step" | `colour-PG-PlanStep.dc.html` |
| PD5 | "Edit step", Plan, "Add context" open | "CPG · Plan step, adding context" | `colour-PG-PlanStepAddContext.dc.html` |
| PD6 | "Edit step", Plan, a file name refused | "CPA · Plan step, a file name refused" | `colour-PA-DeliversRefused.dc.html` |
| PD7 | "Edit step", Builder, with "Your copy" | "CPG · Edit mode, editing the builder step" | `colour-PG-LeftBarEditStep.dc.html` |
| PD7d | The same, dark | "CPGE · Editing the builder step, tuned dark" | `colour-PGE-LeftBarEditStep.dc.html` |
| PD8 | "Edit step", Build gates | "CPG · Edit mode, editing the build gates" | `colour-PG-GateEdit.dc.html` |
| PD9 | "Edit step", Build gates, "Add a gate" open | "CPA · Build gates, adding a gate" | `colour-PA-GateAddMenu.dc.html` |
| PD10 | "Edit approval", Approve the plan and test criteria | "CPG · Edit mode, editing an approval" | `colour-PG-SignoffEdit.dc.html` |
| PD11 | "Edit approval", "Choose an artifact" open | "CPA · Approval, choosing an artifact to sign off" | `colour-PA-ApprovalChoose.dc.html` |
| PD12 | "Edit gate", e2e, over the Gates panel | "CPA · Editing a gate" | `colour-PA-GateEditDefinition.dc.html` |
| PD13 | "New gate", from Build gates' "Add a gate" | "CPA · Defining a new gate" | `colour-PA-GateNew.dc.html` |
| PD14 | "Edit prepare step", install, over the Gates panel | "CPA · Editing a prepare step" | `colour-PA-PrepareEdit.dc.html` |
| PD15 | "Where tickets' artifacts are stored", Files in use | "CPA · Edit mode, where artifacts are stored" | `colour-PA-Storage.dc.html` |
| PD16 | "Where tickets' artifacts are stored", another choice asks once | "CPA · Edit mode, choosing another place to store artifacts" | `colour-PA-StorageChange.dc.html` |
| PD17 | "Edit step", Spec | "CPB · Spec, then plan, editing the spec step" | `colour-PB-StepSpec.dc.html` |
| PD18 | "Edit step", Ticket, on the route Single ticket | "CPB · Single ticket, editing the ticket step" | `colour-PB-StepTicket.dc.html` |
| PD19 | "Edit step", Reviewer | "CPB · Edit mode, editing the reviewer step" | `colour-PB-StepReviewer.dc.html` |
| PD20 | "Edit step", Re-review | "CPB · Edit mode, editing the re-review step" | `colour-PB-StepReReview.dc.html` |
| PD21 | "Edit approval", Approve the spec | "CPB · Edit mode, editing Approve the spec" | `colour-PB-ApprovalSpec.dc.html` |
| PD22 | "Edit approval", Approve the code | "CPB · Edit mode, editing Approve the code" | `colour-PB-ApprovalCode.dc.html` |
| PD23 | "Edit step", Review gates | "CPB · Edit mode, editing Review gates" | `colour-PB-GatesReview.dc.html` |
| PD24 | "Edit step", Airlock merge | "CPB · Edit mode, editing Airlock merge" | `colour-PB-AirlockMerge.dc.html` |
| PD25 | "Add a hook", done by you, after the build | "CPB · Edit mode, adding a hook done by you" | `colour-PB-HookNewYou.dc.html` |
| PD26 | "Edit hook", an agent hook after the plan (Test criteria) | "CPB · Edit mode, editing the test criteria hook" | `colour-PB-HookTestCriteria.dc.html` |
| PD27 | "Edit hook", an agent hook after the merge (Changelog note) | "CPB · Edit mode, editing the changelog note hook" | `colour-PB-HookChangelog.dc.html` |
| PD28 | "Edit hook", a script hook with a secret (Post to #storefront) | "CPB · Edit mode, editing the post to #storefront hook" | `colour-PB-HookPost.dc.html` |
| PD29 | "Edit hook", Architecture check with "May change the code" on | "CPC · A hook that may change the code" | `colour-PC-HookMayChangeCode.dc.html` |
| PD30 | "Edit step", Plan, a bound over 200 turns | "CPC · A bound over 200 turns" | `colour-PC-BoundWarning.dc.html` |
| PD31 | "Edit gate", e2e, the network on without a domain | "CPC · Network on without a domain" | `colour-PC-NetworkRefused.dc.html` |
| PD32 | "Add a prepare step", empty | "CPC · A new prepare step" | `colour-PC-PrepareNew.dc.html` |
| PD33 | "Edit step", Airlock merge with Review off | "CPC · Airlock merge with Review off" | `colour-PC-AirlockMergeReviewOff.dc.html` |
| ED1 | An agent's instructions, the board's copy (Builder), Preview | "Builder instructions" | `colour-PA-InstructionsEditor.dc.html` |
| ED2 | An agent's instructions, forge's default (Planner), read only | "Planner instructions, forge's default" | `colour-PA-InstructionsDefault.dc.html` |
| ED3 | A ticket's artifact with its changes since the signed-off version | "Test criteria in the editor" | `colour-PA-ArtifactEditor.dc.html` |
| ED4 | The board's copy in the Code view | "CPB · Builder instructions, the Code view" | `colour-PB-EditorCode.dc.html` |
| ED5 | The board's copy in the Split view | "CPB · Builder instructions, the Split view" | `colour-PB-EditorSplit.dc.html` |
| ED6 | "See what changed": forge's default against the one the copy was made from | "CPB · Builder instructions, what changed in forge's default" | `colour-PB-InstructionsChanged.dc.html` |
| ED7 | A ticket's artifact with the changes toggle off | "CPB · Test criteria in the editor, changes off" | `colour-PB-ArtifactEditorChangesOff.dc.html` |
| ED8 | The constitution, opened from Board artifacts in edit mode | "CPC · Constitution, opened from Board artifacts" | `colour-PC-ConstitutionEditor.dc.html` |
| TK1 | A ticket at "Approve the plan and test criteria" | "CPG · A ticket, signing off the plan and test criteria" | `colour-PG-TicketSignoff.dc.html` |
| TK2 | A ticket in Build, its artifacts | "CPA · A ticket in Build, its artifacts" | `colour-PA-TicketArtifacts.dc.html` |
| TK3 | A ticket at an approval, a sign-off not taken because the file changed | "CPB · A ticket, a sign-off not taken because the file changed" | `colour-PB-TicketSignoffChanged.dc.html` |
| TK4 | A ticket at an approval, every file signed off | "CPB · A ticket, every file signed off" | `colour-PB-TicketSignoffAllSigned.dc.html` |
| TK5 | A ticket before anything was delivered, its artifacts | "CPB · A ticket before anything was delivered" | `colour-PB-TicketNothingDelivered.dc.html` |
| TK6 | A ticket whose record is damaged | "CPC · A ticket whose record is damaged" | `colour-PC-TicketRecordDamaged.dc.html` |
| TK7 | A ticket at an approval, a file withdrawn | "CPC · A ticket at an approval, a file withdrawn" | `colour-PC-FileWithdrawn.dc.html` |
| TK8 | A ticket whose hook could not run | "CPC · A ticket whose hook could not run" | `colour-PC-HookCouldNotRun.dc.html` |
| TK9 | A ticket at "Approve the code", before the review starts: the branch is behind `main` | "CPC · Approving the code, first review" | `colour-PC-CodeApproval.dc.html` |
| TK10 | The same, being brought up to date: the review starts afterwards | "CPC · Approving the code, being brought up to date" | `colour-PC-CodeApprovalUpdating.dc.html` |
| TK11 | The first review, up to date, with notes written | "CPC · Approving the code, notes written" | `colour-PC-CodeApprovalNotes.dc.html` |
| TK12 | The second review, by another person, on a board that has it switched on; drawn for later, not built now (decision 128) | "CPC · Approving the code, second review" | `colour-PC-CodeApprovalSecond.dc.html` |
| TK13 | Asked again: an agent changed the code at the merge after the sign-off | "CPC · Approving the code again, after an agent fixed the merge" | `colour-PC-CodeApprovalAfterMerge.dc.html` |
| SU0 | The setup flow, a diagram for the board only, no screen | "CPO · 0 · The onboarding flow" | `colour-PO-0-Flow.dc.html` |
| SU1 | Setup step 1, Billing | "CPO · 1 · Billing" | `colour-PO-1-Billing.dc.html` |
| SU1b | Billing, no agent program found | "CPB · Billing, no agent program found" | `colour-PB-BillingNoAgent.dc.html` |
| SU1c | Billing, the API key is not set | "CPB · Billing, the API key is not set" | `colour-PB-BillingKeyMissing.dc.html` |
| SU1d | Billing, an invalid cap | "CPB · Billing, an invalid cap" | `colour-PB-BillingCapInvalid.dc.html` |
| SU2 | Step 2, Research, finished | "CPO · 2 · Research" | `colour-PO-2-Research.dc.html` |
| SU2b | Step 2, Research, still running | "CPO · 2b · Research running" | `colour-PO-2b-ResearchRunning.dc.html` |
| SU2c | Step 2, Research, a finding marked not right | "CPB · Research, a finding marked not right" | `colour-PB-ResearchNotRight.dc.html` |
| SU3 | One pipeline, or one per app and package: drawn for the round that designs a pipeline per app and package, no step of the setup (decision 139) | "CPO · 3 · Entities" | `colour-PO-3-Entities.dc.html` |
| SU4 | Step 3, Constitution, a question open | "CPO · 4 · Constitution" | `colour-PO-4-Constitution.dc.html` |
| SU4b | Step 3, Constitution, first draft not written yet | "CPO · 4b · Constitution, first draft not written yet" | `colour-PO-4b-ConstitutionDrafting.dc.html` |
| SU4c | Step 3, Constitution, coming back to an unfinished setup | "CPC · Setup, coming back to an unfinished step" | `colour-PC-SetupResume.dc.html` |
| SU5 | Step 4, Pipeline, two questions open | "CPO · 6 · Pipeline" | `colour-PO-6-Pipeline.dc.html` |
| SU5b | Step 4, Pipeline, the Gates panel | "CPO · The proposed pipeline, its gates" | `colour-PO-6b-PipelineGates.dc.html` |
| SU5c | Step 4, Pipeline, the agent failed | "CPO · 6c · Pipeline, the agent failed" | `colour-PO-6c-PipelineAgentFailed.dc.html` |
| SU5d | Step 4, Pipeline, one question answered | "CPB · Pipeline, one question answered" | `colour-PB-PipelineAnswered.dc.html` |
| SU5e | Step 4, Pipeline, both questions answered | "CPB · Pipeline, both questions answered" | `colour-PB-PipelineAllAnswered.dc.html` |
| SU5f | Step 4, Pipeline, the Artifacts panel | "CPB · Pipeline, the artifacts" | `colour-PB-SetupArtifacts.dc.html` |
| SU6 | Step 5, Apply | "CPO · 7 · Apply" | `colour-PO-7-Apply.dc.html` |
| SU6b | Step 5, Apply, the storage dialog | "CPO · 7b · Apply, where artifacts are stored" | `colour-PO-7b-ApplyStorage.dc.html` |
| SU6c | Step 5, Apply refused | "CPO · 7c · Apply refused" | `colour-PO-7c-ApplyRefused.dc.html` |
| SU6d | Step 5, applying | "CPB · Apply, applying" | `colour-PB-Applying.dc.html` |
| SU7 | After setup: the pipeline, version 1, in view mode | "CPO · 8 · Applied" | `colour-PO-8-Applied.dc.html` |
| IX | Other states, an index: links to the artboards no control on another artboard leads to (PE11, PE13, TK5, TK2, SU1b, SU1d); no screen | "CPB · 0 · Other states" | `colour-PB-0-OtherStates.dc.html` |

The numbers in the setup titles are not the step numbers. The dark artboards hold the same words and controls as their light ones; the
other screens are drawn light only, and take Gaia's tokens' dark values.

### Dark versions of a sample

Beside the five dark artboards above, 32 more screens are drawn in the tuned dark theme. Each is the twin of a light artboard, with
the same words and controls; only the colours differ. How each light colour maps to its dark value is in `dark-mapping.md`, beside
this file.

| Dark file | Twin of |
| --- | --- |
| `colour-PAE-ArtifactEditor.dc.html` | ED3 |
| `colour-PAE-DeliversRefused.dc.html` | PD6 |
| `colour-PAE-GateEditDefinition.dc.html` | PD12 |
| `colour-PAE-Gates.dc.html` | PE9 |
| `colour-PAE-HookNew.dc.html` | PD2 |
| `colour-PAE-HookScript.dc.html` | PD3 |
| `colour-PAE-InstructionsEditor.dc.html` | ED1 |
| `colour-PAE-Storage.dc.html` | PD15 |
| `colour-PAE-TicketArtifacts.dc.html` | TK2 |
| `colour-PAE-UpdateRefused.dc.html` | PE6 |
| `colour-PBE-AirlockMerge.dc.html` | PD24 |
| `colour-PBE-BillingKeyMissing.dc.html` | SU1c |
| `colour-PBE-EditorSplit.dc.html` | ED5 |
| `colour-PBE-HookMoving.dc.html` | PE10 |
| `colour-PBE-InstructionsChanged.dc.html` | ED6 |
| `colour-PCE-BoardArtifacts.dc.html` | PE15 |
| `colour-PCE-Help.dc.html` | PV8 |
| `colour-PCE-HookCouldNotRun.dc.html` | TK8 |
| `colour-PCE-HookMayChangeCode.dc.html` | PD29 |
| `colour-PCE-VersionOpened.dc.html` | PV5 |
| `colour-PGE-Artifacts.dc.html` | PE8 |
| `colour-PGE-GateEdit.dc.html` | PD8 |
| `colour-PGE-PlanStep.dc.html` | PD4 |
| `colour-PGE-ReviewOff.dc.html` | PE4 |
| `colour-PGE-SignoffEdit.dc.html` | PD10 |
| `colour-PGE-TicketSignoff.dc.html` | TK1 |
| `colour-POE-1-Billing.dc.html` | SU1 |
| `colour-POE-2-Research.dc.html` | SU2 |
| `colour-POE-4-Constitution.dc.html` | SU4 |
| `colour-POE-6-Pipeline.dc.html` | SU5 |
| `colour-POE-7-Apply.dc.html` | SU6 |
| `colour-POE-8-Applied.dc.html` | SU7 |

## Words

| Word | Meaning |
| --- | --- |
| Phase | One of forge's four phases, in a fixed order: Ticket, Build, Review, Merge (decision 48). Drawn as an area with a 4 px bar in its colour (Ticket graphite, Build the signal orange, Review teal, Merge green) and a light wash of that colour over Build, Review and Merge (decision 60) |
| Step | A part of a phase that is forge's own. Steps keep their order and cannot be moved or removed (decisions 52, 58). An optional step has an on/off switch. A step is of one kind, given by the step (decision 91): done by an agent, a command Hephaestus runs, or an approval |
| Hook | A part a board adds at a hook point. Its work is done by an agent, a script or you, chosen in its dialog (decisions 51, 91). It declares what it reads, whether its no blocks and what it delivers |
| Hook point | One of the seven places a hook can sit, named for what it follows: after the spec (on Single ticket: after the ticket step), after the plan, after the ticket, after the build, after the review, after Approve the code (decision 50's "after your review"), after the merge (decision 50) |
| Dormant | A hook point whose step or phase is off (decision 38). It keeps its hooks; a ticket passes it by |
| Off | An optional step or phase that is switched off (decisions 93, 97). A step stays in its place in muted ink; a phase shows as one line |
| Gate | One command that must pass, defined once and placed in the gate steps "Build gates", "Review gates" and "Airlock merge" (decision 90). The word "check" is not used. A gate step's switch reads "Run <phase> gates" (decision 114) |
| Prepare step | A command that readies a worktree, such as `install`. It runs once per worktree, before the build gates, in the order shown; a board may have several (decision 108). Edited like a gate, without placement |
| Approval | A step or hook where you sign off ("Approve the spec", "Approve the plan and test criteria", "Approve the code"). Its work is done by "You" (decisions 49, 51) |
| Sign off | What you do to one file at an approval, at the version shown (decision 68). "Signed off by you at `4f1c`" |
| Artifact | One file, of any format, that a step or hook delivers (decision 62); known by its file name, unique within a ticket: no two agents of a pipeline deliver the same name (decisions 66, 127). A board artifact belongs to the board and is not part of a ticket's flow (the constitution, the copied instructions); it is listed in the Board artifacts panel and changes only through the pipeline's draft (decision 118). A ticket's artifact belongs to one ticket and is listed in the Artifacts panel |
| Delivers | The list of file names a step or hook delivers, each with what it expects: "Exactly one", "At least one", "Any number", the last two with an optional "at most" (decision 63) |
| Context | The artifacts an agent gets as data (decision 87). "A snapshot of the code" is its own entry |
| May change the code | A hook's agent that works in the ticket's worktree; its commits pass the gates again. Off by default (decision 116) |
| Reads | The same list for a hook done by a script (decision 87) |
| Used by, Signed off at, Also available at | In the Artifacts panel: who gets a file, which approval signs it off, which approval shows it |
| You must sign off, You also see | An approval's two lists (decision 67). On the ticket the second list is headed "Also available" |
| Instructions | The one markdown document that tells an agent what to do (decision 87). Its source is one of three: |
| Forge's default | Instructions forge installs in `.forge/agents/<name>.md` and replaces when it updates; no board artifact (decision 85) |
| Your copy | The board's copy of forge's default, `forge/agents/<name>.md`, a board artifact the agent reads in place of the default (decision 85) |
| This board's | The instructions of a hook the board added, its own document from the start |
| Work done by | Who does a step's or hook's work: "Agent", "Script", "You", or "Hephaestus" for a command forge runs. A step's is fixed and shown as text; a hook's is chosen (decision 91), on runner cards that read "Agent", "Command" and "You" (decision 163) |
| When it says no | What a hook's no does: "Never blocks", "Returns the work", "Halts for you" (decisions 30, 54) |
| Bound | How long an agent or script may run: turns for an agent, minutes for a script (decision 55). No upper limit (decision 106). A gate has none |
| Benchmark | The pipeline agent's one timed run of each gate during setup, with a limit of 120 s |
| Draft | Everything changed in edit mode, or in setup, before it is applied; kept in the board's store (decision 92) |
| Version | Of the pipeline: its number ("Version 3"). Of an artifact or an instructions document: the short content hash (`4f1c`), never `v2` |
| Roll back | Apply an earlier version of the pipeline again, as the next version (decision 110) |
| Stored in | Where the tickets' artifacts are kept, chosen for the whole board from what is installed on this machine (decisions 72, 81, 100). The board's artifacts always stay in the repository under `forge/` |
| Pipeline agent | The agent that proposes the pipeline in setup and helps in the editor of a board document that can change: the constitution and a board's instructions (decision 112) |
| Editing agent | The edit session's agent beside a ticket's artifact (decision 40) |

## Shared parts

Each part below is defined once; the screens refer to it by name.

### A row of the pipeline

A step or hook is one box, 1 px line, on the surface inside its phase's area. From the left:

| Part | What it shows or does |
| --- | --- |
| Drag handle | Hooks only, in edit mode: a 24 px button named "Move <hook>", `aria-roledescription="drag handle"`, in the muted ink. See "Moving a hook" |
| Icon | The kind of work, hidden from the accessibility tree with its text beside it for assistive technology: "Run by Agent", "Run by Hephaestus", "Run by User" or "Run by Script". See the table below |
| Name | Weight 600. Muted ink when the step is off |
| Tag | A hook's "Never blocks", "Returns the work" or "Halts for you"; Re-review's "If a fix is over 750 lines" |
| "Off" and the switch | Optional steps only, in edit mode: a switch (`role="switch"`), on in graphite (the ink), off in the disabled ink (decision 98), "Off" before it while off. No switch on these screens is orange |
| Pencil | Edit mode: "Edit <name>", opens the row's dialog. None on a row without a setting ("Merge main into the tree", "Builder fixes the merge") and none on a step that is off |
| Details | A fold button named "Details of <name>", in view and edit mode; closed on a step that is off. Where a name repeats, the phase is added: "Details of Merge main into the tree, Build" (decision 103) |

The icon of each row (decision 91):

| Rows | Kind | Icon |
| --- | --- | --- |
| Spec, Ticket, Plan, Builder, Builder fixes the merge, Reviewer, Re-review | Done by an agent, forge's own step | The agent's spark |
| Merge main into the tree, Build gates, Review gates, Airlock merge | A command Hephaestus runs | Forge's mark |
| Approve the spec, Approve the ticket, Approve the plan and test criteria, Approve the code | An approval | The person |
| A hook | What its dialog chose: an agent, a script or you | The spark, a terminal or the person |

The phase "Merge" ends in the row "Done on main" with a check and no control.

### Details

A row's Details show every setting of its dialog, read only, in a grid of label over value, in this order: Work done by (an agent with
its model and effort, "Agent · Sonnet · medium"); Instructions; Context, or Reads for a script; Delivers; Network; Bound; then what is
special to it ("May change the code", only when it is on; "How the plan is made", "When it says no", "You must sign off", "You also
see", "Show me", a gate step's "Gates, typical time" and "When a gate fails"). File names are mono chips, in Context as in Delivers;
the code is the entry "A snapshot of the code". A hook's no reads once: "Returns the work, at most 2 times". A script's command shows as
"Command". An empty Delivers reads "Nothing"; a network that is off reads "Does not reach the network"; one that is on reads "Reaches
the network" with its domains as mono chips under it (`staging.example.com`, PV1).

The two rows without a setting have one line each, in edit mode as in view mode (PE12):

| Row | Details |
| --- | --- |
| Merge main into the tree, in Build and in Review | "Merges main into the ticket's tree before the gates. A conflict goes to the builder." |
| Builder fixes the merge | "The builder's own session, resumed. Set on Builder." |

Drawn open: Plan, Approve the plan and test criteria, Build gates, Architecture check and Staging smoke (PV1); Merge main into the tree,
Builder fixes the merge and Architecture check (PE12). The Details of every other row follow this order with the values of its dialog.

### The dialog

A dialog covers the page with the blurred scrim; while it is open nothing behind it can be used, and the page's primary button ("Update
pipeline", "Apply pipeline") is drawn as a plain button, so the dialog's primary is the one primary. The row it edits carries the
`--signal` ring. Its head: the title ("Edit step", "Edit hook", "Add a hook", "Edit approval", "Edit gate", "New gate", "Edit prepare
step", "Add a prepare step", "Where tickets' artifacts are stored") over a subtitle that says where it runs ("Runs after the build,
before review"), and "Close" (×). Its foot: a remove action at the left where the thing can be removed ("Remove hook", "Remove gate",
"Remove prepare step": plain text in graphite, never crimson, decision 61), "Cancel", and the primary ("Save", "Add hook", "Add gate", "Add
prepare step").

- Close, Cancel and Escape close the dialog and change nothing in the draft.
- The primary writes the dialog's values into the draft and closes it. Nothing reaches the repository before "Update pipeline".
- A dialog that leads to another ("Open" on Instructions, the pencil of a placed gate, "Change in Airlock merge", "Define a new gate")
  keeps its unsaved values in the draft; coming back shows it as it was left.
- A refusal is drawn in place (PD6): the message under the field in the failure style (crimson, the diamond mark), the field outlined in
  crimson with `aria-invalid`, and the primary disabled with the reason before "Cancel", linked by `aria-describedby`: "Change the
  refused file name to save". The dialog checks on its primary, and again on each change of a refused field; the primary is enabled
  once no refusal stands. The refusals a dialog makes are listed under Rules.
- A disabled primary always gives its reason the same way: before "Cancel", in muted ink, without a full stop. A "new" dialog opens
  with its primary disabled until its required fields are filled: "Give it a name" ("Add a hook", PD2), "Give it a name and a command"
  ("New gate" PD13, "Add a prepare step" PD32), "Choose at least one file to sign off" (a hook done by you, PD25).
- A "?" beside a label is the filled grey circle (`button.tt`), a toggletip named "About <subject>"; its texts are under Help texts.

### The list control

One control for an agent's "Context", a script's "Reads" and an approval's "You must sign off" and "You also see" (decision 79). Each
entry is a row: the file name as a mono chip, under it "Delivered by <step or hook>" (an approval adds " · at least one" or " · any
number" for those entries), and a remove button "Remove <file name>". The last row opens the menu: "Add context" (Context), "Choose an
artifact" (Reads and both approval lists), each with the small chevron. An empty list shows that last row alone (PD21, PD25).

The menu (PD5, PD11) is titled by its button and has two groups:

| Group | Item | State |
| --- | --- | --- |
| "Delivered before this step" | A file name and who delivers it ("Spec"), or "Added by default" for `constitution.md` | Enabled; picking it adds the entry and closes the menu |
| | An entry already in this list | Disabled, marked "Added" |
| | In an approval: an entry in the other list | Enabled, marked with the other list's name and "Moves it here" (drawn in "You must sign off": "In You also see", PD11); picking it moves the entry from the other list into this one (decision 102). A file is signed off or only seen, never both |
| "Delivered after this step" | A file name and its deliverer; drawn in PD5 and PD11: `test-criteria.md` (PD5 only), `architecture-report.md` (Architecture check) | Disabled (`aria-disabled`, described by the group's heading), name and deliverer in muted ink |

With nothing left to add, the first group holds the one muted line "Nothing earlier left to add". The menu never offers a file from the
repository: "Add context" offers artifacts only (decision 163). Where a name it shows repeats in another phase, the phase is added:
"Lint check, Build" (decision 103). `constitution.md` is in the menu like any other entry and can be removed from a step's Context; a
new agent step's Context holds it, marked "Added by default".

For a hook only, the first group of "Add context" (an agent hook) and of "Choose an artifact" (a script hook's Reads) ends with one
more entry, `meta.json` with the source "Kept by forge": the ticket's meta file, which holds its sign-offs and the commit the code was
on at each step (decision 131). Forge alone delivers it and adds to it as the steps pass; a hook given it reads it as it stands at that
moment. It is never in a hook's list by default, and a step's or an approval's menu does not offer it. No artboard draws a hook's menu
open, so the entry is specified here only.

### Delivers

The field "Delivers" with "?" ("About file names"). Each entry is a row: the file name in a mono text field ("File name"), the Expects
list ("Expects, <file name>": "Exactly one", "At least one", "Any number"), for "At least one" and "Any number" the field "at most" (a
number, at least 1; empty means no limit and shows the placeholder "no limit"), and "Remove <file name>". The last row "Add an artifact"
(no chevron) adds an empty row with the focus in its file name and Expects "Exactly one". An empty Delivers shows the add row alone (PD3,
PD28).

Under the list, where the agent's instructions name a file Delivers lacks, a quiet line: "The instructions also name `risks.md`." with
the link "Add it", which adds that row with "Exactly one" and takes the line away (PD4). The reverse, a file Delivers lists that the
instructions never name, shows under that row the quiet line "The instructions do not name `<file name>`."

### The network control

One control wherever a thing can reach the network (an agent hook, a script hook, a gate, a prepare step): the switch "Reaches the
network" and, while it is on, the chips "Domains it reaches", each with "Remove <domain>", and the inline add "+ Add a domain" (PD3,
PD28). "Add a domain" turns into a text field in the chip row; Enter adds the chip, Escape drops the field. An agent hook's switch is off
by default.

The switch on with no domain is refused in place (decision 107, PD31): under the chip row, `role="alert"` in the failure style, "Name at
least one domain", and the primary disabled with "Name a domain to save" before "Cancel". Adding a domain or switching the network off
lifts the refusal.

### When it says no

A hook's three choices, a radio group with "?" ("About when it says no"): "Never blocks" ("The ticket goes on"), "Returns the work"
("At most" [2] "times", the number a field named "Times it returns the work", at least 1, enabled while this choice is picked), "Halts
for you" ("The ticket waits for you").

After the merge a hook cannot block (decision 23): "Returns the work" and "Halts for you" are disabled, and the group is described by the
line "The ticket is on main; nothing after the merge holds it." (PD27).

A gate step's version is "When a gate fails", a radio group of that name: "Returns the work" ("At most" [3] "times, to the last agent
that worked on the code") and "Halts for you" ("The ticket waits for you"), worded as the hook's. Its count is drawn as text (PD8,
PD23, PD24) and is a number field like the hook's.

### The editor bar

The uses of the editor share one bar (ED1 to ED8, SU4): the file (by its stored path for a board artifact, `forge/constitution.md`,
`forge/agents/builder.md`; by its file name for a ticket's, `test-criteria.md`), a tag for instructions ("Your copy", "Forge's default"),
the version hash, then "Draft saved", "Saved 10:27" or "Read only", then the toggle "Changes since `<hash>`", then the view switch
"Preview" | "Code" | "Split" (a segmented control named "View", the same three in a read-only document). The selected choice of every
segmented control on these screens takes the inset 2 px `--signal` ring.

- A board document (the constitution, a board's copy of instructions, a hook's own instructions) has every earlier
  version (decision 136): the version hash in the bar is a menu button, "Earlier versions of <file>", listing each
  version newest first by its hash and the time it was applied ("`a71f` · applied 21 November, 11:40"). An item opens
  that version in the same editor, read only, with no comments and no agent panel, under the neutral strip of an
  earlier pipeline version: "Version `a71f` of `forge/constitution.md`. Read only." with "Back to the current version".
  Nothing restores an earlier version; a document changes only by an edit in the draft. No artboard draws it.
- Preview renders the markdown (ED1). Code is its source in mono with line numbers, editable where the document is (ED4). Split shows
  Code at the left and Preview at the right; the agent's panel stays where it is (ED5).
- A comment is made on a selection, as on the document page, in a document that can change. A read-only document (forge's default,
  the comparison of defaults, a board document opened from view mode) has no comment chips and no agent panel (decision 112).
- A comment's chip stands after the commented text with its state word beside it, never in a hover: "C2 · answering", "C1 · applied"
  (with the check), "C3 · waiting" (the agent has not started on it). In Code the chip stands at the line's number (ED4). No state is
  orange: "answering" is ink with a solid graphite edge and its text on the wash with a solid underline, "waiting" dashed, "applied"
  muted with the check; the comment's card in the agent's panel takes the same look.
- Changed text carries its sign in the left gutter of its line: "+" green, "−" crimson, and a changed line one graphite "~" line with
  the old text struck and the new beside it ("was:", "now:"). Counts read "+2, ~1".

### The agent's panel

A 380 px column at the right, full height: the setup's "Pipeline agent" (SU1 to SU5), the "Pipeline agent" beside a board document that
can change, a board's copy of instructions, a hook's own instructions or the constitution (ED1, ED4, ED5, ED8; decision 112), the ticket
artifact's "Editing agent" (ED3, ED7).

| Part | What it shows or does |
| --- | --- |
| Head | The agent icon, its name, and its state at the right: "Not started" (graphite dashed ring), "Working" (the working icon, graphite), "1 question for you" or "2 questions for you" (a still `--signal` dot that sends out a ring, the words in the link token, weight 600), "Proposal ready" (no mark), "Stopped" or "Failed" (the crimson diamond, the words crimson, weight 600) |
| "Conversation" | The section head; in an editor with "Ask first" \| "Auto-apply" at its right ("The agent's edits") |
| Messages | The agent's messages; your comments as anchors ("C1 · How you work · line 9 · Preview" and the state word) that scroll the document to their text, with the quoted text and the comment under it |
| An edit | A diff block, "Applied edit" or "Proposed edit", its line and the version, the old line struck on the crimson tint and the new on the green; a proposed edit ends with the link "Discard" and the button "Apply" |
| Activity | One muted line while the agent works on something: "Writing an edit for C2", "Reading `apps/admin` for C2" |
| A question | A card named "Question from the pipeline agent": "About" and its subject (a link to the row, the gate or the rule it concerns), the question, two to four lettered answers with "Recommended" as a grey tag on one, and "Answer", a plain button, disabled until a letter is picked |
| An answered question | After Answer the card becomes a quiet group named "Answered question" (SU5d): the question in muted ink, the chosen answer as your message ("a Yes, at merge only"), then the agent's follow-up ("e2e now runs in Airlock merge only."). The head's count drops |
| Failure | In the failure style: what happened ("It ended before it finished the proposal."), what is kept ("What it proposed so far is kept in the draft.") and "Start again" (SU5c) |
| Flint's strip | In the setup's panel, above the composer: Flint's 60 by 50 slot (board.md, "Flint in a strip's slot") and one muted line of what the agent does. Before it starts "It starts when you continue." (Flint wanders); working "Reading the repository" at Research (Flint researches), "Writing the constitution" or "Designing the pipeline" (Flint types); "Waiting on your answer" while a question is open (Flint asks); "The research is ready", "The constitution draft is ready" or "The proposal is ready" once the step is ready (Flint is happy); "Start again to go on" once it stopped or failed (Flint wanders). Flint waves in again at each step |
| Composer | A textarea with the placeholder "Message, or select text to comment" and "Send"; disabled while the agent has not started or has failed. A chip above the text names what the message is about ("About e2e", with "Remove About e2e", SU2c) |

"Ask first" shows an edit as a proposal to apply or discard; "Auto-apply" applies it at once and shows it as "Applied edit".

## View mode (PV1 to PV8, SU7)

The question: what does a ticket go through on this board? The page shows the applied version, never a ticket's progress (decision 59).

- The head: the title "Your pipeline" in the display role, then "Artifacts", "Board artifacts" and "Gates" at the right (see the
  panels).
- The four phases with their rows in the structure of edit mode, without the edit controls: the phase headers' settings as quiet text
  ("Spec, then plan", "On", "You approve the code"), no switches, no pencils, no drag handles, no "Add a hook". Only the hook points that
  hold hooks are drawn. A phase that is off is its one line, "Review" and "Off" (decision 97).
- The footer: the note "Version 3 · applied 10:30 by you" ("Version 1 · applied just now" after setup), "More for this pipeline", and
  "Edit pipeline", a plain button. While a draft with changes exists the note adds it, "Version 3 · applied 10:30 by you · a draft with
  4 changes", and the button reads "Continue editing" (PV1 to PV4, PV7, PV8). The view has no primary button.

| Control | What it does | Disabled |
| --- | --- | --- |
| "Artifacts" | Opens the Artifacts panel; pressed while it is open (`aria-pressed="true"`, the inset `--signal` ring). Pressed again, closes it | Never |
| "Board artifacts", "Gates" | Opens that panel in the same column, closing the one that was open | Never |
| "Help" in Gaia's top bar, or the key "?" | Opens the help panel in the same column (see "The help panel") | Never |
| "Details of <name>" | Folds the row's Details open or closed | Never |
| "More for this pipeline" | Opens the menu: the heading "Earlier versions" and one item per earlier version, newest first: "Version 2" over "Applied 21 November, 11:40", "Version 1" over "Applied at setup, 3 November" (PV2). An item opens that version | Never; with no earlier version the menu says "No earlier version" |
| "Edit pipeline" | Opens edit mode on a copy of the applied version (decision 58) | While a draft of another person's edit is not possible (one person, decision 8): never |
| "Continue editing" | In its place while a draft has changes: opens edit mode on that draft | Never |

### An earlier version, and rolling back (PV5, PV6)

An earlier version can always be read (decision 110). It opens as the whole pipeline in view mode, read only, under a neutral strip (the
lane's grey, the strong line, a muted icon; teal is review's, not a notice's), `role="status"`: "Version 2, applied 21 November. Read
only." with the link "Back to the current version" and the plain button "Roll back to this version". The footer holds only "More for
this pipeline": no note and no "Edit pipeline". There is no "Edit a copy of this version". The panel buttons work as in view mode, on
that version. Drawn, version 2 differs from version 3: it has no Changelog note after the merge (PV5).

| Control | What it does |
| --- | --- |
| "Back to the current version" | Opens the applied version in view mode (PV1). A draft that has changes is kept |
| "Roll back to this version" | Asks in place: the strip becomes `role="alertdialog"`, "Roll back to version 2? It is applied as version 4." When a draft has changes it adds the line "The 4 changes of your draft are discarded." and turns into the danger strip (the crimson tint and edge), with the plain "Cancel" and the crimson confirming "Roll back", as "Discard" in PE7 (PV6). Without a draft the strip stays neutral and "Roll back" is the primary |
| "Cancel" | Returns to the strip of PV5 |
| "Roll back" | Applies version 2 as the next version, 4, discards the draft's changes, and opens view mode at version 4. The earlier versions stay readable. A rollback is recorded as the next version, history never rewritten (decision 163) |

The same menu in edit mode opens an earlier version the same way; the draft is kept until a rollback discards it.

### The help panel (PV8)

"Help" in Gaia's top bar, the brand bar (the "?" glyph before the word, `aria-keyshortcuts="?"`, `aria-expanded`), and the key "?" open the
help panel in the column of the panels, on every pipeline screen (decision 111). The page head holds no "Help" of its own. The panel buttons
are then unpressed. The head: "Help" and "Close the help" (×). Under the heading "The pipeline" a list of terms with one or two sentences
each:

| Term | Text |
| --- | --- |
| "Step" | "A part of the flow that forge runs for every ticket, in a fixed order. Its icon says who does the work: forge, an agent or you." |
| "Hook" | "Work your board adds at a hook point, done by an agent, a script or you. It may deliver artifacts, and its no may stop the flow." |
| "Hook point" | "A place after a step where hooks run, in the order shown. Forge waits for every hook before it goes on." |
| "Approval" | "A step where you sign off files. The ticket waits for you." |
| "Gate" | "One command that must pass, defined once and placed in the gate steps of Build, Review and Merge." |
| "Prepare step" | "A command that readies a worktree. It runs once per worktree, before the build gates, in the order shown." |
| "Artifact" | "One file a step or hook delivers, in any format. Later steps get it as context, or you sign it off." |

Then "Marks", the screen's marks, each drawn beside its words:

| Mark | Text |
| --- | --- |
| Forge's mark | "forge's mark: a command that forge runs" |
| The agent's spark | "Agent: done by an agent" |
| The person | "Person: an approval" |
| "Off" | "A ticket passes it by" |
| "Dormant" | "A hook point whose step is off; its hooks are kept" |
| The tags "Never blocks", "Returns the work", "Halts for you" | "What a hook's no does" |

Then "Moving a hook", "Drag it by its handle, or use these keys on it.", and the keys: "Space or Enter" "Lift the hook"; "Up Down" "Move
between hook points"; "Space or Enter" "Place it"; "Escape" "Put it back". Learn-once text lives here, not on the screens.

## Edit mode (PE1 to PE15, SU5)

The question: what should change in this pipeline? Everything changed here is one draft (decision 92).

- The head: "Your pipeline" and the tag "Draft · from version 3" ("Draft · from version 1" on a new board, PE2), then "Artifacts",
  "Board artifacts" and "Gates". Decision 58 words the tag "Editing a copy of version N"; the screens draw, and Gaia builds, the
  shorter tag.
- The phases, each header with its setting:

| Header | Control | Values | What it changes in the draft |
| --- | --- | --- | --- |
| Ticket | A segmented control, "How a ticket starts" | "Single ticket" \| "Spec, then plan" | Single ticket shows the steps "Ticket", "Approve the ticket" and the hook point after the ticket step; the hook point after the plan turns dormant and keeps its hooks (PE3). Spec, then plan shows "Spec", "Approve the spec", "Plan", the hook point after the plan, "Approve the plan and test criteria". Applies to tickets committed afterwards (decision 43) |
| Build | None: always on | | |
| Review | The switch "Run the review phase", with "Off" before it while off; no word while on | On, Off | Off shows the phase as one line: "Review", "Off" and the switch (decision 97). Nothing inside it is drawn, not the dormant hook point either; a kept hook would be counted in quiet text on that line ("1 hook kept"; the drawn Review holds none, PE4). Its steps are passed by and the hook point after the review is dormant (PE4). On shows the steps and the kept hooks again |
| Merge | A segmented control, "Who approves the merge" | "You approve the code" \| "Airlock only" | Airlock only takes "Approve the code" out; the hook point after Approve the code is dormant ("Dormant · after Approve the code · 1 hook kept", PE4). Allowed with Review off, without a warning |

- The rows of each phase, in this order:

| Phase | Rows (hook points in brackets) |
| --- | --- |
| Ticket, Spec, then plan | Spec; [after the spec]; Approve the spec (switch "Ask for approval of the spec"); Plan; [after the plan]; Approve the plan and test criteria (switch "Ask for approval of the plan and test criteria") |
| Ticket, Single ticket | Ticket; [after the ticket step]; Approve the ticket (switch "Ask for approval of the ticket"); the dormant hook point after the plan, where it keeps hooks |
| Between Ticket and Build | [after the ticket] |
| Build | Builder; Merge main into the tree; Builder fixes the merge; Build gates (switch "Run build gates") |
| Between Build and Review | [after the build] |
| Review | Merge main into the tree; Review gates (switch "Run review gates"); Reviewer; Re-review |
| Between Review and Merge | [after the review] |
| Merge | Approve the code; [after Approve the code]; Airlock merge; Done on main |
| After Merge | [after the merge] |

- Every hook point shows "Add a hook" (with the plus): under its hooks, or alone where it has none. Its accessible name names the hook
  point: "Add a hook after the build".
- The footer: "More for this pipeline", "Discard changes", and "Update pipeline", the one primary (decision 61).

| Control | What it does | Disabled, and what it then says |
| --- | --- | --- |
| "Artifacts", "Board artifacts", "Gates", "Help" | As in view mode; the panels offer their edit controls | Never |
| The phase settings and the switches | As the tables above; a switch is the one setting of its step, also shown at the top of the step's dialog | Never |
| A step's switch | Off: the step stays in its place, its name in muted ink, "Off" before the switch, no pencil, Details closed; a ticket passes it by; the hook point that follows only that step is dormant (PE4, "Build gates") | Never |
| Pencil "Edit <name>" | Opens the row's dialog (see Dialogs) | Absent on a step that is off, on "Merge main into the tree" and on "Builder fixes the merge" |
| "Details of <name>" | As in view mode | Never |
| "Move <hook>" | Moves the hook (see "Moving a hook") | Never |
| "Show the kept hook" | On a dormant hook point, a dashed row "Dormant · after the plan · 1 hook kept" with this fold: opens it to show the kept hooks, each with its drag handle, pencil and Details; they can be moved, edited or removed while dormant (PE3 open, PE4 closed) | Never |
| "Add a hook" | Opens "Add a hook" for that hook point (PD2, PD25) | Never |
| "More for this pipeline" | The menu of view mode: "Earlier versions"; a version opens read only as in view mode, and rolling back discards the draft's changes after the warning (PV6) | Never |
| "Discard changes" | Asks once in the footer, in the danger strip: "Discard 4 changes?" with "Keep editing" and "Discard" (the crimson confirming button). Discard drops the whole draft and returns to view mode; Keep editing restores the footer (PE7). One change is one saved dialog or one direct action: a switch, a move, an added or a removed hook (decision 109) | While nothing changed (PE2) |
| "Update pipeline" | Applies the draft as the next version and commits the changed board artifacts in one commit (decision 92); then view mode at that version | While nothing changed: "Nothing changed yet" at the left of the footer's buttons, before "More for this pipeline" (PE2), where a refusal's line stands too (PE6); while a dialog is open; while the update is on its way |

Removing a hook or a gate asks nothing: it is a change of the draft that "Discard changes" undoes.

### Moving a hook (PE10, PE11, PE5)

Only hooks move; steps keep their order (decision 57).

- With the pointer (PE10): pressing the handle lifts the hook; its box follows the pointer with the `--signal` ring and the shadow of a
  raised surface. Every hook point where it may land shows a drop line: the words "Move here" and a 2 px `--signal` line, hidden from the
  accessibility tree. Hook points where it may not land are not marked. Releasing on a drop line places it there, at the end of that hook
  point's hooks; Escape puts it back. A dormant hook point takes a hook too. In PE10 Architecture check may land at three hook points:
  after the build (where it is), after the review and after Approve the code. It checks the ticket's code, which exists only once
  Builder has run, so it may not land in the Ticket phase or after the ticket; and it returns the work, so not after the merge
  (decisions 23, 57).
- With the keyboard (PE11): the handle is a button. Space or Enter lifts the hook; the handle is then pressed (`aria-pressed="true"`)
  and the row lifted in its place. Up and Down move it between the hook points where it may land, the drop line showing at the current
  one; Space or Enter places it; Escape puts it back. A line under the footer, `role="status"` and polite, says: "Moving Architecture
  check. Up and Down to move, Enter to place, Escape to cancel." and, for assistive technology, the place: "Architecture check: after the
  review, 2 of 3" (1 after the build, 2 after the review, 3 after Approve the code).
- A drop after an approval that signs off what the hook delivers is refused in place (decision 57, PE5). A refused move is a failure,
  drawn as the other refusals are (PE6), not as a caution: the hook goes back to where it was and carries the 2 px crimson ring, and at
  the hook point where it was dropped a failure box (`role="status"`, the crimson tint and edge, the diamond mark, the title in crimson):
  "Test criteria can't go after the ticket" over "You approve its test criteria in **Approve the plan and test criteria**, so it must
  run before that approval. It stays where it was.", with "Dismiss" (×). It is no dialog and asks for no OK. It leaves at the next action
  on the page (a move, a switch, a dialog opened) or by "Dismiss" (decision 104).

### The side panels

The Artifacts, Board artifacts and Gates panels are one component. Their group headings share one style, sentence case in muted ink
on the rows' text line ("Delivered by Spec", "Constitution", "Instructions", "Prepare", "Gates"). A row that opens is a button with
`aria-expanded`; the open row takes the selection ring across its whole width and shows its details as a region named by the row. The
open row's action ("Edit" on a gate or prepare step, "Open" on a board artifact) stands under its details, left aligned; a closed Board
artifacts row keeps its "Open" at the right. One row is open at a time.

### The Artifacts panel (PE8, PV3, SU5f)

The question: which files does a ticket travel with, and who gets them? It lists tickets' artifacts only (decision 118); the board's are
in the Board artifacts panel. It edits nothing; it links to the dialog that does (decision 79).

- The head: "Artifacts" and "Close the artifacts" (×), which closes the panel and unpresses "Artifacts". In setup the head has no close;
  above it the quiet button back to the agent, "Pipeline agent" with its state ("2 questions for you", SU5f), closes the panel.
- A heading per deliverer, in the order of the pipeline ("Delivered by Spec", "Delivered by Plan", "Delivered by Test criteria",
  "Delivered by Architecture check", "Delivered by Changelog note"); a step that delivers nothing has none, as the Builder, the Reviewer
  and Re-review in the pipeline forge proposes (decision 124). One row per Delivers entry, the file name in mono, what it expects where it is not "Exactly one" ("At least one, at most 5", "Any number"), and one line:
  "Used by Plan, Test criteria, Changelog note · signed off at Approve the spec", "Signed off at Approve the plan and test criteria",
  "Also available at Approve the code", "Used by nobody yet". A deliverer whose name repeats in another phase adds the phase ("Delivered
  by Lint check, Build", decision 103).
- What a hook after the merge delivers is listed like any other (`changelog-note.md` under "Delivered by Changelog note", decision 119).
- The two files forge makes for a ticket come first, under the heading "With the ticket" (decision 138): `meta.json` and
  `code-approval-notes-*.md`, each with its "Used by" line naming the hooks that read it, or "Used by nobody yet". No
  artboard draws them.
- The foot: "Stored in: Files" and, in edit mode, "Change", which opens "Where tickets' artifacts are stored" (PD15). In setup the foot
  has no "Change"; the storage is chosen at Apply (SU5f, SU6b).

A row opens as "The side panels" say. "Used by" names every step and hook that gets the file, exactly as their dialogs' Context and Reads
hold it; "Signed off at" and "Also available at" name every approval whose "You must sign off" or "You also see" holds it (decision 120).
Each name in an open row is a link, in view mode too (PV3): in edit mode and in setup it opens that step's or hook's dialog over the
panel, and after Save or Cancel the panel is there again. In view mode, which has no dialogs, a name folds that row's Details open
(decision 163). The open row does not repeat its deliverer: the heading says it.

| Open row | Shows |
| --- | --- |
| A ticket's artifact (`plan.md`, PE8, SU5f) | "Expects" ("Exactly one"), "Used by" ("Test criteria, Builder, Architecture check, Reviewer, Re-review") and "Signed off at" ("Approve the plan and test criteria"), or "Also available at" |

The drawn lines, as the dialogs give them: `spec.md` "Used by Plan, Test criteria, Changelog note · signed off at Approve the spec ·
also available at Approve the code"; `test-criteria.md` "Used by Reviewer, Re-review · signed off at Approve the plan and test
criteria"; `architecture-report.md` and `changelog-note.md` "Used by nobody yet". Builder, Reviewer and Re-review deliver nothing in
the pipeline forge proposes (decision 124). A board whose instructions have one of them write a file adds it to that step's
"Delivers", and the file then gets a heading here like any other; a file name is delivered by one step only (decisions 66, 127).

### The Board artifacts panel (PE14, PE15, PV7)

The question: which documents does this pipeline work by, outside a ticket's flow? (decision 118) The panel is named "Board artifacts"
(decision 171).

- The head: "Board artifacts" and "Close the board artifacts" (×), which closes the panel and unpresses "Board artifacts".
- The group "Constitution": one row, `constitution.md` with "Used by Spec, Plan, Builder, Reviewer, Re-review" (every step and hook whose
  Context holds it), and "Open" ("Open constitution.md").
- The group "Instructions": one row per agent of the pipeline, in the order of the pipeline, its step's or hook's name and the source tag
  ("Forge's default", "Your copy", "This board's"), and "Open" ("Open the instructions of Builder"). Drawn: Spec, Plan, Re-review
  "Forge's default"; Builder, Reviewer "Your copy"; Test criteria, Architecture check, Changelog note "This board's".
- No foot: the board's artifacts are always stored in the repository under `forge/` (decision 100).

A row opens as "The side panels" say. The open `constitution.md` (PE14) shows "Used by" ("Spec, Plan, Builder, Reviewer, Re-review"),
"Stored at" `forge/constitution.md` and "Version" `9b3e`, then "Open" under them; its line moves into these fields. An open row of
instructions shows the same fields for its document: the step or hook that uses it, its stored path (`forge/agents/builder.md`;
`.forge/agents/<name>.md` for forge's default) and its version.

| Control | What it does |
| --- | --- |
| "Open" on the constitution | In edit mode: opens the constitution in the editor (ED8), with the pipeline agent and comments; its edits join the draft. In view mode: opens it read only, with no agent and no comments |
| "Open" on a copy or a hook's own instructions | In edit mode: opens them in the editor (ED1). In view mode: read only |
| "Open" on forge's default | Opens it read only (ED2), in either mode |
| The names in an open row | Links, as in the Artifacts panel: in edit mode to that step's or hook's dialog; in view mode they fold that row's Details open (decision 163, A4) |

In setup the head holds the same three buttons (SU5f); the Board artifacts panel there takes the agent's place as the other panels do.

### The Gates panel (PE9, PE13, PV4, SU5b)

The question: which gates run where, and what do they cost? (decision 90)

- The head: "Gates" and "Close the gates" (×), with no "?", as the other two panels. In setup the head has no close; above it the quiet
  button back to the agent, "Pipeline agent" with its state ("2 questions for you"), closes the panel (SU5b).
- Under the head one line: "Last 30 runs"; before any run, in setup and after it, "No runs yet" (PE13, SU5b).
- "Prepare" with the sub line "Run once per worktree and again after each merge of main, before the build gates, in this order"
  (decisions 108, 163): each prepare step as a row, in
  the order they run, its name and command in mono, "· network" where it reaches the network, and "Typical time:" "12 s" (before any run
  "Benchmark time:" "12 s" "benchmark"). Open, it shows Command, Folder ("The project's folder" when empty), Network (its domains, or "Does
  not reach the network"), and in edit mode "Edit" ("Edit install"), which opens "Edit prepare step" (PD14). In edit mode and setup the
  section ends with the row "Add a prepare step", drawn as "Add a gate" is, which opens "Add a prepare step" (PD32).
- "Gates": a matrix named "Where each gate runs" with the columns "Build", "Review", "Merge". Each gate is a row that opens: its name in
  mono, "Has a fix" where it has a fix command, its folder and "· network" where it has them; per column the typical time and how often it
  was red ("9 s", "6 red"), or "–" (named "Does not run in Review") where it does not run.
- Before any run each time is the benchmark's and carries "benchmark" in place of a red count ("Build, benchmark: 9 s" for assistive
  technology); a gate the benchmark stopped reads "120 s" "Stopped". A gate defined after the benchmark reads "No runs yet" under its
  name and, in each column it runs in, "–" over "no runs", named "Runs in Build; no runs yet" (`audit`, PE13). A column where a gate
  does not run holds the lone "–" at 3:1 at least, so the two differ by a word, not by shade.
- "All gates": the total time per column; a total that holds a stopped gate or a gate with no time adds "at least" (SU5b, PE13).
- An open gate shows Command, Fix command ("No fix command" when it has none), Folder, Network ("Does not reach the network", its
  domains, or in setup "Yes"; PV4); in setup also "Benchmark":
  "Stopped at 120 s, the benchmark's limit. The pipeline agent asks about it:" with the link "see the question", which brings the agent
  panel back and scrolls to that question. In edit mode and setup the open gate ends with "Edit gate" (PD12).
- In edit mode and setup the panel ends with "Define a new gate", which opens "New gate".

A gate has no time limit of its own in use, so the panel never shows a gate timed out. Only the benchmark has a limit.

## Dialogs

Every dialog has the head, foot and behaviour of "The dialog". The fields stand in the order of the tables, top to bottom. A part defined
under "Shared parts" is named, not described again. "New" is the value a new hook or gate starts with.

### The fields of a step's and a hook's dialog

| Field | Control | Where | Values, and validation |
| --- | --- | --- | --- |
| The step's switch ("Run build gates", "Run review gates", "Ask for this approval") | Switch at the top | An optional step | The same setting as the row's switch. A gate step's reads "Run <phase> gates" (decision 114) |
| "Name" | Text field | Every one | Empty: "A name is needed." |
| "Work done by" | A step: its kind as text, "Agent", "Hephaestus" or "You", with no choice (decision 91). A hook: radio cards (`radiogroup` named "Work done by"), icon and word, "Agent" \| "Command" \| "You" (decision 163) | Every one | A new hook: Agent. A hook's fields below follow its choice |
| "Model" | List button (`listbox`) | Agent | The models forge offers, today Haiku, Sonnet, Opus, Fable (`pipelineChoices`); new: Sonnet |
| "Effort" | List button | Agent | The efforts forge offers, today Low, Medium, High, Xhigh, Max; new: Medium |
| "Instructions" | A document row: "<Name> instructions", its source tag, the source's link, and "Open" | Agent | See the next table |
| "Context" | The list control, "Add context" | Agent | Removing refuses only as Rules say |
| "Command" | Text field in mono | Script | Empty: "A command is needed." The program comes from the main line or the machine, never the branch (decision 21) |
| "Reads" | The list control, "Choose an artifact", with "?" ("About how the script reads them") | Script | A script never fetches an artifact: before it starts, forge writes the files it reads to a folder under `.forge/tickets/` and passes their paths in its launch arguments, whatever the storage (decision 115) |
| "A snapshot of the code" | Checkbox | Hooks, Reviewer, Re-review | New: unchecked. While "May change the code" is on it reads "The ticket's worktree", checked and disabled (PD29) |
| "May change the code" | Switch, after "A snapshot of the code" | Hooks done by an agent after the build or after the review only (decision 163) | New: off. While "A snapshot of the code" is unchecked the switch is disabled with "Give it the code first" under it (PD2, PD26). Off, the hook reads a snapshot and reports. On, it works in the ticket's worktree, its commits pass the gates again, and the hint under the switch reads "Its commits pass the gates again." (decision 116, PD29) |
| "Delivers" | Delivers | Agent, script | See Rules |
| "Reaches the network" | The network control | Hooks done by an agent or a script | New: off |
| "Bound" | Number field and "turns" (agent) or "minutes" ("minute" at 1, script) | Agent, script | New agent hook: 20 turns; new script hook: 1 minute, until the person changes it (decision 105). Under 1: "Enter 1 or more." No upper limit; over 200 turns a quiet line under the field: "Over 200 turns the context may be full, and every turn spends many tokens." It refuses nothing (decision 106, PD30) |
| "Secrets" | Chip field: each the name of an environment variable of this machine with "Remove <name>", never its value (decision 78), and "Add a secret", which opens a text field; Enter adds the chip | Script | While "A snapshot of the code" is checked: disabled, the label muted, and the line "Not for a hook that gets the code." |
| "When it says no" | When it says no | Hooks done by an agent or a script | New: Never blocks, the count 2. Count under 1: "Enter 1 or more." |
| "Remove hook" | Text button in the foot | A hook that exists | Takes the hook out of the draft and closes the dialog; asks nothing |

A step has no remove (decision 58). An agent hook has no "Secrets" (decision 21).

| Instructions' source | The row | Its link, and "Open" |
| --- | --- | --- |
| Forge's default | "Spec instructions", "Forge's default", "Copy and change" | "Copy and change" makes the board's copy in the draft (`forge/agents/<name>.md`) and opens it in the editor; the row then reads "Your copy". "Open" opens the default read only (ED2) |
| Your copy | "Builder instructions", "Your copy", "Back to forge's default" | "Back to forge's default" takes the copy out of the draft and the row reads "Forge's default" with "Copy and change" again; at "Update pipeline" the file leaves `forge/agents/` (decision 85). "Open" opens the copy (ED1) |
| This board's | "Test criteria instructions", "This board's" | "Open" opens it in the editor (ED1's form, no notice, no "Back to forge's default"). A new hook: "No instructions yet" with "Write", which opens a new document there |

The buttons' names carry the agent: "Copy and change the spec instructions", "Back to forge's default reviewer instructions", "Open spec
instructions".

### Agent steps (PD4 to PD7, PD17 to PD20)

"Edit step". "Work done by" reads "Agent". A dash marks a field the dialog does not have.

| Step | Subtitle | Field before Model | Model, Effort | Instructions | Context | A snapshot of the code | Delivers | Bound |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Spec (PD17) | "Ticket phase, on the Spec, then plan route" | – | Opus, High | Forge's default | `constitution.md` (Added by default) | – | `spec.md`, Exactly one | 40 turns |
| Ticket, on Single ticket (PD18) | "Ticket phase, on the Single ticket route" | – | Opus, High | Forge's default | `constitution.md` (Added by default) | – | `ticket.md`, Exactly one | 40 turns |
| Plan (PD4 to PD6) | "Ticket phase, on the Spec, then plan route" | "How the plan is made" | Opus, High | Forge's default | `spec.md` (Delivered by Spec), `constitution.md` (Added by default) | – | `plan.md`, Exactly one; `illustration-*.html`, At least one, at most 5; `notes-*.md`, Any number, no limit | 40 turns |
| Builder (PD7) | "Build phase" | – | Opus, High | Your copy | `plan.md` (Delivered by Plan), `constitution.md` (Added by default) | – | Empty: the add row alone | 60 turns |
| Reviewer (PD19) | "Review phase" | – | Opus, High | Your copy | `plan.md` (Delivered by Plan), `test-criteria.md` (Delivered by Test criteria), `constitution.md` (Added by default) | Checked | Empty: the add row alone | 40 turns |
| Re-review (PD20) | "Review phase" | "Runs when" | Opus, High | Forge's default | As Reviewer | Checked | Empty: the add row alone | 40 turns |

- Builder, Reviewer and Re-review have the same "Delivers" as Plan and as a hook (decision 124), drawn empty: forge's default
  instructions for the builder and the reviewers name no file of their own, so the pipeline forge proposes lists none. A board that
  wants one, a hand-over or an account of a review, writes it into its copy of the instructions and adds the file with "Add an
  artifact". That is configuration, not a rule of the system. Details show no Delivers entry for a step whose list is empty.
- The Context of Reviewer and Re-review is the proposed pipeline's independent review (decision 125): the plan, the test criteria, the
  constitution and the code, nothing the builder or the first reviewer delivered. It is a default, not a refusal: a file a board has
  the builder or the reviewer deliver, "Add context" offers like any file delivered before the step.
- "How the plan is made" (decision 39), with "?": radio cards "The planner works alone" ("You read the plan when it is done") | "In a
  conversation with you" ("You lead; the planner drafts"). Drawn: the second. Spec and Ticket have no such field (decision 163, C1):
  PD17 and PD18 draw "How the spec is made" and "How the ticket is made", which are not built.
- "Runs when": the sentence "a fix is over" [750] "lines", a number field of at least 1; the threshold its row's tag shows (decision 53).
  Under 1: "Enter 1 or more."
- Plan draws the instructions line "The instructions also name `risks.md`." with "Add it" (PD4) and the refusal "`spec.md` is already
  delivered by Spec." (PD6).

### Gate steps (PD8, PD9, PD23, PD24, PD33)

"Edit step". "Work done by" reads "Hephaestus".

| Field | Build gates (PD8, PD9) | Review gates (PD23) | Airlock merge (PD24) |
| --- | --- | --- | --- |
| Subtitle | "Build phase, after the merge is fixed" | "Review phase" | "Merge phase" |
| The switch at the top | "Run build gates", on | "Run review gates", on | "Run merge gates", on, heading the gates: the merge train, a part of Airlock merge. The step itself is never off |
| The gate list's label | "Gates" | "Gates" | "Gates", which run on the merged tree |
| The gates placed, with "Typical time here:" | lint `biome check .` 9 s; typecheck `tsc -b` 41 s; test `bun test --bail` 1m 02s | typecheck 43 s; test 1m 04s | typecheck 44 s; test 1m 05s; e2e `playwright test` 3m 40s |
| "When a gate fails" | Returns the work, at most 3 | Returns the work, at most 3 | Returns the work, at most 3 |
| "Re-review after a conflict" | – | – | "when the conflict fix is over" [750] "lines", worded as Re-review's "Runs when", a number field of at least 1. With the Review phase off the field is disabled, with the line "Review is off for this board" under it (decision 121, PD33) |

The gate list carries "?" ("About the order of the gates") and "Typical time, last 30 runs". Per gate a row: a drag handle "Move <gate>",
its name and command in mono, "Typical time here:" and its time in this phase, the pencil "Edit gate <gate>" and "Remove <gate> from this
step". Remove takes the gate out of this step only; it stays defined. The pencil opens "Edit gate" over this dialog. The gates move as
hooks do, within the list, by pointer or keyboard.

The last row is the menu button "Add a gate" (PD9): the heading "Not in this step", each defined gate not placed here (name and command,
`e2e` `playwright test`), then "Define a new gate", which opens "New gate" placing the gate here on "Add gate".

"Run merge gates" follows the rule "Run <phase> gates" (decision 114, the owner's): the merge's gates run at the Airlock, under
"Run merge gates"; the Airlock itself only gives out the merge slots, and it is the gates that check. Off, Airlock merge runs no merge
gates, as Build gates off runs none.

"Re-review after a conflict" and the approval of the code asked again (decision 130, TK13) are two different things and both may happen
to one conflict. Re-review is an agent's review of the conflict fix, set on Airlock merge and run only when the fix is over its
threshold in lines. Asking again is the person's sign-off, with a threshold of its own, set on Approve the code ("Asked again after the
merge"): with the approval of the code on, a change an agent made to the code at the merge that is over that threshold puts the code
before the person again, as the next review; with the approval off nothing is asked. Both thresholds start at 750 lines. In the order of
Airlock merge, the main line is merged in, an agent resolves the conflict, Re-review runs where its threshold is passed, the merge gates
run, and then the person is asked where the approval's threshold is passed.

### Approvals (PD10, PD11, PD21, PD22)

"Edit approval". "Work done by" reads "You".

| Field | Control |
| --- | --- |
| "Ask for this approval" | Switch at the top, the same setting as the row's switch; not on Approve the code, which the Merge header's "You approve the code" \| "Airlock only" switches |
| "Name" | Text field |
| "You must sign off" | The list control, "Choose an artifact". At least one file (decision 102): while it is empty the primary is disabled with "Choose at least one file to sign off" before "Cancel" (PD25). Removing the last file refuses the same way |
| "You also see" | The list control, "Choose an artifact" |
| "Show me" | Radio cards (`radiogroup` named "Show me"): "What changed since the version you signed off" \| "The whole artifact"; drawn: the first |
| "Asked again after the merge" | Approve the code only: "when an agent's change at the merge is over" [750] "lines", worded as Airlock merge's "Re-review after a conflict", a number field of at least 1 (decision 130) |

| Approval | Subtitle | Switch | You must sign off | You also see |
| --- | --- | --- | --- | --- |
| Approve the spec (PD21) | "Ticket phase, after the spec" | On | `spec.md` (Delivered by Spec) | Empty |
| Approve the plan and test criteria (PD10, PD11) | "Ticket phase, after the plan" | On | `plan.md` (Delivered by Plan), `test-criteria.md` (Delivered by Test criteria), `illustration-*.html` (Delivered by Plan · at least one) | `notes-*.md` (Delivered by Plan · any number) |
| Approve the code (PD22) | "Merge phase" | None | A fixed first row, "The code of the ticket" with the hint "Always" and no remove; then the add row | A fixed first row, "Notes of earlier reviews" with the hint "Always" and no remove; then `spec.md` (Delivered by Spec); `ticket.md` (Delivered by Ticket) on Single ticket |
| Approve the ticket, on Single ticket | "Ticket phase" | On | `ticket.md` (Delivered by Ticket) | Empty |

Approve the code shows the intent and the result, the ticket's own document and the code (decision 126): the configuration of the
pipeline forge proposes, which a board changes with "Choose an artifact" like any approval's lists. No builder's or reviewer's file is
in it: the pipeline forge proposes has none (decision 124).

Approve the code's "Show me" carries the hint "For the artifacts only": it does not change how the code is shown. Its fixed row "The
code of the ticket" counts as a file to sign off, so it is never empty.

Approve the code has three more parts that the other approvals lack. "You also see" begins with the fixed row "Notes of earlier reviews"
("Always", no remove): the notes of every earlier review of the code are shown, built into forge and not configured (decision 128).
Under "You must sign off" the field "Asked again after the merge", the sentence "when an agent's change at the merge is over" [750]
"lines" (decision 130): an agent's change to the code at the merge over that many lines puts the code before the person again. Under
"Show me" a switch row, "A second person reviews when the code was changed at approval", off (decision 128): on, a review in which the
person changed the code is followed by a review by another person; off, approving ends the approval, because a person working alone does
not review their own work again. The switch is drawn for later, not built now: forge knows one user and cannot tell a second person from
the first, so the second review waits for people to have an identity.

A file is in one list or the other, never both: the chooser of one list marks a file of the other "In You also see" and "Moves it here",
and picking it moves the file (decision 102, PD11).

### Hooks (PD1 to PD3, PD25 to PD29)

"Edit hook" for a placed hook; "Add a hook" for a new one, which has no "Remove hook" and the primary "Add hook", which adds the hook at
the end of its hook point; Cancel adds nothing. The subtitle names the hook point in words ("Runs after the build, before review").

| Work done by | Fields after "Name" and "Work done by" |
| --- | --- |
| Agent | Model, Effort, Instructions, Context, A snapshot of the code, May change the code (after the build or after the review only), Delivers, Reaches the network, Bound in turns, When it says no |
| Script | Command, Reads with "?", A snapshot of the code, Delivers, Reaches the network, Bound in minutes, Secrets, When it says no |
| You | You must sign off, You also see, Show me, as an approval (PD25). No network, no bound and no "When it says no": a person never says no, the ticket waits. Its row's icon is the person and it has no tag |

| Hook | Subtitle | Model, Effort, or Command | Instructions | Context or Reads | Snapshot | Delivers | Network | Bound | When it says no |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Architecture check (PD1) | "Runs after the build, before review" | Sonnet, Medium | "This board's" | `plan.md` (Delivered by Plan) | Checked | `architecture-report.md`, Exactly one | Off | 20 turns | Returns the work, at most 2 |
| A new hook (PD2) | "Runs after the build, before review" | Sonnet, Medium | "No instructions yet", "Write" | Empty | Unchecked | Empty | Off | 20 turns | Never blocks, the count 2 |
| Test criteria (PD26) | "Runs after the plan, before your approval" | Sonnet, Medium | "This board's" | `spec.md` (Delivered by Spec), `plan.md` (Delivered by Plan) | Unchecked | `test-criteria.md`, Exactly one | Off | 20 turns | Never blocks |
| Changelog note (PD27) | "Runs after the merge, once the ticket is on main" | Sonnet, Low | "This board's" | `spec.md` (Delivered by Spec) | Unchecked | `changelog-note.md`, Exactly one | Off | 10 turns | Never blocks; the other two disabled |
| Staging smoke (PD3) | "Runs after Approve the code, before the merge" | `bun run smoke:staging` | – | Reads empty: the add row alone | Checked | Empty | On, `staging.example.com` | 10 minutes | Halts for you |
| Post to #storefront (PD28) | "Runs after the build, before review" | `bun scripts/post-to-slack.ts` | – | Reads empty: the add row alone | Unchecked | Empty | On, `hooks.slack.com` | 1 minute | Never blocks |
| A new hook done by you (PD25) | "Runs after the build, before review" | – | – | – | – | – | – | – | – |

No drawn hook reads a builder's or a reviewer's file: in the pipeline forge proposes they deliver none (decisions 124, 126). A file a
board has them deliver, a board's hook may pick from "Add context" or "Choose an artifact" like any file delivered before the hook. Staging smoke's "Secrets" is disabled (it gets the code); Post to #storefront's holds `SLACK_WEBHOOK_URL`. Both script hooks carry the
"?" of Reads, closed. Staging smoke is no new hook: its bound is 10 minutes, in its dialog as in its Details; only a new script hook
starts at 1 minute (decision 105). PD2's "Name" is empty and "Add hook" is disabled with "Give it a name" before "Cancel". PD25's "Name"
is empty, "You" is picked, both lists are empty, "Show me" is on its first choice, and "Add hook" is disabled with "Choose at least one
file to sign off" before "Cancel".

"May change the code" is off on every drawn agent hook but in PD29, Architecture check with the switch on: its checkbox reads "The
ticket's worktree", checked and disabled, and the hint "Its commits pass the gates again." stands under the switch. Where the code
checkbox is unchecked (PD2, PD26) the switch is disabled with "Give it the code first". Changelog note, after the merge, has no
switch (PD27): it is offered after the build and after the review only, so no hook changes code a person signed off
(decision 163, narrowing decision 116). A hook's agent that may change the
code is a change of decision 17 and settles the open part of decision 53. An existing hook done by you opens as "Edit hook" with the same
fields and "Remove hook".

### Edit gate and New gate (PD12, PD13)

"Edit gate", subtitle "The same command wherever it runs"; "New gate" has the same fields empty and the primary "Add gate", disabled
with "Give it a name and a command" before "Cancel" until both are filled (PD13). All values are set in mono. "Folder" stands beside
"Name", before "Command" (see the Deviations).

| Field | Control | Values and default | Validation and refusal |
| --- | --- | --- | --- |
| "Name" | Text field | e2e; new: empty | Empty: "A name is needed." A name may repeat (decision 103) |
| "Folder" with "?" ("About the folder") | Text field | `apps/web`; new: empty, placeholder "The project's folder" | A `..`, a drive or a backslash: "A folder of the project, without `..`." |
| "Command" | Text field | `playwright test`; new: empty | Empty: "A command is needed." |
| "Fix command", "Optional", with "?" | Text field | Empty | |
| "Reaches the network" | The network control | On, `staging.example.com`; new: off | On with no domain: "Name at least one domain" (PD31) |
| "Writes outside the worktree", "Optional" | Chips "Folders it writes outside the worktree", "Add a folder" | None | A folder that is not absolute or under `~/`, or that holds or sits in a folder of programs: "Not a folder a gate may write." |
| "Defined by" with "?" | Chips "Files that define the gate", "Add a file", each "Remove <path>" | `apps/web/playwright.config.ts`, `apps/web/package.json`; new: none | |
| "Runs in" | Text and a link | "Merge", "Change in Airlock merge"; new: the step it is added from ("Build") and no link | The link opens that step's dialog; placement is the step's |
| "Remove gate" | Text button, with "Also takes it out of Merge" beside it; a refusal's reason stands apart, at the right before "Cancel" (PD31) | | Takes the gate and its placements out of the draft; asks nothing |

A gate edited here changes everywhere it runs. "Define a new gate" in the Gates panel opens "New gate" with "Runs in" reading "Not
placed yet"; the gate runs nowhere until a gate step places it.

### Edit prepare step and Add a prepare step (PD14, PD32)

"Edit prepare step", subtitle "Runs once per worktree and again after each merge of main, before the build gates" (decision 163). "Name" (`install`), "Folder" with "?" (placeholder "The
project's folder"), "Command" (`bun install --frozen-lockfile`), the network control (on, `registry.npmjs.org`), "Remove prepare step",
"Cancel", "Save". An empty name or command refuses as for a gate.

"Add a prepare step" (PD32), from the Gates panel's row of that name: the same subtitle and fields, empty, the network off, no remove, and
the primary "Add prepare step", disabled with "Give it a name and a command" before "Cancel" until both are filled. It adds the step
at the end of Prepare; the prepare steps run in the order shown, once per worktree, before the build gates (decision 108).

### Where tickets' artifacts are stored (PD15, PD16, SU6b)

The choice is for tickets' artifacts only; the board's artifacts stay in the repository under `forge/` (decision 100). The title "Where
tickets' artifacts are stored", and as its subtitle: "New tickets store their artifacts here. Tickets that are running finish where they
started. The board's own artifacts stay in the repository, under forge/."

| Field | Control | Values and default |
| --- | --- | --- |
| "Stored in" with "?" ("Where other storage comes from") | Radio cards, one per storage installed on this machine | "Files" with the tag "In use" (edit mode only) and "On this machine, in `.forge/tickets/`"; "Team database", "Our shared Postgres, run by the platform team"; "Archive store", disabled, "Not reachable from this machine" |

"Save" is disabled while the choice is the one in use, with "Choose another place to save" before "Cancel" (PD15; SU6b still draws no
reason). On a board that has tickets, picking another choice replaces the foot with a question (PD16), a group named "Confirm the change of
storage": "Store new tickets' artifacts in Team database?" over "The change takes effect with Update pipeline." (the subtitle already says
where running tickets finish), the primary "Store in Team database" and "Keep Files". Store puts the choice in the draft and closes the
dialog; Keep Files picks Files again. On a board without tickets, Save puts the choice in the draft. In setup there are no tickets and no
tag "In use" (SU6b).

Nothing is moved when the storage changes: a ticket finishes in the storage it started in, and tickets started after "Update pipeline"
use the new one. An adapter is installed on the machine, never in the repository (decision 78 stands).

## The markdown editor (SU4, ED1 to ED8)

The question: is this document right? The editor bar, the comments and the agent's panel are the shared parts. The page has a breadcrumb,
the document under the bar, and a footer. A board document that can change (the constitution, a board's copy of instructions, a hook's own
instructions) opens with the pipeline agent beside it and its comments; a document that cannot change (forge's default, the comparison of
defaults, any board document opened from view mode) has neither (decision 112).

### An agent's instructions, the board's copy (ED1, ED4, ED5)

- Breadcrumb "Pipeline / Builder / Instructions": "Pipeline" returns to edit mode, "Builder" to the Builder's dialog as it was left.
- Bar: `forge/agents/builder.md`, "Your copy", `e85a`, "Draft saved", "Preview" | "Code" | "Split" (ED1 Preview, ED4 Code, ED5 Split).
- Where forge's default changed since the copy was made, a notice under the bar: "Forge's default changed since you copied it." with
  "See what changed" and "Back to forge's default".
- The panel: "Pipeline agent". The footer: "Done", a plain button: the change joins the pipeline's draft, and the page returns to where
  the editor was opened from, edit mode or the Board artifacts panel.

| Control | What it does |
| --- | --- |
| "See what changed" | Opens ED6 |
| "Back to forge's default" | Takes the copy out of the draft and returns to the step's dialog, which reads "Forge's default" |
| Edits in Code or Split | Each save is a version of the copy in the draft ("Draft saved"); the copy is committed by "Update pipeline" |

Without a changed default there is no notice. A hook's instructions ("This board's") open in the same page with no notice and no "Back to
forge's default".

### What changed in forge's default (ED6)

Read only, the same breadcrumb. Bar: `.forge/agents/builder.md`, "Forge's default", `c4d9`, "Read only", the toggle "Changes since
`a71f`" pressed (the default the copy was made from), "Preview" | "Code" | "Split". The notice, `role="status"`: "Forge's default changed
since you copied it." with the counts "+1, ~1", and no action. The document shows today's default with the gutter signs ("Changed",
"Added" for assistive technology). Read only, it has no agent panel and no comment chips (decision 112). The footer holds only the quiet
"Back to your copy" at the left, which returns to ED1; "Back to forge's default", which removes the copy, stays on the copy's notice
(ED1) and is not on this screen. Pressing the toggle off shows today's default without the signs. The notice and this comparison stay
(decision 99).

### The constitution, outside setup (ED8)

The constitution is part of the pipeline's draft (decision 118): it is opened from the Board artifacts panel and committed by "Update
pipeline" with the rest.

- Breadcrumb "Pipeline / Board artifacts / Constitution": "Pipeline" returns to edit mode, "Board artifacts" to edit mode with that panel
  open.
- Bar: `forge/constitution.md`, `9b3e`, "Draft saved", "Preview" | "Code" | "Split". No version tag and no sources (decision 89).
- The comments with their states ("C2 · answering", "C1 · applied", "C3 · waiting"); the panel "Pipeline agent" with "Ask first" |
  "Auto-apply", the comment anchors and the activity "Reading `apps/admin` for C2"; drawn "Working".
- The footer: "Done", a plain button: the change joins the pipeline's draft, and the page returns to edit mode with the Board artifacts
  panel open (PE15).

From view mode the constitution opens read only: the same bar with "Read only" and "Preview" | "Code" | "Split", no comments, no
agent panel.

### Forge's default (ED2)

Read only: no comments, no agent panel. Breadcrumb "Pipeline / Plan / Instructions". Bar: `.forge/agents/planner.md`, "Forge's default",
`b61e`, "Read only", "Preview" | "Code" | "Split". The footer: "Back" (quiet, to the step's dialog) and the primary "Copy and change", which
makes the copy and opens it as ED1.

### A ticket's artifact (ED3, ED7)

- Breadcrumb "Tickets / FRG-142 / test-criteria.md".
- Bar: `test-criteria.md`, `7d02`, "Saved 10:27", the toggle "Changes since `51ab`" (the version you signed off), the view switch.
- The toggle pressed (ED3): the changes show, with a notice under the bar: "Test criteria ran again · +2, ~1". Unpressed (ED7): the plain
  file and no notice; the comments' chips stay ("C1 · answering").
- The panel: "Editing agent", the edit session's agent (decision 40); "Ask first" | "Auto-apply".
- The footer: "Back to the ticket" (quiet) and the primary "Sign off test-criteria.md". While an edit of the agent waits (ED7: "Proposal
  ready", a proposed edit of line 3), the primary is disabled with "Apply or discard the agent's edit first" beside it.

A person who disagrees with what a hook delivered edits the file, with the editing agent where wanted; the edit makes a new version and
pins it (decisions 14, 27, 95). Nothing is sent to the hook. Signing off records the version shown; afterwards the bar reads "Signed off by
you at `<hash>`" and the primary is gone.

An artifact changes only where it is made (decision 127): at the step that delivers it and, where an approval signs it off, until that
approval has signed. No later step delivers it again (one name, one step). The ticket follows the same rule (decision 123). Past its
step it opens in the same editor read only: the bar reads "Read only" with "Preview" | "Code" | "Split" and the version, with no
comments, no agent panel and no sign-off, as the constitution opens from view mode. To change it afterwards the pipeline is rewound to
its step, where it can be edited again; reopening an accepted artifact (decisions 15 and 41) is that rewind, possible until the ticket
enters the merge queue. What is learned later without a rewind goes into a new artifact. Rewinding has no screen for now (decision
127): forge's command that reopens a ticket is all there is, and a control in Gaia that picks the step to rewind to is a later round.

## A ticket at an approval (TK1, TK3, TK4, TK7)

The question: are these files right? FRG-142 waits at "Approve the plan and test criteria".

- The head: the breadcrumb "Tickets / FRG-142", the title "FRG-142 · Retry failed webhook deliveries", the tag "Waiting on you · 2h"
  (`role="status"`), and the approval's name over "Ticket phase".
- "You must sign off" with "1 of 4 signed off". Per file: its name, "Version `7d02` · delivered by Test criteria, today 10:27", and its
  state; a signed-off file reads "Signed off" and "Signed off by you at `4f1c` · today 10:25" with the green check; a file signed off and
  changed since reads "Signed off at `51ab` · changed since" in graphite, without the check, with "Changes since 51ab: +2, ~1" (a fold)
  and the changed lines.
- The files of one Delivers entry with a `*` fold under it: "`illustration-*.html` 2 files".
- "Also available": the files of "You also see", the same rows without "Sign off".
- "Made from: ticket version `9a20` · main at `3e1b77`".
- The ticket is frozen (decision 123): no screen shows a section appended to it after it was committed, no "Handoff" and no "Review".
  What a builder or a reviewer writes is an artifact of the ticket, listed under "Artifacts" (TK2), never a part of the ticket.
- Beside it, "Sign-offs on this ticket": each sign-off, edit and new version with its time, every sign-off in one form ("You signed off
  `spec.md` At version `2b7e` · Approve the spec Yesterday 16:10", "You signed off `plan.md` At version `4f1c` Today 10:25", "Test criteria
  ran again New version `7d02` of `test-criteria.md`; asked again Today 10:27").
- The footer: "Send findings to the planner" and the primary "Sign off all".

| Control | What it does | Disabled |
| --- | --- | --- |
| "Preview" / "Close" on a file | Unfolds the file in place: markdown rendered, HTML in a sandboxed frame that reaches neither Gaia nor the network (decision 70) | Never |
| "Open" | Opens the markdown file in the editor (ED3); the file is still at its step while its approval waits, so it opens to edit | Absent on HTML |
| "Changes since …" | Folds the changes since the signed-off version | Never |
| "Sign off" | Signs off that file at the version shown | Absent once signed off |
| "Sign off all" | Signs off every file still open; the ticket goes on when each is signed off (decision 80) | When every file is signed off: "Every file is signed off" beside it (TK4) |
| "Send findings to the planner" | Sends your findings to the planner, the agent that made the plan (decision 95) | Never |

- A file whose version changed while the screen was open is not signed off (TK3): under its row, `role="alert"` in the failure style,
  "This file changed." "Look at the new version.", which describes its "Sign off". The row shows the new version ("Version `e4a7` ·
  delivered by Test criteria, today 10:41"), "Signed off at `51ab` · changed since" and the open fold "Changes since 51ab: +2, ~2"; the
  history adds "Test criteria ran again New version `e4a7` of `test-criteria.md`; asked again Today 10:41".
- Every file signed off (TK4): the tag reads "Going on to Build" in place of "Waiting on you · 2h", "You must sign off" reads "4 of 4
  signed off", each file "Signed off" with no "Sign off", and the history lists each sign-off.
- A file that was withdrawn (TK7, decision 66): the deliverer's next delivery no longer holds it. Its pattern's fold counts it,
  "`illustration-*.html` 1 file · 1 withdrawn"; the file stays in the list with the tag "Withdrawn", the line "Plan's delivery of today
  10:41 no longer holds it · version `0b5d` stays readable" and "Preview", but no "Open" and no "Sign off". It is not counted: "1 of 3
  signed off", and "Sign off all" does not sign it. The history adds "Plan delivered again `illustration-2.html` withdrawn; version
  `0b5d` kept Today 10:41".

## A ticket at the approval of the code (TK9 to TK13)

The question: may this code go into the main line? FRG-142 waits at "Approve the code". The screen follows the sign-off screen (TK1):
the same head, "You must sign off", "Also available" and "Sign-offs on this ticket". The review itself is not done in Gaia: the person
reads the code, and changes it where they see fit, with their own tools on the ticket's branch (decision 128). Gaia shows what to
review, the notes, and the one control that approves. Nothing the person writes or does here calls a builder or a reviewer back.

- The head: "Tickets / FRG-142", the title, "Waiting on you · 20m", then "Approve the code" over "Merge phase", and from the second
  review on the tag "Review 2" (N, decision 128).
- "You must sign off": one row, "The code of the ticket", with the open state mark. Its lines: "Branch `frg-142-retry-webhooks` · at
  `5c2a91` · built by Builder, today 11:40"; the gates in the success style, "Build gates passed", "Review gates passed"; a box "3
  commits" (hash, subject, who made it: "Builder", "Reviewer", "You" or a person's name); a box "4 files changed +165 −15", per file
  its path and "+48" in green and "−6" in crimson (a count of 0 in muted ink). At the row's end the quiet link "Open the diff", a read-only
  view of the change.
- "Also available": `spec.md` ("Version `2b7e` · delivered by Spec, yesterday 15:42"), or `ticket.md` on Single ticket, and from the
  second review on each `code-approval-notes-N.md` ("Version `8c3d` · written by Noor Bakker at review 1, today 12:10"), with "Preview"
  and "Open" like any artifact.
- The footer, the approval bar: the field "Notes, kept with the ticket" with "Optional" beside it and the placeholder "What you changed
  yourself, and why, for whoever reads this ticket later"; the one primary "Approve the code"; under it the quiet line "Approving takes
  the latest commit of this branch, your own changes included."

**Before the review starts: bringing the branch up to date (TK9, TK10, decision 129).** Where the branch is behind the main line, a
block above "You must sign off" offers how to begin: "This branch is 3 commits behind `main`." with two plain buttons, "Bring up to date
first" and "Review it as it is", and the quiet line "The Reviewer merges main into this branch and the review gates run again. Your
review starts after that." The approval has not started yet, so the approval bar is not shown. "Bring up to date first" (TK10): the tag
reads "Being brought up to date", the block reads "Your review starts when the branch is up to date." with the working mark and "The
Reviewer is merging `main`", then "Review gates" with each gate and "Waiting" (then running, passed), and the code's row shows only
"Build gates passed". There is still no approval bar. When the gates pass the review starts with the branch up to date. This is a step
before the approval, not work returned from it. "Review it as it is" starts the review on the branch as it is. A branch that is not
behind shows no block; the code's row then reads "Up to date with `main` · review gates passed", in the success style, with "at
`3f8e20`" where the person's own commits came after the gated commit (TK11, TK12).

**Notes (TK11).** The field is optional and nothing acts on it: the notes are a record kept with the ticket, for later sessions
(decision 128). Under the field, in every review, the quiet line "Kept as `code-approval-notes-N.md` when you approve, written or
empty." with N filled in (`code-approval-notes-1.md` at the first review, `-2` at the second). On "Approve the code" the notes become
the ticket's artifact `code-approval-notes-N.md`, N the number of this review: every review has its file, whether or not the person
changed the code or wrote anything, and an empty one is as good. The drawn notes: "I shortened the first retry delay from 1
minute to 30 seconds; most endpoints recover within that. I added a test that a delivery is parked after its fifth failed attempt, which
the tests did not cover yet." Their commits ("Start the retry delay at 30 seconds", "Test that a fifth failure parks the delivery",
by "You") stand in the commit list beside the Builder's and the Reviewer's merge commit.

**A second review (TK12), drawn for later, not built now (decision 128).** It waits for people to have an identity: forge knows one user
and cannot tell a second person from the first. Only with the dialog's switch on and only when the person changed the code at their
review. Another person reviews: "Review 2", the code's row "approved at review 1, today 12:10", "Review 1 started at `3f8e20` · changed
during it" with the fold "2 commits, 2 files" (the first reviewer's commits and files) and "Show the whole change: 6 commits, 4 files";
"Also available" adds `code-approval-notes-1.md`, written by the first reviewer, open. The history names who did each sign-off.

Forge keeps the commit the code was on at each of these moments (the Builder's, each review's, an agent's change at the merge, the
merged commit) in the ticket's `meta.json` (decision 131); no screen shows it yet.

**Asked again after the merge (TK13, decision 130).** Only where the agent's change at the merge is over the lines set in "Asked again
after the merge" (drawn 750). The same person, "Review 2". At the top of the code's row a quiet notice: "Main changed after you
approved. The Reviewer's conflict fix is over this board's line limit, so the code needs your approval again." Then "at `b6d102` ·
conflict resolved by Reviewer, today 12:24", "Up to date with `main` · merge gates passed", "Signed off at `e07b44` in review 1 ·
changed since" with the fold "2 commits, 2 files": "Merge main into frg-142-retry-webhooks" and "Resolve the conflict in the delivery
worker", both by "Reviewer", and "2 files changed by the Reviewer +612 −188". "Also available": `spec.md` and `code-approval-notes-1.md`
("written by you at review 1"). The field is empty. The history ends "You approved the code" and "Asked again · The Reviewer changed the
code at the merge; new version `b6d102`".

| Control | What it does | Disabled |
| --- | --- | --- |
| "Bring up to date first" | The agent that last had the code (here the Reviewer) merges the main line into the branch and clears up what that breaks; the review gates run again; the review starts after (decision 129) | Absent when the branch is not behind |
| "Review it as it is" | Starts the review on the branch as it is | Absent when the branch is not behind |
| "Open the diff" | Opens a read-only view of the change | Never |
| "Notes, kept with the ticket" | Optional notes, kept as `code-approval-notes-N.md` on approval, written or empty | Never; absent before the review starts |
| "Approve the code" | Takes the latest commit of the ticket's branch and signs the code off at it, the person's own commits included; keeps the notes, written or empty, as `code-approval-notes-N.md`; the ticket goes on to Airlock merge as the pipeline has it, or with the second review on and the code changed, to the second review (drawn for later, not built now) | Never; absent before the review starts |

## A ticket's artifacts (TK2, TK5, TK6, TK8)

FRG-142 while it builds: the title, "Building", "Builder", "Build phase", then "Artifacts", a table with the columns "File", "Delivered",
"Sign-off", grouped by phase ("Ticket", "Build"; a phase that delivers nothing has no group), then the group "After the merge" with what hooks after the merge deliver
(`changelog-note.md`, "Not delivered yet · Changelog note"). A ticket's life is defined by the pipeline, not by the merge: what a hook
after the merge delivers is an artifact of the ticket like any other, and a later hook after the merge may read it (decision 119).

| Row | Shows |
| --- | --- |
| Delivered | The file name as plain text, "Version `2b7e` · Spec, yesterday 15:40", where there are earlier versions the quiet link "2 earlier versions", and at the row's end the quiet action that opens it: "Open" (`Open spec.md`) for markdown, in the editor, read only once the artifact is past its step unless the ticket is rewound to it (decision 127). The drawn TK2 links the signed-off `test-criteria.md` to the editor that edits and signs off (ED3); that editor opens read only there, not redrawn; "Preview" for HTML, in its frame |
| Signed off | "Signed off by you at `2b7e` · yesterday 16:10" |
| Also available | A file nothing signs off, only shows: "Also available", as on the approval (`notes-risks.md`) |
| Kept by forge | `meta.json` and each `code-approval-notes-N.md`, in the Ticket group right after the ticket's own document (decision 138): "Kept by forge, today 10:41"; a notes file shows once its review has happened. No artboard draws them |
| Not delivered yet | The file name in muted ink and "Not delivered yet · Builder" (decision 69); a pattern adds what it expects: "Not delivered yet · Plan, at least one, at most 5", "Not delivered yet · Plan, any number" |

Before anything was delivered (TK5) the head reads "Writing the spec" over "Spec" and "Ticket phase", and every row is "Not delivered
yet": `spec.md`, `plan.md`, `illustration-*.html`, `notes-*.md`, `test-criteria.md` under Ticket; `architecture-report.md` under
Build; `changelog-note.md` under After the merge. Every ticket list keeps this order, the order of the pipeline (TK2, TK5, TK6, TK8). A
phase that delivers nothing has no group: Review, whose Reviewer and Re-review deliver nothing in the pipeline forge proposes (decision
124). The ticket itself holds no appended section, no hand-over and no review (decision 123); a file a board has the builder or a
reviewer deliver is an artifact like any other, in its phase's group.

### A ticket whose record is damaged (TK6)

A file was changed outside forge after its recorded version (decision 77). Over the table, `role="alert"` in the failure style:
"`test-criteria.md` no longer matches its record" over "Its content was changed outside forge after version `7d02`. Forge will not use
the file and does not take the change as an edit. Undo the change in the ticket's folder and forge uses it again." with the plain button
"Open the ticket's folder", which opens the ticket's folder. The row reads "Version `7d02` · Test criteria, today 10:27" and, in the
Sign-off column, the crimson tag "Damaged" alone; the box above says the rest. The head stays as the ticket's state is ("Building").

### A ticket whose hook could not run (TK8)

A hook that should deliver ended without delivering (decision 29). The head's tag is the ask, "Waiting on you" (`role="status"`), over
the hook's name and "Ticket phase". Over the table, `role="alert"` in the failure style: "Test criteria could not run" over "It
ended without delivering `test-criteria.md`. Nothing runs it again by itself: the ticket waits here until you run it again or move the
ticket past it." with "Move past Test criteria", a link, and the plain button "Run Test criteria again". The box is the one crimson
place: the row reads "Not delivered" in muted ink. `plan.md` there is Plan's own version, `8c3d` of today 09:05.

| Control | What it does |
| --- | --- |
| "Run Test criteria again" | Starts the hook again |
| "Move past Test criteria" | The ticket goes on past the hook without its file |

## Setting up a board (SU0 to SU7)

Five steps, one question each (decisions 82 and 139): Billing, Research, Constitution, Pipeline, Apply; then the pipeline in view
mode at version 1. No step sets up the agents (decision 86); the agent program is chosen behind Billing's "Change".

### The setup's frame

- The forge bar: the forge's mark and name, then the step indicator in place of the tabs, a `nav` named "Setting up the pipeline": the
  step names, no numbers. A finished step is a link with the green check ("Done:" for assistive technology); the current step has
  `aria-current="step"`, ink, weight 600 and the `--signal` underline; a later step is plain muted text. At the right "More for this forge",
  which holds "Stop the setup" and "Start over". The rail names the forge "Setting up".
- The main column: the question as the page title with a "?" beside it ("About <step>"), then the one answer area. No version tag
  stands beside the title (decision 113).
- The footer: "Back" (absent on Billing), the status "Draft saved", the reason the primary is disabled when it is, and the one primary.
- The agent's panel at the right on steps 1 to 4; Apply has none.

| Control | What it does | Disabled, and what it then says |
| --- | --- | --- |
| A finished step's link, "Back" | Opens that step as it was decided. Nothing is undone. A change there keeps the later steps' drafts; the agent is told what changed and may ask or propose again | Never |
| The primary "Continue to research", "Continue to constitution", "Continue to pipeline", "Continue to apply" | The next step | Until the pipeline agent finished its work for this step and none of its questions about it is open (decision 94): "The agent is still reading", "The agent is still writing", "Answer 1 question to continue", "Answer 2 questions to continue", "Start the agent again to continue". Billing: see there |
| "Answer" | Sends the picked answer | Until a letter is picked |
| "Send" | Sends the message | While the textarea is empty, the agent has not started, or it failed |
| "Start again" | Starts the agent again from the draft | |

The setup's draft (Billing, the findings and their corrections, the constitution draft, the proposed pipeline) is
kept in the board's store as the person goes and survives closing Gaia. Nothing reaches the repository before "Apply pipeline".

Coming back to a setup that was not finished (SU4c, decision 117) opens the step where the person left off, as it was left, with the
agent's open questions and the comments' states. Under the title a quiet line in muted ink, `role="status"`: "You left off here on 28
November." It offers no "Start over": that rare action stays in "More for this forge", where it asks in the danger strip.

### Billing (SU1, SU1b to SU1d)

"How are your agents paid for?" The fact line "Agent" "Claude Code" with the graphite tag "Found" and "Change" ("Change the agent", a
bordered small button, which opens the vendor and program choice in a dialog). Then the radio group "How agents are paid for":

| Option | Text | Field |
| --- | --- | --- |
| "Subscription", tag "Default", chosen | "Agents run on this machine's Claude Code login. Usage counts against the plan's limits." | |
| "API key" | "Billed to the API key in Hephaestus's environment. The key is never stored." "Read from `ANTHROPIC_API_KEY`" | "Cap per launch" "US$", placeholder "none", "Optional"; disabled while Subscription is chosen. Empty is valid and means no cap |

The panel: "Not started" and the one line "It starts when you continue."; the composer is disabled. Primary "Continue to research".

Billing refuses in place, one state each:

| State | Shows | Continue |
| --- | --- | --- |
| No agent program found (SU1b) | The fact reads "Agent" and "No agent program found" in crimson after the refusal mark, with "Change"; the radio group is disabled and muted | Disabled: "Install Claude Code to continue" |
| API key chosen, `ANTHROPIC_API_KEY` not set (SU1c) | Beside "Read from `ANTHROPIC_API_KEY`" the crimson tag "Not set", under it "Hephaestus's environment has no `ANTHROPIC_API_KEY`. Set it and restart Hephaestus." | Disabled: "Set the API key to continue" |
| An invalid cap (SU1d) | The field (here `0`) outlined in crimson with `aria-invalid`, under it "Enter an amount above 0, such as 5 or 2.50." | Disabled: "Fix the cap to continue" |

A billing change applies to the next agent launch; going back to Billing starts no second agent.

### Research (SU2, SU2b, SU2c)

"Did the agent read your repository right?" The list "What the agent found": six layers, each a fold with its count and a one-line
summary: Stack, Scripts (open first), Conventions, Continuous integration, Notes, Layout. A finding shows its name and meaning, the
command and the file it came from in mono, the verdict tag ("Can be a gate", "Not a gate", "Unsure") and what it needs ("Needs network",
"Needs Redis"), and "Not right" ("Tell the agent the e2e finding is not right").

- Finished (SU2): "Proposal ready", the agent's message "I read 23 files and ran nothing. Four of the six scripts can be gates. Tell me
  what I got wrong."; Continue enabled.
- "Not right" (SU2c) puts the chip "About e2e" in the composer, with "Remove About e2e"; the person writes the correction ("It also needs
  Redis, see docker-compose.yml.") and sends it. Until it is sent nothing else changes and Continue stays enabled.
- Once sent, the row shows "Rechecking" with the graphite ring in place of "Not right" until the agent records the corrected finding. The
  agent is then "Working" and Continue waits.
- Running (SU2b): "Working"; the layers found so far, then the row "Still reading" with the working icon; "Not right" already works;
  Continue disabled, "The agent is still reading". Before the first finding the list holds only "Still reading".

### Constitution (SU4, SU4b, SU4c)

"Are these the rules every agent works by?" The editor, `forge/constitution.md`, `9b3e`, "Draft saved", the view switch; no sources and
no "Read by" (decision 89). Comments carry their states ("C2 · answering", "C1 · applied", "C3 · waiting"). The panel: "1 question for
you", "Ask first" | "Auto-apply", the comment anchors, the activity "Reading `apps/admin` for C2", the question "About a rule under
Conventions": "Are prices whole cents in the admin app too?", "a Yes, everywhere" (Recommended), "b Only in the storefront". Continue
disabled: "Answer 1 question to continue".

Before the first draft (SU4b): the bar holds `forge/constitution.md`, the muted word "Drafting" in place of version and status, and
the view switch disabled; the editor the line "Writing the first draft"; the panel
"Working"; Continue disabled, "The agent is still writing".

### Pipeline (SU5 to SU5f)

"Is this how every ticket should travel?" with the tag "Proposed", and "Artifacts", "Board artifacts" and "Gates" at the right of the same
title row, as in view and edit mode. The page is edit mode with its dialogs, except: no tag "Draft · from version N"; the footer is "Back",
"Draft saved", the reason and "Continue to apply" (no "Update pipeline", no "Discard changes", no menu); the right column is the agent's
panel, and a panel opened by "Artifacts", "Board artifacts" or "Gates" takes its place with the back button "Pipeline agent" (SU5b, SU5f). A
row that a question is about carries the `--signal` ring.

- The panel (SU5): "2 questions for you"; the agent says which instructions it copied and why ("Every agent works by forge's default
  instructions. I copied the builder's and the reviewer's: the builder now runs the typecheck before it finishes.") and what it
  proposed ("Proposed from the research: lint, typecheck and test as gates, and an architecture check from CONTRIBUTING.md."); the
  questions "About `e2e`" ("`e2e` did not finish within the benchmark's 120 s. Run it as a merge gate?", "a Yes, at merge only"
  Recommended, "b Leave it out"; its subject opens the Gates panel) and "About Architecture check" ("When the check finds a problem,
  should it send the work back?", "a Yes, at most 2 times" Recommended, "b No, it only reports"). Continue disabled: "Answer 2 questions
  to continue".
- One answered (SU5d): the first question is an answered group with the follow-up "e2e now runs in Airlock merge only."; the head "1
  question for you"; Continue disabled, "Answer 1 question to continue".
- Both answered (SU5e): the second follow-up "Architecture check returns the work at most 2 times."; the head "Proposal ready"; "Continue
  to apply" enabled.
- The Gates panel (SU5b) and the Artifacts panel (SU5f): as the panels say for setup.
- The agent failed (SU5c): head "Failed"; the failure "It ended before it finished the proposal." "What it proposed so far is kept in the
  draft." with "Start again"; the composer disabled; the page shows what it proposed so far; Continue disabled, "Start the agent again to
  continue". "Stopped" (after "Stop the setup") is the same with the word "Stopped".
- While the agent still proposes: head "Working", rows appear as it proposes them, Continue disabled: "The agent is still proposing".

### Apply (SU6, SU6b, SU6c, SU6d)

"Apply this pipeline?" The facts, all open: "Commits" "3 files, as one commit to `main`" with `forge/constitution.md`,
`forge/agents/builder.md`, `forge/agents/reviewer.md`; "Pipeline" "Becomes version 1"; "Tickets" "Kept on this machine in
`.forge/tickets/`, not in git"; "Stored in" "Files" with "Change" ("Change where artifacts are stored"), which opens the storage dialog
over the step (SU6b). Primary "Apply pipeline". No agent panel: the agent's part ends with the proposal (decision 89).

- Applying (SU6d): the primary keeps its place and width, muted, `aria-disabled` and `aria-busy`, and reads "Applying" after the
  ringless working icon in the label's colour. "Back" is disabled too (decision 122), and so is "Change" of Stored in; the finished
  steps of the indicator are plain text, not links. The rest of the step is unchanged.
  If `main` moved since the snapshot, forge applies on the new `main` by itself. Then SU7.
- Refused (SU6c): above the footer in the failure style, `role="alert"`, the step left as it was and "Apply pipeline" enabled again:
  "Not applied: `forge/constitution.md` already exists on `main`" over "Forge did not write it. Move or remove it on `main`, then apply
  again. Nothing was committed." The other refusal: "Not applied: Team database is not installed on this machine" over "Install it, or
  choose Files with Change. Nothing was committed."

### After setup (SU7)

View mode at version 1, the footer note "Version 1 · applied just now", the forge's tabs back in the forge bar, the rail row back to its
usual form. The setup leaves nothing behind.

## Help texts

Each "?" opens a toggletip with these words.

| "?" | Where | Text |
| --- | --- | --- |
| "About file names" | Delivers, every dialog | "The file it writes; `*` matches any characters, as in `notes-*.md`." (drawn, PD3) |
| "About when it says no" | Hook dialogs | "Never blocks: the ticket goes on. Returns the work: the work goes back to the agent that last worked on the code, at most the times set; past that the ticket is parked. Halts for you: the ticket waits until you decide." |
| "About how the plan is made" | Plan | "Alone, the planner reads the ticket and a snapshot of the code, and you read the plan when it is done. In a conversation, you lead and close it; the planner drafts." |
| "About how the spec is made", "About how the ticket is made" | Spec, Ticket | Not drawn: the plan's text with the agent for the planner and the spec or ticket for the plan |
| "About the order of the gates" | Gate steps | "The gates run in this order; each must pass." |
| "About the folder" | Gate, prepare step | "The folder the command runs in. Empty, the project's folder; a folder that starts with `/` is taken from the repository's root." |
| "About the fix command" | Gate | "A command that repairs what the gate finds, such as a formatter. Hephaestus never runs it; the agent that gets the red work back is given it." |
| "About the files that define the gate" | Gate | "The files that decide what the gate checks, such as its config. A ticket whose commits change one of them must name it." |
| "About how the script reads them" | Reads, a script hook | "Forge writes these files to a folder under .forge/tickets/ before the script starts and passes their paths as arguments." (drawn closed, PD3, PD28) |
| "Where other storage comes from" | Storage dialog | "Other storage is installed on this machine, never in the repository. What it needs to connect stays on this machine." |
| "About billing" | SU1 | "Every agent of this forge is billed this way, the pipeline agent too. You can change it later in the forge's settings. When you continue, the pipeline agent starts: it reads a snapshot of main and tells you what it found." |
| "About the research" | SU2 | "The agent read the repository and ran nothing. Mark what is wrong; it reads the files again." |
| "About the constitution" | SU4 | "Applying commits it to the repository as `forge/constitution.md`. Edit it here or ask the agent." |
| "About the pipeline" | SU5 | "The agent proposed this from the research. Change any step or hook; nothing runs until you apply." |
| "About applying" | SU6 | "Applying commits the files above to main as one commit and saves the pipeline as version 1. The pipeline agent stops." |

The page's help panel behind "Help" holds the terms and the keys for moving a hook (see "The help panel").

## Rules

### The draft

- Everything changed in edit mode is one draft: steps, hooks, gates and their definitions, prepare steps, copies of instructions and their
  edits, the constitution's edits, and the storage choice (decisions 92, 118). It is kept in the board's store and survives closing Gaia.
- A dialog's primary writes into the draft; the editor's "Draft saved" is the draft. Nothing reaches the repository before "Update
  pipeline", which applies the draft as the next version and commits the changed board artifacts (`forge/constitution.md`,
  `forge/agents/<name>.md` added, changed or removed) in one commit. "Discard changes" drops all of it.
- Setup works the same way; "Apply pipeline" commits and makes version 1.
- "Roll back" applies an earlier version as the next version, and discards the draft's changes after the warning (decision 110).
- A ticket keeps the hooks it entered a hook point with; the next version applies from a ticket's next hook point, and a route change to
  tickets committed afterwards (decision 43).

### When the primary buttons are enabled

| Button | Enabled |
| --- | --- |
| "Update pipeline" | The draft differs from the applied version, no dialog is open and no update is on its way. Disabled with nothing changed: "Nothing changed yet" |
| "Discard changes" | The draft differs from the applied version |
| A dialog's "Save", "Add hook", "Add gate", "Add prepare step" | No refusal stands in the dialog; an approval's or a hook done by you has a file to sign off; a new hook has a name; a new gate or prepare step has a name and a command. The storage dialog's: the choice differs from the one in use. While disabled, the reason stands before "Cancel" |
| "Continue to …" | The pipeline agent finished its work for the step and none of its questions about the step is open; Billing: its choice is valid |
| "Apply pipeline" | Always, but while it applies; "Back" is disabled then too |
| "Roll back" | Always; it applies an earlier version as the next. With a draft it is the crimson confirming button of the danger strip |
| "Sign off all" | A file of "You must sign off" is still open and did not change while the screen stood open. Disabled where each file still open changed: "Each file still open changed: look at it and sign it off by itself" beside it |
| "Sign off test-criteria.md" | No edit of the editing agent waits |

### Names and limits

| What | Rule |
| --- | --- |
| A step's, hook's, approval's name | Not empty after trimming. Names may repeat (decision 103); where a list shows a name outside its phase and it repeats, the phase is added: "Lint check, Build" |
| A gate's name | Not empty; may repeat (decision 103) |
| A Delivers file name | Letters, digits, `.`, `-`, `_` and `*`, where `*` stands for any characters; no `/` (forge names the folder, decision 64); not empty. It is no regular expression (decision 63) |
| Two Delivers entries | Within one list two entries may match the same name, and a file belongs to the first it matches; an entry an earlier one fully covers can never match and is refused (decision 155). A name another row delivers is refused in the dialog; two rows whose entries could deliver a common name are refused by "Update pipeline" at the later row, with an example name (decisions 66, 156) |
| "at most" | Shown for "At least one" and "Any number"; a whole number of at least 1; empty means no limit |
| A bound | A whole number of at least 1, with no upper limit (decision 106): turns for an agent (new hook 20; drawn Spec, Ticket, Plan, Reviewer and Re-review 40, Builder 60, Changelog note 10; over 200 the quiet warning, PD30), minutes for a script (new hook 1, decision 105; drawn 10 and 1) |
| A return count | A whole number of at least 1, no upper limit (decision 31); 2 for a new hook (decision 54); drawn 3 for each gate step |
| A re-review threshold | A whole number of at least 1, in lines, no upper limit; drawn 750 on Re-review and on Airlock merge. Airlock merge's is disabled while Review is off (decision 121) |
| The threshold for asking again after the merge | A whole number of at least 1, in lines, no upper limit; starts at the value of Airlock merge's re-review threshold, drawn 750 (decision 130) |
| The network | On names at least one domain (decision 107) |
| An approval | At least one file to sign off; a file is in "You must sign off" or "You also see", never both (decision 102) |
| A hook's "May change the code" | Only a hook done by an agent, after the build or after the review (decisions 116 and 163) |
| A gate's folder | A folder of the project, or of the repository when it starts with `/`; no `..`, drive or backslash |
| A folder a gate writes | Absolute or under `~/`; never a folder of programs or on Hephaestus's search path |
| A command | Not empty |
| A secret | The name of an environment variable of this machine; only for a script hook that gets no snapshot of the code |
| A hook after the merge | Never blocks (decision 23) |

### Refusals: in a dialog, or by "Update pipeline"

A dialog refuses in place what it can see alone (decision 96). Drawn: the file name another step delivers (PD6), the network without a
domain (PD31), an approval without a file to sign off (PD25); the other messages take the same form:

| Refusal | Field message |
| --- | --- |
| An empty name | "A name is needed." |
| An empty command | "A command is needed." |
| A bound, a return count, a threshold or "at most" under 1 | "Enter 1 or more." |
| A file name another step or hook delivers | "`spec.md` is already delivered by Spec." |
| A file name with `/` or another character not allowed | "A file name holds letters, digits, `.`, `-`, `_` and `*`, and no `/`." |
| The same name twice in the dialog's Delivers | "`notes.md` is listed twice." |
| Removing a Delivers entry a later step uses or an approval names | Under the row, the row kept: "Used by Builder and Approve the plan and test criteria. Take it out there first." |
| The network on without a domain | Under the chips, `role="alert"`: "Name at least one domain"; before "Cancel" "Name a domain to save" |
| An approval with "You must sign off" empty | Before "Cancel": "Choose at least one file to sign off" |

The primary's reason before "Cancel" names the field, without a full stop: "Change the refused file name to save", "Change the refused
name to save", and so on.

"Update pipeline" refuses what only shows across the whole pipeline (decisions 23, 57, 67): a reader of something no earlier step or hook
delivers, a hook with a secret that reads code, a blocking hook after the merge, a hook set to return the work that reads nothing its phase
delivered, an entry of Delivers an earlier entry of its list fully covers (decision 155), and two rows whose Delivers could deliver a
common name, at the later row with a name both match (decision 156). Nothing is applied. Each refusal shows at the row it concerns, that row outlined in crimson, as a failure box under it (PE6):
"Nothing delivers `changelog-note.md` before the merge" over "**Approve the code** still shows it. Take it out there, or move Changelog
note before it." with "Edit approval", which opens that row's dialog; and beside the footer's buttons "Not updated: 1 problem, at
Approve the code". The example is a board that shows `changelog-note.md` at Approve the code and has its hook Changelog note run after
the merge, so nothing delivers the file before the approval.

### What happens to readers

| Change | Result |
| --- | --- |
| A Delivers entry removed in its dialog | Refused in the dialog while a later step uses it or an approval names it |
| A hook that delivers removed ("Remove hook") | Asks nothing; its readers then read what nobody delivers, and "Update pipeline" refuses at each reader's row |
| A step or phase switched off, or a route that drops it | What only it delivers is kept and dormant: a reader reads nothing from it while that is so, and an approval does not ask for it. "Update pipeline" refuses only a name no row delivers at all, or delivers only later (decision 174) |
| A hook moved after an approval that signs off what it delivers | Refused in place on the drop (PE5) |
| A hook moved after a step or hook that reads what it delivers | "Update pipeline" refuses at the reader's row (PE6) |
| What a list control offers | Only what is delivered before its step; what is delivered after is shown and disabled |

## States without an artboard

These states are specified above in words and have no artboard.

| State | Where it is specified |
| --- | --- |
| The Details of every row but the seven drawn open; "May change the code" in Details when on | Details |
| The list control's menu with nothing left to add, "Nothing earlier left to add"; a name with its phase added ("Lint check, Build") | The list control |
| "Add an artifact" adding an empty row; the line "The instructions do not name `<file name>`." | Delivers |
| "Add a domain" as a text field; "Add a secret" as a text field | The network control; the fields of a step's and a hook's dialog |
| The network refusal in a hook's or a prepare step's dialog (drawn in a gate's, PD31) | The network control |
| The menu "More for this pipeline" with "No earlier version"; an earlier version opened from edit mode; the rollback question without a draft | View mode |
| A phase that is off, in view mode | View mode |
| The help panel in edit mode and in setup | The help panel |
| A Board artifacts row of instructions open; the Board artifacts panel in setup | The Board artifacts panel |
| A board document opened read only from view mode | The markdown editor |
| An earlier version of a board document, its menu and its strip (decision 136) | The editor bar |
| "Edit approval" for Approve the ticket; "Edit hook" for an existing hook done by you; an approval's refusal with no file to sign off in "Edit approval" | Approvals; Hooks |
| "New gate" from the Gates panel, "Runs in" reading "Not placed yet" | Edit gate and New gate |
| "Add a prepare step" with its fields filled | Edit prepare step and Add a prepare step |
| The storage dialog's Save on a board without tickets | Where tickets' artifacts are stored |
| Every dialog refusal but the three drawn | Refusals |
| "See what changed" with the toggle off | What changed in forge's default |
| A ticket's artifact after it was signed off in the editor | A ticket's artifact |
| A ticket's artifact past its step, opened read only (decision 127) | A ticket's artifact |
| The setup's "More for this forge" menu: "Stop the setup", "Start over" | The setup's frame |
| Coming back to a setup at another step than Constitution | The setup's frame |
| The dialog behind Billing's "Change" | Billing |
| Research: "Rechecking" after a correction is sent; "Still reading" before the first finding | Research |
| The pipeline step while the agent still proposes; "Stopped" | Pipeline |
| Apply refused because the chosen storage is not installed | Apply |

## Open, for the owner

Nothing is open. The points this section held are settled: a pipeline per app and package is a later round of its own (decision 139);
"May change the code" only after the build and after the review, a rollback recorded as the next version, "Command" on a hook's runner
card, "Add context" offering artifacts only, an open row's names folding its Details open, and the approval of the code as the screens
draw it (decision 163); the panel's name "Board artifacts" (decision 171); and the four dark colour points of `dark-mapping.md`,
"Held for the owner": every selection ring `--signal`, the failure tint and edge solid `#483238` and `#8f3c53`, the crimson `#ec4274`
(decision 163), and the primary button kept at `#e15306` (decision 171, under "Deviations from the guidelines").

## Deviations from the guidelines

- **The count pills keep the orange number** (2.65:1 on its 8 percent tint), under the 4.5:1 for text (FC7). The owner accepted it in the
  colour review of 29 November and again on 30 November (decision 98): one orange marks what waits on you everywhere, and the ring and the
  rail's count say it too. Its tokens are `--count-pill-ink` (`--signal`'s orange in light, #fa8c58 in dark), `--count-pill-tint` (that
  colour at 8 percent) and `--count-pill-edge`; on the rail's hovered row it reads 2.42:1 in light, and in dark it holds 4.5:1 but on a
  selected table row (4.24:1, 2.58:1 in light). The library's warn `CountBadge` is this pill on every screen.
- **Selection takes `--signal`, not the link token** (decision 61): the selected runner and choice, the radio dot, the pressed panel
  button, the selected segment and the open row of a side panel. A hook a refused move returned to takes the same orange ring, the 2px
  `--selection-ring`, not the crimson one (decision 163): it marks where the hook is, and the refusal says the move failed. This changes
  FC2 of the colour guidelines; link text keeps the link token.
- **The dark link is #ff914c,** not the mapping's #ff7a2e, an argued exception beside decision 171's button: link text must hold 4.5:1
  on every ground it meets, and at #ff7a2e a link on a hovered row reads 4.35:1, while #ff8136 still falls under on a dialog's hovered
  row (4.11:1) and on a warn tag in a dialog (4.36:1). #ff914c, along the same hue, is the first value that holds all of them (4.57:1
  and 4.85:1). Unlike the button, it keeps the floor and gives up the mapping's value.
- **The dark primary button keeps #e15306,** white on it at 3.86:1, under the 4.5:1 for text (decision 171): Forge's orange stays the
  orange of the one primary, an argued exception held by name beside the light button's 3.31:1.
- **The dark runner card keeps the mapping's soft fill** (rgba(250, 140, 88, 0.08)) under the `--signal` ring; a plain checked choice takes
  the ring and no fill, and the light runner card draws no fill, as before.
- **A ticket's artifact keeps the page's bar, not ED3's footer** (ED3, ED7): the breadcrumb runs to the file's name, the bar holds the file,
  its version, "Saved", the toggle "Changes since", the view switch, the comments and the one primary, as the spec's and plan's page
  always had it. "Back to the ticket" is the breadcrumb's ticket. The changes are drawn in Preview after the lines they touched, each line
  with its sign ("+", "−", "~" with "was:" and "now:"); Code carries each sign in its gutter, beside the line's number, with what a
  changed line was in its title and words, and Split draws Preview's marks in its preview; both drop them while User's text differs from the saved one. Compact and Clear stand under the head of
  the Spec, Ticket and Plan agents' panel (decision 170); the editing agent of any other file has neither.
- **The phases carry colour:** a 4 px bar and a light wash (decision 60), for a screen whose structure is the phases; an argued deviation
  from a neutral base. Their values are entered in the guidelines as drawn (decision 98).
- **The dark theme's greys are lighter than the decided values** (page `#202020`, area `#272727`, step `#2f2f2f`, dialog `#363636`), so
  the nested areas stay apart (about 1.1:1 per step, where the decided values merged at 1.05:1); the phase colours are tuned so review and
  merge differ in lightness too.
- **"Remove hook", "Remove gate" and "Remove prepare step" are graphite text,** not crimson: crimson is a failure, a removed line or the
  confirming button of the danger strip, as "Discard" in PE7 and "Roll back" in PV6 are.
- **The help panel lies over the page's right edge,** the library's side panel as the Artifacts, Board artifacts and Gates panels are,
  not a column that narrows the phases: the panel is read beside the pipeline for a moment and closed, and the phases keep their width.
- **"Folder" stands beside "Name", before "Command"** in "Edit gate", "New gate", "Edit prepare step" and "Add a prepare step", where
  decision 90 lists a gate as name, command, fix command, folder. The folder is where the command runs, so it is read first: go there,
  then run this. Name and folder are short and share a row; the command gets the full width.
- **"Signed off at" and "Also available at" are read from the lists of each approval that is on and each hook done by you,** and
  `code-approval-notes-*.md` is also available at Approve the code, whose fixed row shows the notes. A closed row shows its line cut
  short with its whole text on hover; the open row shows every name.
- **The Ticket step's model and effort read as text, "Opus · high",** since the forge keeps the pair it stores for that step.
- **A step's "Instructions" buttons are quiet buttons,** not links: "Copy and change", "Back to forge's default" and "Open" carry the
  agent in their names for assistive technology ("Copy and change the plan instructions"), which the library's text button cannot.
- **Removing a Delivers entry a later row reads is refused by the forge on Save,** in its words in the dialog, not in place under the
  row before Save; the row is gone from the form until the dialog is closed or the entry added again.
- **A Context entry whose only deliverer is on the route not taken reads "Delivered by nothing on this route",** kept and dormant
  (decision 174), and Details read the bound of Spec, Ticket and Plan as "75 turns until it first delivers" (decision 170).
- **A hook dialog's Instructions show the document's path, `forge/agents/<hookId>.md`,** with "Open", or "Write" where it has no
  instructions yet; a hook not added yet reads "No instructions yet" with no "Write": its instructions are written once "Add hook" placed
  it, since Gaia reserves no hook id for a dialog on its way to the editor. "Update pipeline" refuses an agent hook whose document is
  missing, at its row, in forge's words, with "Write" in the box (decision 178), which opens the hook's instructions in the editor.
- **A hook's own instructions are named by the hook in the editor bar,** "Architecture check instructions", with their path under
  "Stored at" in the Board artifacts panel, where the bar names a board artifact by its stored path: the hook's id in the path means
  nothing to the person.
- **The editor saves a board document on a pause in typing and on leaving the field,** as a ticket's file does, each save one edit of the
  draft; the bar reads "Draft saved" once the draft holds a text of it. A document opened read only from view mode has a quiet "Back" in
  the foot, which no artboard draws.
- **An open Board artifacts row says who applied its version beside it,** "`9b3e` · applied by you with version 3", "committed
  outside a version by Alex Example" with git's author for a commit no version made, and "changed in the draft, not applied yet" in edit
  mode (decision 153); PE14 draws the version alone.
- **An earlier version of a board document is listed by its version and the stamp it was applied at,** "`a71f` · applied 2026-11-03
  09:00", and a commit no version made by git's author and its time, "`a71f` · committed outside a version by Alex Example, 2026-11-03
  09:00".
- **A gate step's Details list its gates with their typical time as chips,** "lint · 9 s", and a gate step that is off reads "Off" with
  its Details shut; Airlock merge with "Run merge gates" off reads "Runs no merge gates".
- **The Gates panel and the gate dialogs differ in four words:** a total with no time "–", the gate's domains in setup in place of
  "Yes", "Every gate runs here" as the empty line of "Add a gate", and "No gate placed" for an empty gate list. "Also takes it out of
  Merge" stays a muted line at the end of the dialog's body, not beside "Remove gate" in the foot: the dialog's shared frame takes no note
  beside its remove action.
- **An approval's "You must sign off" never offers `constitution.md`,** where the menu's table offers it like any entry: the forge
  refuses the constitution to be signed off, so only "You also see" offers it. A hook done by you after the build also offers "The code
  of the ticket", in words with the source "The ticket's branch", in both lists.
- **A hook done by you cannot be picked after the merge:** its card "You" is disabled there, as the forge refuses it, and a placed one is
  never offered a drop line there.
- **An approval's row and a hook done by you show their lists in Details** ("You must sign off", "You also see", "Show me"; Approve the
  code with its fixed rows leading them and "Asked again after the merge"), as every row's Details show its dialog's settings.
- **"A snapshot of the code" stays in every hook dialog but is disabled where no code exists yet,** with "No code exists before the
  build." (PD26 draws it enabled); "May change the code" is offered after the build and after the review only (decision 163), and a
  choice of "When it says no" the hook point does not offer is disabled with its line, "After the ticket, a no can only halt for you."
  after the ticket (decision 167).
- **A refused move's box titles the refusal in Gaia's words, "<Hook> can't go <hook point>", over forge's sentence,** not the
  design's second line, which forge does not word.
- **"Update pipeline" refused at a row shows forge's sentence alone in the box under the row,** with no title of Gaia's, since forge
  refuses one problem at a time in one sentence.
- **A ticket standing at a hook point while its hooks run is headed by its hooks' names over the hook point's phase,** "Architecture
  check, Post to #storefront" over "Build phase", and one done on the main line by "Done on main" with no phase; no artboard draws either.
- **A markdown artifact opens read only, drawn from its text in a sandboxed frame,** as a ticket's description is; the editor that edits and
  signs off a ticket's artifact (ED3) comes with the markdown editor's later stages.
- **"Run <hook> again" asks why, as "Move past <hook>" does,** where TK8 draws a plain button that starts the hook at once: forge keeps
  why in its log for both moves and refuses either without it (decision 12). Each opens one row under the alert, "Why" with its
  confirmation and "Cancel"; forge's refusal stands beside the confirmation.
- **A hook that said no and halts for you shows the same alert as one that could not run,** titled "<Hook> said no" over its findings,
  with the moves forge takes on it; no artboard draws it.
- **A ticket's form lists its hook points under "Hooks",** each placed passed, waiting here or ahead, and at the one it waits at each
  hook's standing, runs and moves by hand; no artboard draws it. The form reads every hook point from the ticket's own lists, with its
  artifacts, again each time the ticket moves on, and from the applied version only until that read answers, when it fails, or where the
  board has no reader; the artifacts page and the approvals read every list and name from the ticket's own version too.
- **A ticket at an approval is shown on its artifacts page,** the page a ticket waiting on you opens on, with the whole list one press away
  under "All artifacts of the ticket", folded: the approval asks only for its own files, and the list keeps every other file in reach.
  The ticket's form leads there with "Sign off the files" in place of "Open the artifacts" while the ticket waits for your sign-off.
- **"Made from" names every file the run read beside the ticket's version,** "Made from: ticket version `2b7e` · `plan.md` version `4f1c`
  · main at `3e1b77`", read from the first file to sign off that a run made; an approval of files no run made shows no line.
- **"Sign off all" names each open file at the version on screen,** not every open file at whatever version is current, so a file
  that changed before the board brought it is refused as "Sign off" refuses it, and one the page already shows as changed is left out:
  it waits for its own "Sign off" once you looked at the new version. Where each file still open changed, "Sign off all" is disabled
  and says so beside it.
- **The tag's age is the inbox's, "Waiting on you · 2h 0m",** in its two largest units, not "2h".
- **The findings go to the agent that made the first file the approval signs off:** "Send findings to the planner" for the plan, "the spec
  writer" for the spec and "the ticket writer" for a ticket; an approval of files no agent step made has no findings control.
- **"Sign-offs on this ticket" lists every sign-off, edit, new version and withdrawal of the ticket's files,** oldest first; a new version
  "asked again" where an earlier version of that file was signed off.
- **The painted TK1 shows its previews folded:** a server render draws no frame, so the illustration and the notes stay folded there.
- **A ticket's form shows the answered questions and the waived Acceptance items** under "Answered questions" and "Waived", each answer
  with where it was asked and when, each waiver with its reason, or "Waived in the ticket" where the ticket's text marks it; no artboard
  draws them.
- **"Open the diff" folds the diff open under the code's row,** file by file as git's text with each line's sign, and "Close the diff" folds
  it away, not a view of its own: the change is read beside its commits and files.
- **Being brought up to date lists each gate with how it stands, "Waiting", "Running", "Passed", "Failed" or "Could not run",** with a
  dashed ring, a ring, a fill and a crimson fill, and a stalled bring-up lists them in its box; where forge lists no gate, the line "Then
  the review gates run again." names their phase. Where the Review phase is off the Builder brings the branch up to date and the build's
  gates run again; where that phase places no gate, none run, and the screen names none (decisions 129 and 163).
- **Approving with a fact to confirm opens one question under the field,** naming each fact (the uncommitted paths in forge's worktree of
  the ticket, a commit that does not descend from where the review started), with "Approve anyway" and "Cancel"; "Approve the code"
  itself is never disabled. A fact forge names that the board did not show yet opens the same question.
- **A stall reads "Could not bring up to date"** in the failure box over the list, why the agent ended, "Run again" and "Review it as it
  was before"; going back asks once, naming the paths it drops, where forge finds uncommitted changes. An abandoned bring-up reads its
  reason, where the branch went back to, the commits taken off and the paths dropped, above "You must sign off".
- **Who made a commit reads as the ticket's runs name it:** the step, hook or agent ("Builder", "Reviewer", "Merge main into the tree",
  "Airlock merge", a hook's name), "You" for a person's at a review, and git's author for a commit no run made.
- **The Kanban leads each lane with the tickets at Approve the code, "Waiting for User's approval of the code",** where it led the Merge
  queue with the tickets waiting for User's accept.
- **The setup's steps stand in the Focus layout every pipeline page shares:** the main column beside the agent's panel as a card whose
  width User drags, over the footer bar that runs under both, where the artboards draw the panel as an edge-to-edge column and the footer
  under the main column alone. The Pipeline step keeps edit mode's layout, the panel at 380 px beside the phases. One frame for every
  pipeline page keeps a step from moving its parts as User walks from one to the next.
- **Research has five layers, with no "Layout":** forge records no layout finding, so a sixth fold would always read "None found".
- **The phases stand in a column of at most 960 px, with "Artifacts", "Board artifacts" and "Gates" at its right edge,** where the
  artboards stretch both across the page: a row's Details and its name stay within one reach of the eye on a wide window, and the panel
  buttons stay over the phases they open panels on.
- **Details are the library's fact grid, two columns under micro-caps labels,** where the artboards draw three columns under sentence-case
  labels; the grid is the one look of label over value on every screen of Gaia. Delivers there names each file alone; what it expects
  ("Exactly one") is read in the step's dialog and in the Artifacts panel.
- **A row's fold reads "Details" beside its chevron,** where the artboards draw the chevron alone: the word says what the fold holds,
  and the button keeps its name "Details of <name>" for assistive technology.
- **"Forge settings" is the last item of "More for this pipeline",** under a line after the earlier versions, a place no artboard draws:
  the forge's settings (the agent, its program and its tools, and the billing the setup asks "can be changed later") had their one
  standing entry in the flow the pipeline page replaced, and the menu is where the page keeps what is reached now and then.
- **A prepare step whose newest run could not run says so, "Could not run last time",** under its typical time in the Gates panel, a
  state no artboard draws: forge tells a step that could not run (no shell, no command, a signal) from one that failed, and it is never
  red.
- **A prepare step shows no time before any run,** where the Gates panel's artboards draw "Benchmark time:" "12 s" "benchmark": the
  pipeline agent's benchmark times the gates only, and forge records no time of the prepare steps it runs for it.
- **An Apply forge refuses at once reads forge's own sentence, whole, in the failure box,** "Pipeline setup S1 was not applied:
  `forge/constitution.md` already exists on the main line…", with no title of Gaia's over it (rule 4, decision 45); a commit forge
  refused later reads "Not applied:" with its reason. The box stands under the facts it is about, not against the footer, and the facts
  are the library's fact table, not SU6's bordered card.
- **"Help" in the brand bar is a disclosure with no pressed ring:** it says `aria-expanded` and names its key, `aria-keyshortcuts="?"`; the
  library's button draws the pressed ring for a toggle only, and the panel shows it is open.
- **The setup's Constitution offers no "Ask first" | "Auto-apply":** forge refuses the agent beside a document while a setup is open, and
  the setup's agent writes its draft itself; the panel is the setup's.
- **A comment is made on a selection in Preview and in Split's preview, not in Code,** and the setup's composer names it "Comment on line
  9" with "Remove Comment on line 9"; it is sent as the editor sends a comment.
- **Beside a board document the panel shows no "N questions for you",** since forge serves that agent no questions, and an agent between
  turns shows no state word.
- **A question about a rule of the constitution names the rule as plain text,** not a link: the editor finds no rule by its name, so
  there is nothing to open. A row, a gate and a finding are links.
- **A launch forge refused shows "Not launched" with forge's reason under the step's title on every step the agent works at,** with the
  way to fix it and "Look again", beside the panel's "Failed".
- **"Move past <hook>" is a ghost button, not underlined link text,** where TK8 draws a link: it opens the "Why" row in place and sends a
  command, so it is a button, as every move by hand on the board is.
- **"Being brought up to date" takes the accent tone of a ticket under way,** where TK10 draws a neutral tag: the ticket's state pill reads
  the board's state tones on every screen, and the work runs now.
- **"Changes since" shows a changed line whole, the old struck through and the new underlined,** where TK1 and TK3 draw the unchanged words
  once: the page compares lines, not words, so a changed line is never read as part of another.
- **The ticket's screens stand under the board's own head** (the forge's bar, "Agents at work" and the tab row, as B1 and
  `Forge.dc.html` draw it), where TK1 to TK13 draw a one-line head with the tabs beside the forge's name: the board's head is one part on
  every tab, and the ticket's artboards do not redraw it.
- **The ticket's form at a hook wait keeps forge's display state on its state pill and card** ("Awaiting merge" for a reviewed ticket
  whose hook after Approve the code said no), where the artifacts page heads the same ticket "Waiting on you": the form shows the ticket's
  state, and its "Hooks" block says "Waiting here" at the hook point; no artboard draws the form.
- **The editor's agent panel keeps a short conversation at its foot,** over the composer, newest last, where ED3, ED7 and the spec
  editor's artboards start it at the panel's top: the panel opens at the conversation's end, as every chat of the board does.
- **The agent's proposed edit stands on its line in Preview as well as in the panel,** with "Discard", "Edit first" and "Apply", where
  ED7 draws it in the panel only: the spec editor's artboard 4 draws the proposal on its anchor, and one editor draws it alike for
  every file.
- **The Questions view lists each open question as its whole card,** its options and "Or answer in your own words" in place, where the
  questions board draws a short card (the question, who asked, the option letters and "Open beside the board"): User can answer
  from the list, and the question panel beside it adds the background.
- **The question panel is the library's side panel over the board's right edge,** with its reading tabs as the library's tabs, where the
  questions board draws it as the page's middle and right column with the tabs as a segmented control: every panel beside the board is
  one part, and the tabs switch what the column shows, as the board's tabs do.
- **The fleet's screens follow `screens.md` where the version 2 artboards differ:** no Flint's brain in Gaia (Flint is per forge),
  Hephaestus named where the artboards say Overseer, no code column on Forges, and the switches and checkboxes graphite and the count
  pills edged (decision 98).
