# Lines from 6.I to 6.J

Gaia's paths are from `apps/gaia/page/board/views/pipeline/` unless they start with `page/` or `docs/`, which are from `apps/gaia/`. 6.I
built its controls in `dialogs/gates/` and `gates/` and changed no shared page file; everything below is the paint and the wiring 6.J
takes into the files it owns.

1. **Edit mode's wiring** (`edit/PipelineEditMode.tsx`). Call `useGateEditing` (`dialogs/gates/GateEditing.tsx`) beside 6.F's
   `useStepEditing`: `definition`, `figureSources` (`{ statistics: facts.pipeline.record.gateStatistics, profileRuns:
   facts.pipeline.profileRuns, inSetup: false }`), `draftCanChange`, `sendEdits: (edits) => sendDraftEdits(edits, true)` and `onOpen:
   () => hookEditing.onOtherAction()`. Chain its `rowPartsOf` into `rowPartsOf`; give `PipelinePhases` a `switchOf` that tries
   `approvalSwitchOf(row, sendEdit)` and then `gateEditing.switchOf(row)` (the gate step row's switch, "Run build gates", "Run review
   gates", "Run merge gates"); add `gateEditing.dialogIsOpen` to `dialogIsOpen` and `{gateEditing.dialog}` beside the other dialogs; let the
   Artifacts panel's `onShowRow` try `gateEditing.openGateStep(rowKey)` too.
2. **The gate step rows** (`view/ViewModeModel.ts`, `gateStepRow`). Mark Build gates and Review gates `isOff` while `enabled` is false
   (Airlock merge is never off), so the row draws "Off", loses its pencil and folds its Details shut. Add to a gate step's Details the
   specification's "Gates, typical time" (each placed gate with its time, read through `GateFiguresModel.figureOf` and
   `figureTimeTextOf`) in place of today's "Gates", and "When a gate fails" ("Returns the work, at most 2 times" or "Halts for you"); for
   Airlock merge also "Run merge gates" off as "Runs no merge gates".
3. **The Gates panel** (`gates/GatesPanel.tsx`). Put `GatesPanelButton` beside "Artifacts" in the heads of view mode and edit mode (and
   setup's pipeline step, with 8.E), one panel at a time: opening one closes the other. Render `GatesPanel` with `sources` (`definition`,
   `statistics: record.gateStatistics`, `prepareStepsRun: record.prepareStepsRun`, `profileRuns`, `stepRunTimes`, `inSetup`), `panel`
   from `useGatesPanel`, in edit mode `editing={gateEditing.panelEditing}`, and in setup `setup` with the back action and
   `onSeeQuestion`, which brings the agent panel back at the question.
4. **The painted screen** (`PipelineRecordReading.ts`). Add a `gateDialogs?: PaintedGateDialogs` (`dialogs/gates/GateEditing.tsx`:
   `stepKey`, `addGateMenuIsOpen`, `definition`, `definitionForm`) handed to `useGateEditing`'s `painted`, and `gatesPanel?: { openRowId:
   string | null }` handed to `useGatesPanel(true)` and `GatesPanel`'s `openRowIdAtMount`.
5. **The artboards** (`page/testing/ArtboardScreens.tsx`, `page/Screens.visual.spec.ts`), each in both themes: PV4 (view mode, the panel
   open after 30 runs, e2e open), PE9 (edit mode, the panel), PE13 (edit mode, the panel before any run, a gate `audit` defined after the
   benchmark), PD8 (Build gates' dialog), PD9 (PD8 with `addGateMenuIsOpen`), PD12 (`{ kind: 'edit-gate', gateId: 'gate-4' }` over the
   panel), PD13 (`{ kind: 'new-gate', placeInGateStep: 'build-gates' }`), PD14 (`{ kind: 'edit-prepare-step', prepareStepId: 'prepare-1'
   }`), PD23 (Review gates), PD24 (Airlock merge), PD31 (PD12 with `definitionForm: { domains: [] }`), PD32 (`{ kind:
   'new-prepare-step' }`), PD33 (Airlock merge over `REVIEW_OFF_DRAFT_DEFINITION`). SU5b waits for setup's record draft (8.A, 8.E).
6. **The fixture** (`page/board/testing/PipelineFixture.ts`, `BoardStateFixture.ts`). The statistics of the drawn states:
   `page/board/testing/GateStatisticsFixture.ts` gives `gateStatisticsOfThirtyRunsOf(definition, figures)` and
   `gateStatisticsOfABenchmarkOf(definition, milliseconds)` beside 6.L's `gateStatisticsBeforeAnyRunOf`. The drawn figures: lint 9 s, 6
   red; typecheck 41 s; test 1m 02s; e2e 3m 40s; the prepare step `install` `bun install --frozen-lockfile`, 12 s, network
   `registry.npmjs.org` (PD14); e2e in `apps/web` with `apps/web/playwright.config.ts` and `apps/web/package.json` (PD12); gate steps
   drawn returning the work at most 3 times. Accept 6.L's compile changes to these two fixtures (`lines/6-L-to-6-I.md` item 5).
7. **The classes** (`page/styles/board/pipeline.css`), each added to the element named and styled in both themes; until then the parts
   carry only the board's existing classes and `data-` attributes:
   - `gates/GatesPanel.tsx`: the column heads (`data-gates-panel-heads`), each cell (`data-gates-panel-cell`, `data-placed` where the
     gate runs: time over note, `--ink` over muted), the totals row (`data-gates-panel-totals`), the Prepare section's line; the lone
     "–" of a column where a gate does not run is the dark mapping's `.gate-cell-absent` (`color: var(--ink-4)`, `lines/1-H-to-6-F.md`
     item 2), at 3:1 at least against the panel in both themes, so "–" and "– no runs" differ by a word.
   - `dialogs/gates/GateStepDialog.tsx`: a placed gate's row (today `board-pipeline-list-control-entry`): name in mono weight 600, command
     in mono, "Typical time here:" right aligned, the pencil and the remove.
   - `dialogs/gates/GateDefinitionDialog.tsx`: "Runs in" with its links on one line, and "Also takes it out of Merge" beside "Remove gate"
     in the foot (today a muted line at the end of the body: the frame's `removeAction` takes no note; add one to
     `parts/PipelineDialogFrame.tsx` or keep the line, and say which in the deviations).
8. **The specification** (`docs/design/pipeline.md`). Record as deviations what 6.I built differently (`run-readings.md`, "6.I"): a
   prepare step's "Last run:" in place of "Typical time:", a total with no time "–", the gate's domains in setup in place of "Yes",
   "Every gate runs here" as the empty line of "Add a gate", and "No gate placed" for an empty gate list. Make true the Prepare
   section's sub line and the prepare step dialogs' subtitle, which say "and again after each merge of main" as decision 163 settles.
