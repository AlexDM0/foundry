# Lines from 8.E to 8.I

Paths are from `apps/gaia/page/`. 8.E built the setup's frame, its step indicator, the setup's items of "More for this forge", the
agent's panel, the rail from the monitor and SU0's start, each with its spec, and changed no shared page file: no class is new, and the
new parts are named by `data-` attributes and roles, as 6.I did (`run-readings.md`, "6.I", "The paint"). These lines are what 8.I wires
and paints.

1. **The frame in the router.** `board/views/pipeline/setup/SetupFrame.tsx` takes the setup, the `step` shown, `agentDisplayName`
   (`AgentChoiceModel.displayNameOf(facts.agent, AgentChoiceModel.chosenVendorOf(facts.agent, record.agent))`), the board's `clock`,
   its stamp slices as `timestampSlices` (`TimeUtil.timestampSlicesOf(board)`), the step's answer area as `children` and the agent's
   `panel` (`null` on Apply). The router chooses the step by `record.shownStep`
   (`lines/8-D-to-8-E.md` item 2), and the frame's "Back", Continue and the indicator's links already send `pipeline-setup-step` with
   `move: 'open'` or `continue` and then go to the step's route, so they work under today's routes and under `shownStep`.
   Coming back to an unfinished setup opens the step left only once the router does this: today the bare `#pipeline` of an open record
   draws the old resume summary (`PipelineViewModel.screenOf`'s `setup-resume`), which should give way to the frame at `record.shownStep`
   with its resume line, as [117] and the cut's 8.E "Done when" ask.
2. **The panel beside steps one to four.** `board/views/pipeline/agent-panel/SetupAgentPanel.tsx` takes the setup, the step shown,
   `boardJobs: { jobs: facts.jobs, endedJobs: facts.endedJobs }` (`PipelineViewFacts` now picks `endedJobs`), the transcript follower,
   today's calendar date and an optional `onOpenSubject`. Once every step draws it, the old `PipelineAgentPanel.tsx`, `AgentStrip.tsx`,
   `AgentMeter.tsx`, `SetupQuestionForm.tsx` and the parts of `PipelineAgentPanelModel.ts` only they read go with the old steps.
3. **What the steps hand the frame** (lines for 8.F's and 8.G's steps, which 8.I wires):
   - The subject link: a step gives the panel `onOpenSubject(subject)`: the Pipeline step opens the row a question is about with its
     `--signal` ring, or the Gates panel for a gate (8.F); Research opens the finding (8.G).
   - The chip: a step calls `useSetupComposerChip().setChip({ subjectName })` (`agent-panel/SetupComposerChip.ts`), as Research's "Not
     right" does with "About e2e" (8.G); the frame holds it, the composer shows it with "Remove About e2e" and sends "About e2e: " before
     the message, and a sent message clears it.
   - Billing's own form: `stepContinue={{ commandsBefore, holdText }}` saves an unsaved billing choice before Continue, also on a Billing
     opened by "Back", and stands in for forge's hold while the step judges its own form (SU1b to SU1d) (8.G).
   - The Pipeline step: `titleTag` ("Proposed") and `titleEnd` ("Artifacts", "Board artifacts", "Gates") (8.F).
   - Apply: `panel={null}`, `primary` ("Apply pipeline" and its applying state) and `aboveFooter` (the refusal, SU6c) (8.F). "Back" is held
     by the frame while `applyState` commits or is held.
4. **The setup's menu items.** `board/shell/SetupForgeMenuItems.tsx` ("Stop the setup", "Start over" asking in the danger strip) reaches
   the forge bar through `BoardSetupHead.menuItems`; `views/forge/ForgeView.tsx` already hands it to "More for this forge". Who passes it
   is `BoardApp.tsx`'s `setupHeadOf`, a file no package of the stage owns: `lines/8-E-unowned.md` item 1.
5. **Classes and looks to paint** (none is styled yet; each part is reachable by the attribute named):
   - The indicator, `nav.board-setup-step-bar` ("Setting up the pipeline"): its list `ol[data-setup-step-part="steps"]` (named "Setup
     steps", which `Screens.visual.spec.ts` reads), a step `li[data-setup-step-part="step"]` with `data-setup-step-reach` (`done`,
     `reached`, `later`) and `data-setup-step-shown` on the step shown (`aria-current="step"`): ink, weight 600 and the `--signal`
     underline; a link `a[data-setup-step-part="link"]`, a plain name `span[data-setup-step-part="name"]`; the done step's check green,
     its "Done: " already hidden by `board-visually-hidden`; a later step muted. The old `.board-setup-step-bar` rule styles the `div`
     the stepper sat in.
   - The frame, `section[data-setup-frame-step]`: the title row (`h2` in the page role, the "?" toggletip), the resume line
     (`div[role="status"]` under the title, muted), the footer's "Draft saved" (`span[role="status"]`) and the hold's words before the
     primary.
   - The panel: a question `section[aria-label="Question from the pipeline agent"]` with its "About" row, the answered group
     `section[aria-label="Answered question"]` (quiet: the question muted, the answer as User's message), the conversation
     `section[aria-label="Conversation"]` with its "Conversation" head, the failure callout, and the composer's chip row. The head's
     states map to `PipelinePanel`'s tones: "N questions for you" takes `working` today; the still `--signal` dot that sends out a ring is
     8.I's.
6. **Fixture and artboard entries.** The fleet fixtures (`testing/fixtures/fleet-*.ts`) carry `pipeline: null`; the rail's artboards want
   a forge at "Setting up · step 2 of 5" and one "Not set up yet" from the reading (`lines/8-D-to-8-E.md` item 4), with no `checks-not-set`
   question doing it. Artboard screens: SU0 (the welcome, whose "Start with the agent" now sends `pipeline-setup-start` with no agent
   and shows Billing), the indicator at each step, the resume line (SU4c), each panel state of SU1 to SU5 ("Not started", "Working",
   "1 question for you", "2 questions for you", "Proposal ready", "Stopped", "Failed"), and "More for this forge" with the setup's items
   (a state without an artboard).
7. **Words with two homes until the old steps go.** `SETUP_STEP_NAMES` (`PipelineViewModel.ts`) names the five steps as the frame shows
   them ("Pipeline"); `SETUP_STEP_LABELS` keeps "Pipeline design" for the old step screens and their specs (`BillingStep.dom.tsx`'s "Back
   to pipeline design"). Fold them into one, with `backToCurrentStepLabelOf`, `setupStepStatusOf`, `stepPositionTextOf`,
   `SetupIntro.tsx` and `ResumeSummary*`, when the router no longer reaches the old steps or the `setup-resume` screen.
8. **The step order** is `SETUP_STEPS` in `shared/constants/SetupSteps.ts`, which the rail and `PIPELINE_SETUP_STEPS` read; the alias
   may go when its readers take the constant.
